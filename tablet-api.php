<?php
if(!isset($action,$admin,$device)){http_response_code(404);exit;}
if($action==='tablet-link'){
 $pin=$b['pin']??'';
 if(!isset($a['pending'])||$a['pending']['until']<$now)fail('Maak een nieuwe koppelcode.');
 rate('tablet-'.substr($a['pending']['hash'],0,12),8);
 if(!is_string($pin)||!hash_equals($a['pending']['hash'],digest($pin)))fail('Controleer de code.');
 unset($a['pending']);
 $key=token();$a['device']=digest($key);savej('account.json',$a);
 out(['token'=>$key]);
}
if($action==='tablet-pulse'){
 if(!$device)fail('Niet gekoppeld.',401);
}else if(!$admin)fail('Log in.',401);
if($action==='tablet-code'){
 $pin=(string)random_int(10000000,99999999);
 $a['pending']=['hash'=>digest($pin),'until'=>$now+300];
 savej('account.json',$a);out(['pin'=>$pin]);
}
$t=getj('tablet.json');
if(!isset($a['device'])||($t['owner']??'')!==$a['device'])$t=['owner'=>$a['device']??''];
$q=array_values(array_filter($t['queue']??[],fn($c)=>$c['until']>$now));
if($action==='tablet-pulse'){
 $stats=[];
 foreach(['charging','locked','baby','previewCapable','focused'] as $name)$stats[$name]=!empty($b[$name]);
 foreach(['volume','brightness','battery'] as $name)$stats[$name]=min(100,max(0,(int)($b[$name]??0)));
 foreach(['screen','mode'] as $name)$stats[$name]=substr((string)($b[$name]??''),0,24);
 $watch=($t['watchUntil']??0)>$now;
 $frame=$b['frame']??'';
 unset($t['preview']);
 if($watch&&$stats['focused']&&!$stats['baby']&&!in_array($stats['screen'],['night','background'],true)
    &&is_string($frame)&&strlen($frame)<=600000&&str_starts_with($frame,'/9j/')&&base64_decode($frame,true)!==false){
  $t['preview']=['id'=>shortid(),'jpeg'=>$frame];
 }
 if(!empty($b['dockReady']))$t['ledSeen']=$now;
 $t['stats']=$stats;$t['seen']=$now;$t['queue']=[];savej('tablet.json',$t);
 out(['signal'=>!empty($b['dockReady'])?dockSignal($now,$a,$t,$s['night']):[],'commands'=>$q,'night'=>$s['night'],'preview'=>$watch]);
}
$age=$now-($t['seen']??0);
if($action==='tablet-status'){
 $result=['age'=>$age,'stats'=>$t['stats']??null,'pending'=>count($q)];
 if(($b['watch']??false)===true&&$age<=45){
  if($age<=12&&($t['watchUntil']??0)>$now&&isset($t['preview'])){
   $result['frameId']=$t['preview']['id'];
   if(($b['last']??'')!==$result['frameId'])$result['jpeg']=$t['preview']['jpeg'];
  }else unset($t['preview']);
  $t['watchUntil']=$now+14;
  savej('tablet.json',$t);
 }
 out($result);
}
if($action==='tablet-control'){
 if($age>45)fail('Tablet offline.');
 $op=$b['op']??'';
 if(!in_array($op,['dark','wake','auto','lock','unlock','sound','volume','brightness','reload'],true))fail('Onbekende opdracht.');
 $q[]=['op'=>$op,'value'=>max(0,min(100,(int)($b['value']??0))),'until'=>$now+60];
 $t['queue']=array_slice($q,-16);savej('tablet.json',$t);out();
}
fail('Onbekende actie.',404);
