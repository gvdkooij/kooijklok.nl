<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
header('Referrer-Policy: no-referrer');
date_default_timezone_set('Europe/Amsterdam');
umask(0077);
const DIR=__DIR__.'/klok-prive/';
function out($data=[], $status=200){http_response_code($status);echo json_encode($data,JSON_UNESCAPED_UNICODE);exit;}
function fail($s,$code=400){out(['error'=>$s],$code);}
function putfile($name,$data){
 $t=DIR.bin2hex(random_bytes(16)).'.tmp';
 if(file_put_contents($t,$data)!==strlen($data)||!rename($t,DIR.$name))fail('Opslaan mislukt.',500);
}
function getj($name,$fallback=[]){return is_file(DIR.$name)?json_decode(file_get_contents(DIR.$name),true,512,JSON_THROW_ON_ERROR):$fallback;}
function savej($name,$data){putfile($name,json_encode($data,JSON_THROW_ON_ERROR));}
function token(){return bin2hex(random_bytes(32));}
function digest($s){return hash('sha256',$s);}
function shortid(){return bin2hex(random_bytes(12));}
function validid($s){return is_string($s)&&preg_match('/^[a-f0-9]{24}$/D',$s);}
function label($s,$max=100){if(!is_string($s)||!trim($s)||strlen($s)>$max)fail('Controleer de naam of titel.');return trim($s);}
function hm($t){if(!is_string($t)||!preg_match('/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/D',$t))fail('Controleer de tijd.');return $t;}
function datefield($s){if(!$s)return '';if(!is_string($s)||strlen($s)!=10||date('Y-m-d',strtotime($s)?:0)!==$s)fail('Controleer de datum.');return $s;}
function google($url){
 if(!is_string($url)||strlen($url)>1400||!preg_match('~^https://calendar\.google\.com/calendar/ical/[a-zA-Z0-9_.%+@-]+/(?:private-[a-zA-Z0-9_-]+|public)/basic\.ics$~D',$url))fail('Plak het geheime iCal-adres uit Google Agenda.');
 $c=curl_init($url);$buf='';
 curl_setopt_array($c,[CURLOPT_TIMEOUT=>12,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_WRITEFUNCTION=>function($c,$chunk)use(&$buf){if(strlen($buf)+strlen($chunk)>8388608)return 0;$buf.=$chunk;return strlen($chunk);}]);
 if(!curl_exec($c)||curl_getinfo($c,CURLINFO_RESPONSE_CODE)!==200||!str_contains(substr($buf,0,100),'BEGIN:VCALENDAR'))return false;
 return $buf;
}
require __DIR__.'/ownlib.php';
require_once __DIR__.'/routes.php';
$receiver=defined('OWNTRACKS_RECEIVER');
$action=$receiver?'receive':($_GET['do']??'');
$post=$_SERVER['REQUEST_METHOD']==='POST';
if(!$post&&!in_array($action,['photo','state','calendar','view','signals','arrival','arrival-sound']))fail('POST vereist.',405);
if($post&&!$receiver&&($_SERVER['HTTP_X_KLOK']??'')!=='1')fail('Ongeldig verzoek.',403);
if(isset($_SERVER['HTTP_ORIGIN'])&&$_SERVER['HTTP_ORIGIN']!=='https://kooijklok.nl')fail('Verkeerde herkomst.',403);
if(($_SERVER['CONTENT_LENGTH']??0)>6000000)fail('Bestand te groot.',413);
$b=$receiver?[]:($_POST?:json_decode(file_get_contents('php://input'),true));
if(!is_array($b))$b=[];
if(!is_dir(DIR)&&!@mkdir(DIR,0700)&&!is_dir(DIR))fail('Privémap ontbreekt.',503);
$lock=fopen(DIR.'lock','c');
if(!$lock||!flock($lock,LOCK_EX))fail('Opslag niet beschikbaar.',503);
$a=getj('account.json');
$now=time();
require_once __DIR__.'/taxi-push.php';
if($receiver){
 if(empty($_SERVER['HTTPS'])||$_SERVER['HTTPS']==='off')fail('HTTPS vereist.',403);
 $link=$a['owntracks']??null;
 $user=$_SERVER['PHP_AUTH_USER']??'';$pass=$_SERVER['PHP_AUTH_PW']??'';
 if(!$user && preg_match('/^Basic (.+)$/i',$_SERVER['HTTP_AUTHORIZATION']??'',$match)){
  [$user,$pass]=array_pad(explode(':',(string)base64_decode($match[1],true),2),2,'');
 }
 if(!$link||!hash_equals($link['hash'],digest($pass))||$user!=='kooijklok'||(!$link['connected']&&$link['until']<=$now)){
  if($link)otRecord('auth',401);
  header('WWW-Authenticate: Basic realm="OwnTracks"');
  fail('Ongeldige koppeling.',401);
 }
 // The live clock receives only the current point. Ride history stays private.
 $packet=json_decode(file_get_contents('php://input'),true,32);
 if(!is_string($packet['_type']??null)||!trim($packet['_type'])){otRecord('invalid',400);fail('Geen OwnTracks-bericht.');}
 if($packet['_type']==='location'){
  if(!otValid($packet['lat']??null,$packet['lon']??null)){otRecord('coords',400);fail('Ongeldige positie.');}
  $notifyTaxi=true;
  otRecord('position',200,$packet);
  routeReceive($packet,$now);
 }else otRecord(in_array($packet['_type'],['status','transition','encrypted'],true)?$packet['_type']:'other',200);
 unset($packet);
 if(!$link['connected']){
  $a['owntracks']['connected']=true;
  unset($a['owntracks']['until']);
  savej('account.json',$a);
 }
 if(!empty($notifyTaxi)&&is_file(DIR.'phone.json')){
  try{phoneNotify($now,$a,$lock);}catch(Throwable $e){error_log('Kooijklok: taximelding mislukt');}
 }
 out([]);
}
if(!$a){
 if($action!=='init'||!hash_equals('9cf9e45d8ee3684597fea3238028dbc272803a265cf3409dfa250522bfc825a1',digest($b['key']??'')))fail('Nog niet ingericht.',503);
 $a=['user'=>'beheer','hash'=>password_hash($b['pass'],PASSWORD_DEFAULT),'agent'=>digest($b['agent']),'sessions'=>[]];
 savej('account.json',$a);out(['ok'=>true]);
}
$s=getj('state.json',['night'=>['on'=>false,'start'=>'22:00','end'=>'07:00'],'albums'=>[],'photos'=>[],'rules'=>[],'seconds'=>30,'message'=>'','agenda'=>'']);
if(!empty($s['messageUntil'])&&$s['messageUntil']<=$now){
 $s['message']='';$s['messageUntil']=0;
}
function cookieK($name,$val,$expires){setcookie('__Host-'.$name,$val,['expires'=>$expires,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Strict']);}
function rate($name,$limit){
 global $now;
 $file='rate-'.$name.'.json';
 $list=array_filter(getj($file),fn($ts)=>$ts>$now-600);
 if(count($list)>=$limit)fail('Te veel pogingen. Probeer het over 10 minuten opnieuw.',429);
 $list[]=$now;savej($file,array_values($list));
}
function login(){
 global $a,$now;
 $key=token();$end=$now+43200;
 $a['sessions']=array_slice(array_filter($a['sessions'],fn($v)=>$v>$now),-9,null,true);
 $a['sessions'][digest($key)]=$end;
 savej('account.json',$a);cookieK('beheer',$key,$end);out(['ok'=>true]);
}
$session=digest($_COOKIE['__Host-beheer']??'');
$admin=($a['sessions'][$session]??0)>$now;
$device=isset($a['device'])&&hash_equals($a['device'],digest($_COOKIE['__Host-klok']??''));
function storePhoto(array $b,array $s):never{
  $album=$b['album'];if(!isset($s['albums'][$album]))fail('Kies een album.');
  // Onder de bestaande exclusieve lock ook een verloren antwoord veilig opvangen.
  $uploadKey=$b['uploadKey']??'';
  if($uploadKey!==''){
   if(!is_string($uploadKey)||!preg_match('/^[a-f0-9]{32}$/D',$uploadKey))fail('Ongeldige uploadcode.');
   foreach($s['photos'] as $pid=>$photo){
    if($photo['album']===$album&&($photo['uploadKey']??null)===$uploadKey)out(['ok'=>true,'id'=>$pid]);
   }
  }
  $f=$_FILES['file']??null;if(!$f||$f['error']||$f['size']>1800000)fail('Foto te groot of niet ontvangen.');
  if(count($s['photos'])>=500)fail('Maximaal 500 foto’s.');
  $info=@getimagesize($f['tmp_name']);
  if(!$info||$info[2]!==IMAGETYPE_JPEG||max($info[0],$info[1])>2200)fail('Ongeldige foto.');
  $id=shortid();if(!move_uploaded_file($f['tmp_name'],DIR.$id.'.jpg'))fail('Upload mislukt.');
  $s['photos'][$id]=['album'=>$album,'name'=>label($b['name'],250),'uploadKey'=>$uploadKey];savej('state.json',$s);out(['ok'=>true,'id'=>$id]);
}
// Uploadsessies staan volledig los van beheersessies.
if($action==='login'){
 rate('login-'.substr(digest($_SERVER['REMOTE_ADDR']),0,20),12);
 $user=$b['user']??'';$pass=$b['pass']??'';
 if(!is_string($user)||!is_string($pass))fail('Ongeldige invoer.');
 if(isset($a['uploader'])&&$user===$a['uploader']['user']){
  if(!password_verify($pass,$a['uploader']['hash']))fail('Onjuiste gebruikersnaam of wachtwoord.',401);
  $key=token();$end=$now+43200;
  $sessions=array_filter($a['uploader']['sessions'],fn($v)=>$v>$now);
  $a['uploader']['sessions']=array_slice($sessions,-9,null,true);
  $a['uploader']['sessions'][digest($key)]=$end;
  savej('account.json',$a);cookieK('beheer',$key,$end);out(['ok'=>true]);
 }
 if(!password_verify($pass,$a['hash'])||$user!==$a['user'])fail('Onjuiste gebruikersnaam of wachtwoord.',401);
 login();
}
function servePhoto(array $s,$lock):never{
 $id=$_GET['id']??'';
 if(!validid($id)||!isset($s['photos'][$id]))fail('Foto ontbreekt.',404);
 $file=DIR.$id.'.jpg';$fp=fopen($file,'rb');flock($lock,LOCK_UN);
 header('Content-Type: image/jpeg');fpassthru($fp);exit;
}
if(($a['uploader']['sessions'][$session]??0)>$now){
 if($action==='state'){
  $photos=array_map(fn($p)=>['name'=>$p['name'],'album'=>$p['album']],$s['photos']);
  out(['uploadOnly'=>true,'albums'=>$s['albums'],'photos'=>$photos]);
 }
 if($action==='photo')servePhoto($s,$lock);
 if($action==='remove-photo'){
  $id=$b['id']??null;
  if(!validid($id)||!isset($s['photos'][$id])||$s['photos'][$id]['album']!==($b['album']??null))fail('Foto niet gevonden. Vernieuw het album.',404);
  unset($s['photos'][$id]);
  foreach($s['rules'] as $rid=>$rule){
   if(($rule['photo']??'')===$id)unset($s['rules'][$rid]);
  }
  savej('state.json',$s);
  if(is_file(DIR.$id.'.jpg')&&!@unlink(DIR.$id.'.jpg'))error_log('Kooijklok: verwijderd fotobestand kon niet worden opgeruimd.');
  out(['ok'=>true]);
 }
 if($action==='upload')storePhoto($b,$s);
 if($action==='logout'){
  unset($a['uploader']['sessions'][$session]);
  savej('account.json',$a);cookieK('beheer','',1);out(['ok'=>true]);
 }
 fail('Dit account mag alleen foto’s beheren.',403);
}
if($action==='uploader'){
 if(!$admin)fail('Alleen voor beheer.',403);
 $op=$b['op']??'';
 if($op==='disable'){
  unset($a['uploader']);savej('account.json',$a);out(['ok'=>true]);
 }
 if($op!==(isset($a['uploader'])?'reset':'create'))fail('Vernieuw de pagina.');
 $name=$a['uploader']['user']??($a['user']==='foto'?'upload':'foto');
 $password=bin2hex(random_bytes(12));
 $a['uploader']=['user'=>$name,'hash'=>password_hash($password,PASSWORD_DEFAULT),'sessions'=>[]];
 savej('account.json',$a);out(['user'=>$name,'password'=>$password]);
}
// Each viewer has an independent cookie. Keep the original cookie working.
function kijkDevices($now){
 $k=getj('kijk.json');
 if(isset($k['hash'])){
  $k['devices'][substr(digest($k['hash']),0,24)]=['name'=>'Eerste telefoon','hash'=>$k['hash'],'until'=>$k['until']];
  unset($k['hash'],$k['until']);
 }
 $k['devices']=array_filter($k['devices']??[],fn($d)=>$d['until']>$now);
 return $k;
}
function removeViewer($entry){
 $live=getj('live.json');
 if(!$live)return;
 if(($live['guest']??null)==='kijk-'.$entry['hash'])unset($live['guest'],$live['viewer'],$live['offer'],$live['answer']);
 foreach($live['phones']??[] as $id=>$item)if($item['owner']===$entry['hash'])unset($live['phones'][$id]);
 savej('live.json',$live);
}
$watchOnly=false;
if(str_starts_with($action,'kijk-')){
 $k=kijkDevices($now);
 $hash=digest($_COOKIE['__Host-kijk']??'');
 $known=array_search($hash,array_column($k['devices'],'hash'),true)!==false;
 if(in_array($action,['kijk-code','kijk-status','kijk-talk','kijk-revoke'],true)){
  if(!$admin)fail('Log in bij beheer.',403);
  if($action==='kijk-status'){
   $list=[];
   foreach($k['devices'] as $did=>$d)$list[]=['id'=>$did,'name'=>$d['name'],'until'=>$d['until'],'talk'=>!empty($d['talk'])];
   out(['paired'=>!!$list,'devices'=>$list,'pending'=>($k['pending']['until']??0)>$now]);
  }
  if($action==='kijk-talk'){
   $did=$b['device']??'';
   if(!is_string($did)||!isset($k['devices'][$did])||!is_bool($b['enabled']??null))fail('Kies een gekoppelde telefoon.',409);
   $k['devices'][$did]['talk']=$b['enabled'];
   savej('kijk.json',$k);removeViewer($k['devices'][$did]);out(['ok'=>true]);
  }
  if($action==='kijk-revoke'){
   $did=$b['device']??'';
   if($did==='pending')unset($k['pending']);
   elseif(validid($did)&&isset($k['devices'][$did])){
    removeViewer($k['devices'][$did]);unset($k['devices'][$did]);
   }else fail('Kies een telefoon. Vernieuw eerst Beheer.',409);
   savej('kijk.json',$k);out(['ok'=>true]);
  }
  $name=label($b['name']??('Telefoon '.(count($k['devices'])+1)),48);
  foreach($k['devices'] as $d)if(strcasecmp($name,$d['name'])===0)fail('Kies een andere naam.');
  $pin=(string)random_int(10000000,99999999);
  $k['pending']=['name'=>$name,'hash'=>digest($pin),'until'=>$now+600,'tries'=>0];
  savej('kijk.json',$k);out(['pin'=>$pin]);
 }
 if($action==='kijk-pair'){
  if(($k['pending']['until']??0)<=$now||$k['pending']['tries']>=6)fail('Vraag een nieuwe kijkcode.',403);
  if(!is_string($b['pin']??null)||!hash_equals($k['pending']['hash'],digest($b['pin']))){
   $k['pending']['tries']++;savej('kijk.json',$k);fail('Controleer de kijkcode.',403);
  }
  foreach($k['devices'] as $did=>$d)if($d['hash']===$hash){removeViewer($d);unset($k['devices'][$did]);}
  $key=token();$end=$now+365*86400;
  $k['devices'][shortid()]=['name'=>$k['pending']['name']??'Telefoon','hash'=>digest($key),'until'=>$end];
  unset($k['pending']);savej('kijk.json',$k);cookieK('kijk',$key,$end);out(['ok'=>true]);
 }
 if(!$known)fail('Koppel deze telefoon.',401);
 if($action==='kijk-check')out(['ok'=>true]);
 if($action!=='kijk-live'||!in_array($b['op']??'', ['signals','watch','leave','answer'],true))fail('Alleen kijken.',403);
 $session='kijk-'.$hash;$watchOnly=true;$admin=false;$device=false;
 $action=$b['op']==='signals'?'signals':'signal';
}
if(str_starts_with($action,'phone-'))phoneAction($action,$b,$now,$admin,$lock);

if($action==='agent'){
 if(!hash_equals($a['agent'],digest($b['key']??'')))fail('Geen toegang.',403);
 touch(DIR.'agent-seen');out($s['night']);
}
require_once __DIR__.'/dock.php';
if(str_starts_with($action,'dock-'))dockRequest($action,$a,$b,$s['night'],$now,$admin);
if(str_starts_with($action,'tablet-'))require __DIR__.'/tablet-api.php';
// The clock feed belongs only to the paired display. Admin sessions manage albums separately.
if($action==='view'&&!$device)fail('Alleen beschikbaar op de gekoppelde tablet.',401);
if(!$admin&&!$device&&!$watchOnly)fail('Log in om verder te gaan.',401);
if($action==='arrival'||$action==='arrival-sound'){
 if(!$device)fail('Alleen voor de gekoppelde klok.',403);
 require __DIR__.'/arrival.php';
 $d=getj('ot-log.json');
 $alert=arrivalState($now,$a,$d,isset($_GET['departure']));
 if(isset($d['map'])&&in_array($alert['mode'],['off','arrival'],true)){
  unset($d['map']);savej('ot-log.json',$d);
 }
 flock($lock,LOCK_UN);
 if($action==='arrival')out($alert);
 if(!in_array($alert['mode'],['arrival','departure'],true))fail('Geen actuele aankomst.',404);
 sendArrivalSound($alert['mode']==='departure');
}
if($action==='photo')servePhoto($s,$lock);
if($action==='calendar'){
 if($post&&!$admin)fail('Alleen voor beheer.',403);
 if($post)rate('calendar-refresh',30);
 if(!$s['agenda'])out(['ics'=>'']);
 $cache='agenda-'.digest($s['agenda']);
 $old=is_file(DIR.$cache)?filemtime(DIR.$cache):0;
 if(!$post&&$old>$now-300)out(['ics'=>file_get_contents(DIR.$cache),'synced'=>$old]);
 flock($lock,LOCK_UN);$ics=google($s['agenda']);
 flock($lock,LOCK_EX);
 if(getj('state.json')['agenda']!==$s['agenda'])out(['ics'=>'']);
 if(!$ics)fail('Google Agenda is nu niet bereikbaar.',502);
 putfile($cache,$ics);clearstatcache(true,DIR.$cache);out(['ics'=>$ics,'synced'=>filemtime(DIR.$cache)]);
}
if($action==='birthday'){
 if(!$admin||!$post)fail('Alleen voor beheer.',403);
 $days=getj('birthdays.json');
 if(($b['revision']??null)!==digest(json_encode($days)))fail('De lijst is gewijzigd. Vernieuw de pagina en probeer opnieuw.',409);
 $op=$b['op']??'';
 if(!in_array($op,['add','edit','remove'],true))fail('Onbekende actie.');
 if($op!=='add'){
  $old=$b['old']??null;
  $index=$b['index']??null;
  if(!is_string($old)||!is_string($index)||!preg_match('~^[0-9]+$~D',$index)||!isset($days[$old][$index]))fail('Verjaardag niet gevonden.');
  array_splice($days[$old],(int)$index,1);
  if(!$days[$old])unset($days[$old]);
 }
 if($op!=='remove'){
  $name=label($b['name']??null,120);
  if(!preg_match('/^[^[:cntrl:]]{1,40}$/uD',$name))fail('Gebruik maximaal 40 tekens voor de naam.');
  $key=$b['date']??null;
  if(!is_string($key)||!preg_match('/^(\d\d)-(\d\d)$/D',$key,$parts)||!checkdate((int)$parts[1],(int)$parts[2],2000))fail('Kies een geldige dag en maand.');
  if(in_array($name,$days[$key]??[],true))fail('Deze naam staat al op deze datum.');
  $days[$key][]=$name;
 }
 ksort($days);
 savej('birthdays.json',$days);
 out(['ok'=>true]);
}
if($action==='view'&&$device){
 $names=getj('birthdays.json')[date('m-d',$now)]??[];
 if($names)$s['birthday']=['names'=>$names,'until'=>strtotime('tomorrow',$now)];
}
if($action==='view'||$action==='state'){
 if($action==='state'&&!$admin)fail('Log in om verder te gaan.',401);
 if($action==='view')$s['agendaSync']=$s['agenda']?(@filemtime(DIR.'agenda-'.digest($s['agenda']))?:0):0;
 $s['agenda']=(bool)$s['agenda'];$s['paired']=isset($a['device']);$s['device']=$device;
 $s['agentSeen']=is_file(DIR.'agent-seen')?filemtime(DIR.'agent-seen'):0;
 if($action==='view'&&str_contains($_SERVER['HTTP_USER_AGENT']??'','KooijklokApp/'))$s['night']['on']=false;
 if($action==='state'){
  $s['birthdays']=getj('birthdays.json');
  $s['birthdayRevision']=digest(json_encode($s['birthdays']));
  $s['user']=$a['user'];$s['uploader']=$a['uploader']['user']??null;}
 out($s);
}
$sender=!$admin&&$device&&in_array($action,['signal','signals'],true);
if($sender){
 $session='tablet-'.$a['device'];
 if($action==='signal'&&!in_array($b['op']??'',['open','pulse','offer','close'],true))fail('Alleen zenden.',403);
}elseif(!$admin&&!$watchOnly)fail('Alleen voor beheer.',403);
switch($action){
 case 'rides':routeAdmin($b,$now,$a);
 case 'taxi-save':
  $config=taxiValidate($b);
  if(array_key_exists('dockLed',$b)&&!is_bool($b['dockLed']))fail('Ongeldige ledinstelling.');
  $d=getj('ot-log.json');
  $distance=$d['fix']['distance']??null;
  if(is_numeric($distance)){
   if($distance>=$config['metres']+20)unset($d['arrivalId']);
   if($distance<$config['metres'])$d['arrivalId']??=bin2hex(random_bytes(8));
   savej('ot-log.json',$d);
  }
  if($config!==taxiConfig())routeReset();
  savej('taxi.json',$config);
  if(isset($b['dockLed']))savej('dock.json',['enabled'=>$b['dockLed']]);
  out(['taxi'=>$config]);
 case 'own-find':
  $q=label($b['q']??'',180);
  flock($lock,LOCK_UN);
  out(['results'=>otLookup($q)]);
 case 'care-save':
  $care=[];
  if(empty($b['clear'])){
   $radius=$b['radius']??null;
   if(!is_int($radius)||$radius<30||$radius>5000||!otValid($b['lat']??null,$b['lon']??null))fail('Kies een adres en een straal van 30 tot 5000 meter.');
   $care=['label'=>label($b['label']??'',240),'lat'=>(float)$b['lat'],'lon'=>(float)$b['lon'],'radius'=>$radius];
  }
  $d=getj('ot-log.json');
  unset($d['inside'],$d['outside'],$d['left'],$d['map']);
  routeReset();savej('ot-log.json',$d);savej('care.json',$care);
  out(['care'=>$care]);
 case 'own-target':
  if(!empty($b['clear']))$target=[];
  else{
   $lat=$b['lat']??null;$lon=$b['lon']??null;
   if(!otValid($lat,$lon))fail('Controleer beide coördinaten.');
   $target=['label'=>label($b['label']??'Gps-punt',240),'lat'=>(float)$lat,'lon'=>(float)$lon];
  }
  $d=getj('ot-log.json');unset($d['fix'],$d['arrivalId'],$d['map'],$d['left']);savej('ot-log.json',$d);
  routeReset();savej('ot-target.json',$target);out(['ok'=>true]);
 case 'own-clear':
  routeReset();
  savej('ot-log.json',[]);out(['ok'=>true]);
 case 'own-status':
  $link=$a['owntracks']??null;
  if($link&&!$link['connected']&&$link['until']<=$now){
   unset($a['owntracks']);savej('account.json',$a);$link=null;
  }
  $phone=getj('phone.json');
  out(['phone'=>['linked'=>isset($phone['sub']),'result'=>$phone['result']??''],'rides'=>routeSummary($now),'care'=>getj('care.json'),'taxi'=>taxiConfig()+['dockLed'=>!empty(getj('dock.json')['enabled'])],'log'=>array_diff_key(getj('ot-log.json'),['map'=>true]),'target'=>getj('ot-target.json'),'now'=>$now,'status'=>!$link?'off':($link['connected']?'connected':'pending'),'until'=>$link['until']??0]);
 case 'own-start':
  if(isset($a['owntracks'])&&($a['owntracks']['connected']||$a['owntracks']['until']>$now))fail('Verbreek eerst de bestaande koppeling.',409);
  $secret=rtrim(strtr(base64_encode(random_bytes(18)),'+/','-_'),'=');
  savej('ot-log.json',[]);
  $a['owntracks']=['hash'=>digest($secret),'connected'=>false,'until'=>$now+900];
  savej('account.json',$a);
  out(['status'=>'pending','until'=>$now+900,'secret'=>$secret]);
 case 'own-stop':
  routeReset(true);
  unset($a['owntracks']);savej('account.json',$a);savej('ot-log.json',[]);out(['status'=>'off']);
 case 'logout':unset($a['sessions'][$session]);savej('account.json',$a);cookieK('beheer','',1);out();
 case 'password':
  if(!password_verify($b['old']??'',$a['hash']))fail('Huidig wachtwoord onjuist.');
  $user=label($b['user'],64);
  if($user===($a['uploader']['user']??null))fail('Deze naam is al in gebruik.');
  if(strlen($b['pass'])<14||strlen($b['pass'])>72)fail('Gebruik 14 tot 72 tekens.');
  $a['user']=$user;$a['hash']=password_hash($b['pass'],PASSWORD_DEFAULT);$a['sessions']=[];login();
 case 'pair':
  if(($b['confirm']??'')!=='replace-device')fail('Bevestig de koppeling.');
  unset($a['pending']);$key=token();$a['device']=digest($key);
  unset($a['pair'],$a['until'],$a['sessions'][$session]);
  savej('account.json',$a);
  cookieK('klok',$key,$now+31536000);cookieK('beheer','',1);out(['ok'=>true]);
 case 'unpair':unset($a['pending'],$a['device'],$a['pair'],$a['until']);savej('account.json',$a);out();
 case 'night':
  $start=hm($b['start']);$end=hm($b['end']);
  if($start===$end)fail('Kies twee verschillende tijden.');
  $s['night']=['on'=>!empty($b['on']),'start'=>$start,'end'=>$end];break;
 case 'message':
  $text=$b['message']??null;
  if(!is_string($text)||strlen($text)>800)fail('Ongeldig of te lang bericht.');
  $s['message']=trim($text);
  $duration=$b['duration']??'0';
  if($s['message']==='')$s['messageUntil']=0;
  elseif($duration==='keep'){
   if(empty($s['messageUntil'])||($b['previousUntil']??'')!==(string)$s['messageUntil'])fail('De eindtijd is verlopen of gewijzigd. Kies een nieuwe duur.');
  }else{
   $minutes=filter_var($duration,FILTER_VALIDATE_INT,['options'=>['min_range'=>0,'max_range'=>525600]]);
   if($minutes===false)fail('Kies een geldige duur van maximaal 365 dagen.');
   $s['messageUntil']=$minutes?$now+60*$minutes:0;
  }
  break;
 case 'agenda':
  $url=trim($b['url']);
  if($url){
   flock($lock,LOCK_UN);$ics=google($url);if(!$ics)fail('Google gaf geen geldige agenda terug. Controleer het adres.');
   flock($lock,LOCK_EX);$s=getj('state.json',$s);
   if((getj('account.json')['sessions'][$session]??0)<time())fail('Log opnieuw in.',401);
  }
  if($s['agenda'])@unlink(DIR.'agenda-'.digest($s['agenda']));
  if($url)putfile('agenda-'.digest($url),$ics);
  $s['agenda']=$url;break;
 case 'album':
  $id=shortid();$s['albums'][$id]=label($b['name']);break;
 case 'upload':storePhoto($b,$s);
 case 'rule':
  $id=$b['id']?:shortid();$album=$b['album'];$photo=$b['photo']??'';
  if(!validid($id)||!isset($s['albums'][$album])||($photo&&($s['photos'][$photo]['album']??'')!==$album))fail('Kies een album en foto.');
  $days=array_values(array_intersect(['1','2','3','4','5','6','7'],$b['days']??[]));if(!$days)fail('Kies minstens één dag.');
  $from=datefield($b['from']);$to=datefield($b['to']);if($from&&$to&&$to<$from)fail('Controleer de datums.');
  $start=hm($b['start']);$end=hm($b['end']);
  $s['rules'][$id]=compact('album','photo','days','from','to','start','end');break;
 case 'seconds':$s['seconds']=max(5,min(3600,(int)$b['seconds']));break;
 case 'delete':
  $id=$b['id'];if(!validid($id))fail('Ongeldige keuze.');
  unset($s['rules'][$id],$s['albums'][$id]);
  foreach($s['photos'] as $pid=>$p)if($pid===$id||$p['album']===$id){@unlink(DIR.$pid.'.jpg');unset($s['photos'][$pid]);}
  foreach($s['rules'] as $rid=>$r)if($r['album']===$id||$r['photo']===$id)unset($s['rules'][$rid]);break;
 case 'signals':case 'signal':
  $v=getj('live.json');
  if(($v['expires']??0)<=$now){$v=[];@unlink(DIR.'live.json');}
  $returnAudio=false;
  if($watchOnly){
   foreach($k['devices'] as $entry)if($entry['hash']===$hash)$returnAudio=!empty($entry['talk']);
  }
  if($watchOnly&&($b['op']??'')==='answer'&&(!is_string($b['viewer']??null)||!is_string($b['sdp']??null)||strlen($b['sdp'])>100000||((!$returnAudio||empty($v['phones'][$b['viewer']??'']['talk']))&&preg_match('/^a=send(only|recv)/mi',$b['sdp']))))fail('Alleen ontvangen.',403);
  if(isset($v['phones'])){
   $owners=array_column(kijkDevices($now)['devices'],'hash');
   $mine=null;
   foreach($v['phones'] as $vid=>$item){
    if($sender&&$session===$v['host']&&($b['op']??'')==='pulse'&&!empty($item['listen'])&&is_array($b['hearing']??null)&&in_array($vid,$b['hearing'],true)){
     $item['seen']=$now;$v['phones'][$vid]['seen']=$now;
    }
    if($item['seen']<$now-24||!in_array($item['owner'],$owners,true)){unset($v['phones'][$vid]);continue;}
    if($watchOnly&&$item['owner']===$hash)$mine=$vid;
   }
   if($watchOnly){
    $info=array_intersect_key($v,array_flip(['id','limit','audioOnly']));
    if($action==='signals'){
     if(!$mine)out($info);
     if($v['phones'][$mine]['seen']<$now-5){$v['phones'][$mine]['seen']=$now;savej('live.json',$v);}
     out($info+['viewer'=>$mine,'talk'=>!empty($v['phones'][$mine]['talk'])&&$returnAudio,'offer'=>$v['phones'][$mine]['offer']??null]);
    }
    if(($b['id']??null)!==$v['id'])fail('Sessie afgelopen.',409);
    if($b['op']==='watch'){
     if($mine)unset($v['phones'][$mine]);
     if(count($v['phones'])>=4)fail('Er kijken al vier telefoons mee. Probeer het later opnieuw.',429);
     $listen=($b['listen']??false)===true;
     $mine=shortid();$v['phones'][$mine]=['owner'=>$hash,'seen'=>$now,'listen'=>$listen,'talk'=>$listen&&$returnAudio];
    }elseif(!$mine||$mine!==($b['viewer']??null))fail('Sessie vervangen.',409);
    elseif($b['op']==='leave')unset($v['phones'][$mine]);
    elseif($b['op']==='answer')$v['phones'][$mine]['answer']=$b['sdp'];
    savej('live.json',$v);out(['viewer'=>$mine]);
   }
   if($sender&&($b['op']??'')==='offer'&&isset($b['phone'])){
    $vid=$b['phone'];
    if($session!==$v['host']||($b['id']??null)!==$v['id']||!validid($vid)||!isset($v['phones'][$vid]))fail('Kijker vertrokken.',409);
    if(!is_string($b['sdp']??null)||strlen($b['sdp'])>100000)fail('Ongeldig aanbod.');
    $v['phones'][$vid]['offer']=$b['sdp'];savej('live.json',$v);out(['ok'=>true]);
   }
  }
  if($watchOnly&&$action==='signals'&&($v['guest']??null)!==$session)out(array_intersect_key($v,array_flip(['id','limit','audioOnly'])));
  if($action==='signals'){
   if($sender&&($v['host']??'')!==$session)fail('Geen eigen sessie.',403);
   if($sender&&isset($v['phones']))$v['phones']=array_map(fn($p)=>['answer'=>$p['answer']??null,'listen'=>!empty($p['listen']),'talk'=>!empty($p['talk'])],$v['phones']);
   else unset($v['phones']);
   unset($v['host'],$v['guest']);out($v);
  }
  $op=$b['op'];$id=$b['id']??'';
  if($op==='open'){
   $minutes=$b['minutes']??0;
   $videoMinutes=$b['videoMinutes']??480;
   if($videoMinutes!==480&&(!in_array($videoMinutes,[1440,2880],true)||!$sender||$minutes!==0))fail('Ongeldige videoduur.',403);
   if(!in_array($minutes,[0,5,30,60,120,240,480,1440],true)||($minutes&&!$sender))fail('Ongeldige sessie.',403);
   $v=['host'=>$session,'id'=>shortid(),'expires'=>$now+40,'limit'=>$now+($minutes?:$videoMinutes)*60,'audioOnly'=>$minutes>0];
   if($sender&&($b['multi']??false)===true)$v['phones']=[];
  }
  elseif(!$v||$id!==$v['id'])fail('Sessie afgelopen.',409);
  elseif(in_array($op,['close','pulse','offer'],true)&&$v['host']!==$session)fail('Alleen de zender kan dit wijzigen.',403);
  elseif($op==='answer'&&($v['guest']??null)!==$session)fail('Geen kijker.',403);
  elseif($op==='close'){$v=[];}
  elseif($op==='pulse'){$v['expires']=min($v['limit'],$now+40);}
  elseif($op==='leave'){
   if(($v['guest']??null)!==$session||!isset($v['viewer'])||$v['viewer']!==($b['viewer']??''))fail('Geen actieve verbinding.',403);
   unset($v['guest'],$v['viewer'],$v['offer'],$v['answer']);
  }
  elseif($op==='watch'||$op==='rejoin'){
   if($watchOnly&&isset($v['guest'])&&$v['guest']!==$session)fail('Deze oudere sessie heeft al een kijker. Start de babyfoon opnieuw op de tablet.',429);
   if($op==='rejoin'&&(empty($v['audioOnly'])||($v['guest']??null)!==$session||!isset($v['viewer'])||$v['viewer']!==($b['viewer']??'')))fail('Verbinding beëindigd.',409);
   $v['guest']=$session;$v['viewer']=shortid();unset($v['offer'],$v['answer']);}
  elseif(in_array($op,['offer','answer'],true)&&isset($v['viewer'])&&$b['viewer']===$v['viewer']){
   if(strlen($b['sdp'])>100000)fail('Te veel gegevens.');
   $v[$op]=$b['sdp'];
  }else fail('Verbinding vervangen.',409);
  savej('live.json',$v);unset($v['host'],$v['guest'],$v['phones']);out($v);
 default:fail('Onbekende actie.',404);
}
savej('state.json',$s);out(['ok'=>true,'id'=>$id??null]);
