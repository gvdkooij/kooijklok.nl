import {monitor} from './live.js?v=10'
async function api(action,data){
 if(action==='signal'&&data?.op==='open'&&location.hash==='#video=1440'&&data.minutes===0){
  data={...data,videoMinutes:1440}
 }
 const r=await fetch('/api.php?do='+action,{method:data?'POST':'GET',headers:{'X-Klok':'1','Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Object.assign(Error('Geen verbinding met Beheer.'),{status:r.status})
 return r.json()
}
monitor(document.querySelector('main'),api,()=>{},true)
