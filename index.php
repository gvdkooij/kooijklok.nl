<?php
declare(strict_types=1);
header('Cache-Control: private, no-store, max-age=0');
header('Vary: Cookie');
header('X-Kooijklok-Display: weather-1');
header('X-Robots-Tag: noindex, nofollow');
header("Content-Security-Policy: frame-ancestors 'none'; base-uri 'none'");
header('Referrer-Policy: no-referrer');
$cookie = $_COOKIE['__Host-klok'] ?? '';
$account = __DIR__.'/klok-prive/account.json';
$valid = false;
if (is_string($cookie) && preg_match('/^[0-9a-f]{64}$/D', $cookie) && is_file($account)) {
    $record = json_decode((string)@file_get_contents($account), true);
    $valid = isset($record['device']) && hash_equals($record['device'], hash('sha256', $cookie));
}
if (!$valid) {
    http_response_code(403);
    exit;
}
if (isset($_GET['weather'])) {
    header('Content-Type: application/json; charset=utf-8');
    $tablet = json_decode((string)@file_get_contents(__DIR__.'/klok-prive/tablet.json'), true);
    $info = $tablet['stats']['info'] ?? [];
    $fix = $info['fix'] ?? [];
    if (!in_array($info['access'] ?? '', ['fine','coarse'], true)
        || !is_numeric($fix['lat'] ?? null) || !is_numeric($fix['lon'] ?? null)
        || abs($fix['lat']) > 90 || abs($fix['lon']) > 180) {
        echo 'null';
        exit;
    }
    echo json_encode([round((float)$fix['lat'], 2), round((float)$fix['lon'], 2)]);
    exit;
}
header('Content-Type: text/html; charset=utf-8');
?><!doctype html>
<html lang="nl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kooijklok</title>
<style>
*{box-sizing:border-box}
body{margin:0;height:100vh;height:100dvh;background:#030307;color:#c5ddff;font:bold 6vw/1.12 Arial,sans-serif;display:flex;flex-direction:column;text-align:center}
header{background:#d83b35;color:#fff;padding:2vh 3vw;font-size:min(4.6vw,9vh);font-weight:500;overflow-wrap:anywhere;max-height:30vh;overflow:auto}
main{flex:1;min-height:0;display:grid;grid-template-columns:59% 41%;grid-template-rows:100%;align-items:center;padding:1vh 1vw}
svg{width:100%;height:100%;fill:currentColor;font-size:14px}
path{stroke:currentColor;stroke-linecap:round}
section{display:grid;grid-template-columns:100%;justify-items:center;gap:min(5vh,3vw);padding-bottom:5vh}
#weather{position:absolute;bottom:2vh;right:3vw;font:600 min(2.45vw,4vh) Arial,sans-serif;white-space:nowrap}
#symbol{font-size:1.55em;vertical-align:middle;margin-left:.45em}
header:not([hidden])+main section{gap:2vh}#weather{font-size:4vw}
header:not([hidden])+main section div{max-height:14vh;font-size:min(7vw,12vh)}
#day{font-size:min(8vw,14vh)}
#period{font-size:min(6.6vw,13vh)}
#date{font-size:min(5vw,10vh)}
section div{white-space:nowrap}
@media(max-aspect-ratio:1/1){
main{grid-template-columns:100%;grid-template-rows:54% 46%;padding:2vh 3vw}
section{gap:2vh}
#day{font-size:12vw}#period{font-size:9vw}#date{font-size:8vw}
}
body.dark{background:black}body.dark>*{visibility:hidden}
section{position:relative}section div{max-width:100%}
main{position:relative}
#slide{position:fixed;inset:0;z-index:2;overflow:hidden;background:#050618;pointer-events:none}
#slide:not([hidden]){animation:show 16s infinite}
#picture{display:block;width:100%;height:100%;object-fit:cover;--zoom:1.07;--pan:1.8%;--lift:-1%}
#picture.portrait{object-fit:contain;--zoom:1.03;--pan:1.3%;--lift:0%}
/* Keep the zoom still during the clock interval. Alternate direction on each return. */
@media(prefers-reduced-motion:no-preference){
 #slide:not([hidden]) #picture{animation:kenBurns 32s ease-in-out infinite}
 #slide:not([hidden]) #picture.out{animation-delay:-16s}
}
@keyframes kenBurns{
 0%,80%,100%{transform:translate(0,0) scale(1)}
 30%,50%{transform:translate(var(--pan),var(--lift)) scale(var(--zoom))}
}
@keyframes show{0%,55%{opacity:1}60%,95%{opacity:0}100%{opacity:1}}

#arrival:not([hidden]){position:fixed;inset:auto 0 0;z-index:5;display:flex;align-items:center;justify-content:center;gap:3vw;padding:1.6vh 2vw;background:#073f62;color:white;font-size:min(5.5vw,9vh);font-variant-numeric:tabular-nums}
#arrivalValue{font-weight:750}
#arrival.near:not([hidden]){inset:0;flex-direction:column;background:#960f1d;animation:taxiPulse 3s ease-in-out infinite;font-size:min(8vw,13vh)}
.near #arrivalValue{font-size:min(24vw,42vh);line-height:1;letter-spacing:-.04em}
#soundHint{font-size:min(4vw,6vh)}
@keyframes taxiPulse{0%,100%{background:#84111e}50%{background:#df1520}}
@media(prefers-reduced-motion:reduce){#arrival.near:not([hidden]){animation:none}}

#arrival.trip:not([hidden]){inset:0;display:grid;grid-template-columns:55% 45%;grid-template-rows:1fr 1fr;gap:0;padding:0;text-align:center}
.trip #arrivalTitle{align-self:end;font-size:min(4vw,7vh);padding:2vw}
.trip #arrivalValue{align-self:start;font-size:min(11vw,19vh);letter-spacing:-.05em;white-space:nowrap}
.trip #soundHint{position:absolute;bottom:2vh;right:2vw}
#tripMap{position:relative;grid-area:1/1/3/2;height:100%;overflow:hidden;background:#dbe4e8;color:#234}
#tripMap img{position:absolute;width:256px;height:256px;max-width:none}
#tripMap small{position:absolute;bottom:0;left:0;padding:4px;background:white;font-size:14px}
#tripMap:after{content:'';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:3vw;height:3vw;background:#0060df;border:5px solid white;box-shadow:0 2px 9px #345;border-radius:50%}
</style>
<header hidden aria-live="polite"></header>
<main>
<svg viewBox="-110 -110 220 220" role="img">
<g id="ticks"></g>
<text text-anchor="middle" y="-32" font-size="6">Kooijklok</text>
<g text-anchor="middle" id="numbers"></g>
<path id="hour" d="M0 0V-64" stroke-width="3.7"/>
<path id="minute" d="M0 0V-90" stroke-width="2.6"/>
<path id="second" d="M0 0V-97" stroke-width="1"/>
<circle r="3.3"/>
</svg>
<section><div id="day"></div><div id="period"></div><div id="date"></div></section>
<div id="weather" hidden><span id="forecast"></span><span id="symbol" aria-hidden="true"></span></div>
<div id="slide" hidden><img id="picture" alt=""></div>
</main>
<aside id="arrival" hidden><div id="tripMap" hidden></div><span id="arrivalTitle"></span><strong id="arrivalValue"></strong><small id="soundHint" hidden>Geluid niet beschikbaar</small></aside>
<audio id="arrivalSound" preload="none"></audio>
<script type="module" src="/arrival.js?v=2"></script>

<script>
const $=s=>document.querySelector(s)
for(let i=0;i<60;i++){
  const mark=document.createElementNS('http://www.w3.org/2000/svg','path')
  mark.setAttribute('d',i%5?'M0 -107V-104':'M0 -107V-103')
  mark.setAttribute('stroke-width',i%5?'1.2':'3.3')
  mark.setAttribute('transform','rotate('+i*6+')')
  $('#ticks').append(mark)
}
for(let i=1;i<=12;i++){
  const angle=i*Math.PI/6
  const n=document.createElementNS('http://www.w3.org/2000/svg','text')
  n.setAttribute('x',90*Math.sin(angle))
  n.setAttribute('y',5-90*Math.cos(angle))
  n.textContent=i
  $('#numbers').append(n)
}
function fit(){
  for(const el of document.querySelectorAll('section div')){
    el.style.fontSize=''
    const ratio=$('section').clientWidth/el.scrollWidth
    if(ratio<1) el.style.fontSize=parseFloat(getComputedStyle(el).fontSize)*ratio*.98+'px'
  }
}
function tick(){
  const now=new Date(), h=now.getHours(), m=now.getMinutes()
  $('#hour').setAttribute('transform','rotate('+(30*(h%12)+m/2)+')')
  const seconds=now.getSeconds()
  $('#second').setAttribute('transform','rotate('+seconds*6+')')
  $('#minute').setAttribute('transform','rotate('+(6*m+seconds/10)+')')
  clearTimeout(tick.timer)
  tick.timer=setTimeout(tick,1000-Date.now()%1000+10)
  const key=now.toDateString()+h+':'+m
  if(tick.last===key)return
  tick.last=key
  $('svg').setAttribute('aria-label',now.toTimeString().slice(0,5))
  const day=now.toLocaleDateString('nl-NL',{weekday:'long'})
  $('#day').textContent=day
  $('#period').textContent=['nacht','ochtend','middag','avond'][Math.floor(h/6)]
  $('#date').textContent=now.toLocaleDateString('nl-NL',{day:'numeric',month:'long'})
  fit()

}
tick()
window.addEventListener('resize',fit)
document.addEventListener('visibilitychange',tick)
function conditions(code,day){
  if(code===0)return day?['zonnig','☀︎']:['helder','☾']
  if(code===1)return ['licht bewolkt',day?'⛅︎':'☁︎']
  if(code===2)return ['half bewolkt',day?'⛅︎':'☁︎']
  if(code===3)return ['bewolkt','☁︎']
  if(code===45||code===48)return ['mist','≋']
  if(code>=95)return ['onweer','ϟ']
  if(code===56||code===57||code===66||code===67)return ['ijzel','❄︎']
  if(code>=71&&code<=77||code===85||code===86)return ['sneeuw','❄︎']
  if(code>=51&&code<=55)return ['motregen','☂︎']
  return ['regen','☂︎']
}
async function weather(){
  if(weather.busy)return
  weather.busy=true
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),12000)
  try{
    const pos=await fetch('/?weather=1',{cache:'no-store',signal:controller.signal})
    if(!pos.ok)throw Error()
    const location=await pos.json()
    if(!location){
      $('#weather').hidden=true
      weather.updated=0
      return
    }
    const [lat,lon]=location
    if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error()
    if(weather.sent && Date.now()-weather.sent<900000)return
    weather.sent=Date.now()
    const response=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=temperature_2m,weather_code,is_day',{signal:controller.signal,credentials:'omit'})
    if(!response.ok)throw Error()
    const {current}=await response.json()
    if(!Number.isFinite(current.temperature_2m)||!Number.isInteger(current.weather_code))throw Error()
    const [label,icon]=conditions(current.weather_code,current.is_day)
    $('#forecast').textContent=Math.round(current.temperature_2m)+' °C  '+label
    $('#symbol').textContent=icon
    $('#weather').hidden=false
    weather.updated=Date.now()
  }catch{
    if(!weather.updated||Date.now()-weather.updated>3600000)$('#weather').hidden=true
  }finally{weather.busy=false;clearTimeout(timer)}
}
weather()
setInterval(()=>{if(!weather.sent||Date.now()-weather.sent>=900000)weather()},60000)
window.addEventListener('online',weather)


</script>
<script type="module" src="/clock.js?v=motion1"></script>
</html>
