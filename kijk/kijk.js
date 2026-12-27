const el=s=>document.querySelector(s)
const video=el('audio,video'),form=el('form'),play=el('#play'),retry=el('#retry'),stop=el('#stop')
const say=text=>el('#status').textContent=text
const listen=!!el('#talk')
const talk=el('#talk'),notice=el('#mic')
let microphone,attempt=0,duplex=false
function silence(message='Microfoon uit'){
 attempt++
 microphone?.getTracks().forEach(t=>t.stop());microphone=null
 if(!talk)return
 talk.disabled=false;talk.textContent='Terugpraten';talk.setAttribute('aria-pressed','false')
 notice.textContent=message
}
if(talk)talk.onclick=async()=>{
 if(microphone){silence();return}
 const con=pc,token=++attempt
 const sender=con?.getTransceivers().find(t=>t.currentDirection==='sendrecv'&&t.receiver.track.kind==='audio')?.sender
 if(!sender||document.hidden)return
 talk.disabled=true;notice.textContent='Toestemming voor de microfoon aanvragen…'
 try{
  const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:true,noiseSuppression:true}})
  if(con!==pc||document.hidden||token!==attempt){stream.getTracks().forEach(t=>t.stop());return}
  microphone=stream
  const track=stream.getAudioTracks()[0]
  track.onended=()=>{if(token===attempt)silence()}
  await sender.replaceTrack(track)
  if(token!==attempt)return
  talk.disabled=false;talk.textContent='Stop terugpraten';talk.setAttribute('aria-pressed','true')
  notice.textContent='Microfoon aan · je bent te horen op de tablet'
 }catch{if(token===attempt)silence('Microfoon uit. Controleer de microfoontoegang.')}
}
function listenControls(){
 if(!listen)return
 const ready=pc?.connectionState==='connected'
 talk.hidden=!ready||!duplex
 if(ready&&!duplex)notice.textContent='Alleen luisteren. Terugpraten kan de beheerder per telefoon toestaan.'
 if(ready&&'mediaSession' in navigator){
  try{
   navigator.mediaSession.metadata=new MediaMetadata({title:'Kooijklok',artist:'Live luisteren'})
   for(const action of ['pause','stop'])navigator.mediaSession.setActionHandler(action,()=>finish('Gestopt.'))
  }catch{}
 }
}
let soundTimer
let epoch=0,pc,id,viewer,poll,timeout,only,started=false
async function api(action,data={}){
 const res=await fetch('/api.php?do=kijk-'+action,{method:'POST',headers:{'X-Klok':'1','Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(data),signal:AbortSignal.timeout(10000),keepalive:data.op==='leave'})
 const value=await res.json()
 if(!res.ok)throw Object.assign(Error(value.error),{status:res.status})
 return value
}
function finish(note){
 if(listen){
  silence();talk.hidden=true;duplex=false
  if('mediaSession' in navigator)try{
   navigator.mediaSession.metadata=null
   for(const action of ['pause','stop'])navigator.mediaSession.setActionHandler(action,null)
  }catch{}
 }
 epoch++;started=false;clearInterval(soundTimer)
 clearTimeout(poll);clearTimeout(timeout)
 if(viewer)api('live',{op:'leave',id,viewer}).catch(()=>{})
 id=viewer=null
 const old=pc;pc=null;old?.close()
 video.pause();video.srcObject=null
 video.hidden=play.hidden=stop.hidden=true
 retry.hidden=false;retry.textContent=listen?'Opnieuw luisteren':'Opnieuw kijken';say(note)
}
function failure(err){
 finish('Geen verbinding. Probeer het opnieuw.')
 if(err?.status===401){
  retry.hidden=true;form.hidden=false
  say('Vul één keer de acht cijfers uit Beheer in.')
 }else if(err?.status===429)say(err.message)
 else if(err?.status===409)say('De verbinding is overgenomen of de uitzending is gestopt.')
}
function prompt(){
 play.textContent=video.paused?'Afspelen met geluid':'Geluid aanzetten'
 play.hidden=false
 say(video.paused?'Tik om te starten.':'Je kijkt mee zonder geluid.')
}
function playing(){
 if(!pc)return
 if(video.muted||video.paused)return prompt()
 play.hidden=true
 say(only?'Geluid ingeschakeld.':'Je kijkt mee · geluid ingeschakeld.')
 clearInterval(soundTimer)
 const con=pc
 let last=0,quiet=0
 soundTimer=setInterval(async()=>{
  if(video.paused||video.muted)return
  try{
   const stats=await con.getStats()
   if(pc!==con||video.paused||video.muted)return
   const audio=[...stats.values()].find(r=>r.type==='inbound-rtp'&&(r.kind||r.mediaType)==='audio')
   if(audio?.packetsReceived&&!Number.isFinite(audio.totalAudioEnergy))return
   const energy=audio?.totalAudioEnergy||0
   if(energy>last){
    quiet=0
    say(only?'Geluid ontvangen.':'Je kijkt mee · geluid ontvangen.')
   }else if(++quiet>=3)say('Geen geluid gemeten. Is het stil bij de tablet? Controleer anders de microfoon.')
   last=energy
  }catch{}
 },2000)
}
video.onplaying=playing
play.onclick=async()=>{
 const con=pc
 video.muted=false
 try{await video.play();if(con===pc)playing()}catch{if(con===pc)prompt()}
}
async function connect(e,offer){
 const con=pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
 let media
 con.ontrack=event=>{
  if(e!==epoch)return
  if(listen&&event.track.kind!=='audio')return
  if(!media)media=listen?new MediaStream():event.streams[0]||new MediaStream()
  if(!media.getTrackById(event.track.id))media.addTrack(event.track)
  if(video.srcObject===media)return
  video.hidden=only;video.srcObject=media;video.muted=false
  video.play().catch(async()=>{
   if(e!==epoch)return
   if(!only){
    video.muted=true
    try{await video.play()}catch{}
   }
   if(e===epoch)prompt()
  })
 }
 con.onconnectionstatechange=()=>{
  if(e!==epoch)return
  if(con.connectionState==='connected'){clearTimeout(timeout);listenControls()}
  else if(listen){silence();talk.hidden=true}
  if(con.connectionState==='failed')finish('Geen verbinding met de tablet. Controleer je netwerk.')
  if(con.connectionState==='disconnected'){
   clearTimeout(timeout)
   timeout=setTimeout(()=>{if(e===epoch&&con.connectionState==='disconnected')finish('De verbinding is weggevallen.')},8000)
  }
 }
 await con.setRemoteDescription({type:'offer',sdp:offer})
 for(const t of con.getTransceivers()){
  t.direction=listen&&t.receiver.track.kind==='video'?'inactive':listen&&duplex?'sendrecv':'recvonly'
 }
 await con.setLocalDescription(await con.createAnswer())
 if(listen&&e===epoch){
  duplex=duplex&&con.getTransceivers().some(t=>t.currentDirection==='sendrecv'&&t.receiver.track.kind==='audio')
  listenControls()
 }
 if(con.iceGatheringState!=='complete')await new Promise(resolve=>{
  const timer=setTimeout(resolve,4500)
  con.onicegatheringstatechange=()=>{if(con.iceGatheringState==='complete'){clearTimeout(timer);resolve()}}
 })
 if(e===epoch)await api('live',{op:'answer',id,viewer,sdp:con.localDescription.sdp})
}
async function check(e){
 try{
  const v=await api('live',{op:'signals'})
  if(e!==epoch)return
  if(!v.id){
   if(id)return finish('De uitzending is afgelopen.')
   say('De tablet zendt nog niet uit. Zodra de uitzending begint, verbind je automatisch.')
  }else if(!id){
   id=v.id;only=listen||v.audioOnly;say('Verbinding maken…')
   const joined=await api('live',{op:'watch',id,listen})
   if(e!==epoch){api('live',{op:'leave',id:v.id,viewer:joined.viewer}).catch(()=>{});return}
   viewer=joined.viewer
   timeout=setTimeout(()=>{if(e===epoch)finish('Verbinden duurt te lang. Probeer het opnieuw.')},30000)
  }else if(v.id!==id||v.viewer!==viewer)return finish('De uitzending is gestopt of op een ander apparaat geopend.')
  else if(v.offer&&!pc){duplex=listen&&v.talk===true;await connect(e,v.offer)}
  if(e===epoch)poll=setTimeout(()=>check(e),!id?6000:pc?3000:1000)
 }catch(err){if(e===epoch)failure(err)}
}
function start(){
 if(started||document.hidden)return
 started=true;retry.hidden=form.hidden=true;stop.hidden=false
 say('Even geduld…');check(++epoch)
}
form.onsubmit=async event=>{
 event.preventDefault()
 const button=el('form button');button.disabled=true
 try{await api('pair',{pin:el('input').value});form.reset();start()}
 catch(err){say(err.status?err.message:'Probeer het opnieuw.')}
 finally{button.disabled=false}
}
if(listen)video.onpause=()=>{if(started&&pc&&video.paused&&video.currentTime>0)finish('Gestopt.')}
stop.onclick=()=>finish('Gestopt.')
retry.onclick=start
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&started){
  if(listen&&pc?.connectionState==='connected'&&!video.paused)silence()
  else finish('Gestopt.')
 }
 else if(!document.hidden&&!epoch)start()
})
window.addEventListener('pagehide',()=>{if(started)finish('Gestopt.')})
start()
