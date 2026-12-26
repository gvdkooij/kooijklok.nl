self.addEventListener('push',event=>{
 const test=event.data?.text()==='test'
 event.waitUntil(self.registration.showNotification(test?'Taxibel · Test':'Taxi dichtbij',{
  body:test?'De meldingen werken. Dit is een test.':'De taxi is in de buurt.',
  tag:test?'test':'taxi',icon:'./icon.png'
 }))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(clients.openWindow('/taxi/'))
})
