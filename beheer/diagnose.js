const f=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:2})
const when=t=>t?new Date(t*1000).toLocaleString('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Europe/Amsterdam'}):'Onbekend'
const duration=t=>t<60?t+' sec':t<3600?Math.floor(t/60)+' min '+t%60+' sec':Math.floor(t/3600)+' uur '+Math.floor(t/60)%60+' min'
const distance=m=>m<1000?Math.round(m)+' m':f.format(m/1000)+' km'
const labels={position:'Locatie ontvangen',manual:'Handmatig gerapporteerd',older:'Oudere positie genegeerd',status:'Appstatus ontvangen',other:'Ander appbericht',transition:'Gebiedsmelding',encrypted:'Versleuteld bericht, geen afstand',auth:'Aanmelding geweigerd. Controleer URL en appwachtwoord.',invalid:'Onleesbaar OwnTracks-bericht',coords:'Ongeldige coördinaten'}
export const panels=`<div class="stack">
 <section class="panel stack">
  <div class="row wide"><h2>Afstand tot doel</h2><span class="pill" id="age"></span></div>
  <div><strong id="metres"></strong><p id="place"></p></div>
  <div class="stack" id="fix"></div>
  <details id="chooseTarget"><summary>Bestemming instellen of wijzigen</summary>
   <div class="stack">
    <div class="row"><button id="addressMode" type="button">Adres</button><button type="button" class="soft" id="gpsMode">Gps-coördinaten</button></div>
    <div id="addressFields" class="stack">
     <label>Nederlands adres<input id="address" maxlength="160" placeholder="Straat, huisnummer en plaats" autocomplete="off"></label>
     <small>Het zoekadres gaat naar de PDOK Locatieserver.</small>
     <button id="lookup" class="soft" type="button">Adres zoeken bij PDOK</button>
     <div id="matches" class="stack" role="status"></div>
    </div>
    <div id="gpsFields" class="stack" hidden>
     <label>Naam van het doel<input id="pointname" maxlength="50" placeholder="Bijvoorbeeld Thuis"></label>
     <div class="fields"><label>Breedtegraad<input id="lat" placeholder="52,12345" inputmode="decimal"></label><label>Lengtegraad<input id="lon" placeholder="5,12345" inputmode="decimal"></label></div>
     <small>Gebruik decimale graden. Negatieve waarden kun je ook plakken.</small>
     <button type="button" id="savepoint">Gps-doel opslaan</button>
    </div>
    <button id="forget" type="button" class="danger">Doel verwijderen</button>
   </div>
  </details>
  <small>Hemelsbreed vanaf de laatst gemelde positie, zonder route of reistijd. Na een doelwijziging is een nieuwe melding nodig.</small>
 </section>
 <section class="panel stack" id="taxi"></section>
 <section class="panel stack">
  <h2>Taxibel op iPhone</h2>
  <strong id="phoneStatus" role="status"></strong>
  <p>Bij ‘Taxi dichtbij’ krijgt één iPhone een melding, ook als de tablet uitstaat. De afstand en tijdvakken van de taximelding gelden ook hier.</p>
  <p>Open <a href="/taxi/" target="_blank" rel="noopener">kooijklok.nl/taxi/</a> in Safari op de iPhone en zet Taxibel op het beginscherm. Open de app en vul de code in.</p>
  <button type="button" class="soft" id="phoneCode">Koppelcode maken</button>
  <output id="phonePin" aria-live="polite"></output>
  <button type="button" id="phoneTest" hidden>Stuur testmelding</button>
  <button type="button" id="phoneRemove" class="danger" hidden>iPhone ontkoppelen</button>
 </section>
 <section class="panel stack"><h2>Automatisch bijwerken</h2>
  <p>Open de kaart in OwnTracks. Kijk rechtsboven naast het pijltje omhoog voor Rapporteer. Tik op de knop met het symbool van de huidige stand. Zie je hem niet? Kijk onder <b>⋮</b>.</p>
  <div class="stack" aria-label="De vier standen in OwnTracks">
   <div class="row"><strong>■</strong> Stop</div>
   <div class="row"><strong>Ⅱ</strong> Handmatig</div>
   <div class="row"><strong>▶</strong> Grote wijzigingen</div>
   <div class="row"><strong>Ⅱ▶</strong> <b>Beweging</b></div>
  </div>
  <p>Kies <b>Beweging</b> voor automatische meldingen tijdens de rit. Zie je boven de kaart al twee streepjes met een driehoek <b>Ⅱ▶</b>? Dan staat de telefoon goed.</p>
  <p>Beweging vraagt op Android standaard ongeveer elke 10 seconden een positie op. Dat kost meer batterij. Controleer voor ritten met het scherm uit de locatiemachtiging, precieze locatie en mobiel internet.</p>
  <p>Gebruik deze stand alleen met passende toestemming. Kies na de rit weer <b>Handmatig</b> voor losse meldingen via Rapporteer.</p>
  <small>Beheer leest de server iedere 5 seconden. De telefoon bepaalt hoe vaak hij verstuurt.</small>
 </section></div>
 <section class="panel stack">
  <div class="row wide"><h2>Logboek</h2><button class="soft" id="clearlog" type="button">Wissen</button></div>
  <p id="interval"></p><small id="otcheck" role="status"></small>
  <div id="otrows" class="stack"></div>
  <small>Maximaal 25 berichten, nieuwste bovenaan. Tijden in Nederland. Geen wachtwoorden, telefooncoördinaten of routegeschiedenis. Fout 401 kan ook van een andere afzender komen.</small>
 </section>`
