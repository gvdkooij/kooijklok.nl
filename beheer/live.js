export function monitor(body,api,toast){
 body.innerHTML=`<div class="stack">
 <div class="panel stack">
 <h2>Liveverbinding</h2>
 <p>Start op de tablet een zichtbare sessie in Chrome. Open daarna deze pagina op je telefoon of laptop en kies ‘Meekijken’. Gebruik bij voorkeur hetzelfde wifinetwerk.</p>
 <p class="notice">Gebruik dit alleen met passende toestemming en zorgafspraken. Bespreek toezicht met de betrokkene of diens vertegenwoordiger en de zorgverlener. Stop bij verzet. Dit is geen alarmsysteem.</p>
 <label class="row"><input type="checkbox" id="consent">Ik ben bij de tablet en heb toestemming voor deze sessie.</label>
 <div class="row"><button id="send" disabled>Camera en microfoon starten</button><button class="soft" id="watch">Meekijken</button></div>
 <div id="status" role="status">Camera en microfoon uit op dit apparaat.</div>
 <video id="screen" autoplay playsinline controls hidden></video>
 <button class="danger" id="end" hidden>Verbinding stoppen</button>
 </div>
 <div class="panel stack"><h2>Goed om te weten</h2><p>De zender moet deze pagina in beeld houden. De verbinding stopt als je de pagina verlaat, bij langdurig verbindingsverlies of na acht uur. Er kan één kijker tegelijk verbinden. Sommige netwerken blokkeren directe verbindingen.</p><p>De gratis versie van Fully geeft geen microfoontoegang. Herstel de aanraakbediening via de Mac en maak de app los. Gebruik op de tablet Chrome, log in en blijf op dit scherm. Keer na afloop terug naar Fully. Een uitgeschakeld scherm kan de verbinding onderbreken.</p></div></div>`
 const el=id=>body.querySelector('#'+id),status=el('status'),video=el('screen'),end=el('end'),send=el('send'),watch=el('watch'),check=el('consent')
 let stream,pc,id,viewer,host=false,active=false,timer,deadline,disposed=false,run=0
 const signal=(op,extra={})=>api('signal',{op,id,viewer,...extra})
 function close(note='Verbinding gestopt.'){
  run++;active=false;clearTimeout(timer);clearTimeout(deadline)
  if(stream)stream.getTracks().forEach(t=>t.stop())
  if(pc)pc.close()
  if(host&&id)signal('close').catch(()=>{})
  id=viewer=stream=pc=null;host=false;video.srcObject=null;video.hidden=end.hidden=true
  check.checked=false;check.disabled=false;send.disabled=true;watch.disabled=false
  status.className='';status.textContent=note
 }
 function connection(){
  if(pc)pc.close()
  const con=pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
  con.onconnectionstatechange=()=>{
   if(pc!==con||!active)return
   if(con.connectionState==='connected'){clearTimeout(deadline);status.textContent=host?'Camera en microfoon aan · iemand kijkt live mee':'Live verbonden · gebruik de speler voor geluid'}
   if(con.connectionState==='failed')close('Geen directe verbinding. Probeer hetzelfde wifinetwerk.')
   if(con.connectionState==='disconnected')status.textContent='Verbinding onderbroken. Controleer het netwerk.'
  }
  clearTimeout(deadline)
  deadline=setTimeout(()=>{if(pc===con&&con.connectionState!=='connected')close('Verbinding niet gelukt. Controleer het wifinetwerk.')},35000)
  return con
 }
 async function publish(con,description,role){
  await con.setLocalDescription(description)
  if(con.iceGatheringState!=='complete')await new Promise(resolve=>{
   const t=setTimeout(resolve,4500)
   con.onicegatheringstatechange=()=>{if(con.iceGatheringState==='complete'){clearTimeout(t);resolve()}}
  })
  if(pc===con&&active)await signal(role,{sdp:con.localDescription.sdp})
 }
 let last=0
 async function poll(epoch){
  if(epoch!==run||disposed||!active)return
  try{
   if(host&&Date.now()-last>10000){await signal('pulse');last=Date.now()}
   const v=await api('signals')
   if(epoch!==run)return
   if(!v.id||v.id!==id||(!host&&v.viewer!==viewer))return close('Sessie beëindigd of vervangen.')
   if(host&&v.viewer&&v.viewer!==viewer){
    viewer=v.viewer;const con=connection()
    for(const t of stream.getTracks())con.addTrack(t,stream)
    await publish(con,await con.createOffer(),'offer')
   }else if(host&&pc&&v.answer&&!pc.remoteDescription)await pc.setRemoteDescription({type:'answer',sdp:v.answer})
   else if(!host&&v.offer&&!pc){
    const con=connection()
    con.ontrack=e=>{if(con!==pc)return;video.srcObject=e.streams[0];video.hidden=false;video.play().catch(()=>{video.muted=true;video.play().catch(()=>{})})}
    await con.setRemoteDescription({type:'offer',sdp:v.offer})
    await publish(con,await con.createAnswer(),'answer')
   }
   if(epoch===run)timer=setTimeout(()=>poll(epoch),pc?.connectionState==='connected'?4000:1800)
  }catch{if(epoch===run)close('Verbinding gestopt. Controleer internet en log zo nodig opnieuw in.')}
 }
 async function start(local){
  if(active||disposed||local&&!check.checked)return
  const epoch=++run
  active=true;host=local;watch.disabled=send.disabled=check.disabled=true;end.hidden=false
  status.textContent=local?'Wachten op cameratoegang…':'Zender zoeken…'
  try{
   if(local){
    if(!navigator.mediaDevices?.getUserMedia)throw Error('Open deze pagina in Chrome of Safari via HTTPS.')
    const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960}},audio:{echoCancellation:true}})
    if(disposed||epoch!==run){media.getTracks().forEach(t=>t.stop());return}
    stream=media;video.srcObject=media;video.muted=true;video.hidden=false
    status.className='live';status.textContent='Camera en microfoon aan · wacht op kijker'
    const v=await signal('open');if(epoch!==run)return
    id=v.id;last=Date.now()
   }else{
    const v=await api('signals');if(!v.id)throw Error('Geen zender actief. Start eerst lokaal op de tablet.')
    if(epoch!==run)return
    id=v.id;viewer=(await signal('watch')).viewer;video.muted=false
    status.textContent='Verbinding maken…'
   }
   if(epoch===run)poll(epoch)
  }catch(e){if(epoch===run)close(e.name==='NotAllowedError'?'Geen toestemming voor camera of microfoon.':e.message)}
 }
 check.onchange=()=>send.disabled=!check.checked
 send.onclick=()=>start(true);watch.onclick=()=>start(false);end.onclick=()=>close()
 const leave=()=>{if(active)close()}
 const hide=()=>{if(document.hidden&&host)leave()}
 window.addEventListener('pagehide',leave);document.addEventListener('visibilitychange',hide)
 return ()=>{disposed=true;leave();window.removeEventListener('pagehide',leave);document.removeEventListener('visibilitychange',hide)}
}
