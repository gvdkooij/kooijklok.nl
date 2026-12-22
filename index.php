<?php
declare(strict_types=1);
header('Cache-Control: private, no-store, max-age=0');
header('Vary: Cookie');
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
header('Content-Type: text/html; charset=utf-8');
?><!doctype html>
<html lang="nl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kooijklok</title>
<style>
*{box-sizing:border-box}
body{margin:0;height:100vh;height:100dvh;background:#050618;color:#f6fbff;font:600 6vw/1.16 "Trebuchet MS",system-ui,sans-serif;display:flex;flex-direction:column;text-align:center}
header{background:linear-gradient(#247bff,#1645de);padding:2vh 3vw;font-size:min(4.6vw,9vh);font-weight:500;overflow-wrap:anywhere;max-height:30vh;overflow:auto}
main{flex:1;min-height:0;display:grid;grid-template-columns:42% 58%;grid-template-rows:100%;align-items:center;padding:0 2vw}
svg{width:100%;height:100%;fill:currentColor;font-size:17px}
path{stroke:currentColor;stroke-linecap:round}
section{display:grid;justify-items:center;gap:4vh}
#day{font-size:min(8vw,16vh)}
#period{font-size:min(6.6vw,13vh)}
#date{font-size:min(5.8vw,12vh)}
section div{white-space:nowrap}
@media(max-aspect-ratio:1/1){
main{grid-template-columns:100%;grid-template-rows:54% 46%;padding:2vh 3vw}
section{gap:2vh}
#day{font-size:12vw}#period{font-size:9vw}#date{font-size:8vw}
}
body.dark{background:black}body.dark>*{visibility:hidden}
section{position:relative}section div{max-width:100%}
main{position:relative}
#picture{position:fixed;inset:0;z-index:2;width:100%;height:100%;object-fit:cover;object-position:center;background:#050618;pointer-events:none}
#picture:not([hidden]){animation:show 16s infinite}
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
<g text-anchor="middle" id="numbers"></g>
<path id="hour" d="M0 0V-50" stroke-width="5"/>
<path id="minute" d="M0 0V-73" stroke-width="4"/>
<circle r="3.3"/>
</svg>
<section><div id="day"></div><div id="period"></div><div id="date"></div></section>
<img id="picture" alt="" hidden>
</main>
<aside id="arrival" hidden><div id="tripMap" hidden></div><span id="arrivalTitle"></span><strong id="arrivalValue"></strong><small id="soundHint" hidden>Geluid niet beschikbaar</small></aside>
<audio id="arrivalSound" preload="none"></audio>
<script type="module" src="/arrival.js?v=2"></script>

<script>
const $=s=>document.querySelector(s)
for(let i=1;i<=12;i++){
  const angle=i*Math.PI/6
  const n=document.createElementNS('http://www.w3.org/2000/svg','text')
  n.setAttribute('x',93*Math.sin(angle))
  n.setAttribute('y',6-93*Math.cos(angle))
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
  $('#minute').setAttribute('transform','rotate('+6*m+')')
  $('svg').setAttribute('aria-label',now.toTimeString().slice(0,5))
  const day=now.toLocaleDateString('nl-NL',{weekday:'long'})
  $('#day').textContent=day[0].toUpperCase()+day.slice(1)
  $('#period').textContent=['Nacht','Ochtend','Middag','Avond'][Math.floor(h/6)]
  $('#date').textContent=now.toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'})
  fit()
  clearTimeout(tick.timer)
  tick.timer=setTimeout(tick,60000-Date.now()%60000+20)
}
tick()
document.addEventListener('visibilitychange',tick)
</script>
<script type="module" src="/clock.js?v=private2"></script>
</html>
