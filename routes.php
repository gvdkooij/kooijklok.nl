<?php
declare(strict_types=1);
if(!defined('DIR')){http_response_code(404);exit;}

// Called under the same exclusive lock as OwnTracks. Only summaries leave this module.
function routeWindow(int $ts,array $config):int{
 if(!$config['enabled'])return 0;
 $day=(new DateTimeImmutable('@'.$ts))->setTimezone(new DateTimeZone('Europe/Amsterdam'));
 $end=0;
 foreach([$day,$day->modify('-1 day')] as $date)foreach($config['windows'] as $w){
  if(!in_array((int)$date->format('N'),$w['days'],true))continue;
  $from=$date->setTime(...array_map('intval',explode(':',$w['start'])))->getTimestamp();
  $until=($w['end']<$w['start']?$date->modify('+1 day'):$date)->setTime(...array_map('intval',explode(':',$w['end'])))->getTimestamp();
  if($ts>=$from&&$ts<$until)$end=max($end,$until);
 }
 return $end;
}
function routeStop(array &$r,string $reason):void{
 if(isset($r['active'])){
  $list=getj('rides-index.json');
  $id=$r['active'];
  if(isset($list[$id])){
   $list[$id]['status']=$reason;
   savej('rides-index.json',$list);
  }
 }
 $r=['enabled'=>!empty($r['enabled'])];
 savej('rides-state.json',$r);
}
function routeReset(bool $disable=false):void{
 $r=getj('rides-state.json');
 if(!$r)return;
 if($disable)$r['enabled']=false;
 routeStop($r,'interrupted');
}
function routeState(int $now):array{
 $r=getj('rides-state.json');
 if(isset($r['until'])&&($now>=$r['until']||$now-$r['last']>900))routeStop($r,'incomplete');
 return $r;
}
function routeReceive(array $point,int $now):void{
 $r=routeState($now);
 if(empty($r['enabled']))return;
 $ts=filter_var($point['tst']??null,FILTER_VALIDATE_INT);
 if(!$ts||$ts>$now||$ts<=$now-120||$ts<=($r['last']??0))return;
 $until=routeWindow($ts,taxiConfig());
 if(!$until||$now>=$until)return;
 $home=getj('ot-target.json');$care=getj('care.json');
 if(!$home||!$care)return;
 $lat=(float)$point['lat'];$lon=(float)$point['lon'];
 $distance=otMetres($lat,$lon,$home);
 $range=otMetres($lat,$lon,$care);
 $accuracy=$point['acc']??null;
 $acc=is_numeric($accuracy)&&$accuracy>=0&&$accuracy<1000000?(float)$accuracy:null;
 $fix=['ts'=>$ts,'received'=>$now,'lat'=>$lat,'lon'=>$lon,'accuracy'=>$acc,'homeMetres'=>round($distance,1)];
 $inside=$range+($acc??0)<=$care['radius'];
 if($inside){
  if(isset($r['active']))routeStop($r,'returned');
  // Replace the single departure anchor, never build a history at the centre.
  savej('rides-state.json',['enabled'=>true,'anchor'=>$fix,'until'=>$until,'last'=>$ts]);
  return;
 }
 if(!isset($r['anchor'])&&!isset($r['active']))return;
 if(!isset($r['active'])){
  if($ts-$r['anchor']['ts']>900){routeStop($r,'incomplete');return;}
  if($range-($acc??0)<=$care['radius']+20){
   if(!isset($r['outside']))return;
   unset($r['outside']);savej('rides-state.json',$r);return;
  }
  $r['outside'][]=$fix;$r['last']=$ts;
  if($ts-$r['outside'][0]['ts']<5){
   savej('rides-state.json',$r);return;
  }
  $id=shortid();
  $points=[$r['anchor'],...$r['outside']];
  $r=['enabled'=>true,'active'=>$id,'until'=>$until];
  $ride=['id'=>$id,'start'=>$points[1]['ts'],'status'=>'active','count'=>0,'gaps'=>0,'maxGap'=>0];
  $file=['start'=>$care,'destination'=>$home,'points'=>[]];
 }else{
  $id=$r['active'];$points=[$fix];
  $file=getj('ride-'.$id.'.json');
  $ride=getj('rides-index.json')[$id]??null;
  if(!$file||!$ride){routeStop($r,'incomplete');return;}
 }
 foreach($points as $p){
  $gap=$p['ts']-($ride['last']??$p['ts']);
  if($gap>=120)$ride['gaps']++;
  $ride['maxGap']=max($gap,$ride['maxGap']);
  $ride['last']=$p['ts'];$ride['count']++;$file['points'][]=$p;
 }
 // Home is independent of the configurable audio alert distance.
 if($distance<=40&&($acc===null||$acc<=60)){
  $ride['status']='home';$ride['arrival']=$ts;
  $r=['enabled'=>true];
 }else $r['last']=$ts;
 $list=getj('rides-index.json');
 $list[$id]=$ride;
 savej('ride-'.$id.'.json',$file);
 savej('rides-index.json',$list);
 savej('rides-state.json',$r);
}
function routeSummary(int $now):array{
 $r=routeState($now);
 $list=getj('rides-index.json');
 return ['enabled'=>!empty($r['enabled']),'total'=>count($list),'recent'=>array_slice(array_reverse(array_values($list)),0,10)];
}
function routeAdmin(array $b,int $now,array $account):void{
 $op=$b['op']??'';
 if($op==='enable'||$op==='disable'){
  if($op==='enable'&&(empty($account['owntracks']['connected'])||!getj('care.json')||!getj('ot-target.json')))fail('Koppel OwnTracks en stel de dagopvang en thuislocatie in.');
  $r=routeState($now);
  if($op==='disable')routeReset(true);
  elseif(empty($r['enabled']))savej('rides-state.json',['enabled'=>true]);
 }elseif($op==='delete'){
  $id=$b['id']??'';
  $list=getj('rides-index.json');
  if(!is_string($id)||!preg_match('/^[a-f0-9]{24}$/D',$id)||!isset($list[$id]))fail('Rit niet gevonden.',404);
  $r=routeState($now);
  if(($r['active']??null)===$id)routeReset();
  $path=DIR.'ride-'.$id.'.json';
  if(is_file($path)&&!unlink($path))fail('Wissen mislukt.',500);
  unset($list[$id]);savej('rides-index.json',$list);
 }elseif($op!=='list')fail('Onbekende actie.');
 $data=routeSummary($now);$data['recent']=array_reverse(array_values(getj('rides-index.json')));
 out($data);
}
