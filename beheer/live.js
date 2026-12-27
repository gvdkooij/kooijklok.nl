export function monitor(body,api,toast,tablet=false,inline=false){
 body.innerHTML=tablet?`<video id="screen" autoplay muted playsinline hidden></video><span id="status"></span><div hidden><button id="send"></button><button id="watch"></button><input id="consent" type="checkbox"><button id="end"></button></div>`:`<div class="stack">
 <div class="panel stack">
 <h2>Live babyfoon</h2>
 <strong id="ready" role="status">Tablet controleren…</strong>
 <button id="watch" disabled>Luisteren</button>
 <div id="status" role="alert"></div>
 <audio id="sound" autoplay controls hidden></audio>
 <video id="screen" autoplay playsinline controls hidden></video>
 <button id="resume" hidden>Afspelen</button>
 <button id="talk" hidden>Terugpraten</button><button class="danger" id="end" hidden>Verbinding stoppen</button>
 <small>Na Luisteren stoppen blijft het geluid uit tot je zelf opnieuw verbindt. Bij een korte storing probeert Beheer automatisch opnieuw te verbinden. Binnen de gekozen periode kun je opnieuw luisteren. De rode stopknop op de tablet beëindigt de hele sessie.</small>
 </div>
 <div class="panel stack" ${inline?'hidden':''}><h2>Zorgmodus starten</h2>
 <p>Druk op de tablet op + − + − + −. Kies <b>Babyfoon starten</b>, daarna <b>Alleen geluid</b> en de gewenste duur (tot 24 uur). Bevestig ter plaatse. Geef Android zo nodig toegang tot de microfoon tijdens gebruik.</p>
 <p>De camera blijft uit bij Alleen geluid. De klok toont wanneer iemand luistert. De sessie stopt bij het verstrijken van de tijd, bij nachtstand of als je de app verlaat.</p>
 <p class="notice">Gebruik dit alleen met passende toestemming en zorgafspraken. Stop bij verzet. Sommige netwerken blokkeren de verbinding. Dit is geen alarmsysteem.</p>
 <details><summary>Beeld en geluid vanuit deze browser delen</summary>
 <label class="row"><input type="checkbox" id="consent">Ik ben bij de zender en heb toestemming voor deze sessie.</label>
 <button id="send" disabled>Camera en microfoon starten</button></details>
 </div></div>`
 const el=id=>body.querySelector('#'+id),status=el('status'),video=el('screen'),end=el('end'),send=el('send'),watch=el('watch'),check=el('consent')
 const resume=el('resume')
 function playback(player,con){
  const current=()=>pc===con&&active&&!host
  const prompt=()=>{
   if(!current())return
   resume.hidden=false
   resume.textContent=player.paused?'Afspelen': 'Geluid aanzetten'
   status.textContent=player.paused?'Tik op Afspelen om de uitzending te starten.':'Beeld zonder geluid'
  }
  player.onplaying=()=>{
   if(!current())return
   if(player.muted)return prompt()
   resume.hidden=true
   status.textContent='Live verbonden'
  }
  resume.onclick=async()=>{
   if(!current())return
   player.muted=false
   try{await player.play();if(current())player.onplaying()}
   catch{prompt()}
  }
  // Start muted on phones. A tap can enable sound without renegotiating.
  player.muted=player===video&&matchMedia('(pointer: coarse)').matches
  player.play().catch(async error=>{
   if(!current())return
   if(error.name==='NotAllowedError'&&player===video&&!player.muted){
    player.muted=true
    try{await player.play();return}catch{}
   }
   if(player.paused)prompt()
  })
 }
 const minutes=tablet?Number(location.hash.match(/^#audio=(5|30|60|120|240|480|1440)$/)?.[1]||0):0
 let audioOnly=minutes>0,until='',availability,sessionTimer,health,seen=0
 const ready=el('ready'),sound=el('sound')
 function time(limit){return new Date(limit*1000).toLocaleString('nl-NL',{hour:'2-digit',minute:'2-digit',weekday:'short',timeZone:'Europe/Amsterdam'})}
 async function checkReady(){
  if(disposed||tablet||active)return
  try{
   const v=await api('signals')
   if(disposed||active)return
   watch.disabled=!v.id;watch.textContent=v.id&&!v.audioOnly?'Meekijken':'Luisteren'
   ready.textContent=v.id?(v.audioOnly?'Zorgmodus':'Beeld en geluid')+' beschikbaar tot '+time(v.limit):'Geen actieve sessie op de tablet'
  }catch{if(!disposed&&!active){ready.textContent='Geen verbinding met de server';watch.disabled=true}}
 }
 function standby(idle){
  if(!tablet||!minutes||!navigator.userAgent.includes('KooijklokApp/1.4'))return
  document.body.classList.toggle('zorgwacht',idle)
  document.title=idle?'Kooijklok-wacht':'Kooijklok-actief'
 }
 const phones=new Map()
 function showAudience(){
  if(!active||!tablet||!host)return
  if(!audioOnly&&stream?.getAudioTracks().some(t=>t.muted||t.readyState==='ended')){
   status.textContent='Geen microfoon · stop en start de babyfoon opnieuw'
   return
  }
  const count=Number(pc?.connectionState==='connected')+[...phones.values()].filter(c=>c.connectionState==='connected').length
  if(audioOnly){
   if(!count){muteHost();return}
   standby(false)
   stream.getAudioTracks().forEach(t=>t.enabled=true)
   status.textContent='Microfoon aan · '+count+(count===1?' luisteraar':' luisteraars')+' · tot '+until
  }else{
   const listeners=[...phones.values()].filter(c=>c.listening&&c.connectionState==='connected').length
   const viewers=count-listeners
   status.textContent='Camera en microfoon aan · '+(count?[viewers?viewers+(viewers===1?' kijker':' kijkers'):'',listeners?listeners+(listeners===1?' luisteraar':' luisteraars'):''].filter(Boolean).join(' · '):'wacht op kijker')
  }
 }
 function dropPhone(c){
  if(c?.speaker){c.speaker.pause();c.speaker.srcObject=null;c.speaker=null}
  c?.close()
 }
 function syncPhones(list){
  for(const [key,c] of phones)if(!Object.hasOwn(list,key)){
   phones.delete(key);dropPhone(c)
  }
  for(const [key,details] of Object.entries(list)){
   const existing=phones.get(key)
   if(existing){
    if(details.answer&&!existing.answerSet){
     existing.answerSet=true
     existing.setRemoteDescription({type:'answer',sdp:details.answer}).catch(()=>{dropPhone(existing);showAudience()})
    }
    continue
   }
   try{
    const c=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
    phones.set(key,c)
    c.onconnectionstatechange=()=>{if(phones.get(key)===c)showAudience()}
    c.listening=!!details.listen
    if(details.listen&&details.talk)c.ontrack=event=>{
     if(event.track.kind!=='audio'||phones.get(key)!==c)return
     const player=c.speaker=new Audio()
     player.srcObject=new MediaStream([event.track])
     player.play().catch(()=>{})
    }
    for(const track of stream.getTracks()){
     if(details.listen&&track.kind==='video')continue
     const duplex=details.listen&&details.talk&&track.kind==='audio'
     c.addTransceiver(track,{direction:duplex?'sendrecv':'sendonly',streams:[stream]})
    }
    offerPhone(key,c).catch(()=>{c.close();showAudience()})
   }catch{phones.get(key)?.close()}
  }
  showAudience()
 }
 async function offerPhone(key,c){
  await c.setLocalDescription(await c.createOffer())
  if(c.iceGatheringState!=='complete')await new Promise(resolve=>{
   const t=setTimeout(resolve,4500)
   c.onicegatheringstatechange=()=>{if(c.iceGatheringState==='complete'){clearTimeout(t);resolve()}}
  })
  if(active&&phones.get(key)===c)await signal('offer',{phone:key,sdp:c.localDescription.sdp})
 }
 function muteHost(){
  if(host&&audioOnly){
   stream?.getAudioTracks().forEach(t=>t.enabled=false)
   if(!document.body.classList.contains("zorgwacht"))standby(true)
   status.textContent=document.body.classList.contains('zorgwacht')?'':'Zorgmodus tot '+until+' · niemand luistert'
  }
 }
 const talk=el('talk'),speaker=new Audio()
 let mic
 function silence(){
  mic?.getTracks().forEach(t=>t.stop());mic=null
  if(talk)talk.textContent='Terugpraten'
 }
 if(talk)talk.onclick=async()=>{
  if(mic){silence();return}
  const con=pc
  talk.disabled=true
  try{
   const m=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true}})
   if(con!==pc||!active||host){m.getTracks().forEach(t=>t.stop());return}
   mic=m
   await con.getTransceivers().find(t=>t.receiver.track.kind==='audio').sender.replaceTrack(m.getAudioTracks()[0])
   if(mic===m)talk.textContent='Microfoon uit'
  }catch{silence();toast('Terugpraten niet beschikbaar. Controleer de microfoontoegang.',true)}
  finally{talk.disabled=false}
 }
 let stream,pc,id,viewer,host=false,active=false,timer,deadline,disposed=false,run=0
 const signal=(op,extra={})=>api('signal',{op,id,viewer,...extra})
 function close(note='Verbinding gestopt.'){
  if(resume){resume.hidden=true;resume.onclick=null;video.onplaying=sound.onplaying=null}
  for(const c of phones.values())dropPhone(c)
  phones.clear()
  clearTimeout(interruption);clearTimeout(sessionTimer);clearInterval(health)
  if(sound){sound.pause();sound.srcObject=null;sound.hidden=true}
  if(!host&&id&&viewer)signal('leave').catch(()=>{})
  silence();speaker.srcObject=null;if(talk)talk.hidden=true
  run++;active=false;clearTimeout(timer);clearTimeout(deadline)
  if(stream)stream.getTracks().forEach(t=>t.stop())
  if(pc)pc.close()
  if(host&&id)signal('close').catch(()=>{})
  id=viewer=stream=pc=null;host=false;video.srcObject=null;video.hidden=end.hidden=true
  check.checked=false;check.disabled=false;send.disabled=true;watch.disabled=true;end.textContent='Verbinding stoppen'
  standby(false);status.className='';status.textContent=note;checkReady()
 }
 let reconnect=false,attempts=0,interruption
 // A viewer can leave while the tablet is still gathering ICE candidates.
 // Keep the locally approved session and its original deadline intact.
 function waitForViewer(){
  clearTimeout(deadline);clearTimeout(interruption)
  const old=pc;pc=null;old?.close()
  speaker.srcObject=null
  if(tablet)showAudience()
  else if(audioOnly)muteHost()
  else status.textContent='Camera en microfoon aan · wacht op kijker'
 }
 function lost(reason){
  clearTimeout(interruption)
  if(!active)return
  if(tablet&&host&&!audioOnly)return waitForViewer()
  if(!audioOnly)return close(reason||'Geen mediaverbinding. Probeer een ander netwerk en kies Meekijken.')
  const old=pc;pc=null;old?.close();clearTimeout(deadline)
  if(host){if(tablet)showAudience();else muteHost();speaker.srcObject=null;return}
  resume.hidden=true;silence();talk.hidden=true;sound.pause();sound.srcObject=null;sound.hidden=true
  if(++attempts>2)return close('Verbinding weggevallen. Kies Luisteren om opnieuw te verbinden.')
  reconnect=true
  status.textContent='Geluid onderbroken · opnieuw verbinden…'
 }
 function connection(){
  if(pc)pc.close()
  const con=pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
  con.onconnectionstatechange=()=>{
   if(pc!==con||!active)return
   if(con.connectionState==='connected'){
    attempts=0;clearTimeout(interruption);clearTimeout(deadline)
    if(!host&&talk)talk.hidden=false
    if(host&&tablet)showAudience()
    else if(host&&audioOnly){
     standby(false)
     status.textContent='Microfoon aan · iemand luistert · tot '+until
     stream.getAudioTracks().forEach(t=>t.enabled=true)
    }else if(host||resume.hidden)status.textContent=host?'Camera en microfoon aan · iemand kijkt live mee':'Live verbonden · gebruik de speler voor geluid'
   }
   if(con.connectionState==='disconnected'){
    clearTimeout(interruption)
    if(!host)status.textContent='Verbinding onderbroken · even geduld…'
    interruption=setTimeout(()=>{
     if(pc===con&&active&&con.connectionState==='disconnected')lost('Het netwerk bleef onderbroken. Kies opnieuw Meekijken.')
    },8000)
   }
   if(['failed','closed'].includes(con.connectionState))lost()
  }
  clearTimeout(deadline)
  deadline=setTimeout(()=>{if(pc===con&&con.connectionState!=='connected')lost('Geen mediaverbinding binnen 25 seconden. Probeer een ander netwerk.')},25000)
  return con
 }
 async function publish(con,description,role){
  await con.setLocalDescription(description)
  if(con.iceGatheringState!=='complete')await new Promise(resolve=>{
   const t=setTimeout(resolve,4500)
   con.onicegatheringstatechange=()=>{if(con.iceGatheringState==='complete'){clearTimeout(t);resolve()}}
  })
  if(pc===con&&active){
   try{await signal(role,{sdp:con.localDescription.sdp})}
   catch(error){
    if(pc!==con||!active)return
    if(tablet&&host&&role==='offer'&&error.status===409){
     waitForViewer()
     return
    }
    throw error
   }
   if(!host&&pc===con&&con.connectionState!=='connected'){
    status.textContent='Tablet gevonden · mediaverbinding maken…'
   }
  }
 }
 let last=0
 async function poll(epoch){
  if(epoch!==run||disposed||!active)return
  try{
   if(host&&Date.now()-last>10000){await signal('pulse',{hearing:[...phones].filter(([,c])=>c.listening&&c.connectionState==='connected').map(([key])=>key)});last=Date.now();if(epoch!==run)return}
   const v=await api('signals')
   if(epoch!==run)return
   if(!v.id||v.id!==id||(!host&&v.viewer!==viewer))return close('Sessie beëindigd of vervangen.')
   seen=Date.now()
   if(tablet&&host&&v.phones)syncPhones(v.phones)
   if(!host&&reconnect){
    const joined=await signal('rejoin')
    if(epoch!==run)return
    viewer=joined.viewer;reconnect=false
    timer=setTimeout(()=>poll(epoch),1000)
    return
   }
   if(host&&viewer&&viewer!==v.viewer){
    waitForViewer();viewer=null
   }
   if(host&&v.viewer&&v.viewer!==viewer){
    viewer=v.viewer;const con=connection()
    con.ontrack=e=>{if(con===pc&&e.track.kind==='audio'){speaker.srcObject=new MediaStream([e.track]);speaker.play().catch(()=>{})}}
    for(const t of stream.getTracks())con.addTrack(t,stream)
    await publish(con,await con.createOffer(),'offer')
   }else if(host&&pc&&v.answer&&!pc.remoteDescription)await pc.setRemoteDescription({type:'answer',sdp:v.answer})
   else if(!host&&v.offer&&!pc){
    const con=connection()
    let incoming
    const player=audioOnly?sound:video
    con.ontrack=e=>{
     if(con!==pc||!active)return
     if(!incoming)incoming=e.streams?.[0]||new MediaStream()
     if(!incoming.getTrackById(e.track.id))incoming.addTrack(e.track)
     if(player.srcObject===incoming)return
     player.hidden=false
     player.srcObject=incoming
     playback(player,con)
    }
    await con.setRemoteDescription({type:'offer',sdp:v.offer})
    if(con!==pc||!active)return
    const audio=con.getTransceivers().find(t=>t.receiver.track.kind==='audio')
    if(audio)audio.direction='sendrecv'
    await publish(con,await con.createAnswer(),'answer')
   }
   if(epoch===run)timer=setTimeout(()=>poll(epoch),pc?.connectionState==='connected'?4000:1800)
  }catch{
   if(epoch!==run)return
   if(audioOnly&&Date.now()-seen<18000){
    if(!host&&!reconnect)lost()
    if(host&&pc?.connectionState!=='connected'){lost();viewer=null}
    if(epoch===run)timer=setTimeout(()=>poll(epoch),1800)
   }else close('Verbinding gestopt. Controleer internet en log zo nodig opnieuw in.')
  }
 }
 async function start(local){
  if(active||disposed||local&&(inline||!check.checked))return
  reconnect=false;attempts=0
  const epoch=++run
  active=true;host=local;watch.disabled=send.disabled=check.disabled=true;end.hidden=false
  audioOnly=minutes>0
  status.textContent=local?'Wachten op toestemming…':'Zender zoeken…'
  try{
   if(local){
    if(!navigator.mediaDevices?.getUserMedia)throw Error('Open deze pagina in Chrome of Safari via HTTPS.')
    const audio=tablet?{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}:{echoCancellation:true}
    const media=await navigator.mediaDevices.getUserMedia({video:audioOnly?false:{facingMode:'user',width:{ideal:960}},audio})
    if(disposed||epoch!==run){media.getTracks().forEach(t=>t.stop());return}
    stream=media
    if(audioOnly)media.getAudioTracks().forEach(t=>{t.enabled=false;t.onended=()=>{if(active&&stream===media)close('Microfoon niet meer beschikbaar.')}})
    else{
     video.muted=true;video.srcObject=tablet?new MediaStream(media.getVideoTracks()):media;video.hidden=false
     if(tablet)for(const track of media.getAudioTracks()){
      track.onmute=track.onunmute=track.onended=()=>{if(active&&stream===media)showAudience()}
     }
    }
    status.className='live';status.textContent=audioOnly?'Zorgmodus wordt gestart…':'Camera en microfoon aan · wacht op kijker'
    const v=await signal('open',{minutes,multi:tablet});if(epoch!==run)return
    id=v.id;last=Date.now()
    if(audioOnly){until=time(v.limit);muteHost();sessionTimer=setTimeout(()=>close('Zorgmodus afgelopen.'),minutes*60000)}
   }else{
    const v=await api('signals');if(!v.id)throw Error('Geen zender actief. Start eerst lokaal op de tablet.')
    if(epoch!==run)return
    audioOnly=!!v.audioOnly
    end.textContent=audioOnly?'Luisteren stoppen':'Verbinding stoppen'
    id=v.id;const joined=await signal('watch')
    if(epoch!==run){api('signal',{op:'leave',id:v.id,viewer:joined.viewer}).catch(()=>{});return}
    viewer=joined.viewer;video.muted=false
    status.textContent='Verbinding maken…'
   }
   if(epoch===run){
    seen=Date.now()
    health=setInterval(()=>{if(Date.now()-seen>22000)close('Verbinding met de server weggevallen.')},1000)
    poll(epoch)
   }
  }catch(e){if(epoch===run)close(e.name==='NotAllowedError'?'Geen toestemming voor camera of microfoon.':e.message)}
 }
 check.onchange=()=>send.disabled=!check.checked
 send.onclick=()=>start(true);watch.onclick=()=>start(false);end.onclick=()=>close()
 if(tablet){check.checked=true;start(true)}else{checkReady();availability=setInterval(checkReady,5000)}
 const leave=()=>{if(active)close()}
 const hide=()=>{if(document.hidden&&(host||inline))leave()}
 window.addEventListener('pagehide',leave);document.addEventListener('visibilitychange',hide)
 return ()=>{disposed=true;clearInterval(availability);leave();window.removeEventListener('pagehide',leave);document.removeEventListener('visibilitychange',hide)}
}
