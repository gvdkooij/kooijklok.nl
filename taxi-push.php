<?php
declare(strict_types=1);
if(!defined('DIR')){http_response_code(404);exit;}
use Minishlink\WebPush\{Subscription,WebPush};
function phoneSub($s):array{
 $url=$s['endpoint']??null;$p=$s['keys']['p256dh']??null;$k=$s['keys']['auth']??null;
 if(!is_string($url)||!preg_match('~^https://web\.push\.apple\.com/[a-zA-Z0-9_./%-]{12,2048}$~D',$url)
  ||!is_string($p)||!preg_match('/^[A-Za-z0-9_-]{87}$/D',$p)
  ||!is_string($k)||!preg_match('/^[A-Za-z0-9_-]{22}$/D',$k))
  fail('Gebruik de app op het beginscherm van de iPhone.',400);
 return ['endpoint'=>$url,'keys'=>['p256dh'=>$p,'auth'=>$k],'contentEncoding'=>'aes128gcm'];
}
function phoneSend(array $sub,bool $test,int $ttl,?Psr\Http\Client\ClientInterface $client=null):string{
 try{
  require_once DIR.'taxi-push/vendor/autoload.php';
  $keys=getj('taxi-push/vapid.json');
  $push=new WebPush(['VAPID'=>['subject'=>'https://kooijklok.nl/taxi/']+$keys],[],
   $client??new GuzzleHttp\Client(['timeout'=>5,'connect_timeout'=>3,'allow_redirects'=>false]));
  $report=$push->sendOneNotification(Subscription::create($sub),$test?'test':'taxi',['TTL'=>min(60,$ttl),'urgency'=>'high']);
  return $report->isSuccess()?'accepted':($report->isSubscriptionExpired()?'expired':'failed');
 }catch(Throwable $e){return 'failed';}
}
function phoneArrival(int $now,array $a,array $log,array $state):?array{
 if(empty($state['sub']))return null;
 require_once __DIR__.'/arrival.php';
 $alert=arrivalState($now,$a,$log);
 if($alert['mode']!=='arrival'||($state['event']??'')===$alert['event'])return null;
 $state['event']=$alert['event'];
 return [$state,$alert['ttl']];
}
function phoneResult(array $sub,string $result):void{
 $p=getj('phone.json');
 if(($p['sub']??null)!==$sub)return;
 if($result==='expired')unset($p['sub']);
 $p['result']=$result;
 savej('phone.json',$p);
}
function phoneNotify(int $now,array $a,$lock):void{
 $job=phoneArrival($now,$a,getj('ot-log.json'),getj('phone.json'));
 if(!$job)return;
 [$p,$ttl]=$job;
 savej('phone.json',$p);
 flock($lock,LOCK_UN);
 $result=phoneSend($p['sub'],false,$ttl);
 if(flock($lock,LOCK_EX))phoneResult($p['sub'],$result);
}
function phoneAction(string $action,array $b,int $now,bool $admin,$lock):never{
 $p=getj('phone.json');
 if($action==='phone-key')out(['key'=>getj('taxi-push/vapid.json')['publicKey']??'']);
 if($action==='phone-link'){
  $pending=$p['pending']??[];
  if(($pending['until']??0)<=$now)fail('Vraag een nieuwe code aan de beheerder.');
  rate('phone-'.substr($pending['hash'],0,12),8);
  $pin=$b['pin']??null;
  if(!is_string($pin)||!hash_equals($pending['hash'],digest($pin)))fail('Controleer de acht cijfers.');
  $sub=phoneSub($b['sub']??[]);
  savej('phone.json',['sub'=>$sub]);
  out(['ok'=>true]);
 }
 if($action==='phone-check'||$action==='phone-stop'){
  $same=isset($p['sub'])&&phoneSub($b['sub']??[])===$p['sub'];
  if($same&&$action==='phone-stop')savej('phone.json',[]);
  out(['linked'=>$same&&$action==='phone-check']);
 }
 if(!$admin)fail('Alleen voor beheer.',403);
 if($action==='phone-code'){
  $pin=(string)random_int(10000000,99999999);
  $p['pending']=['until'=>$now+600,'hash'=>digest($pin)];
  savej('phone.json',$p);out(['pin'=>$pin]);
 }
 if($action==='phone-remove'){savej('phone.json',[]);out();}
 if($action==='phone-test'){
  if(empty($p['sub']))fail('Koppel eerst de iPhone.');
  rate('phone-test',6);
  flock($lock,LOCK_UN);
  $result=phoneSend($p['sub'],true,60);
  flock($lock,LOCK_EX);phoneResult($p['sub'],$result);
  if($result!=='accepted')fail('Test niet verzonden. Controleer de koppeling.');
  out();
 }
 fail('Onbekende actie.',404);
}
