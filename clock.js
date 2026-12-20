import {photo,events,eventLabel} from './display.js'
const el=x=>document.querySelector(x)
let s,agenda=[],nextRead=0,shown='',fallback='',lastOK=0,loading=false
function render(){
 const d=new Date(),t=d.toTimeString().slice(0,5),n=s?.night
 const dark=n?.on&&(n.start>n.end?t>=n.start||t<n.end:t>=n.start&&t<n.end)
 document.body.classList.toggle('dark',Boolean(dark))
 const e=agenda.find(x=>Math.max(+x.until,+x.at+60000)>d&&x.at.toDateString()===d.toDateString())
 const items=[s?.message||fallback,e&&eventLabel(e)].filter(Boolean)
 const h=el('header')
 h.textContent=items[Math.floor(Date.now()/12000)%items.length]||''
 h.hidden=!h.textContent
 const id=s?photo(s,d):''
 if(shown!==id){
  shown=id
  const p=el('#picture');p.hidden=true
  if(id){
   p.onload=()=>{if(shown===id)p.hidden=false}
   p.onerror=()=>{p.hidden=true;shown=''}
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
   try{const r=await fetch(url,{cache:'no-store',signal:ctrl.signal});if(!r.ok){if(r.status===401)reset();throw Error()}return await r.json()}finally{clearTimeout(timer)}
  }
  fallback=(await req('/bericht.json')).bericht.trim()
  s=await req('/api.php?do=view');lastOK=Date.now()
  if(!s.agenda){agenda=[];nextRead=0}
  else if(Date.now()>nextRead){agenda=await events((await req('/api.php?do=calendar')).ics);nextRead=Date.now()+300000}
 }catch{if(Date.now()-lastOK>180000)reset()}
 finally{loading=false;render()}
}
let taps=[]
el('#day').onclick=()=>{
 if(s)return
 taps=taps.filter(t=>Date.now()-t<4000);taps.push(Date.now())
 if(taps.length>=5){el('dialog').showModal();el('#pair').focus();taps=[]}
}
el('#link').onsubmit=async ev=>{
 ev.preventDefault()
 try{
  const r=await fetch('/api.php?do=pair',{method:'POST',headers:{'X-Klok':'1','Content-Type':'application/json'},body:JSON.stringify({code:el('#pair').value})})
  if(!r.ok)throw Error()
  el('dialog').close();el('#pair').value='';poll()
 }catch{el('#error').textContent='Controleer de code of maak een nieuwe aan.'}
}
el('#cancel').onclick=()=>el('dialog').close()
poll();setInterval(poll,30000);setInterval(render,1000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})
