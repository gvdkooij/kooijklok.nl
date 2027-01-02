package nl.kooijklok.app;

import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Handler;
import android.os.SystemClock;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.ArrayDeque;
import java.util.concurrent.TimeUnit;

// Only report the tablet's own TLS connection port while Beheer is watching.
final class AdbPort {
 private final NsdManager nsd;
 private final Handler main;
 private volatile int found;
 private volatile long expires;
 private volatile String address="";
 private volatile boolean closed;
 private long next;
 private Search current;
 AdbPort(NsdManager manager,Handler handler){nsd=manager;main=handler;}

 // Called on the existing background worker. Some Android builds restrict this property.
 private static int property(){
  Process proc=null;
  try{
   proc=new ProcessBuilder("/system/bin/getprop","service.adb.tls.port").start();
   if(!proc.waitFor(350,TimeUnit.MILLISECONDS)||proc.exitValue()!=0)return 0;
   try(BufferedReader in=new BufferedReader(new InputStreamReader(proc.getInputStream()))){
    int port=Integer.parseInt(in.readLine());
    return port>0&&port<=65535?port:0;
   }
  }catch(Exception ignored){return 0;}
  finally{if(proc!=null)proc.destroy();}
 }

 int read(boolean enabled,String ip){
  if(closed)return 0;
  if(!enabled||!ip.equals(address)){
   address=ip;found=0;expires=next=0;
   main.post(()->{if(current!=null)current.stop();});
  }
  if(!enabled)return 0;
  long now=SystemClock.elapsedRealtime();
  if(now>=next){
   next=now+12000;
   int value=property();
   if(value>0){found=value;expires=now+16000;}
   else if(nsd!=null&&!ip.isEmpty())main.post(()->{
    if(closed||!ip.equals(address)||current!=null)return;
    current=new Search(ip);current.start();
   });
  }
  return now<expires?found:0;
 }

 void close(){closed=true;if(current!=null)current.stop();}

 // Android DNS-SD fallback. Ignore pairing services and results from other devices.
 private final class Search implements NsdManager.DiscoveryListener {
  final String ip;
  final ArrayDeque<NsdServiceInfo> pending=new ArrayDeque<>();
  boolean resolving;
  final Runnable timeout=this::stop;
  Search(String ip){this.ip=ip;}
  void start(){
   try{
    nsd.discoverServices("_adb-tls-connect._tcp",NsdManager.PROTOCOL_DNS_SD,this);
    main.postDelayed(timeout,6500);
   }catch(RuntimeException ignored){stop();}
  }
  void stop(){
   if(current!=this)return;
   current=null;main.removeCallbacks(timeout);pending.clear();
   try{nsd.stopServiceDiscovery(this);}catch(RuntimeException ignored){}
  }
  public void onDiscoveryStarted(String type){}
  public void onDiscoveryStopped(String type){}
  public void onStartDiscoveryFailed(String type,int error){main.post(this::stop);}
  public void onStopDiscoveryFailed(String type,int error){}
  public void onServiceLost(NsdServiceInfo info){}
  public void onServiceFound(NsdServiceInfo info){
   main.post(()->{
    if(current!=this||pending.size()>=12)return;
    pending.add(info);resolveNext();
   });
  }
  void resolveNext(){
   if(current!=this||resolving||pending.isEmpty())return;
   resolving=true;
   try{
    nsd.resolveService(pending.remove(),new NsdManager.ResolveListener(){
     public void onResolveFailed(NsdServiceInfo info,int error){main.post(()->finish(null));}
     public void onServiceResolved(NsdServiceInfo info){main.post(()->finish(info));}
    });
   }catch(RuntimeException ignored){resolving=false;resolveNext();}
  }
  void finish(NsdServiceInfo info){
   if(current!=this||closed||!ip.equals(address))return;
   resolving=false;
   if(info!=null&&info.getHost()!=null&&ip.equals(info.getHost().getHostAddress())
     &&info.getPort()>0&&info.getPort()<=65535){
    found=info.getPort();expires=SystemClock.elapsedRealtime()+16000;stop();
   }else resolveNext();
  }
 }
}
