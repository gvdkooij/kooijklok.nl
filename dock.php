<?php
declare(strict_types=1);
if(!defined('DIR')){http_response_code(404);exit;}
function dockReady(int $now,array $t,array $night):bool{
 $stats=$t['stats']??[];
 if(($t['seen']??0)<$now-25||empty($stats['focused'])||!empty($stats['baby'])||
    !in_array($stats['screen']??'',['clock','photo','message','taxi','map','alert'],true)||
    ($stats['mode']??'')==='dark')return false;
 if(empty($night['on']))return true;
 $hm=date('H:i',$now);
 $start=$night['start'];$end=$night['end'];
 return !($start>$end?($hm>=$start||$hm<$end):($hm>=$start&&$hm<$end));
}
function dockSignal(int $now,array $a,array $t,array $night):array{
 if(!dockReady($now,$t,$night))return [];
 $cfg=getj('dock.json');
 if(($cfg['testUntil']??0)>$now&&($cfg['owner']??null)===$a['device'])
  return ['id'=>$cfg['test'],'ttl'=>min(20,$cfg['testUntil']-$now)];
 if(empty($cfg['enabled']))return [];
 require_once __DIR__.'/arrival.php';
 $alert=arrivalState($now,$a,getj('ot-log.json'));
 if($alert['mode']!=='arrival')return [];
 return ['id'=>substr(digest($alert['event']),0,24),'ttl'=>min(20,$alert['ttl'])];
}
function dockRequest(string $action,array $a,array $b,array $night,int $now,bool $admin):never{
 $t=getj('tablet.json');
 if(empty($a['device'])||($t['owner']??null)!==$a['device'])fail('Geen gekoppelde klok.',409);
 if($action==='dock-enrol'||$action==='dock-pulse'){
  $auth=getj('dock-auth.json');
  if(empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off'||($auth['owner']??null)!==$a['device'])fail('Geen toegang.',403);
  if($action==='dock-enrol'){
   if(($auth['until']??0)<=$now||!hash_equals($auth['once'],digest((string)($b['once']??''))))fail('Ongeldige code.',403);
   $key=token();
   savej('dock-auth.json',['owner'=>$a['device'],'hash'=>digest($key)]);
   out(['key'=>$key]);
  }
  if(empty($auth['hash'])||!hash_equals($auth['hash'],digest((string)($b['key']??''))))fail('Geen toegang.',403);
  touch(DIR.'dock-seen');
  out(['signal'=>dockSignal($now,$a,$t,$night)]);
 }
 if(!$admin)fail('Alleen voor beheer.',403);
 if($action==='dock-test'){
  if(!dockReady($now,$t,$night))fail('Test alleen met de klok in beeld, buiten de nachtstand en de zorgmodus.');
  if(max($t['ledSeen']??0,@filemtime(DIR.'dock-seen')?:0)<$now-25)fail('Dock niet bereikbaar. Controleer of de tablet in het dock staat.');
  $cfg=getj('dock.json');
  if(($cfg['testUntil']??0)>$now)fail('Er loopt al een test.');
  savej('dock.json',['enabled'=>!empty($cfg['enabled']),'test'=>shortid(),'owner'=>$a['device'],'testUntil'=>$now+32]);
  out();
 }
 fail('Onbekende actie.',404);
}
