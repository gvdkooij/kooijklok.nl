export function active(r,now){
 const t=now.toTimeString().slice(0,5),d=new Date(now)
 if(r.start<r.end && (t<r.start||t>=r.end))return false
 if(r.start>r.end){if(t>=r.end&&t<r.start)return false;if(t<r.end)d.setDate(d.getDate()-1)}
 const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
 return r.days.includes(String(d.getDay()||7))&&(!r.from||date>=r.from)&&(!r.to||date<=r.to)
}
export function photo(s,d){
 const list=new Set()
 for(const r of Object.values(s.rules))if(active(r,d)){
  if(r.photo)list.add(r.photo)
  else for(const [id,p] of Object.entries(s.photos))if(p.album===r.album)list.add(id)
 }
 return [...list][Math.floor(d.getTime()/1000/s.seconds)%list.size]||''
}
export async function events(ics,now=new Date()){
 if(!ics)return []
 const {default:I}=await import('./agenda-lib.js')
 const cal=new I.Component(I.parse(ics)),end=new Date(now)
 end.setDate(end.getDate()+7)
 for(const z of cal.getAllSubcomponents('vtimezone'))I.TimezoneService.register(z)
 const results=[],all=cal.getAllSubcomponents('vevent'),exceptions=new Map()
 for(const c of all)if(c.hasProperty('recurrence-id')){
  const id=c.getFirstPropertyValue('uid')
  if(!exceptions.has(id))exceptions.set(id,[])
  exceptions.get(id).push(c)
 }
 for(const c of all){
  if(c.hasProperty('recurrence-id')||c.getFirstPropertyValue('status')==='CANCELLED')continue
  try{
   const ev=new I.Event(c,{exceptions:exceptions.get(c.getFirstPropertyValue('uid'))||[]})
   const add=(start,finish,item)=>{
    const at=start.toJSDate(),until=finish.toJSDate()
    if(at<=end&&Math.max(+until,+at+60000)>now&&item.component.getFirstPropertyValue('status')!=='CANCELLED'){
     results.push({at,until,day:start.isDate,title:item.summary||'Afspraak'})
    }
   }
   if(!ev.isRecurring())add(ev.startDate,ev.endDate,ev)
   else{
    const it=ev.iterator()
    for(let i=0;i<20000;i++){
     const next=it.next();if(!next||next.toJSDate()>end)break
     const o=ev.getOccurrenceDetails(next);add(o.startDate,o.endDate,o.item)
    }
   }
  }catch{}
 }
 return results.sort((a,b)=>a.at-b.at)
}
export function eventLabel(e){
 const date=e.at.toDateString()===new Date().toDateString()?'Vandaag':e.at.toLocaleDateString('nl-NL',{weekday:'short',day:'numeric',month:'short'})
 return date+(e.day?'':' '+e.at.toTimeString().slice(0,5))+' · '+e.title
}
