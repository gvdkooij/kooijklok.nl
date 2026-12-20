const banner=document.getElementById('arrival')
const value=document.getElementById('arrivalValue')
const title=document.getElementById('arrivalTitle')
const audio=document.getElementById('arrivalSound')
const key='kooijklok-arrival-played'
let last='',timer,expiry,active='',loading=false
try{last=localStorage.getItem(key)||''}catch{}
function clear(){
 banner.hidden=true
 active=''
 audio.pause()
}
async function show(data,elapsed){
 clearTimeout(expiry)
 const left=data.ttl*1000-elapsed
 if(!data.label||!(left>0)||data.mode==='off'){clear();return}
 expiry=setTimeout(clear,left)
 const alerting=data.mode==='arrival'
 title.textContent=alerting?'Taxi dichtbij':'Afstand taxi'
 value.textContent=data.label
 banner.classList.toggle('near',alerting)
 banner.hidden=false
 active=data.event||''
 if(!alerting){audio.pause();return}
 if(data.sound&&active&&last!==active){
  const event=active
  audio.src=data.sound
  try{
   await audio.play()
   last=event
   try{localStorage.setItem(key,event)}catch{}
  }catch{
   if(event===active)document.getElementById('soundHint').hidden=false
  }
 }
}
async function check(){
 if(loading)return
 loading=true
 clearTimeout(timer)
 let delay=3000
 const c=new AbortController(),timeout=setTimeout(()=>c.abort(),6500)
 const started=Date.now()
 try{
  const r=await fetch('/api.php?do=arrival',{cache:'no-store',signal:c.signal})
  if(!r.ok){clear();return}
  const data=await r.json()
  delay=Math.max(500,data.next*1000-(Date.now()-started))
  await show(data,Date.now()-started)
 }catch{clear()}
 finally{clearTimeout(timeout);loading=false;timer=setTimeout(check,delay)}
}
audio.addEventListener('playing',()=>document.getElementById('soundHint').hidden=true)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
check()
