export function tablet(body,s,api,toast){
 const buttons=(pairs)=>Object.entries(pairs).map(([op,text])=>`<button class="soft" data-op="${op}">${text}</button>`).join('')
 body.innerHTML=`<div class="grid"><section class="panel stack">
 <h2>Kooijklok op Android</h2><strong id="connection">Status ophalen…</strong>
 <p id="details"></p>
 <div id="actions" class="stack" hidden>
 <h3>Scherm</h3><div class="row">${buttons({auto:'Rooster volgen',wake:'Aan houden',dark:'Zwart houden'})}</div>
 <small>Handmatig blijft gelden tot je Rooster volgen kiest. Zwart stopt de babyfoon.</small>
 ${['brightness','volume'].map((op,i)=>`<label>${i?'Mediavolume':'Helderheid'} <input type="range" min="${i?0:1}" max="100" data-setting="${op}"></label>`).join('')}
 <div class="row">${buttons({sound:'Testgeluid',reload:'Klok vernieuwen',lock:'Aanraking blokkeren',unlock:'Vrijgeven'})}</div></div>
 <p>Druk op de tablet kort op + − + − + − om het beheermenu te openen. Daar kun je de babyfoon starten.</p></section>
 <section class="panel stack"><h2>Tablet koppelen</h2>
 <p>Open de Kooijklok-app en vul daar de code in. Zodra je koppelt, vervalt de toegang van de vorige tablet.</p>
 <button id="makecode">Koppelcode maken</button><strong id="pin"></strong>
 <details><summary>Browser gebruiken</summary><p>Open deze beheerpagina op het apparaat dat de klok moet tonen. Dit vervangt de appkoppeling.</p>${s.device?'<a href="/">Klok bekijken</a>':'<button id="generate">Deze browser als klok koppelen</button>'}</details>
 <button class="danger" id="unpair" ${s.paired?'':'hidden'}>Tablet loskoppelen</button></section></div>`
 const el=id=>body.querySelector('#'+id)
 let done=false,timer,expiry,init=false
 el('makecode').onclick=async()=>{try{
 const r=await api('tablet-code',{});if(done)return
 el('pin').textContent=r.pin+' · 5 minuten geldig';clearTimeout(expiry);expiry=setTimeout(()=>el('pin').textContent='',300000)
 }catch(e){toast(e.message,true)}}
 async function send(op,value){
 try{await api('tablet-control',{op,value});toast('Opdracht verzonden. De tablet haalt die binnen circa 10 seconden op.')}catch(e){toast(e.message,true)}
 }
 body.querySelectorAll('[data-op]').forEach(x=>x.onclick=()=>send(x.dataset.op))
 body.querySelectorAll('[data-setting]').forEach(x=>x.onchange=()=>send(x.dataset.setting,+x.value))
 async function poll(){
 try{
 const {stats:t,age,pending}=await api('tablet-status',{});if(done)return
 const online=t&&age<=45
 el('connection').textContent=t?(online?'Online':'Offline')+' · '+age+' s geleden'+(pending?' · opdracht wacht':''):s.paired?'Gekoppeld · wacht op app':'Wacht op de tablet'
 el('actions').hidden=!online
 if(t){
 el('unpair').hidden=false
 
 el('details').textContent=[{clock:'Klok',map:'Taxikaart',alert:'Aankomstwaarschuwing',taxi:'Afstand',photo:'Foto',message:'Klok met bericht',night:'Nachtstand',background:'App op achtergrond',offline:'Lokale klok'}[t.screen],{auto:'Rooster',wake:'Altijd aan',dark:'Zwart'}[t.mode],t.battery+'% accu'+(t.charging?' (laadt op)':''),t.locked?'Aanraking geblokkeerd':'Aanraking vrij','Volume '+t.volume+'%','Licht '+t.brightness+'%',t.baby?'Babyfoonvenster open':''].filter(Boolean).join(' · ')
 if(!init){body.querySelectorAll('[data-setting]').forEach(x=>x.value=t[x.dataset.setting]);init=true}
 }else el('details').textContent=''
 }catch(e){if(!done)el('connection').textContent=e.message}
 if(!done)timer=setTimeout(poll,5000)
 }
 poll();return ()=>{done=true;clearTimeout(timer);clearTimeout(expiry)}
}
