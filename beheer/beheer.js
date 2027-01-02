import {ridePanel} from './rides.js'
import {tablet} from './tablet.js?v=7'
import {diagnostic,panels} from './diagnose.js?v=5'
import {events,eventLabel,active} from '../display.js'
import {monitor} from './live.js?v=12'
const $=q=>document.querySelector(q), root=$('#root'),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const list=o=>Object.entries(o||{}),count=o=>list(o).length
const names=['Overzicht','Scherm','Agenda','Albums','Planning','Babyfoon','Tablet','Account']
const paths=['M3 11 12 3 21 11V21H15V14H9V21H3Z','M21 14A9 9 0 0 1 10 3A9 9 0 1 0 21 14Z','M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20M8 14H11M14 14H16M8 17H10','M3 4H21V20H3ZM3 17L9 11L14 16L17 13L21 17M15 8H16','M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 6V12L16 14','M3 6H15V18H3ZM15 10L21 7V17L15 14','M5 2H19V22H5ZM11 19H13','M16 8A4 4 0 1 1 8 8A4 4 0 1 1 16 8M4 21C4 12 20 12 20 21']
const icon=i=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[i]}"/></svg>`
const pill=(on,yes,no)=>`<span class="pill ${on?'':'off'}">${on?yes:no}</span>`
const btn=(txt,page,cl='soft')=>`<button type="button" class="${cl}" data-page="${page}">${txt}</button>`
const field=(name,title,type='text',value='',opts='')=>`<label>${title}<input type="${type}" name="${name}" value="${esc(value)}" ${opts}></label>`
const del=(id,label='Verwijderen')=>`<button class="danger" type="button" data-delete="${id}">${label}</button>`
const albumOpts=id=>list(s.albums).map(([k,v])=>`<option value="${k}" ${k===id?'selected':''}>${esc(v)}</option>`).join('')
let s,page=location.hash==='#verjaardagen'?9:location.hash==='#owntracks'?8:location.hash==='#tablet'?6:0,album='',edit='',busy=false,stop=()=>{},timer
function toast(t,err=false){const el=$('#toast');el.textContent=t;el.className=err?'err':'';el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,err?7000:3300)}
async function api(action,data){
 const upload=data instanceof FormData
 const r=await fetch('/api.php?do='+action,{method:data?'POST':'GET',headers:data?{'X-Klok':'1',...(!upload&&{'Content-Type':'application/json'})}:{},body:upload?data:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(upload?120000:24000)})
 if(upload&&[408,429,500,502,503,504].includes(r.status)){
  const err=Error('Server tijdelijk niet bereikbaar.')
  err.retry=true
  throw err
 }
 if(r.status===401&&action!=='login')login()
 const v=await r.json().catch(err=>{
  if(upload&&r.ok)throw Object.assign(Error('Geen bevestiging ontvangen.'),{retry:true})
  return {error:'De server gaf geen geldig antwoord.'}
 })
 if(!r.ok||v.error)throw Error(v.error||'Actie mislukt.')
 return v
}
function login(){
 stop();s=null;$('#logout').hidden=true
 root.innerHTML=`<form class="panel stack login" id="login"><div class="eyebrow">Kooijklok beheer</div><h1>Inloggen</h1><p>Beheer je klok, foto’s en afspraken.</p>${field('user','Gebruikersnaam','text','','autocomplete="username" required')}${field('pass','Wachtwoord','password','','autocomplete="current-password" required')}<button>Inloggen →</button></form>`
}
const headings=['Beheer je klok','Scherm en bericht','Google Agenda','Fotoalbums','Fotoplanning','Babyfoon','Tablet koppelen','Je account']
const descriptions=['Alle instellingen voor je klok op één plek.','Kies de dagelijkse rusttijden en het bericht boven de klok.','Toon afspraken van vandaag boven de klok.','Kies meerdere foto’s tegelijk vanaf je telefoon of laptop.','Laat een album of één foto op vaste momenten zien.','Live beeld en geluid tussen twee apparaten. Er worden geen opnames gemaakt.','Geef één tablet toegang tot je foto’s, berichten en afspraken.','Wijzig je inloggegevens voor dit beheerpaneel.']
names.push('OwnTracks')
headings.push('OwnTracks')
descriptions.push('Controleer de verbinding, de laatste melding en de afstand tot je bestemming.')
paths.push('M20 10C20 16 12 22 12 22S4 16 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10')
names.push('Verjaardagen')
headings.push('Verjaardagen')
descriptions.push('Ieder jaar verschijnen de jarigen op hun verjaardag samen in de bovenbalk.')
paths.push('M3 21V12H21V21ZM3 16Q6 19 9 16Q12 19 15 16Q18 19 21 16M7 12V8M12 12V8M17 12V8M7 5V4M12 5V3M17 5V4')
const weekdays=['Ma','Di','Wo','Do','Vr','Za','Zo']
function uploadAccess(result){
 const box=$('#uploadAccess')
 box.innerHTML=s.uploader?`<p>Gebruikersnaam <strong>${esc(s.uploader)}</strong></p>
 <div class="row"><button data-access="reset">Nieuw wachtwoord maken</button><button class="danger" data-access="disable">Fotoaccount uitschakelen</button></div>`:'<button data-access="create">Fotoaccount aanmaken</button>'
 if(result?.password){
  const label=document.createElement('label')
  label.textContent='Eenmalig zichtbaar wachtwoord · bewaar dit nu'
  const input=document.createElement('input')
  input.readOnly=true;input.value=result.password;input.onclick=()=>input.select()
  label.append(input);box.prepend(label)
 }
}
function birthdays(body){
 const months='januari februari maart april mei juni juli augustus september oktober november december'.split(' ')
 const pad=n=>String(n).padStart(2,'0')
 const rows=list(s.birthdays).sort(([a],[b])=>a.localeCompare(b)).flatMap(([date,names])=>names.map((name,index)=>({date,name,index})))
 const when=date=>Number(date.slice(3))+' '+months[Number(date.slice(0,2))-1]
 body.innerHTML=`<div class="grid"><section id="editor"></section><section class="panel stack"><h2>Alle verjaardagen (${rows.length})</h2>${rows.map(({date,name},i)=>`<div class="row wide line"><div><small>${when(date)}</small><h3>${esc(name)}</h3></div><button class="soft" data-bday="${i}">Wijzigen</button></div>`).join('')||'<p>Er zijn nog geen verjaardagen.</p>'}</section></div>`
 function editor(row){
  const [month,day]=(row?.date||'01-01').split('-')
  $('#editor').innerHTML=`<form id="birthday" class="panel stack"><h2>${row?'Verjaardag wijzigen':'Verjaardag toevoegen'}</h2>
  ${field('name','Naam op de klok','text',row?.name,'required maxlength="40" autocomplete="off"')}
  <div class="fields"><label>Dag<input name="day" type="number" min="1" max="31" required value="${row?Number(day):''}"></label>
  <label>Maand<select name="month" required>${months.map((m,i)=>`<option value="${pad(i+1)}" ${Number(month)===i+1?'selected':''}>${m}</option>`).join('')}</select></label></div>
  <div class="row"><button>${row?'Opslaan':'Toevoegen'}</button>${row?'<button type="button" class="soft" id="cancelBirthday">Annuleren</button>':''}</div>
  ${row?'<button type="button" class="danger" id="removeBirthday">Verjaardag verwijderen</button>':''}
  <small>Wijzigingen gelden alleen voor de Kooijklok. Het Google-document blijft ongewijzigd.</small></form>`
  const form=$('#birthday')
  const save=(op,data={})=>run(async()=>{
   await api('birthday',{op,revision:s.birthdayRevision,old:row?.date,index:String(row?.index),...data})
   await refresh()
   toast(op==='remove'?'Verjaardag verwijderd':'Verjaardag opgeslagen')
  })
  form.onsubmit=e=>{
   e.preventDefault();e.stopPropagation()
   const f=new FormData(form)
   save(row?'edit':'add',{name:f.get('name').trim(),date:f.get('month')+'-'+pad(Number(f.get('day')))})
  }
  if(row){
   $('#cancelBirthday').onclick=()=>editor()
   $('#removeBirthday').onclick=()=>{
    if(confirm('Verjaardag van '+row.name+' op '+when(row.date)+' verwijderen?'))save('remove')
   }
  }
 }
 editor()
 body.querySelectorAll('[data-bday]').forEach(button=>button.onclick=()=>{
  if(busy)return
  editor(rows[button.dataset.bday])
  $('#editor').scrollIntoView({block:'start'})
  $('#birthday input').focus({preventScroll:true})
 })
}
function render(i=page){
 stop();stop=()=>{};page=i
 if(!s)return login()
 $('#logout').hidden=false
 if(s.uploadOnly){
  if(!s.albums[album])album=list(s.albums)[0]?.[0]||''
  const pics=list(s.photos).filter(([,p])=>p.album===album)
  root.innerHTML=`<h1>Foto’s beheren</h1><p class="lead">Bekijk, voeg toe of verwijder foto’s in een bestaand album.</p>
   <div class="panel stack">${count(s.albums)?`<form id="upload" class="stack">
   <label>Album<select id="choose" required>${albumOpts(album)}</select></label>
   <label>Foto’s selecteren<input type="file" id="files" accept="image/*" multiple required></label>
   <div id="progress" role="status"></div><button>Foto’s uploaden</button></form>`:'Er zijn nog geen albums. Vraag de beheerder een album te maken.'}</div>`
  if(album){
   $('#choose').onchange=e=>{album=e.target.value;render()}
   root.insertAdjacentHTML('beforeend',`<section class="panel stack"><h2>${esc(s.albums[album])} · ${pics.length}</h2>
   <div class="gallery">${pics.map(([id,p])=>`<div><a href="/api.php?do=photo&id=${id}" target="_blank" rel="noopener" title="Foto vergroten"><img src="/api.php?do=photo&id=${id}" alt="${esc(p.name)}" loading="lazy"></a><small>${esc(p.name)}</small><button type="button" class="danger" data-remove-photo="${id}">Verwijderen</button></div>`).join('')||'<p>Dit album is nog leeg.</p>'}</div></section>`)
  }
  return
 }
 root.innerHTML=`<nav>${names.map((n,j)=>btn(icon(j)+n,j,i===j?'active':'')).join('')}</nav><h1>${headings[i]}</h1><p class="lead">${descriptions[i]}</p><div id="body"></div>`
 const body=$('#body'),n=s.night,agent=Date.now()/1000-s.agentSeen<100
 if(i===0){
 const tile=(j,txt,go)=>`<button data-page="${j}" class="panel tile">${icon(j)}<h2>${names[j]}</h2><p>${esc(txt)}</p><b>${go} →</b></button>`
 body.innerHTML=`<div class="split"><div class="hero"><svg class="dial" viewBox="0 0 200 200" fill="none" stroke="currentColor"><circle cx="100" cy="100" r="95" stroke-width="1.5"/>${Array.from({length:60},(_,j)=>`<path d="M100 10V${j%5?15:23}" stroke-width="${j%5?1:3}" transform="rotate(${6*j} 100 100)"/>`).join('')}<path id="hour" d="M100 100V53" stroke-width="6" stroke-linecap="round"/><path id="min" d="M100 100V32" stroke-width="4" stroke-linecap="round"/></svg><div><div class="eyebrow">Tijd in Nederland</div><time></time><p id="today"></p></div><div class="row wide">${pill(s.paired,'Tablet gekoppeld','Geen tablet gekoppeld')}${btn('Tablet beheren',6)}</div></div><div class="panel stack"><div class="row wide"><h2>Nachtstand</h2>${pill(n.on,'Aan','Uit')}</div><div class="fields"><div><small>Scherm uit</small><h2>${n.start}</h2></div><div><small>Scherm aan</small><h2>${n.end}</h2></div></div><p class="line">${n.on?'De klok volgt dit rooster elke dag.':'Het scherm blijft ook ’s nachts aan.'}</p><div>${btn('Tijden aanpassen',1,'')}</div></div></div><div class="tiles">${tile(2,s.agenda?'Google Agenda is gekoppeld.':'Nog geen agenda gekoppeld.','Agenda beheren')}${tile(9,Object.values(s.birthdays||{}).flat().length+' verjaardagen op de klok','Verjaardagen beheren')}${tile(3,count(s.albums)+' albums · '+count(s.photos)+' foto’s','Foto’s toevoegen')}${tile(4,count(s.rules)?count(s.rules)+' geplande momenten':'Nog geen foto’s ingepland.','Planning openen')}</div>`
 const tick=()=>{const d=new Date(),time=d.toLocaleTimeString('nl-NL',{timeZone:'Europe/Amsterdam',hour:'2-digit',minute:'2-digit'}),[h,m]=time.split(':').map(Number)
 $('time').textContent=time;$('#today').textContent=d.toLocaleDateString('nl-NL',{timeZone:'Europe/Amsterdam',weekday:'long',day:'numeric',month:'long',year:'numeric'})
 $('#hour').setAttribute('transform','rotate('+(h*30+m/2)+' 100 100)');$('#min').setAttribute('transform','rotate('+m*6+' 100 100)')}
 tick();const t=setInterval(tick,10000);stop=()=>clearInterval(t)
 }
 if(i===1){
 const until=s.messageUntil?new Date(s.messageUntil*1000).toLocaleString('nl-NL',{timeZone:'Europe/Amsterdam',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',second:'2-digit'}):''
 body.innerHTML=`<div class="grid"><form id="night" class="panel stack"><h2>Nachtstand</h2><label class="row"><input type="checkbox" name="on" ${n.on?'checked':''}>Iedere nacht dimmen</label><div class="fields">${field('start','Scherm uit','time',n.start,'required')}${field('end','Scherm aan','time',n.end,'required')}</div><small>Nederlandse tijd. Het rooster geldt ook in het weekend.</small><p>De app toont zwart op minimale helderheid. Kies bij Tablet voor Rooster volgen.</p><button>Rooster opslaan</button></form><form id="message" class="panel stack"><h2>Bericht op de klok</h2><label>Tekst in de rode balk<textarea rows="4" name="message" maxlength="180" placeholder="Ik kom vanmiddag langs">${esc(s.message)}</textarea></label><label>Hoe lang blijft het bericht staan?
 <select name="duration">
 ${until?'<option value="keep">Tot '+esc(until)+' (huidige eindtijd)</option>':''}
 <option value="0">Tot ik het zelf verwijder</option>
 <option value="15">15 minuten</option><option value="30">30 minuten</option>
 <option value="60">1 uur</option><option value="120">2 uur</option><option value="240">4 uur</option>
 <option value="480">8 uur</option><option value="1440">24 uur</option>
 <option value="custom">Zelf invullen</option></select></label>
 <div class="fields" id="customDuration" hidden>
 <label>Aantal<input type="number" id="amount" min="1" step="1" value="45" inputmode="numeric" required disabled></label>
 <label>Eenheid<select id="unit"><option value="1">Minuten</option><option value="60">Uren</option><option value="1440">Dagen</option></select></label></div>
 <small id="durationNote" role="status"></small>
 <p>Maak het tekstveld leeg en sla op om het bericht direct te verwijderen. Afspraken blijven zichtbaar.</p>
 <button>Bericht opslaan</button></form></div>`
 const form=$('#message'),duration=form.elements.duration,amount=$('#amount'),unit=$('#unit')
 function explain(){
  const custom=duration.value==='custom'
  $('#customDuration').hidden=!custom;amount.disabled=!custom
  amount.max=525600/Number(unit.value)
  $('#durationNote').textContent=duration.value==='keep'?(Date.now()>=s.messageUntil*1000?'Het bericht is verlopen. Kies een nieuwe duur om het opnieuw te tonen.':'Het bericht verdwijnt op '+until+' (Nederlandse tijd).'):duration.value==='0'?'Het bericht blijft staan zonder eindtijd.':'De tijd gaat in zodra je het bericht opslaat.'
 }
 form.oninput=explain;explain()
 if(until){const check=setInterval(explain,1000);stop=()=>clearInterval(check)}
 }
 if(i===2){
 body.innerHTML=`<div class="grid"><form id="agenda" class="panel stack"><div class="row wide"><h2>Agenda koppelen</h2>${pill(s.agenda,'Gekoppeld','Niet gekoppeld')}</div><p>Open op een computer <a href="https://calendar.google.com/calendar/u/0/r/settings" target="_blank" rel="noreferrer">Google Agenda</a>. Kies je agenda en ga naar <b>Agenda integreren</b>. Kopieer het geheime adres in iCal-indeling.</p>${field('url','Geheim iCal-adres','password','','autocomplete="off" required placeholder="https://calendar.google.com/…"')}<small>Dit adres geeft leestoegang tot de hele agenda. Gebruik bij voorkeur een aparte agenda voor deze klok. Deel het adres niet in de chat.</small><button>${s.agenda?'Agenda vervangen':'Agenda koppelen'}</button>${s.agenda?'<button type="button" id="disconnect" class="danger">Loskoppelen</button>':''}</form><div class="panel stack"><div class="row wide"><h2>Komende zeven dagen</h2>${s.agenda?'<button type="button" id="fetchCalendar">Nu ophalen</button>':''}</div><small role="status" id="lastSync"></small><div id="events" class="stack">${s.agenda?'Afspraken ophalen…':'Koppel een agenda om de afspraken hier te bekijken.'}</div><small>De klok haalt de agenda automatisch op. Met Nu ophalen vraagt Beheer direct een nieuwe kopie aan bij Google. De klok leest die binnen circa 30 seconden in. Alleen de eerstvolgende of lopende afspraak van vandaag staat op de klok.</small></div></div>`
 const target=$('#events')
 if(s.agenda){
  const button=$('#fetchCalendar'),status=$('#lastSync')
  let version=0
  async function loadCalendar(force){
   const current=++version
   if(force){button.disabled=true;button.textContent='Ophalen…'}
   try{
    const data=await api('calendar',force?{}:undefined)
    const ev=await events(data.ics)
    if(current!==version||!target.isConnected)return
    target.innerHTML=ev.map(e=>'<p class="line">'+esc(eventLabel(e))+'</p>').join('')||'Geen afspraken gepland.'
    status.textContent=data.synced?'Laatst opgehaald bij Google op '+new Date(data.synced*1000).toLocaleString('nl-NL',{timeZone:'Europe/Amsterdam'}):'Geen agenda gekoppeld.'
    if(force&&data.synced)toast('Agenda opgehaald. De klok werkt binnen circa 30 seconden bij.')
   }catch(e){
    if(current!==version||!target.isConnected)return
    if(!status.textContent)target.textContent='Geen afspraken geladen.'
    toast(e.message,true)
   }finally{if(current===version){button.disabled=false;button.textContent='Nu ophalen'}}
  }
  button.onclick=()=>loadCalendar(true)
  loadCalendar(false)
 }
 }
 if(i===3){
 if(!s.albums[album])album=Object.keys(s.albums)[0]||''
 const pics=list(s.photos).filter(([,p])=>p.album===album)
 body.innerHTML=`<div class="stack"><form id="album" class="panel stack"><h2>Nieuw album</h2>${field('name','Albumnaam','text','','required maxlength="45" placeholder="Bijvoorbeeld Familie"')}<div><button>+ Album maken</button></div></form>${album?`<div class="panel stack"><label>Album kiezen<select id="choose">${albumOpts(album)}</select></label><div class="row wide"><h2>${esc(s.albums[album])} · ${pics.length}</h2>${del(album,'Album verwijderen')}</div><form id="upload" class="stack"><label>Foto’s selecteren<input type="file" id="files" accept="image/*" multiple required></label><small>De foto’s worden op je apparaat verkleind. Lukt een HEIC-foto niet? Kies dan een JPEG-versie.</small><div id="progress" role="status"></div><div class="row"><button>Foto’s uploaden</button>${btn('Inplannen →',4)}</div></form><div class="gallery">${pics.map(([id,p])=>`<div><img src="/api.php?do=photo&id=${id}" loading="lazy" alt="${esc(p.name)}"><small>${esc(p.name)}</small>${del(id)}</div>`).join('')}</div></div>`:'<p>Maak eerst een album. Daarna kun je meerdere foto’s tegelijk kiezen.</p>'}</div>`
 if(album)$('#choose').onchange=e=>{album=e.target.value;render()}
 }
 if(i===9)birthdays(body)
 if(i===8)stop=ownTracks(body)
 if(i===4)planning(body)
 if(i===5){
  stop=monitor(body,api,toast)
  const panel=document.createElement('section')
  panel.className='panel stack'
  panel.innerHTML=`<h2>Telefoons koppelen</h2>
   <p>Open <strong>kooijklok.nl/kijk/</strong> voor beeld of <strong>kooijklok.nl/luister/</strong> voor alleen geluid. Gebruik dezelfde browser op iedere telefoon en vul de eigen code één keer in. De koppeling blijft maximaal een jaar geldig. Maximaal vier telefoons kunnen tegelijk kijken of luisteren.</p>
   <div id="devices" class="stack"></div>
   <label>Naam van de telefoon<input maxlength="48" placeholder="Bijvoorbeeld iPhone van papa"></label>
   <button type="button">Kijkcode maken</button>
   <strong role="status"></strong>
   <button type="button" class="quiet" hidden>Openstaande code intrekken</button>
   <button type="button" class="quiet">Lijst vernieuwen</button>`
  body.firstElementChild.children[0].after(panel)
  const info=panel.querySelector('[role=status]'),[make,cancel,refreshList]=panel.querySelectorAll('button')
  const input=panel.querySelector('input'),list=panel.querySelector('#devices')
  let timer,seq=0
  const clear=()=>{clearTimeout(timer);info.textContent=''}
  async function load(){
   const n=++seq
   const data=await api('kijk-status',{})
   if(n!==seq||!panel.isConnected)return
   list.replaceChildren()
   cancel.hidden=!data.pending
   if(!data.pending)clear()
   if(!data.devices.length)list.textContent='Nog geen telefoons gekoppeld.'
   for(const device of data.devices){
    const row=document.createElement('div'),label=document.createElement('strong'),remove=document.createElement('button')
    row.className='stack'
    label.textContent=device.name+' · tot '+new Date(device.until*1000).toLocaleDateString('nl-NL')
    remove.type='button';remove.className='danger';remove.textContent='Toegang intrekken'
    remove.onclick=()=>{if(confirm('Toegang intrekken voor '+device.name+'?'))run(async()=>{
     await api('kijk-revoke',{device:device.id});await load()
    })}
    const toggle=document.createElement('button')
    toggle.type='button';toggle.className='soft'
    toggle.textContent=device.talk?'Terugpraten uitschakelen':'Terugpraten toestaan'
    toggle.onclick=()=>run(async()=>{
     if(!confirm(toggle.textContent+' voor '+device.name+'? Een actieve verbinding van deze telefoon stopt. Open daarna /luister/ opnieuw.'))return
     await api('kijk-talk',{device:device.id,enabled:!device.talk});await load()
    })
    row.append(label,toggle,remove);list.append(row)
   }
  }
  make.onclick=()=>run(async()=>{
   const name=input.value.trim()
   if(!name){input.focus();throw Error('Geef de telefoon een naam.')}
   if(!cancel.hidden&&!confirm('De vorige openstaande code vervangen?'))return
   const {pin}=await api('kijk-code',{name})
   ++seq;clear();cancel.hidden=false
   info.textContent=name+' · kijkcode '+pin+' · 10 minuten geldig'
   input.value=''
   timer=setTimeout(clear,600000)
  })
  cancel.onclick=()=>run(async()=>{await api('kijk-revoke',{device:'pending'});clear();await load()})
  refreshList.onclick=()=>run(load)
  load().catch(e=>toast(e.message,true))
  const previous=stop
  stop=()=>{clear();previous()}
 }
 if(i===6)stop=tablet(body,s,api,toast,monitor)
 if(i===7)body.innerHTML=`<div class="panel stack"><h2>Fotoaccount</h2>
 <p>Foto’s bekijken, toevoegen en verwijderen in alle bestaande albums. Geen toegang tot andere beheerfuncties.</p>
 <div id="uploadAccess"></div></div>`+`<form id="password" class="panel stack">${field('user','Gebruikersnaam','text',s.user,'required autocomplete="username"')}${field('old','Huidig wachtwoord','password','','required autocomplete="current-password"')}${field('pass','Nieuw wachtwoord','password','','required minlength="14" maxlength="72" autocomplete="new-password"')}${field('repeat','Herhaal nieuw wachtwoord','password','','required autocomplete="new-password"')}<small>Gebruik minimaal 14 tekens. Andere beheersessies worden afgemeld.</small><div><button>Inloggegevens wijzigen</button></div></form>`
 if(i===7)uploadAccess()
}

// Reken in kalenderdagen. Een nachtelijk tijdvak hoort bij de gekozen startdag.
function overlapWarning(rule,id,state,now=new Date()){
 const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now)
 const clock=Object.fromEntries(parts.map(p=>[p.type,p.value]))
 const day=date=>Date.parse(date+'T00:00:00Z')/86400000
 const today=day([clock.year,clock.month,clock.day].join('-'))
 const time=clock.hour+':'+clock.minute
 function spans(r){
  if(!r.start||!r.end||!r.days?.length)return []
  const from=r.from?day(r.from):-Infinity,to=r.to?day(r.to):Infinity
  const ranges=r.start===r.end?[[0,'00:00','24:00']]:r.start<r.end?[[0,r.start,r.end]]:[[0,r.start,'24:00'],[1,'00:00',r.end]]
  return ranges.map(([offset,start,end])=>({start,end,from:from+offset,to:to+offset,days:r.days.map(d=>(Number(d)+offset)%7)}))
 }
 const mine=spans(rule),matches=new Map()
 for(const [key,other] of Object.entries(state.rules)){
  if(key===id||other.album===rule.album)continue
  for(const a of mine)for(const b of spans(other)){
   const start=a.start>b.start?a.start:b.start,end=a.end<b.end?a.end:b.end
   if(start>=end)continue
   const first=Math.max(today+(end<=time?1:0),a.from,b.from)
   const last=Math.min(first+6,a.to,b.to)
   for(let d=first;d<=last;d++){
    const weekday=(d+4)%7
    if(!a.days.includes(weekday)||!b.days.includes(weekday))continue
    const prev=matches.get(other.album)
    if(!prev||d<prev.d||(d===prev.d&&start<prev.start))matches.set(other.album,{d,start,end})
    break
   }
  }
 }
 if(!matches.size)return ''
 const lines=Array.from(matches,([album,{d,start,end}])=>{
  const date=d===today?'vandaag':new Date(d*86400000).toLocaleDateString('nl-NL',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short',year:'numeric'})
  return '‘'+state.albums[album]+'’ · '+date+' van '+start+' tot '+end
 })
 return 'Let op, er staat al een ander album ingepland. Eerste overlap per album: '+lines.join(' · ')+'. Tijdens de overlap wisselen de foto’s van deze albums elkaar af.'
}

function overlapNote(rule,id){
 const warning=overlapWarning(rule,id,s)
 return warning?'<p class="notice">'+esc(warning)+'</p>':''
}
function planning(body){
 if(!count(s.photos)){body.innerHTML='<div class="panel stack"><p>Maak een album en voeg eerst foto’s toe.</p>'+btn('Naar albums',3)+'</div>';return}
 const r=s.rules[edit]||{days:['1','2','3','4','5','6','7'],start:'09:00',end:'18:00',album:album||Object.values(s.photos)[0].album}
 body.innerHTML=`<div class="grid"><div class="panel stack"><h2>Geplande momenten (${count(s.rules)})</h2><button type="button" class="soft" id="newMoment">Nieuw fotomoment ↓</button>${list(s.rules).map(([id,x])=>`<div class="stack line"><h3><span data-now="${id}" hidden>Nu actief · </span>${esc(s.albums[x.album])} · ${esc(s.photos[x.photo]?.name||'Hele album')}</h3><p>${x.days.length===7?'Dagelijks':x.days.map(day=>['maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag','zondag'][day-1]).join(', ')} · ${x.start===x.end?'Hele dag':x.start+' – '+x.end}<br>${x.from?'Vanaf '+x.from:''} ${x.to?'t/m '+x.to:''}</p>${overlapNote(x,id)}<div class="row"><button class="soft" data-edit="${id}">Wijzigen</button>${del(id)}</div></div>`).join('')||'<p>Nog geen fotomomenten.</p>'}</div><div class="stack"><form class="panel stack" id="rule"><h2>${edit?'Moment wijzigen':'Nieuw fotomoment'}</h2><label>Album<select name="album" id="ra">${albumOpts(r.album)}</select></label><label>Foto<select name="photo" id="rp"></select></label><img hidden id="preview" alt="Gekozen foto" width="140"><div class="days">${weekdays.map((day,j)=>`<label>${day}<input name="days" type="checkbox" value="${j+1}" ${r.days.includes(String(j+1))?'checked':''}></label>`).join('')}</div><div class="fields">${field('start','Vanaf','time',r.start,'required')}${field('end','Tot','time',r.end,'required')}</div><small>Gelijke tijden betekenen de hele dag. Bij een eindtijd na middernacht telt de startdag.</small><div class="fields">${field('from','Startdatum','date',r.from)}${field('to','Einddatum','date',r.to)}</div><small>Laat de datums leeg voor wekelijkse herhaling. Kies twee keer dezelfde datum voor één dag.</small><div id="overlap" class="notice" role="status" hidden></div><button>Moment opslaan</button>${edit?btn('Annuleren',4):''}</form>
 <form class="panel stack" id="seconds"><h2>Diavoorstelling</h2><p>Foto’s bewegen en zoomen langzaam. Staande foto’s hebben donkere randen en zoomen tot 5% in. Andere foto’s vullen het scherm en zoomen tot 10% in. Overlappende momenten worden gecombineerd.</p>${field('seconds','Volgende foto na (seconden)','number',s.seconds,'min="5" max="3600" required')}<button>Tempo opslaan</button></form></div></div>`
 const showActive=()=>{
  const now=new Date()
  const parts=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]))
  const local=new Date(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute)
  for(const tag of body.querySelectorAll('[data-now]'))tag.hidden=!active(s.rules[tag.dataset.now],local)
 }
 showActive()
 const interval=setInterval(showActive,10000)
 stop=()=>clearInterval(interval)
 $('#newMoment').onclick=()=>{
  if(edit){edit='';render(4)}
  $('#rule').scrollIntoView()
 }
 const rp=$('#rp'),preview=$('#preview')
 rp.onchange=()=>{preview.hidden=!rp.value;if(rp.value)preview.src='/api.php?do=photo&id='+rp.value}
 $('#ra').onchange=()=>{
 const items=list(s.photos).filter(([,p])=>p.album===$('#ra').value)
 rp.innerHTML='<option value="">Hele album ('+items.length+')</option>'+items.map(([id,p],i)=>`<option value="${id}" ${r.photo===id?'selected':''}>${i+1}. ${esc(p.name)}</option>`).join('')
 $('#rule button').disabled=!items.length;rp.onchange()}
 $('#ra').onchange()
 const form=$('#rule'),warning=$('#overlap')
 form.oninput=form.onchange=()=>{
  const data=new FormData(form)
  const rule={...Object.fromEntries(data),days:data.getAll('days')}
  warning.textContent=overlapWarning(rule,edit,s)
  warning.hidden=!warning.textContent
 }
 form.onchange()
}
async function uploadPhoto(data,progress){
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 data.set('uploadKey',Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join(''))
 for(let attempt=1;attempt<=3;attempt++){
  progress(attempt)
  try{return await api('upload',data)}
  catch(err){
   if(!err.retry&&!['TypeError','TimeoutError','AbortError','NetworkError'].includes(err.name))throw err
   if(attempt===3)throw Error('Na 3 pogingen geen bevestiging. Controleer het album en je verbinding.')
   await new Promise(resolve=>setTimeout(resolve,attempt*2000))
  }
 }
}
async function resize(file){
 const img=new Image(),url=URL.createObjectURL(file)
 try{
 img.src=url;await img.decode()
 const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight))
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale))
 const ctx=c.getContext('2d');ctx.drawImage(img,0,0,c.width,c.height)
 for(const q of [.86,.7,.5]){
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',q))
  if(blob&&blob.size<1800000)return blob
 }
 throw Error('Bestand te groot')
 }finally{URL.revokeObjectURL(url)}
}
async function refresh(){s=await api('state');render()}
async function run(fn){
 if(busy)return
 busy=true
 const el=document.activeElement
 if(el?.tagName==='BUTTON')el.disabled=true
 try{await fn()}catch(e){toast(e.message,true)}
 finally{busy=false;if(el?.tagName==='BUTTON')el.disabled=false}
}
root.onsubmit=e=>{
 e.preventDefault()
 const form=e.target,id=form.id,f=new FormData(form),b=Object.fromEntries(f)
 run(async()=>{
  if(id==='upload'){
   const files=[...$('#files').files],failed=[],destination=album
   $('#choose').disabled=true;$('#files').disabled=true
   for(const [j,file] of files.entries()){
    if(!$('#progress'))break
    $('#progress').textContent=`Foto ${j+1} van ${files.length} wordt verwerkt…`
    try{
     const fd=new FormData();fd.set('album',destination);fd.set('name',file.name.slice(0,60));fd.set('file',await resize(file),'foto.jpg')
     await uploadPhoto(fd,attempt=>{
      const progress=$('#progress')
      if(progress)progress.textContent='Foto '+(j+1)+' van '+files.length+' uploaden · poging '+attempt+' van 3…'
     })
    }catch(err){failed.push(file.name+' ('+err.message+')')}
   }
   try{await refresh()}catch{
    if($('#choose'))$('#choose').disabled=false
    if($('#files'))$('#files').disabled=false
    toast('Album niet vernieuwd. Controleer na herstel van de verbinding welke foto’s zijn opgeslagen.',true)
    return
   }
   if(failed.length){$('#progress').className='notice';$('#progress').textContent='Niet bevestigd: '+failed.join(', ')}
   toast((files.length-failed.length)+' van '+files.length+' foto’s toegevoegd');return
  }
  if(id==='message'){
   if(b.duration==='keep')b.previousUntil=String(s.messageUntil)
   if(b.duration==='custom')b.duration=String(Number($('#amount').value)*Number($('#unit').value))
  }
  if(id==='rule'){
   b.id=edit;b.days=f.getAll('days')
   const latest=await api('state')
   if(latest.uploadOnly)return refresh()
   if(!form.isConnected)return
   const warning=overlapWarning(b,edit,latest)
   $('#overlap').textContent=warning
   $('#overlap').hidden=!warning
   if(warning&&!confirm(warning+'\n\nWil je dit fotomoment toch opslaan?'))return
  }
  if(id==='password'&&b.pass!==b.repeat)throw Error('De wachtwoorden verschillen.')
  const r=await api(id,b)
  if(id==='rule')edit=''
  if(id==='album')album=r.id
  if(id==='login')page=location.hash==='#verjaardagen'?9:location.hash==='#owntracks'?8:location.hash==='#tablet'?6:0
  await refresh()
  if(id==='rule')window.scrollTo(0,0)
  if(id!=='login')toast('Opgeslagen')
 })
}
document.onclick=e=>{
 const b=e.target.closest('button')
 if(!b||busy)return
 const d=b.dataset
 if(d.removePhoto&&s.uploadOnly){
  const id=d.removePhoto,photo=s.photos[id]
  if(!photo||photo.album!==album)return
  if(!confirm('“'+photo.name+'” definitief verwijderen uit “'+s.albums[album]+'”? Ook fotomomenten voor alleen deze foto vervallen.'))return
  return run(async()=>{
   await api('remove-photo',{id,album:photo.album})
   await refresh()
   toast('Foto verwijderd')
  })
 }
 if(d.access){
  if(d.access!=='create'&&!confirm('Dit meldt alle gebruikers van het fotoaccount af. Doorgaan?'))return
  return run(async()=>{
   const result=await api('uploader',{op:d.access})
   s.uploader=result.user||null
   uploadAccess(result)
  })
 }
 if(d.page!=null){edit='';history.replaceState(null,'',d.page==='9'?'#verjaardagen':d.page==='8'?'#owntracks':d.page==='6'?'#tablet':location.pathname);window.scrollTo(0,0)
  if(d.page==='4')return run(async()=>{
   s=await api('state');render(4)
   if(b.textContent.includes('Inplannen'))$('#rule')?.scrollIntoView()
  })
  render(Number(d.page));return}
 if(d.edit){edit=d.edit;render();$('#rule').scrollIntoView();return}
 if(b.id==='logout')return run(async()=>{await api('logout',{});login()})
 if(b.id==='generate'){
 if(confirm('Wil je alleen DEZE browser als klok gebruiken? De huidige tablet verliest toegang. Doe dit uitsluitend in de browser van de bedoelde tablet.'))run(async()=>{await api('pair',{confirm:'replace-device'});location.replace('/')})
 return
 }
 if(d.delete||b.id==='unpair'||b.id==='disconnect'){
 const question=d.delete?s.albums[d.delete]?'Dit album met alle foto’s en fotomomenten verwijderen?':s.photos[d.delete]?'Deze foto en bijbehorende fotomomenten verwijderen?':'Dit fotomoment verwijderen?':b.id==='unpair'?'De gekoppelde tablet afmelden?':'Google Agenda loskoppelen?'
 if(confirm(question))run(async()=>{
 if(d.delete)await api('delete',{id:d.delete})
 else if(b.id==='unpair')await api('unpair',{})
 else await api('agenda',{url:''})
 edit='';await refresh();toast('Wijziging opgeslagen')
 })
 }
}
refresh().catch(e=>{if(!$('#login')){login();toast(e.message,true)}})


