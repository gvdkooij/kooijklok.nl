import {photo,events,eventLabel} from './display.js'
const el=x=>document.querySelector(x)
let s,agenda=[],synced=0,nextRead=0,shown='',lastOK=0,loading=false
let zoomOut=false
function birthdayLabel(names){
 if(!names?.length)return ''
 if(names.length===1)return '🎂 '+names[0]+' is vandaag jarig!'
 return '🎂 '+names.slice(0,-1).join(', ')+' en '+names[names.length-1]+' zijn vandaag jarig!'
}
function render(){
 const d=new Date(),t=d.toTimeString().slice(0,5),n=s?.night
 const dark=n?.on&&(n.start>n.end?t>=n.start||t<n.end:t>=n.start&&t<n.end)
 document.body.classList.toggle('dark',Boolean(dark))
 const e=agenda.find(x=>Math.max(+x.until,+x.at+60000)>d&&x.at.toDateString()===d.toDateString())
 const message=s?.messageUntil&&+d>=s.messageUntil*1000?'':s?.message
 const birthday=s?.birthday
 const greeting=birthday&&+d<birthday.until*1000?birthdayLabel(birthday.names):''
 const items=[message,e&&eventLabel(e),greeting].filter(Boolean)
 const h=el('header')
 h.textContent=items[Math.floor(Date.now()/12000)%items.length]||''
 h.hidden=!h.textContent
 const id=s?photo(s,d):''
 if(shown!==id){
  shown=id
  const p=el('#picture'),slide=el('#slide');slide.hidden=true
  if(id){
   p.onload=()=>{
    if(shown!==id)return
    const portrait=p.naturalHeight>p.naturalWidth
    p.classList.toggle('portrait',portrait)
    p.classList.toggle('out',zoomOut)
    zoomOut=!zoomOut
    slide.hidden=false
   }
   p.onerror=()=>{slide.hidden=true;shown=''}
   p.src='/api.php?do=photo&id='+id
  }else p.removeAttribute('src')
 }
}
function reset(){s=null;agenda=[];nextRead=0;render()}
async function poll(){
 if(loading)return
 loading=true
 try{
  const req=async url=>{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),16000)
   try{const r=await fetch(url,{cache:'no-store',signal:ctrl.signal});if(!r.ok){if(r.status===401||r.status===403){reset();document.documentElement.hidden=true;location.replace('/')}throw Error()}return await r.json()}finally{clearTimeout(timer)}
  }
  s=await req('/api.php?do=view');lastOK=Date.now()
  if(!s.agenda){agenda=[];nextRead=0}
  else if(s.agendaSync!==synced||Date.now()>nextRead){
   const data=await req('/api.php?do=calendar')
   agenda=await events(data.ics);synced=data.synced||0;nextRead=Date.now()+300000
  }
 }catch{if(Date.now()-lastOK>180000)reset()}
 finally{loading=false;render()}
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
poll();setInterval(poll,30000);setInterval(render,1000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})