export function diagnostic(body,api,run,toast){
 const get=id=>body.querySelector('#'+id),panel=get('chooseTarget')
 let codeUntil=0
 get('phoneCode').onclick=()=>run(async()=>{
  const result=await api('phone-code',{})
  codeUntil=Date.now()+600000
  get('phonePin').textContent='Code '+result.pin+' · 10 minuten geldig'
 })
 get('phoneTest').onclick=()=>run(async()=>{
  await api('phone-test',{});toast('Apple heeft de testmelding aangenomen.')
 })
 get('phoneRemove').onclick=()=>run(async()=>{
  if(!confirm('Taximeldingen op deze iPhone stoppen?'))return
  await api('phone-remove',{});codeUntil=0;get('phonePin').textContent='';toast('iPhone ontkoppeld')
 })
 let expiry,version=0,last='',first=true
 function update(d){
  if(!panel.isConnected)return
  const phone=d.phone||{}
  get('phoneStatus').textContent=phone.linked?(phone.result==='failed'?'Gekoppeld · laatste verzending mislukt':'iPhone gekoppeld'):(phone.result==='expired'?'Koppeling verlopen':'Nog geen iPhone gekoppeld')
  get('phoneCode').hidden=!!phone.linked
  get('phoneRemove').hidden=get('phoneTest').hidden=!phone.linked
  if(phone.linked||codeUntil<Date.now())get('phonePin').textContent=''
  if(d.taxi&&!get('taxiEnabled'))taxiSettings(get('taxi'),d.taxi,api,run,toast,d.care)
  const log=d.log||{},rows=log.rows||[],fix=log.fix,goal=d.target?.label
  const ttl=120+Math.min(fix?.ts||0,fix?.received||0)-d.now
  const late=ttl<=0||ttl>120
  clearTimeout(expiry)
  if(!late)expiry=setTimeout(()=>{get('metres').textContent='—';get('age').textContent='Geen recente locatie';get('age').className='pill off'},ttl*1000)
  get('age').textContent=!fix?'Wachten op locatie':!fix.ts?'Tijd onbekend':late?'Geen recente locatie':'Recent'
  get('age').className='pill'+(!fix?.ts||late?' off':'')
  get('place').textContent=goal||'Nog geen bestemming'
  get('forget').hidden=!goal
  get('metres').textContent=goal&&!late&&fix?.distance!=null?distance(fix.distance):'—'
  get('fix').innerHTML=fix?`<div>Positie bepaald<br><b>${when(fix.ts)}</b></div><div>Ontvangen<br><b>${when(fix.received)}</b></div>${fix.accuracy!=null?'<small>Opgegeven nauwkeurigheid ± '+fix.accuracy+' m</small>':''}`:'<p>Er is nog geen meting voor dit doel. Tik op Rapporteer in OwnTracks of wacht op een automatisch bericht.</p>'
  if(first&&!goal)panel.open=true
  first=false
  const times=rows.filter(r=>['position','manual','older'].includes(r.kind))
  get('interval').textContent=times.length>=2?'Tussen de laatste twee locatieberichten zat '+duration(times[0].at-times[1].at)+'.':'Na twee locatieberichten zie je hier de tijd tussen beide ontvangsten.'
  get('otcheck').textContent='Gecontroleerd om '+when(d.now)
  const key=JSON.stringify(rows)
  if(key!==last){
   last=key
   get('otrows').innerHTML=rows.map(r=>`<div class="line"><div class="row wide"><small>${when(r.at)}</small><span class="${r.http===200?'pill':'pill off'}">HTTP ${r.http}</span></div><p>${labels[r.kind]||'Bericht'}</p></div>`).join('')||'<p>Nog geen nieuwe berichten. Eerdere meldingen zijn niet bewaard.</p>'
  }
 }
 async function save(op,b){
  version++
  await api(op,b)
  const d=await api('own-status',{})
  if(!panel.isConnected)return
  version++;update(d);panel.open=false
  get('matches').replaceChildren()
  for(const id of ['lat','lon','pointname','address'])get(id).value=''
  toast(op==='own-clear'?'Logboek en meting gewist':b.clear?'Doel verwijderd':'Doel opgeslagen')
 }
 function mode(gps){
  get('gpsFields').hidden=!gps;get('addressFields').hidden=gps
  get('gpsMode').className=gps?'':'soft';get('addressMode').className=gps?'soft':''
 }
 get('addressMode').onclick=()=>mode(false)
 get('gpsMode').onclick=()=>mode(true)
 get('address').oninput=()=>get('matches').replaceChildren()
 get('address').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();get('lookup').click()}}
 get('lookup').onclick=()=>run(async()=>{
  const q=get('address').value.trim(),box=get('matches')
  if(q.length<4)throw Error('Vul straat, huisnummer en plaats in.')
  box.textContent='Adres zoeken…'
  try{
   const {results}=await api('own-find',{q})
   if(!panel.isConnected||q!==get('address').value.trim())return
   box.textContent=results.length?'Tik op het juiste adres om het als doel op te slaan.':'Geen adres gevonden. Controleer de spelling of gebruik gps.'
   for(const item of results){
    const button=document.createElement('button');button.type='button';button.textContent=item.label
    button.onclick=()=>run(()=>save('own-target',item));box.append(button)
   }
  }catch(e){box.textContent=e.message}
 })
 get('savepoint').onclick=()=>run(async()=>{
  const coord=id=>get(id).value.trim().replace(',','.')
  const lat=coord('lat'),lon=coord('lon')
  if(!lat||!lon||!Number.isFinite(+lat)||!Number.isFinite(+lon)||Math.abs(+lat)>90||Math.abs(+lon)>180)throw Error('Controleer beide coördinaten.')
  await save('own-target',{lat:+lat,lon:+lon,label:get('pointname').value.trim()||'Gps-punt '+lat+', '+lon})
 })
 get('forget').onclick=()=>{if(confirm('Bestemming en laatste meting verwijderen?'))run(()=>save('own-target',{clear:true}))}
 get('clearlog').onclick=()=>{if(confirm('Logboek en laatste meting wissen? De bestemming blijft staan.'))run(()=>save('own-clear',{}))}
 return {update,revision:()=>version}
}

