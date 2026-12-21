<?php
declare(strict_types=1);
if(!defined('DIR')){http_response_code(404);exit;}
function taxiConfig():array{
 return getj('taxi.json')?:[
  'enabled'=>true,'metres'=>100,
  'windows'=>[['days'=>[1,3,5],'start'=>'13:00','end'=>'18:00']]
 ];
}
function taxiValidate(array $input):array{
 $enabled=$input['enabled']??null;
 $metres=$input['metres']??null;
 if(!is_bool($enabled)||!is_int($metres)||$metres<1||$metres>100000)
  fail('Kies een heel aantal meters tussen 1 en 100.000.');
 $raw=$input['windows']??null;
 if(!is_array($raw)||!$raw||count($raw)>28)fail('Kies 1 tot 28 tijdvakken.');
 $windows=[];
 foreach($raw as $window){
  $days=$window['days']??null;
  if(!is_array($days)||!$days||count($days)>7)fail('Kies bij elk tijdvak minstens één dag.');
  foreach($days as $day)if(!is_int($day)||$day<1||$day>7)fail('Ongeldige weekdag.');
  $days=array_values(array_unique($days));sort($days);
  $start=hm($window['start']??null);$end=hm($window['end']??null);
  if($start===$end)fail('Kies verschillende begin- en eindtijden.');
  $windows[]=compact('days','start','end');
 }
 return compact('enabled','metres','windows');
}
function otValid($lat,$lon){
 return is_numeric($lat)&&is_numeric($lon)&&is_finite((float)$lat)&&is_finite((float)$lon)&&abs((float)$lat)<=90&&abs((float)$lon)<=180;
}
function otMetres($lat,$lon,$target){
 $a=sin(deg2rad($target['lat']-$lat)/2)**2+cos(deg2rad($lat))*cos(deg2rad($target['lat']))*sin(deg2rad($target['lon']-$lon)/2)**2;
 return 12742000*asin(sqrt(max(0,min(1,$a))));
}
function otRecord($kind,$http,$point=null){
 global $now;
 $d=getj('ot-log.json');
 $rows=$d['rows']??[];
 if($http===401&&($rows[0]['http']??0)===401&&$now-$rows[0]['at']<30)return;
 array_unshift($rows,['at'=>$now,'kind'=>$kind,'http'=>$http]);
 $d['rows']=array_slice($rows,0,25);
 if($point){
  $ts=filter_var($point['tst']??null,FILTER_VALIDATE_INT);
  if(!$ts||$ts<1||$ts>$now)$ts=null;
  $d['lastReceived']=$now;
  if(!$ts||$ts<($d['fix']['ts']??0))$d['rows'][0]['kind']='older';
  else{
   $to=getj('ot-target.json');
   $distance=$to?otMetres((float)$point['lat'],(float)$point['lon'],$to):null;
   // Rearm after leaving the immediate area, avoiding repeated chimes from GPS jitter.
   if($distance!==null&&$ts&&$ts>$now-120&&$ts<=$now+30){
    $threshold=taxiConfig()['metres'];
    if($distance>=$threshold+20)unset($d['arrivalId']);
    if($distance<$threshold)$d['arrivalId']??=bin2hex(random_bytes(8));
   }
   $acc=$point['acc']??null;
   $care=getj('care.json');
   if($care&&$ts>$now-120&&$ts<=$now&&$ts>($d['fix']['ts']??0)){
    $range=otMetres($point['lat'],$point['lon'],$care);
    $margin=is_numeric($acc)?max(0,(float)$acc):0;
    $radius=$care['radius'];
    if($range+$margin<=$radius){
     $d['inside']=$ts;
     unset($d['outside'],$d['left']);
    }elseif(isset($d['inside'])){
     if($ts-$d['inside']>=120)unset($d['inside'],$d['outside']);
     elseif($range-$margin>$radius+20){
      if(isset($d['outside'])&&$ts-$d['outside']>=5){
       $d['left']=$ts;
       unset($d['inside'],$d['outside']);
      }else $d['outside']??=$ts;
     }else unset($d['outside']);
    }
   }
   $d['fix']=['ts'=>$ts,'received'=>$now,'accuracy'=>is_numeric($acc)&&$acc>=0&&$acc<1000000?(int)$acc:null,'distance'=>$distance];
   unset($d['map']);
   if(isset($d['left'])&&$distance!==null){
    require_once __DIR__.'/arrival.php';
    $state=arrivalState($now,['owntracks'=>['connected'=>true]],$d,true);
    if($state['mode']==='arrival')unset($d['left']);
    elseif(!empty($state['trip'])){
     $lat=deg2rad(max(-85,min(85,$point['lat'])));
     $d['map']=[round(($point['lon']+180)/360*8192,3),round((1-asinh(tan($lat))/M_PI)*4096,3)];
    }
   }
   if(($point['t']??'')==='u')$d['rows'][0]['kind']='manual';
  }
 }
 savej('ot-log.json',$d);
}
function otLookup($q){
 $url='https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?'.http_build_query(['q'=>$q,'fq'=>'type:adres','fl'=>'weergavenaam,centroide_ll','rows'=>6]);
 $c=curl_init($url);
 curl_setopt_array($c,[CURLOPT_TIMEOUT=>9,CURLOPT_CONNECTTIMEOUT=>4,CURLOPT_RETURNTRANSFER=>true,CURLOPT_FOLLOWLOCATION=>false]);
 $raw=curl_exec($c);
 if(!$raw||curl_getinfo($c,CURLINFO_RESPONSE_CODE)!==200)fail('PDOK is niet bereikbaar. Probeer het later of vul gps-coördinaten in.',502);
 $items=[];
 foreach(json_decode($raw,true)['response']['docs']??[] as $doc){
  if(preg_match('/^POINT\\s*\\(\\s*(-?[0-9.]+)\\s+(-?[0-9.]+)\\s*\\)$/i',$doc['centroide_ll']??'',$m)&&otValid($m[2],$m[1]))
   $items[]=['label'=>$doc['weergavenaam'],'lat'=>(float)$m[2],'lon'=>(float)$m[1]];
 }
 return $items;
}
