const f=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:2})
const when=t=>t?new Date(t*1000).toLocaleString('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Europe/Amsterdam'}):'Onbekend'
const duration=t=>t<60?t+' sec':t<3600?Math.floor(t/60)+' min '+t%60+' sec':Math.floor(t/3600)+' uur '+Math.floor(t/60)%60+' min'
const distance=m=>m<1000?m+' m':f.format(m/1000)+' km'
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
     <small>Alleen het zoekadres wordt naar de PDOK Locatieserver gestuurd. De telefoonpositie blijft op de eigen server.</small>
     <button id="lookup" class="soft" type="button">Adres zoeken bij PDOK</button>
     <div id="matches" class="stack" role="status"></div>
    </div>
    <div id="gpsFields" class="stack" hidden>
     <label>Naam van het doel<input id="pointname" maxlength="50" placeholder="Bijvoorbeeld Dagopvang"></label>
     <div class="fields"><label>Breedtegraad<input id="lat" placeholder="52,12345" inputmode="decimal"></label><label>Lengtegraad<input id="lon" placeholder="5,12345" inputmode="decimal"></label></div>
     <small>Gebruik decimale graden. Negatieve waarden kun je ook plakken.</small>
     <button type="button" id="savepoint">Gps-doel opslaan</button>
    </div>
    <button id="forget" type="button" class="danger">Doel verwijderen</button>
   </div>
  </details>
  <small>Hemelsbreed vanaf de laatst gemelde positie, zonder route of reistijd. Na een doelwijziging is een nieuwe melding nodig.</small>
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
 let version=0,last='',first=true
 function update(d){
  if(!panel.isConnected)return
  const log=d.log||{},rows=log.rows||[],fix=log.fix,goal=d.target?.label
  const late=fix?.ts&&d.now-fix.ts>300
  get('age').textContent=!fix?'Wachten op locatie':!fix.ts?'Tijd onbekend':late?'Ouder dan 5 min':'Recent'
  get('age').className='pill'+(!fix?.ts||late?' off':'')
  get('place').textContent=goal||'Nog geen bestemming'
  get('forget').hidden=!goal
  get('metres').textContent=goal&&fix?.distance!=null?distance(fix.distance):'—'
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
