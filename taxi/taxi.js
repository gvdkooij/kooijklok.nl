const el=id=>document.getElementById(id)
const status=el('status'),button=el('link'),stop=el('stop'),pair=el('pair')
let sub,reg,key
async function api(action,data={}){
 const r=await fetch('/api.php?do=phone-'+action,{method:'POST',credentials:'omit',cache:'no-store',headers:{'X-Klok':'1','Content-Type':'application/json'},body:JSON.stringify(data)})
 const answer=await r.json()
 if(!r.ok)throw Error(answer.error||'Probeer het opnieuw.')
 return answer
}
function show(linked){
 pair.hidden=linked;stop.hidden=!linked
 status.textContent=linked?'Meldingen staan aan. Je mag de app sluiten.':''
}
async function init(){
 if(!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches)return
 el('install').hidden=true
 if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window)){
  status.textContent='Deze iPhone ondersteunt nog geen webmeldingen. Controleer de iOS-versie.';return
 }
 status.textContent='Verbinding controleren…'
 await navigator.serviceWorker.register('./sw.js')
 reg=await navigator.serviceWorker.ready
 sub=await reg.pushManager.getSubscription()
 const data=await api('key')
 if(!data.key)throw Error('Geen sleutel')
 key=Uint8Array.from(atob(data.key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
 show(sub&&(await api('check',{sub})).linked)
}
button.onclick=async()=>{
 const pin=el('pin').value.trim()
 if(!/^\d{8}$/.test(pin)){status.textContent='Vul de acht cijfers in.';return}
 button.disabled=true
 try{
  const permission=await Notification.requestPermission()
  if(permission!=='granted'){status.textContent='Sta meldingen voor Taxibel toe in Instellingen → Meldingen.';return}
  sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
  await api('link',{sub,pin});el('pin').value='';show(true)
 }catch(e){status.textContent=e.message||'Koppelen mislukt. Controleer je internetverbinding.'}
 finally{button.disabled=false}
}
stop.onclick=async()=>{
 stop.disabled=true
 try{await api('stop',{sub});await sub.unsubscribe();sub=null;show(false);status.textContent='Meldingen gestopt.'}
 catch{status.textContent='Stoppen mislukt. Probeer het opnieuw.'}
 finally{stop.disabled=false}
}
init().catch(()=>{status.textContent='Geen verbinding. Open Taxibel opnieuw zodra je internet hebt.'})
