<?php
declare(strict_types=1);
if(!defined('DIR')){http_response_code(404);exit;}
function arrivalState(int $now,array $account,array $log,bool $departure=false):array{
 $time=new DateTimeImmutable('@'.$now);
 $time=$time->setTimezone(new DateTimeZone('Europe/Amsterdam'));
 $config=taxiConfig();
 if(!$config['enabled'])return ['mode'=>'off','next'=>60];
 $threshold=$config['metres'];
 $begin=$now;$end=0;$next=60;$dayKey=null;
 // Include yesterday's windows when a trip runs past midnight.
 foreach([-1,0] as $shift){
  $date=$shift?$time->modify('-1 day'):$time;
  foreach($config['windows'] as $window){
   if(!in_array((int)$date->format('N'),$window['days'],true))continue;
   $until=$window['end']<$window['start']?$date->modify('+1 day'):$date;
   $start=$date->setTime(...array_map('intval',explode(':',$window['start'])))->getTimestamp();
   $finish=$until->setTime(...array_map('intval',explode(':',$window['end'])))->getTimestamp();
   if($now<$start)$next=min($next,$start-$now);
   elseif($now<$finish){
    $begin=min($begin,$start);$end=max($end,$finish);
    $dayKey??=$date->format('Ymd');
   }
  }
 }
 if(!$end)return ['mode'=>'off','next'=>$next];
 $fix=$log['fix']??[];
 $metres=$fix['distance']??null;
 $stamp=$fix['ts']??0;
 $received=$fix['received']??0;
 $left=min($end-$now,min($stamp,$received)+120-$now);
 if(empty($account['owntracks']['connected'])||$left<=0||$stamp>$now||$received>$now){
  return ['mode'=>'off','next'=>3];
 }
 $close=is_numeric($metres)&&$metres>=0&&$metres<$threshold;
 $leftAt=$log['left']??0;
 $trip=$departure&&!$close&&$leftAt>=$begin&&$leftAt<=$now;
 $extra=$trip?['trip'=>true,'map'=>$log['map']??null]:[];
 if($trip&&$now-$leftAt<45){
  return $extra+['mode'=>'departure','label'=>is_numeric($metres)?($metres>=1000?number_format($metres/1000,1,',','.').' km':round($metres).' m'):'Onderweg',
   'ttl'=>min($left,45+$leftAt-$now),'next'=>3,'event'=>'left-'.$leftAt,'sound'=>'/api.php?do=arrival-sound&departure=1'];
 }
 if(!is_numeric($metres)||$metres<0)return ['mode'=>'off','next'=>3];
 $label=$metres>=1000&&abs($metres-$threshold)>50
  ?number_format($metres/1000,1,',','.').' km'
  :($close?min($threshold-1,(int)round($metres)):(int)round($metres)).' m';
 $result=['mode'=>$close?'arrival':'distance','label'=>$label,'ttl'=>$left,'next'=>min(3,$left)];
 if($close){
  $result['sound']='/api.php?do=arrival-sound';
  $result['event']=$dayKey.'-'.($log['arrivalId']??'first');
 }
 return $extra+$result;
}
function sendArrivalSound(bool $departure=false):never{
 // A moderate two-note doorbell, repeated once. WAV, mono PCM16.
 $rate=22050;$pcm='';
 foreach(($departure?[880.0,659.25]:[659.25,880.0,0,659.25,880.0]) as $freq){
  $duration=$freq===0?0.34:($freq===880.0?0.58:0.38);
  $n=(int)($duration*$rate);
  for($i=0;$i<$n;$i++){
   $t=$i/$rate;
   $envelope=min(1,$t/0.018,($n-$i)/($rate*0.085))*exp(-1.6*$t);
   $pcm.=pack('v',(int)(19000*$envelope*sin(2*M_PI*$freq*$t)));
  }
 }
 $len=strlen($pcm);
 $wav='RIFF'.pack('V',36+$len).'WAVEfmt '.pack('VvvVVvv',16,1,1,$rate,$rate*2,2,16).'data'.pack('V',$len).$pcm;
 header('Content-Type: audio/wav');header('Content-Length: '.strlen($wav));
 echo $wav;exit;
}
