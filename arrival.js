const banner=document.getElementById('arrival')
const value=document.getElementById('arrivalValue')
const title=document.getElementById('arrivalTitle')
const audio=document.getElementById('arrivalSound')
const key='kooijklok-arrival-played'
let last='',timer,expiry,active='',loading=false
try{last=localStorage.getItem(key)||''}catch{}
const map=document.getElementById('tripMap')
const tiles=new Map()
function plot(point){
 banner.classList.toggle('trip',!!point)
 map.hidden=!point
 if(!point){tiles.clear();map.replaceChildren();return}
 const [x,y]=point, w=map.clientWidth/2,h=map.clientHeight/2
 const used=new Set()
 for(let i=Math.floor(x-w/256);i<=x+w/256;i++){
  for(let j=Math.floor(y-h/256);j<=y+h/256;j++){
   const id=i+'/'+j
   used.add(id)
   let img=tiles.get(id)
   if(!img){
    img=new Image()
    img.alt=''
    img.referrerPolicy='no-referrer'
    img.onerror=()=>{tiles.delete(id);img.remove();if(map.lastElementChild)map.lastElementChild.textContent='Kaart deels niet beschikbaar · © Kadaster / PDOK'}
    img.src='https://service.pdok.nl/kadaster/brt-achtergrondkaart/wmts/v2_0/standaard/EPSG:3857/13/'+id+'.png'
    map.prepend(img);tiles.set(id,img)
   }
   img.style.left=Math.round(w+(i-x)*256)+'px'
   img.style.top=Math.round(h+(j-y)*256)+'px'
  }
 }
 for(const [id,img] of tiles)if(!used.has(id)){img.remove();tiles.delete(id)}
 if(!map.querySelector('small'))map.append(document.createElement('small'))
 map.lastElementChild.textContent='© Kadaster / PDOK'
}
function clear(){
 plot(null)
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
 const leaving=data.mode==='departure'
 title.textContent=leaving?'Vertrokken van de dagopvang':alerting?'Taxi dichtbij':'Afstand taxi'
 value.textContent=data.label; value.style.fontSize=data.map?'min('+Math.min(11,69/data.label.length)+'vw,19vh)':alerting?'min('+Math.min(24,145/data.label.length)+'vw,42vh)':''
 banner.classList.toggle('near',alerting)
 banner.hidden=false
 plot(data.map)
 if(data.map&&!leaving)title.textContent='Afstand tot huis'
 active=data.event||''
 if(!alerting&&!leaving){audio.pause();return}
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
  const r=await fetch('/api.php?do=arrival&departure=1',{cache:'no-store',signal:c.signal})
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
