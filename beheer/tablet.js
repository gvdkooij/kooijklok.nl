function portLabel(d,age){
 if(age>15)return 'Geen recent rapport'
 if(d.adb===false)return 'Draadloze ADB staat uit'
 if(d.adb!==true)return 'Onbekend'
 if(!d.adbPortChecked)return /^1\.(?:[0-9]|1[0-6])$/.test(d.app)?'App 1.17 of nieuwer nodig':'Wachten op meting'
 return Number.isInteger(d.adbPort)&&d.adbPort>0&&d.adbPort<=65535?String(d.adbPort):'Nog niet gevonden · controleer op tablet'
}
function diagnostics(body){
 const find=id=>body.querySelector('#'+id)
 const area=find('telemetry'), box=find('eventText'), search=find('eventFilter')
 let log='',version=null,previous=''
 const show=()=>{
  const rows=log.trim().split('\n').filter(Boolean)
  const filtered=rows.filter(x=>x.toLowerCase().includes(search.value.toLowerCase()))
  box.textContent=filtered.reverse().join('\n')||'Geen gebeurtenissen gevonden.'
  find('eventCount').textContent=filtered.length+' van '+rows.length+' gebeurtenissen'
  find('exportLog').disabled=!rows.length
 }
 search.oninput=show
 find('exportLog').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeffKooijklok • logboek in Nederlandse tijd\r\n'+log.replaceAll('\n','\r\n')],{type:'text/plain;charset=utf-8'}))
  a.download='Kooijklok-logboek-'+new Date().toISOString().slice(0,10)+'.txt'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 const date=ms=>new Date(ms).toLocaleString('nl-NL',{timeZone:'Europe/Amsterdam',dateStyle:'short',timeStyle:'medium'})
 const yes=b=>b==null?'—':b?'Ja':'Nee'
 const unit=(v,u)=>v==null?'—':v+' '+u
 const gb=v=>v==null?'—':(v/1024).toLocaleString('nl-NL',{maximumFractionDigits:2})+' GiB'
 function draw(t,age,res){
  if(res.events!==undefined||!res.logId){
   version=res.logId||null
   log=(res.events||'').replace(/^(\d{4}-\d\d-\d\dT\S+Z) /gm,(all,iso)=>Number.isFinite(Date.parse(iso))?date(Date.parse(iso))+'  ':all)
   show()
  }
  const d=t?.info
  find('measured').textContent=t?'Laatste rapport · '+date(Date.now()-age*1000)+(age>45?' · offline, gegevens kunnen verouderd zijn':''):'Wacht op de gekoppelde tablet.'
  const key=JSON.stringify([t,age>15])
  if(previous===key)return
  previous=key
  if(!d){area.textContent='Uitgebreide gegevens vanaf Kooijklok 1.14.';return}
  const group=(title,rows)=>{
   const card=document.createElement('section'),h=document.createElement('h3'),dl=document.createElement('dl')
   h.textContent=title;card.append(h,dl)
   for(const [name,value] of Object.entries(rows)){
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    if(name==='ADB-verbindingspoort')dd.id='adbPortValue'
    dt.textContent=name;dd.textContent=value??'—';dl.append(dt,dd)
   }
   return card
  }
  const pins=d.dockPins??(d.app==='1.14'?d.dockReady:undefined)
  const bt=d.dockBluetooth
  // The A10 reports its dock supply as AC even when the vendor POGO flag is zero.
  const a10=d.model==='Caxilysh A10'
  const inferred=a10&&d.plugged===1&&(bt===true||pins===true)
  const power=d.plugged===8||inferred
  const dock=power&&bt?'Laadcontacten en bluetooth':power?'Laadcontacten':bt?'Via bluetooth':pins?'Dock gedetecteerd':'Onbekend'
  const supply=power?(d.status===2?'Laadt via dock':'Voeding via dock'):d.plugged===1||d.plugged==null?'Onbekend':'Geen dockvoeding gemeld'
  const f=d.fix
  const location=group('Locatie van de tablet',{
   'Locatietoegang':({none:'Geen toestemming',off:'Locatie uit',fine:'Precies toegestaan',coarse:'Globaal toegestaan'})[d.access]||'Wordt opgehaald',
   'Laatste positie':f?f.lat+', '+f.lon:'Nog geen meting',
   'Gemeten op':f?date(f.when*1000):null,'Nauwkeurigheid':f&&f.accuracy!=null?'± '+f.accuracy+' m':null
  })
  const note=document.createElement('small')
  note.textContent='Bij openen vraagt de klok een positie op. Controleer de meettijd. Rechten op de tablet via − − − + + + en Locatie en wifinaam.'
  location.append(note)
  if(f){
   const a=document.createElement('a')
   a.href='https://www.openstreetmap.org/?mlat='+f.lat+'&mlon='+f.lon+'#map=16/'+f.lat+'/'+f.lon
   a.textContent='Open locatie in OpenStreetMap';a.rel='noopener noreferrer';a.target='_blank'
   location.append(document.createElement('br'),a)
  }
  area.replaceChildren(group('Accu en voeding',{
   'Accu':t.battery+'%','Laadstatus':({2:'Laadt op',3:'Ontlaadt',4:'Laadt niet',5:'Vol'})[d.status]||'Onbekend',
   'Voeding':power?'Dock':({0:'Geen',1:'Netstroom',2:'USB',4:'Draadloos',8:'Dock'})[d.plugged],
   'Accuconditie':({1:'Onbekend',2:'Goed',3:'Oververhit',4:'Defect',5:'Overspanning',6:'Storing',7:'Te koud'})[d.health],
   'Temperatuur':d.temperature==null?null:(d.temperature/10).toLocaleString('nl-NL')+' °C',
   'Spanning':unit(d.voltage,'mV'),'Resterende lading':unit(d.mah,'mAh'),'Accutype':d.tech||'—','Spaarstand':yes(d.saving)
  }),group('Wifi en netwerk',{
   'Wifi':d.connected?'Verbonden':d.wifi?'Niet verbonden':'Uit of onbekend','Netwerknaam':d.ssid||'Niet beschikbaar',
   'Lokaal IP':d.ip,'Signaal':unit(d.rssi,'dBm'),'Frequentie':unit(d.freq,'MHz'),'Wifi-linksnelheid':unit(d.speed,'Mbit/s'),
   'Internet bevestigd':yes(d.internet),'VPN actief':yes(d.vpn),'Datalimiet volgens Android':yes(d.metered),'Draadloze ADB':yes(d.adb),'ADB-verbindingspoort':portLabel(d,age)
  }),location,group('Systeem',{
   'Tablet':d.model,'Android':d.os,'Beveiligingspatch':d.patch,'Kooijklok':d.app,'Tijdzone':d.zone,
   'Sinds opstarten':d.uptime==null?null:Math.floor(d.uptime/86400)+' d '+Math.floor(d.uptime/3600)%24+' u '+Math.floor(d.uptime/60)%60+' min',
   'RAM beschikbaar':gb(d.ramFree)+' / '+gb(d.ram),'Geheugentekort':yes(d.low),'Opslag vrij':gb(d.free)+' / '+gb(d.disk),
   'Warmtebelasting':['Normaal','Licht','Matig','Hoog','Kritiek','Noodstand','Uitschakelen'][d.thermal]
  }),group('Klok en dock',{
   'Dockverbinding':dock,'Dock via bluetooth':bt==null?(d.app==='1.14'?'Vanaf app 1.15':'Onbekend'):bt?'Verbonden':'Niet gedetecteerd',
   'Laadcontacten':supply,
   'Scherm interactief':yes(d.awake),'Nachtstand':yes(d.nightActive),'Klok heeft focus':yes(t.focused),
   'Randen geblokkeerd':yes(d.edges),'Niet storen':({1:'Uit',2:'Prioriteit',3:'Volledig stil',4:'Alleen alarmen'})[d.dnd],
   'Media gedempt':yes(d.muted),'Microfoon gedempt':yes(d.micOff),'Babyfoonvenster':t.baby?'Open':'Gesloten'
  }))
  if(inferred){
   const hint=document.createElement('small')
   hint.textContent='Dockvoeding afgeleid uit de netvoeding en dockverbinding van deze A10.'
   area.lastElementChild.append(hint)
  }
 }
 return {draw,version:()=>version}
}
export function tablet(body,s,api,toast,monitor){
 const buttons=(pairs)=>Object.entries(pairs).map(([op,text])=>`<button class="soft" data-op="${op}">${text}</button>`).join('')
 body.innerHTML=`<div class="grid tabletGrid"><div class="stack"><div id="babyLive" hidden></div><section class="panel stack">
 <div class="previewTitle"><h2>Klokscherm</h2><button id="enlarge" class="soft" disabled>Vergroten</button></div>
 <div class="tabletFrame"><img id="frame" hidden alt="Actueel beeld van de Kooijklok"><span id="placeholder">Beeld ophalen…</span></div>
 <small id="fresh">Het eerste beeld kan tot 15 seconden duren.</small>
 <dialog id="largeFrame"><button id="shrink">Sluiten</button><img alt="Vergroot klokbeeld"></dialog>
 </section></div><div class="stack"><section class="panel stack">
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
 <button class="danger" id="unpair" ${s.paired?'':'hidden'}>Tablet loskoppelen</button></section></div></div>
 <section class="panel stack telemetryPanel"><h2>Tabletgegevens</h2><small id="measured"></small><div id="telemetry"></div></section>
 <section class="panel stack telemetryPanel"><div class="row wide"><h2>Logboek van Kooijklok</h2><button id="exportLog" disabled>Alles downloaden (.txt)</button></div>
 <small>Laatste 500 gebeurtenissen van de app, nieuwste bovenaan. De download bevat ook regels buiten je zoekopdracht.</small>
 <label>Zoeken in het logboek<input type="search" id="eventFilter" placeholder="Bijvoorbeeld voeding"></label>
 <small id="eventCount"></small><pre id="eventText" tabindex="0">Logboek ophalen…</pre></section>`
 const info=diagnostics(body)
 const el=id=>body.querySelector('#'+id)
 let done=false,timer,expiry,init=false,last='',stale,sequence=0
 const live=el('babyLive')
 let disconnect
 function babyPanel(show){
  if(show&&!disconnect){
   live.hidden=false
   disconnect=monitor(live,api,toast,false,true)
  }else if(!show&&disconnect){
   disconnect();disconnect=null;live.replaceChildren();live.hidden=true
  }
 }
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
  if(t.baby&&!frameId&&!last)return clearFrame('Klokbeeld ophalen… Tijdens de babyfoon is app 1.16 of hoger nodig.')
  if(!t.previewCapable)return clearFrame('Werk de Kooijklok-app bij naar versie 1.1')
  if(!t.focused)return clearFrame('Het klokvenster is niet actief')
  if(!frameId||(!jpeg&&last!==frameId))return clearFrame('Beeld ophalen… Dit kan tot 15 seconden duren.')
  if(jpeg){
   last=frameId;frame.src=big.src='data:image/jpeg;base64,'+jpeg
   el('placeholder').textContent='';frame.hidden=false;el('enlarge').disabled=false
  }
  el('fresh').textContent=(t.baby?'Alleen de klok · ':'')+'Ontvangen om '+new Date(Date.now()-age*1000).toLocaleTimeString('nl-NL')+' · automatisch vernieuwd'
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
 const res=await api('tablet-status',{watch:true,last,logId:info.version()});const {stats:t,age,pending,frameId,jpeg}=res;if(done||seq!==sequence||document.hidden)return
 babyPanel(!!t?.baby&&age<=45)
 info.draw(t,age,res)
 draw(t,age,frameId,jpeg)
 const online=t&&age<=45
 el('connection').textContent=t?(online?'Online':'Offline')+' · '+age+' s geleden'+(pending?' · opdracht wacht':''):s.paired?'Gekoppeld · wacht op app':'Wacht op de tablet'
 el('actions').hidden=!online
 if(t){
 el('unpair').hidden=false
 
 el('details').textContent=[{clock:'Klok',map:'Taxikaart',alert:'Aankomstwaarschuwing',taxi:'Afstand',photo:'Foto',message:'Klok met bericht',night:'Nachtstand',background:'App op achtergrond',offline:'Lokale klok'}[t.screen],{auto:'Rooster',wake:'Altijd aan',dark:'Zwart'}[t.mode],t.battery+'% accu'+(t.charging?' (laadt op)':''),t.locked?'Aanraking geblokkeerd':'Aanraking vrij','Volume '+t.volume+'%','Licht '+t.brightness+'%',t.baby?'Babyfoonvenster open':''].filter(Boolean).join(' · ')
 if(!init){body.querySelectorAll('[data-setting]').forEach(x=>x.value=t[x.dataset.setting]);init=true}
 }else el('details').textContent=''
 }catch(e){if(!done){clearFrame('Geen verbinding');if(el('adbPortValue'))el('adbPortValue').textContent='Geen verbinding';el('measured').textContent='Geen verbinding · laatste gegevens kunnen verouderd zijn';el('connection').textContent=e.message}}
 if(!done&&!document.hidden)timer=setTimeout(poll,2000)
 }
 function visibility(){
  clearTimeout(timer);sequence++
  if(document.hidden)clearFrame('Beeld gepauzeerd')
  else poll()
 }
 document.addEventListener('visibilitychange',visibility)
 poll();return ()=>{done=true;babyPanel(false);clearTimeout(timer);clearTimeout(expiry);clearFrame('');document.removeEventListener('visibilitychange',visibility)}
}