function taxiSettings(panel,config,api,run,toast,care){
 const el=id=>panel.querySelector('#'+id)
 panel.innerHTML=`
 <h2>Taximelding</h2>
 <label class="row"><input type="checkbox" id="taxiEnabled"> Afstand en meldingen op de klok</label>
 <p>Alleen tijdens deze tijdvakken en met een locatie die minder dan twee minuten geleden is gemeten én ontvangen.</p>
 <div class="stack" id="slots"></div>
 <button type="button" class="soft" id="addSlot">+ Tijdvak toevoegen</button>
 <small>Nederlandse tijd. Een eerdere eindtijd valt op de volgende dag.</small>
 <label>Waarschuwen bij minder dan (meter)<input type="number" inputmode="numeric" id="taxiMetres" min="1" max="100000" required></label>
 <small>De klok kleurt rood en speelt een belsignaal bij aankomst.</small>
 <label class="row"><input type="checkbox" id="taxiLed"> Blauwe dockled bij ‘Taxi dichtbij’</label>
 <small>Per aankomst drie keer 2 seconden aan en 3 seconden uit. De led blijft uit in de nachtstand en tijdens de babyfoon.</small>
 <button type="button" class="soft" id="testLed">Test dockled · 3 pulsen</button>
 <small>Test zonder bel of taxirit, ook als het lichtsignaal uitstaat. De test start binnen circa 10 seconden.</small>
 <button type="button" id="taxiSave">Taximelding opslaan</button>
 <div class="line stack"><h2>Vertrek van de dagopvang</h2>
 <strong id="careCurrent"></strong>
 <p>De klok geeft binnen dezelfde tijdvakken een kort signaal en toont 45 seconden een vertrekbericht. Daarna blijft de kaart met de afstand tot huis zichtbaar tot aankomst, zolang de locatie actueel is. De klok haalt kaarttegels van de omgeving bij PDOK op. Voor vertrek moet de telefoon eerst binnen de straal zijn en daarna twee keer ruim erbuiten.</p>
 <label>Adres dagopvang<input id="careAddress" placeholder="Straat, huisnummer en plaats" maxlength="160"></label>
 <small>Alleen het zoekadres gaat naar de PDOK Locatieserver.</small>
 <button type="button" class="soft" id="careFind">Adres zoeken</button>
 <div id="careResults" class="stack"></div>
 <label>Straal rond de dagopvang (meter)<input type="number" inputmode="numeric" required min="30" max="5000" id="radius"></label>
 <button type="button" id="careSave">Dagopvang opslaan</button>
 <button type="button" class="soft" id="removeCare">Dagopvang verwijderen</button></div>`
 el('taxiLed').checked=!!config.dockLed
 el('testLed').onclick=()=>run(async()=>{
  await api('dock-test',{})
  toast('Test aangevraagd. Kijk naar de blauwe led op het dock.')
 })
 el('taxiEnabled').checked=config.enabled
 el('taxiMetres').value=config.metres
 const slots=el('slots')
 function add(w){
  if(slots.children.length>=28)return toast('Maximaal 28 tijdvakken')
  const box=document.createElement('div')
  box.className='stack line'
  box.innerHTML=`<div class="days">${['Ma','Di','Wo','Do','Vr','Za','Zo'].map((day,i)=>`<label>${day}<input type="checkbox" value="${i+1}" ${w.days.includes(i+1)?'checked':''}></label>`).join('')}</div>
  <div class="fields"><label>Van<input type="time" required></label><label>Tot<input type="time" required></label></div>
  <button class="soft" type="button">Tijdvak verwijderen</button>`
  const [start,end]=box.querySelectorAll('input[type=time]')
  start.value=w.start;end.value=w.end
  box.querySelector('button').onclick=()=>box.remove()
  slots.append(box)
 }
 config.windows.forEach(add)
 el('addSlot').onclick=()=>add({days:[],start:'13:00',end:'18:00'})
 el('taxiSave').onclick=()=>run(async()=>{
  const windows=Array.from(slots.children,box=>{
   const [start,end]=box.querySelectorAll('input[type=time]')
   return {days:Array.from(box.querySelectorAll(':checked'),x=>+x.value),start:start.value,end:end.value}
  })
  if(!el('taxiMetres').reportValidity())return
  await api('taxi-save',{windows,dockLed:el('taxiLed').checked,enabled:el('taxiEnabled').checked,metres:+el('taxiMetres').value})
  toast('Taximelding opgeslagen')
 })
 let chosen
 function render(c){
  chosen=c?.label?c:null
  el('careCurrent').textContent=chosen?c.label+' · '+c.radius+' m':'Nog geen dagopvang ingesteld'
  el('removeCare').hidden=!chosen
  el('radius').value=c?.radius||100
  el('careAddress').value=chosen?.label||''
  el('careResults').replaceChildren()
 }
 render(care)
 const address=el('careAddress'),results=el('careResults')
 address.oninput=()=>{chosen=null;results.replaceChildren()}
 address.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el('careFind').click()}}
 el('careFind').onclick=()=>run(async()=>{
  const q=address.value.trim()
  const data=await api('own-find',{q})
  if(q!==address.value.trim())return
  results.textContent=data.results.length?'Kies het juiste adres en sla de dagopvang op.':'Geen adres gevonden.'
  for(const item of data.results){
   const b=document.createElement('button')
   b.type='button';b.textContent=item.label
   b.onclick=()=>{chosen=item;address.value=item.label;results.replaceChildren()}
   results.append(b)
  }
 })
 async function saveCare(data){
  const r=await api('care-save',data)
  render(r.care);toast(data.clear?'Dagopvang verwijderd':'Dagopvang opgeslagen')
 }
 el('careSave').onclick=()=>run(async()=>{
  if(!chosen)throw Error('Zoek en kies eerst een adres.')
  if(el('radius').reportValidity())await saveCare({...chosen,radius:+el('radius').value})
 })
 el('removeCare').onclick=()=>{if(confirm('Dagopvang en vertrekmelding verwijderen?'))run(()=>saveCare({clear:true}))}
}