function ownTracks(body){
 let ended=false,timeout,version=0
 const entry=(id,title,val)=>`<div><label for="${id}">${title}</label><div class="entry"><input readonly id="${id}" autocomplete="off" spellcheck="false" value="${esc(val)}"><button class="soft" type="button" data-copy="${id}">Kopieer</button></div></div>`
 function draw(data){
  if(ended)return
  const on=data.status==='connected',pending=data.status==='pending'
  const until=pending?new Date(data.until*1000).toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'}):''
  body.innerHTML=`<div id="own" class="stack"><div class="panel stack">
  <div class="row wide"><h2>Verbinding</h2>${pill(on,'Gekoppeld',pending?'Wacht op de app':'Niet gekoppeld')}</div>
  ${on?'<p>De koppeling is bevestigd. Bekijk het logboek voor recente berichten.</p>':pending?`<p>Maak vóór <b>${until}</b> verbinding. De status verandert automatisch na het eerste geldige bericht.</p>
  ${entry('ownurl','URL','https://kooijklok.nl/owntracks.php')}
  ${entry('ownuser','Gebruikersnaam','kooijklok')}
  ${data.secret?entry('ownpass','Appwachtwoord',data.secret)+'<small>Dit wachtwoord is alleen nu zichtbaar. Deel het uitsluitend met het bedoelde toestel.</small>':'<p class="notice">Het appwachtwoord wordt maar één keer getoond. Annuleer en begin opnieuw als je het kwijt bent.</p>'}
  `:'<p>Maak aparte inloggegevens voor de OwnTracks-app. Je hebt daarna 15 minuten om de eerste verbinding te maken.</p>'}
  ${on||pending?`<button type="button" id="ownstop" class="danger">${on?'OwnTracks loskoppelen':'Koppeling annuleren'}</button>`:'<button type="button" id="ownstart">Koppeling starten</button>'}
  </div><section id="rides" class="panel stack"></section><div class="grid">${panels}</div><details class="panel" ${on?'':'open'}><summary>Zo stel je de telefoon in</summary><div class="stack">
  <p>Gebruik de Android-telefoon die je wilt koppelen. Houd deze beheerpagina open, eventueel op je laptop. Heb je al een verbinding in OwnTracks? Bewaar de bestaande instellingen voordat je ze wijzigt.</p>
  <ol>
   <li>Installeer <a href="https://play.google.com/store/apps/details?id=org.owntracks.android" target="_blank" rel="noreferrer">OwnTracks via Google Play</a>. Open de app en doorloop de introductie.</li>
   <li>Tik op de kaart rechtsboven naast het pijltje omhoog op <b>■</b>, <b>Ⅱ</b>, <b>▶</b> of <b>Ⅱ▶</b>. Kies voor de eerste test <b>Ⅱ Handmatig</b>. Zo start je geen doorlopende locatierapportage.</li>
   <li>Tik hier in Beheer op <b>Koppeling starten</b>. Houd de gegevens bij de hand. Op dezelfde telefoon kun je met <b>Kopieer</b> steeds één veld overnemen en terugschakelen naar OwnTracks.</li>
   <li>Open in OwnTracks het menu <b>☰ → Instellingen → Verbinding</b> (Preferences → Connection). Kies bij <b>Modus</b> de optie <b>HTTP</b>.</li>
   <li>Vul onder <b>Endpoint → URL</b> het volledige adres in, inclusief <b>https://</b>. Controleer dat het eindigt op <b>/owntracks.php</b>.</li>
   <li>Vul onder <b>Identificatie</b> bij <b>Apparaat-ID</b> het woord <b>telefoon</b> in. Gebruik bij <b>Tracker</b> de twee letters <b>TF</b>.</li>
   <li>Vul onder <b>Referenties</b> (Credentials) de gebruikersnaam <b>kooijklok</b> en het zojuist gemaakte <b>appwachtwoord</b> in. Houd je beheerwachtwoord privé. Bevestig ieder veld met <b>OK</b> als daarom wordt gevraagd.</li>
   <li>Tik op <b>Opnieuw verbinden</b> (ronde pijlen) als die optie er staat. Ga terug naar de kaart. Wacht tot de telefoon een locatie heeft. Voor deze test volstaat locatietoegang tijdens gebruik.</li>
   <li>Als Beheer nog wacht, tik dan één keer op <b>Rapporteer</b> (pijltje omhoog, Report Location). Dit stuurt de laatst bekende locatie mee. Doe dit alleen met passende toestemming.</li>
   <li>Ga terug naar deze pagina. Binnen enkele seconden verschijnt <b>Gekoppeld</b>. Je bent klaar. Laat de app voor nu op <b>Handmatig</b> staan.</li>
  </ol>
  <details><summary>Geen verbinding?</summary><p>Controleer internet, de volledige URL en de referenties. Bij fout 401 klopt het appwachtwoord niet of is de aanmeldtijd verstreken. Annuleer zo nodig de koppeling, start opnieuw en vervang het wachtwoord in OwnTracks. Controleer bij fout 400 of je HTTP gebruikt en geen extra berichtversleuteling hebt ingesteld. Laat HTTPS aan.</p></details>
  <p class="line">OwnTracks kan bij het verbinden al een locatie meesturen. Kooijklok bewaart je gekozen doel, de laatste afstand met meetgegevens en het logboek. Tijdens de rit bewaart de server alleen het laatste kaartpunt voor de gekoppelde klok. De klok vraagt kaarttegels van de omgeving op bij PDOK. Als ritregistratie aanstaat, bewaart de server daarnaast de terugritten tot je ze zelf wist.</p>
  <small>Gebruik dit alleen met passende toestemming. Loskoppelen blokkeert de toegang tot Kooijklok. Zet ook de verbinding in de app uit om verzending te stoppen.</small></div></details></div>`
  for(const button of body.querySelectorAll('[data-copy]'))button.onclick=async()=>{
   const input=document.getElementById(button.dataset.copy)
   try{await navigator.clipboard.writeText(input.value);toast('Gekopieerd')}
   catch{input.select();toast('Kopieer de geselecteerde tekst handmatig.')}
  }
  if(!pending&&!on)$('#ownstart').onclick=()=>run(async()=>{
   const res=await api('own-start',{});if(!ended){clearTimeout(timeout);draw({...data,...res,rides:{...data.rides,enabled:false},log:{}})}
  })
  else $('#ownstop').onclick=()=>run(async()=>{
   if(!confirm('Appwachtwoord intrekken? De telefoon kan daarna geen berichten meer afleveren.'))return
   const res=await api('own-stop',{});version++;clearTimeout(timeout);draw({...data,...res,rides:{...data.rides,enabled:false},log:{}})
  })
  {
   const updateRides=ridePanel($('#rides'),api,toast)
   updateRides(data.rides)
   const diag=diagnostic(body,api,run,toast)
   const current=++version
   diag.update(data)
   async function poll(){
    if(ended||version!==current)return
    try{
     const revision=diag.revision()
     const res=await api('own-status',{})
     if(ended||version!==current)return
     if(res.status!==data.status||(pending&&res.until!==data.until)){draw(res);if(res.status==='off')toast('De koppelcode is verlopen of ingetrokken.');return}
     if(revision===diag.revision()){diag.update(res);updateRides(res.rides)}
    }catch{if(ended||version!==current)return;$('#otcheck').textContent='Verbinding controleren mislukt. Nieuwe poging volgt.'}
    timeout=setTimeout(poll,5000)
   }
   timeout=setTimeout(poll,5000)
  }
 }
 body.innerHTML='<p>Koppeling controleren…</p>'
 api('own-status',{}).then(draw).catch(e=>{if(!ended)body.textContent=e.message})
 return ()=>{ended=true;version++;clearTimeout(timeout);body.replaceChildren()}
}

