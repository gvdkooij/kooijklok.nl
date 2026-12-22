export function tablet(body,s,api,toast){
 const buttons=(pairs)=>Object.entries(pairs).map(([op,text])=>`<button class="soft" data-op="${op}">${text}</button>`).join('')
 body.innerHTML=`<div class="grid tabletGrid"><section class="panel stack">
 <div class="previewTitle"><h2>Op de tablet</h2><button id="enlarge" class="soft" disabled>Vergroten</button></div>
 <div class="tabletFrame"><img id="frame" hidden alt="Actueel beeld van de Kooijklok"><span id="placeholder">Beeld ophalen…</span></div>
 <small id="fresh">Het eerste beeld kan tot 15 seconden duren.</small>
 <dialog id="largeFrame"><button id="shrink">Sluiten</button><img alt="Vergroot klokbeeld"></dialog>
 </section><div class="stack"><section class="panel stack">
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
 <button class="danger" id="unpair" ${s.paired?'':'hidden'}>Tablet loskoppelen</button></section></div></div>`
 const el=id=>body.querySelector('#'+id)
 let done=false,timer,expiry,init=false,last='',stale,sequence=0
 const frame=el('frame'),dialog=el('largeFrame'),big=dialog.querySelector('img')
 el('enlarge').onclick=()=>dialog.showModal()
 el('shrink').onclick=()=>dialog.close()
 function clearFrame(note){
  clearTimeout(stale);last='';dialog.close()
  frame.hidden=true;frame.removeAttribute('src');big.removeAttribute('src')
  el('enlarge').disabled=true;el('placeholder').textContent=note
  el('fresh').textContent=''
 }
 function draw(t,age,frameId,jpeg){
  if(!t||age>45)return clearFrame(t?'Tablet offline':'Nog geen app verbonden')
  if(age>12)return clearFrame('Wachten op een actueel beeld…')
  if(t.screen==='background')return clearFrame('Kooijklok staat op de achtergrond')
  if(t.screen==='night')return clearFrame('Nachtstand · scherm zwart')
  if(t.baby)return clearFrame('Voorvertoning gepauzeerd tijdens de babyfoon')
  if(!t.previewCapable)return clearFrame('Werk de Kooijklok-app bij naar versie 1.1')
  if(!t.focused)return clearFrame('Het klokvenster is niet actief')
  if(!frameId||(!jpeg&&last!==frameId))return clearFrame('Beeld ophalen… Dit kan tot 15 seconden duren.')
  if(jpeg){
   last=frameId;frame.src=big.src='data:image/jpeg;base64,'+jpeg
   el('placeholder').textContent='';frame.hidden=false;el('enlarge').disabled=false
  }
  el('fresh').textContent='Ontvangen om '+new Date(Date.now()-age*1000).toLocaleTimeString('nl-NL')+' · automatisch vernieuwd'
  clearTimeout(stale);stale=setTimeout(()=>{if(!done)clearFrame('Wachten op verbinding…')},(13-age)*1000)
 }
 frame.onerror=()=>{if(!done&&frame.hasAttribute('src'))clearFrame('Beeld kon niet worden geladen')}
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
 if(document.hidden||done)return
 const seq=++sequence
 const {stats:t,age,pending,frameId,jpeg}=await api('tablet-status',{watch:true,last});if(done||seq!==sequence||document.hidden)return
 draw(t,age,frameId,jpeg)
 const online=t&&age<=45
 el('connection').textContent=t?(online?'Online':'Offline')+' · '+age+' s geleden'+(pending?' · opdracht wacht':''):s.paired?'Gekoppeld · wacht op app':'Wacht op de tablet'
 el('actions').hidden=!online
 if(t){
 el('unpair').hidden=false
 
 el('details').textContent=[{clock:'Klok',map:'Taxikaart',alert:'Aankomstwaarschuwing',taxi:'Afstand',photo:'Foto',message:'Klok met bericht',night:'Nachtstand',background:'App op achtergrond',offline:'Lokale klok'}[t.screen],{auto:'Rooster',wake:'Altijd aan',dark:'Zwart'}[t.mode],t.battery+'% accu'+(t.charging?' (laadt op)':''),t.locked?'Aanraking geblokkeerd':'Aanraking vrij','Volume '+t.volume+'%','Licht '+t.brightness+'%',t.baby?'Babyfoonvenster open':''].filter(Boolean).join(' · ')
 if(!init){body.querySelectorAll('[data-setting]').forEach(x=>x.value=t[x.dataset.setting]);init=true}
 }else el('details').textContent=''
 }catch(e){if(!done){clearFrame('Geen verbinding');el('connection').textContent=e.message}}
 if(!done&&!document.hidden)timer=setTimeout(poll,2000)
 }
 function visibility(){
  clearTimeout(timer);sequence++
  if(document.hidden)clearFrame('Beeld gepauzeerd')
  else poll()
 }
 document.addEventListener('visibilitychange',visibility)
 poll();return ()=>{done=true;clearTimeout(timer);clearTimeout(expiry);clearFrame('');document.removeEventListener('visibilitychange',visibility)}
}
