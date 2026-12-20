<?php
declare(strict_types=1);
if(!defined('DIR')){http_response_code(404);exit;}
function arrivalState(int $now,array $account,array $log):array{
 $time=new DateTimeImmutable('@'.$now);
 $time=$time->setTimezone(new DateTimeZone('Europe/Amsterdam'));
 $day=in_array((int)$time->format('N'),[1,3,5],true);
 $start=$time->setTime(13,0)->getTimestamp();
 $end=$time->setTime(18,0)->getTimestamp();
 if(!$day||$now<$start||$now>=$end){
  return ['mode'=>'off','next'=>$day&&$now<$start?min(60,$start-$now):60];
 }
 $fix=$log['fix']??[];
 $metres=$fix['distance']??null;
 $stamp=$fix['ts']??0;
 $left=min($end-$now,$stamp+120-$now);
 if(empty($account['owntracks']['connected'])||!is_numeric($metres)||$metres<0||$left<=0||$stamp>$now+30){
  return ['mode'=>'off','next'=>3];
 }
 $close=$metres<100;
 $label=$metres>=1000?number_format($metres/1000,1,',','.').' km':($close?min(99,(int)round($metres)):(int)round($metres)).' m';
 $result=['mode'=>$close?'arrival':'distance','label'=>$label,'ttl'=>$left,'next'=>min(3,$left)];
 if($close){
  $result['sound']='/api.php?do=arrival-sound';
  $result['event']=$time->format('Ymd').'-'.($log['arrivalId']??'first');
 }
 return $result;
}
function sendArrivalSound():never{
 // A moderate two-note doorbell, repeated once. WAV, mono PCM16.
 $rate=22050;$pcm='';
 foreach([659.25,880.0,0,659.25,880.0] as $freq){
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
