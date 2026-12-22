const date=(t,full=false)=>new Date(t*1000).toLocaleString('nl-NL',{timeZone:'Europe/Amsterdam',...(full?{weekday:'short',day:'numeric',month:'short',year:'numeric'}:{}),hour:'2-digit',minute:'2-digit',second:'2-digit'})
const names={active:'Onderweg',home:'Thuis',incomplete:'Onvolledig',interrupted:'Onderbroken',returned:'Terug bij de opvang'}
export function ridePanel(panel,api,toast){
 panel.innerHTML=`<div class="row wide"><h2>Terugritten</h2><span class="pill" id="rideState"></span></div>
 <p>Van de dagopvang naar huis, binnen de ingestelde taxitijden. Een rit start na twee metingen buiten de opvang en eindigt bij een bruikbare meting binnen 40 meter van huis. De afstand voor de taxibel staat hier los van.</p>
 <small>Per rit blijven GPS-punten, tijdstippen en gemelde nauwkeurigheid bewaard totdat je de rit wist. De tijden zijn meetmomenten. Ontbrekende punten worden niet ingevuld. Alleen gebruiken met toestemming.</small>
 <div class="row"><button id="rideSwitch" class="soft">Registratie instellen</button><button id="rideAll" hidden>Alle ritten</button></div>
 <div id="rideList" class="stack"></div>`
 const el=id=>panel.querySelector('#'+id)
 let enabled=false,busy=false,previous='',all=false
 function render(data){
  if(!data||!panel.isConnected)return
  const key=JSON.stringify(data)
  if(previous===key)return
  previous=key;enabled=data.enabled
  el('rideSwitch').textContent=enabled?'Registratie pauzeren':'Registratie inschakelen'
  el('rideState').textContent=(enabled?'Ingeschakeld':'Uit')+' · '+data.total+' '+(data.total===1?'rit':'ritten')
  el('rideState').className=enabled?'pill':'pill off'
  el('rideAll').hidden=data.total<=10
  el('rideAll').textContent=all?'Laatste 10':'Alle ritten'
  const list=el('rideList')
  list.replaceChildren()
  if(!data.total)list.textContent='Nog geen terugritten geregistreerd.'
  for(const ride of data.recent){
   const row=document.createElement('div')
   row.className='line stack'
   const title=document.createElement('strong'),info=document.createElement('small'),del=document.createElement('button')
   title.textContent=date(ride.start,true)+' · '+names[ride.status]
   info.textContent=[ride.arrival?'Thuis om '+date(ride.arrival)+' · '+Math.round((ride.arrival-ride.start)/60)+' min':'Laatste meting '+date(ride.last),ride.count+' GPS-punten','Langste tussenpauze '+ride.maxGap+' s',ride.gaps?ride.gaps+' onderbreking(en) vanaf 2 minuten':''].filter(Boolean).join(' · ')
   del.type='button';del.className='danger';del.textContent='Rit wissen'
   del.onclick=()=>{if(confirm('Alle punten van de rit van '+date(ride.start,true)+' definitief wissen?'))change('delete',ride.id)}
   row.append(title,info,del);list.append(row)
  }
 }
 async function change(op,id){
  if(busy)return
  busy=true
  try{
   const data=await api('rides',{op,id})
   if(data.total<=10)all=false
   if(!all)data.recent=data.recent.slice(0,10)
   previous='';render(data)
  }catch(e){toast(e.message,true)}
  finally{busy=false}
 }
 el('rideAll').onclick=()=>{all=!all;change('list')}
 el('rideSwitch').onclick=()=>{
  if(confirm(enabled?'Registratie pauzeren? Een lopende rit stopt. Eerdere ritten blijven bewaard.':'Met toestemming de terugritten bewaren tot je ze zelf wist?'))change(enabled?'disable':'enable')
 }
 return data=>{if(!busy&&(!all||!data?.enabled))render(data)}
}
