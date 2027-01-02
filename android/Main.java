package nl.kooijklok.app;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.media.*;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.*;
import java.io.*;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.util.concurrent.*;
import org.json.*;

public class Main extends Activity {
 static final String BASE="https://kooijklok.nl/";
 final Handler h=new Handler(Looper.getMainLooper());
 final ExecutorService io=Executors.newSingleThreadExecutor();
 SharedPreferences prefs;
 FrameLayout root;
 WebView clock,cam;
 TextView fallback,black;
 View startup;
 Button stop;
 AudioManager audio;
 String key="",showing="clock";
 volatile boolean front; boolean locked=true,night,loaded,busy,allowed;
 long last,attempt,next;
 String taps="";
 AlertDialog menu;
 EditText pin;
 Button link;
 private AdbPort adbPort;
 public void onCreate(Bundle b){
  super.onCreate(b);
  adbPort=new AdbPort(getSystemService(android.net.nsd.NsdManager.class),h);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  audio=getSystemService(AudioManager.class);
  prefs=getSharedPreferences("clock",0);record("Kooijklok geopend");
  root=new FrameLayout(this);root.setBackgroundColor(Color.BLACK);setContentView(root);
  key=prefs.getString("key","");
  if(key.isEmpty())pair();else launch();
  if(a10){taxiLed=new TaxiLed(this,this::setDock);watchPower();}
  tick.run();
 }
 void immerse(){
  WindowInsetsController c=getWindow().getInsetsController();
  if(c!=null){c.setSystemBarsBehavior(2);c.hide(WindowInsets.Type.systemBars());}
 }
 void syncLock(){
  if(Edges.owner!=this)return;
  boolean focused=front&&hasWindowFocus()&&(menu==null||!menu.isShowing());
  Edges.set(focused&&clock!=null&&locked);
  if(focused)immerse();
 }
 public void onWindowFocusChanged(boolean f){
  super.onWindowFocusChanged(f);
  if(f){syncLock();h.post(this::syncLock);}else Edges.set(false);
 }
 protected void onResume(){super.onResume();front=true;Edges.owner=this;syncLock();if(a10){quiet();restartDock();}}
 protected void onPause(){cancelFix();if(a10)taxiLed.cancel();front=false;if(Edges.owner==this){Edges.owner=null;Edges.set(false);}end();super.onPause();}
 protected void onDestroy(){adbPort.close();if(watchingPower)unregisterReceiver(power);h.removeCallbacksAndMessages(null);io.shutdownNow();if(clock!=null)clock.destroy();super.onDestroy();}
 public void onBackPressed(){if(cam!=null)end();else if(!locked||key.isEmpty())options();}
 public boolean dispatchTouchEvent(MotionEvent e){
  if(clock!=null&&((cam==null&&locked)||(cam!=null&&(e.getY()<stop.getTop()||e.getY()>stop.getBottom()||e.getX()<stop.getLeft()||e.getX()>stop.getRight())))){immerse();return true;}
  return super.dispatchTouchEvent(e);
 }
 public boolean dispatchKeyEvent(KeyEvent e){
  int k=e.getKeyCode();
  if(k!=24&&k!=25)return super.dispatchKeyEvent(e);
  if(e.getAction()==0&&e.getRepeatCount()==0){
   long n=SystemClock.elapsedRealtime();
   if(n-last>1800)taps="";
   last=n;
   taps+=k==24?"+":"-";
   if(taps.length()>6)taps=taps.substring(1);
   if(taps.length()==6){
    String code=taps;
    if(menu!=null&&menu.isShowing()){
     if(code.equals("+-+-+-"))menu.dismiss();
     return true;
    }
    switch(code){
     case "+-+-+-":options();break;
     case "+++---":openSettings(new Intent(android.provider.Settings.ACTION_WIFI_SETTINGS));break;
     case "---+++":options(1);break;
     case "++--++":options(2);break;
     case "--++--":
      if(cam!=null)options();
      else if(clock!=null&&!night)confirm();
      else Toast.makeText(this,"Babyfoon niet beschikbaar",Toast.LENGTH_LONG).show();
      break;
     case "+--++-":options(3);break;
     default:return true;
    }
    taps="";
   }
  }
  return true;
 }
 void openSettings(Intent intent){
  locked=true;Edges.set(false);
  try{startActivity(intent);}
  catch(RuntimeException ex){syncLock();Toast.makeText(this,"Niet beschikbaar",Toast.LENGTH_LONG).show();}
 }
 String batteryText(){
  Intent i=registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
  if(i==null)return "Accustatus onbekend";
  int pct=i.getIntExtra("level",0)*100/Math.max(1,i.getIntExtra("scale",100));
  int status=i.getIntExtra("status",0),plug=i.getIntExtra("plugged",0);
  String state=status==BatteryManager.BATTERY_STATUS_FULL?"Vol":status==BatteryManager.BATTERY_STATUS_CHARGING?"Wordt opgeladen":"Laadt niet op";
  return pct+"%   ·   "+state+"\n"+(plug==0?"Geen voeding":plug==2?"USB":plug==1?"Netvoeding":"Externe voeding");
 }
 void slider(LinearLayout body,boolean light){
  int max=light?100:Math.max(1,audio.getStreamMaxVolume(3));
  int value=light?prefs.getInt("light",75):audio.getStreamVolume(3);
  String name=light?"Schermhelderheid":"Mediavolume";
  TextView caption=label(name+"   "+Math.round(value*100f/max)+"%",25);
  caption.setBackgroundColor(Color.TRANSPARENT);
  body.addView(caption);
  SeekBar bar=new SeekBar(this);
  bar.setContentDescription(name);bar.setMax(max);bar.setMin(light?1:0);bar.setProgress(value);
  bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
   public void onStartTrackingTouch(SeekBar b){}
   public void onStopTrackingTouch(SeekBar b){}
   public void onProgressChanged(SeekBar b,int v,boolean user){
    if(!user)return;
    if(light){
     prefs.edit().putInt("light",v).apply();
     WindowManager.LayoutParams p=menu.getWindow().getAttributes();
     p.screenBrightness=v/100f;menu.getWindow().setAttributes(p);
    }else audio.setStreamVolume(3,v,0);
    caption.setText(name+"   "+Math.round(v*100f/max)+"%");
   }
  });
  body.addView(bar,-1,dp(78));
 }
 void options(){options(0);}
 void options(int mode){
  if(menu!=null&&menu.isShowing())return;
  locked=false;Edges.set(false);
  ScrollView scroll=new ScrollView(this);
  LinearLayout body=new LinearLayout(this);
  body.setOrientation(LinearLayout.VERTICAL);
  body.setPadding(dp(24),dp(24),dp(24),dp(24));
  body.setBackgroundColor(0xff101b26);
  scroll.addView(body);
  TextView title=label(new String[]{"Kooijklok · Beheer","Technisch beheer","Batterij en laadstatus","Scherm en geluid"}[mode],34);
  title.setBackgroundColor(Color.TRANSPARENT);
  title.setTypeface(Typeface.DEFAULT_BOLD);
  title.setPadding(0,0,0,dp(18));
  body.addView(title);
  final AlertDialog dialog=new AlertDialog.Builder(this).setView(scroll).create();
  menu=dialog;
  String[] names={"Wifi-netwerk toevoegen", "Klok vernieuwen",
   cam==null?"Babyfoon starten…":"Babyfoon stoppen","Startscherm kiezen",
   "Android-instellingen","Terug naar klok en blokkeren"};
  if(mode==1){
   boolean wifi=android.provider.Settings.Global.getInt(getContentResolver(),"adb_wifi_enabled",0)==1;
   names=new String[]{"ADB · ontwikkelaarsopties","Tailscale","Locatie en wifinaam","Terug naar klok en blokkeren"};
   TextView status=label("Draadloze ADB staat "+(wifi?"aan":"uit")+" · Kies Wireless debugging in de ontwikkelaarsopties",21);
   status.setBackgroundColor(Color.TRANSPARENT);body.addView(status);
  }
  if(mode==2||mode==3)names=new String[]{"Terug naar klok en blokkeren"};
  if(mode==2){
   TextView battery=label(batteryText(),32);
   battery.setBackgroundColor(Color.TRANSPARENT);battery.setPadding(0,dp(18),0,dp(28));body.addView(battery);
   h.postDelayed(new Runnable(){public void run(){
    if(dialog.isShowing()){battery.setText(batteryText());h.postDelayed(this,2000);}
   }},2000);
  }
  if(mode==3){slider(body,true);slider(body,false);}
  int width=getWindowManager().getCurrentWindowMetrics().getBounds().width();
  int columns=width>=dp(800)?2:1;
  LinearLayout row=null;
  for(int n=0;n<names.length;n++){
   if(n%columns==0){row=new LinearLayout(this);body.addView(row);}
   final int i=n;
   boolean close=i==names.length-1;
   Button button=new Button(this);
   button.setAllCaps(false);
   button.setText(names[i]);
   button.setTextSize(26);
   button.setTextColor(i==0&&!close?0xff082335:Color.WHITE);
   button.setBackgroundTintList(android.content.res.ColorStateList.valueOf(
    close?0xff146953:i==0?0xff87d8ff:0xff30465b));
   button.setMinHeight(dp(112));
   button.setOnClickListener(v->{
    dialog.dismiss();
    if(close)return;
    if(mode==1){
     if(i==2){shareLocation();return;}
     openSettings(i==0?new Intent(android.provider.Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS):
      new Intent(Intent.ACTION_MAIN).setClassName("com.tailscale.ipn","com.tailscale.ipn.MainActivity"));
     return;
    }
    if(i==1&&clock!=null)refresh();
    if(i==2){if(cam!=null)end();else if(clock!=null&&!night)confirm();}
    if(i==0||i==3||i==4){
     String action=i==0?android.provider.Settings.ACTION_WIFI_SETTINGS:
      i==3?android.provider.Settings.ACTION_HOME_SETTINGS:android.provider.Settings.ACTION_SETTINGS;
     try{startActivity(new Intent(action));}
     catch(ActivityNotFoundException ex){Toast.makeText(this,"Instellingen niet beschikbaar",Toast.LENGTH_LONG).show();}
    }
   });
   LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);
   lp.setMargins(dp(5),dp(4),dp(5),dp(4));
   row.addView(button,lp);
  }
  dialog.show();
  dialog.getWindow().setLayout(Math.min(dp(1120),width*94/100),-2);
  Runnable timeout=dialog::dismiss;
  h.postDelayed(timeout,30000);
  dialog.setOnDismissListener(d->{
   h.removeCallbacks(timeout);
   if(menu==dialog){menu=null;locked=true;taps="";h.post(this::syncLock);}
  });
  menu.setOnKeyListener((d,k,e)->{if(k!=24&&k!=25)return false;dispatchKeyEvent(e);return true;});
 }
 TextView label(String t,int size){
  TextView v=new TextView(this);v.setText(t);v.setTextColor(Color.WHITE);v.setTextSize(size);v.setGravity(17);v.setBackgroundColor(Color.BLACK);return v;
 }
 void pair(){
  LinearLayout box=new LinearLayout(this);box.setOrientation(1);box.setGravity(17);
  box.addView(label("Kooijklok",40));
  box.addView(label("Open kooijklok.nl/beheer op je telefoon.\nKies Tablet → Koppelcode maken.",20));
  pin=new EditText(this);pin.setHint("8 cijfers");pin.setInputType(2);pin.setGravity(17);box.addView(pin,420,-2);
  link=new Button(this);link.setText("Koppelen");box.addView(link);
  link.setOnClickListener(v->{
   String p=pin.getText().toString();if(!p.matches("[0-9]{8}")){pin.setError("Vul 8 cijfers in");return;}
   link.setEnabled(false);io.execute(()->{
    try{
     String token=request("link",new JSONObject().put("pin",p)).getString("token");
     if(!token.matches("[a-f0-9]{64}"))throw new IOException();
     prefs.edit().putString("key",token).commit();
     runOnUiThread(()->{if(!isDestroyed()){key=token;launch();}});
    }catch(Exception ex){runOnUiThread(()->{link.setEnabled(true);pin.setError("Controleer wifi en koppelcode");});}
   });
  });root.addView(box);
 }
 JSONObject request(String op,JSONObject b)throws Exception{
  HttpsURLConnection c=(HttpsURLConnection)new URL(BASE+"api.php?do=tablet-"+op).openConnection();
  try{
   c.setConnectTimeout(6000);c.setReadTimeout(8000);c.setInstanceFollowRedirects(false);
   c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("X-Klok","1");
   if(!key.isEmpty())c.setRequestProperty("Cookie","__Host-klok="+key);
   try(OutputStream o=c.getOutputStream()){o.write(b.toString().getBytes("UTF-8"));}
   if(c.getResponseCode()==401)return new JSONObject().put("revoked",true);
   try(Scanner r=new Scanner(c.getInputStream(),"UTF-8")){return new JSONObject(r.useDelimiter("\\A").next());}
  }finally{c.disconnect();}
 }
 WebView browser(){
  WebView w=new WebView(this);w.setBackgroundColor(Color.BLACK);WebSettings s=w.getSettings();
  s.setUserAgentString(s.getUserAgentString()+" KooijklokApp/1.4");s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMediaPlaybackRequiresUserGesture(false);
  w.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return r.isForMainFrame()&&!r.getUrl().toString().equals(w==clock?BASE:BASE+"baby.php");}
   public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e){if(w==clock&&r.isForMainFrame())offline();}
   public void onReceivedHttpError(WebView w,WebResourceRequest r,WebResourceResponse e){if(w==clock&&r.isForMainFrame())offline();}
   public void onPageFinished(WebView w,String url){
    if(w==clock&&BASE.equals(url))w.evaluateJavascript("!!(document.querySelector('#day')?.textContent && document.querySelector('#date')?.textContent && document.querySelector('#minute')?.hasAttribute('transform') && !document.documentElement.hidden)",v->{
     if(w!=clock||isDestroyed())return;
     if("true".equals(v)){record("Klokpagina geladen");loaded=true;fallback.setVisibility(8);finishStartup();}
     else offline();
    });
   }
  });return w;
 }
 void offline(){if(loaded)record("Lokale klok actief");loaded=false;fallback.setVisibility(0);}
 void finishStartup(){
  if(startup==null)return;
  root.removeView(startup);
  startup=null;
 }
 void showStartup(){
  LinearLayout panel=new LinearLayout(this);
  panel.setOrientation(LinearLayout.VERTICAL);
  panel.setGravity(Gravity.CENTER);
  panel.setBackgroundColor(Color.BLACK);
  TextView title=label("Kooijklok",56);
  title.setTypeface(Typeface.DEFAULT_BOLD);
  panel.addView(title);
  ProgressBar spinner=new ProgressBar(this);
  spinner.setIndeterminate(true);
  spinner.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(0xff70d6ff));
  spinner.setContentDescription("Klok laden");
  int size=dp(48);
  LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(size,size);
  params.topMargin=dp(20);
  panel.addView(spinner,params);
  startup=panel;
  root.addView(panel);
  // Never leave the offline clock covered if the network is slow.
  h.postDelayed(()->{if(startup==panel)finishStartup();},10000);
 }
 void launch(){
  root.removeAllViews();locked=true;clock=browser();root.addView(clock);
  fallback=label("",48);root.addView(fallback);
  showStartup();
  black=label("",1);root.addView(black);black.setVisibility(8);
  attempt=System.currentTimeMillis();
  CookieManager.getInstance().setCookie(BASE,"__Host-klok="+key+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=31536000",ok->{CookieManager.getInstance().flush();refresh();});
 }
 void refresh(){offline();attempt=System.currentTimeMillis();clock.loadUrl(BASE);}
 int careMinutes;
 boolean videoDay;
 long endAt;
 final Runnable stopSession=()->end();
 void confirm(){
  new AlertDialog.Builder(this).setTitle("Babyfoon · kies de duur")
   .setItems(new String[]{"Alleen geluid · 5 minuten","Alleen geluid · 30 minuten","Alleen geluid · 1 uur","Alleen geluid · 2 uur","Alleen geluid · 4 uur","Alleen geluid · 8 uur","Alleen geluid · 24 uur","Beeld en geluid · maximaal 8 uur","Beeld en geluid · 48 uur"},(d,i)->approve(new int[]{5,30,60,120,240,480,1440,0,0}[i],i==8))
   .setNegativeButton("Annuleren",null).show();
 }
 void approve(int minutes,boolean fullDay){
  videoDay=fullDay;
  careMinutes=minutes;
  String notice=minutes>0?"De beheerder kan "+(minutes==1440?"24 uur":minutes+" minuten")+" lang herhaaldelijk luisteren en terugpraten. De camera blijft uit. De rode knop stopt de sessie. ":"De beheerder kan live meekijken, luisteren en terugpraten. ";
  if(fullDay)notice="Camera en microfoon blijven maximaal 48 uur aan, ook tijdens de geplande nachtstand. De beheerder en gekoppelde kijkers kunnen meekijken en luisteren. Stop op elk moment met de rode knop. ";
  new AlertDialog.Builder(this).setTitle(fullDay?"48 uur beeld en geluid starten?":minutes>0?"Zorgmodus starten?":"Beeld en geluid starten?")
   .setMessage(notice+"Start alleen met passende toestemming en zorgafspraken. Stop bij verzet. De app neemt niets op.")
   .setNegativeButton("Annuleren",null).setPositiveButton("Ik heb toestemming",(d,i)->{
    String[] perms=minutes>0?new String[]{"android.permission.RECORD_AUDIO"}:new String[]{"android.permission.CAMERA","android.permission.RECORD_AUDIO"};
    for(String permission:perms)if(checkSelfPermission(permission)!=0){requestPermissions(perms,7);return;}
    allowed=true;startCamera();
   }).show();
 }
 public void onRequestPermissionsResult(int code,String[] p,int[] g){
  super.onRequestPermissionsResult(code,p,g);
  if(code!=7||g.length==0)return;
  for(int result:g)if(result!=0){Toast.makeText(this,"Geen toegang. Babyfoon uit.",Toast.LENGTH_LONG).show();return;}
  h.postDelayed(()->{if(front&&hasWindowFocus()){allowed=true;startCamera();}},500);
 }
 int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 void startCamera(){
  if(!allowed||!front||night||cam!=null||clock==null)return;
  locked=true;cam=browser();
  long duration=(videoDay?2880:careMinutes>0?careMinutes:480)*60000L;
  endAt=SystemClock.elapsedRealtime()+duration;
  h.postDelayed(stopSession,duration);
  final WebView session=cam;
  cam.setBackgroundColor(Color.TRANSPARENT);
  cam.setWebChromeClient(new WebChromeClient(){
   @Override public void onReceivedTitle(WebView view,String title){
    if(cam!=session||careMinutes==0||stop==null)return;
    boolean idle="Kooijklok-wacht".equals(title);
    String until=java.time.ZonedDateTime.now(java.time.ZoneId.of("Europe/Amsterdam"))
     .plusSeconds(Math.max(0,endAt-SystemClock.elapsedRealtime())/1000)
     .format(java.time.format.DateTimeFormatter.ofPattern("HH:mm"));
    stop.setAllCaps(false);
    stop.setText(idle?"Zorgmodus · "+until+"\nStoppen":"STOP GELUID");
    stop.setTextSize(idle?13:15);
    stop.setPadding(0,0,0,0);
    stop.setBackgroundColor(idle?0xff263744:0xffa82024);
    stop.setLayoutParams(new FrameLayout.LayoutParams(dp(idle?132:176),dp(idle?48:76),
     Gravity.RIGHT|(idle?Gravity.BOTTOM:Gravity.TOP)));
   }
   public void onPermissionRequest(PermissionRequest r){
    if(!allowed||!front||cam!=session||SystemClock.elapsedRealtime()>=endAt||!BASE.equals(r.getOrigin().toString().replaceFirst("/$","")+"/")){r.deny();return;}
    for(String x:r.getResources())if(!x.equals(r.RESOURCE_AUDIO_CAPTURE)&&(careMinutes>0||!x.equals(r.RESOURCE_VIDEO_CAPTURE))){r.deny();return;}
    r.grant(r.getResources());
   }
  });
  root.addView(cam,new FrameLayout.LayoutParams(-1,dp(76)));
  stop=new Button(this);stop.setText(careMinutes>0?"STOP GELUID":videoDay?"STOP VIDEO 48 U":"STOP BABYFOON");stop.setBackgroundColor(0xffa82024);stop.setTextColor(-1);stop.setOnClickListener(v->end());
  root.addView(stop,new FrameLayout.LayoutParams(dp(176),dp(76),Gravity.RIGHT));
  record("Babyfoonvenster geopend "+(careMinutes>0?"alleen geluid":"beeld en geluid"));cam.loadUrl(BASE+"baby.php"+(careMinutes>0?"#audio="+careMinutes:videoDay?"#video=2880":""));
 }
 void end(){
  allowed=false;h.removeCallbacks(stopSession);if(cam==null)return;
  record("Babyfoonvenster gesloten");root.removeView(stop);root.removeView(cam);cam.destroy();cam=null;stop=null;locked=true;
 }
 WindowManager.LayoutParams resetBrightness(){WindowManager.LayoutParams p=getWindow().getAttributes();p.screenBrightness=-1;return p;}
 void apply(JSONObject r){
  if(r.optBoolean("revoked")){
   Edges.set(false);end();prefs.edit().clear().apply();key="";root.removeAllViews();clock.destroy();clock=null;getWindow().setAttributes(resetBrightness());
   CookieManager.getInstance().removeAllCookies(null);pair();return;
  }
  logAck=r.optString("logId");
  if(r.optBoolean("preview")){
   long now=SystemClock.elapsedRealtime();
   next=Math.min(next,now+(previewUntil>now?2600:0));
   previewUntil=now+8000;
  }else previewUntil=0;
  JSONObject n=r.optJSONObject("night");
  if(n!=null)prefs.edit().putBoolean("on",n.optBoolean("on")).putString("start",n.optString("start")).putString("end",n.optString("end")).apply();
  JSONArray q=r.optJSONArray("commands");
  for(int i=0;q!=null&&i<q.length();i++){
   JSONObject cmd=q.optJSONObject(i);int v=Math.max(0,Math.min(100,cmd.optInt("value")));
   String op=cmd.optString("op");
   record("Beheeropdracht "+op);switch(op){
    case "reload":refresh();break;
    case "lock":case "unlock":locked=op.equals("lock");if(locked&&menu!=null)menu.dismiss();syncLock();break;
    case "auto":case "dark":case "wake":prefs.edit().putString("mode",op).apply();break;
    case "brightness":prefs.edit().putInt("light",Math.max(1,v)).apply();break;
    case "volume":audio.setStreamVolume(3,Math.round(v*audio.getStreamMaxVolume(3)/100f),0);break;
    case "sound":if(front){ToneGenerator t=new ToneGenerator(3,65);t.startTone(ToneGenerator.TONE_PROP_BEEP2,700);h.postDelayed(t::release,1000);}break;
   }
  }
 }
 // Render only the clock view. Never capture Android, other apps or the camera view.
 volatile long previewUntil;
 Bitmap preview(){
  if(!front||!hasWindowFocus()||night||SystemClock.elapsedRealtime()>=previewUntil)return null;
  View source=startup!=null?startup:(loaded?clock:fallback);
  if(source.getWidth()<1||source.getHeight()<1||!source.isShown())return null;
  float scale=Math.min(1f,960f/Math.max(source.getWidth(),source.getHeight()));
  Bitmap frame=Bitmap.createBitmap(Math.round(source.getWidth()*scale),Math.round(source.getHeight()*scale),Bitmap.Config.ARGB_8888);
  Canvas canvas=new Canvas(frame);
  canvas.scale(scale,scale);
  source.draw(canvas);
  return frame;
 }
 private TaxiLed taxiLed;
 // Measurements are refreshed only during an authenticated tablet view.
 long nextFix;
 volatile android.location.Location recentFix;
 volatile CancellationSignal locating;
 synchronized void cancelFix(){
  if(locating!=null)locating.cancel();
  locating=null;nextFix=0;recentFix=null;
 }
 synchronized void locate(JSONObject d)throws Exception{
  android.location.LocationManager manager=getSystemService(android.location.LocationManager.class);
  boolean fine=checkSelfPermission("android.permission.ACCESS_FINE_LOCATION")==0;
  boolean coarse=checkSelfPermission("android.permission.ACCESS_COARSE_LOCATION")==0;
  boolean enabled=manager.isLocationEnabled();
  d.put("access",!fine&&!coarse?"none":!enabled?"off":fine?"fine":"coarse");
  if(!enabled||(!fine&&!coarse)){cancelFix();return;}
  if(!front||SystemClock.elapsedRealtime()>=previewUntil)return;
  String provider=null;
  for(String p:new String[]{"fused","network","gps","passive"}){
   if(!fine&&p.equals("gps"))continue;
   try{
    if(!manager.isProviderEnabled(p))continue;
    if(provider==null&&!p.equals("passive"))provider=p;
    android.location.Location l=manager.getLastKnownLocation(p);
    if(l!=null&&(recentFix==null||l.getTime()>recentFix.getTime()))recentFix=l;
   }catch(RuntimeException ignored){}
  }
  if(recentFix!=null){
   d.put("lat",recentFix.getLatitude()).put("lon",recentFix.getLongitude()).put("when",recentFix.getTime()/1000);
   if(recentFix.hasAccuracy())d.put("accuracy",Math.round(recentFix.getAccuracy()));
  }
  long now=SystemClock.elapsedRealtime();
  if(provider!=null&&now>=nextFix&&locating==null){
   nextFix=now+120000;
   CancellationSignal c=new CancellationSignal();locating=c;
   h.postDelayed(()->{if(locating==c){c.cancel();locating=null;}},25000);
   manager.getCurrentLocation(provider,c,getMainExecutor(),l->{
    if(locating!=c)return;
    locating=null;
    if(l!=null&&front&&(recentFix==null||l.getTime()>=recentFix.getTime()))recentFix=l;
   });
  }
 }
 void readings(JSONObject data,boolean watching){
  JSONObject d=new JSONObject();
  try{
   data.put("info",d);
   d.put("model",Build.MANUFACTURER+" "+Build.MODEL).put("os",Build.VERSION.RELEASE).put("patch",Build.VERSION.SECURITY_PATCH)
    .put("app",getPackageManager().getPackageInfo(getPackageName(),0).versionName)
    .put("uptime",SystemClock.elapsedRealtime()/1000).put("zone",TimeZone.getDefault().getID());
   Intent b=registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
   if(b!=null){
    for(String k:new String[]{"status","health","plugged","temperature","voltage"})if(b.hasExtra(k))d.put(k,b.getIntExtra(k,0));
    d.put("tech",b.getStringExtra("technology"));
   }
   BatteryManager bm=getSystemService(BatteryManager.class);
   int charge=bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER);
   if(charge>0)d.put("mah",charge/1000);
   PowerManager pm=getSystemService(PowerManager.class);
   d.put("saving",pm.isPowerSaveMode()).put("thermal",pm.getCurrentThermalStatus()).put("awake",pm.isInteractive());
   ActivityManager.MemoryInfo mem=new ActivityManager.MemoryInfo();
   getSystemService(ActivityManager.class).getMemoryInfo(mem);
   StatFs fs=new StatFs(getFilesDir().getPath());
   d.put("ramFree",mem.availMem/1048576).put("ram",mem.totalMem/1048576).put("low",mem.lowMemory)
    .put("free",fs.getAvailableBytes()/1048576).put("disk",fs.getTotalBytes()/1048576);
   d.put("adb",android.provider.Settings.Global.getInt(getContentResolver(),"adb_wifi_enabled",0)==1);
   d.put("dnd",getSystemService(NotificationManager.class).getCurrentInterruptionFilter());
   d.put("muted",audio.isStreamMute(3)).put("micOff",audio.isMicrophoneMute());
  }catch(Exception ignored){}
  try{if(watching)locate(d);else if(checkSelfPermission("android.permission.ACCESS_COARSE_LOCATION")!=0)d.put("access","none");else if(!getSystemService(android.location.LocationManager.class).isLocationEnabled())d.put("access","off");else d.put("access",checkSelfPermission("android.permission.ACCESS_FINE_LOCATION")==0?"fine":"coarse");}catch(Exception ignored){}
  try{
   android.net.ConnectivityManager cm=getSystemService(android.net.ConnectivityManager.class);
   android.net.NetworkCapabilities cap=cm.getNetworkCapabilities(cm.getActiveNetwork());
   if(cap!=null)d.put("vpn",cap.hasTransport(4)).put("internet",cap.hasCapability(16)).put("metered",cm.isActiveNetworkMetered());
   android.net.wifi.WifiManager wm=getApplicationContext().getSystemService(android.net.wifi.WifiManager.class);
   d.put("wifi",wm.isWifiEnabled());
   if(!wm.isWifiEnabled())return;
   android.net.wifi.WifiInfo w=wm.getConnectionInfo();
   if(w==null||w.getSupplicantState()!=android.net.wifi.SupplicantState.COMPLETED)return;
   d.put("connected",true);
   if(w.getRssi()>-127)d.put("rssi",w.getRssi());
   if(w.getFrequency()>0)d.put("freq",w.getFrequency());
   if(w.getLinkSpeed()>0)d.put("speed",w.getLinkSpeed());
   int ip=w.getIpAddress();
   if(ip!=0)d.put("ip",(ip&255)+"."+((ip>>8)&255)+"."+((ip>>16)&255)+"."+((ip>>24)&255));
   String name=w.getSSID();
   if(front&&"fine".equals(d.optString("access"))&&name!=null&&!name.equals("<unknown ssid>"))
    d.put("ssid",name.replaceAll("^\"|\"$",""));
  }catch(Exception ignored){}
 }

 String logAck="";
 Boolean reachable;
 final Map<String,String> states=new HashMap<>();
 void record(String msg){
  String rows=prefs.getString("events","")+java.time.Instant.now().toString()+" "+msg+"\n";
  if(rows.split("\n").length>500)rows=rows.substring(rows.indexOf('\n')+1);
  prefs.edit().putString("events",rows).putString("eventId",UUID.randomUUID().toString()).apply();
 }
 void state(String name,String value){
  if(!value.equals(states.put(name,value)))record(name+" "+value);
 }
 void shareLocation(){
  boolean granted=checkSelfPermission("android.permission.ACCESS_COARSE_LOCATION")==0;
  new AlertDialog.Builder(this).setTitle("Locatie en wifinaam in Beheer")
   .setMessage("De beheerder ziet de laatste positie en netwerknaam. Bij een geopend tabletoverzicht vraagt de klok een nieuwe positie op. Geen routehistorie. Trek de toestemming in via Android → Apps → Kooijklok → Rechten.")
   .setPositiveButton(granted?"Rechten beheren":"Toestaan",(dialog,id)->{
    if(granted)openSettings(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,android.net.Uri.parse("package:"+getPackageName())));
    else requestPermissions(new String[]{"android.permission.ACCESS_COARSE_LOCATION","android.permission.ACCESS_FINE_LOCATION"},9);
   }).setNegativeButton("Terug",null).show();
 }
 void pulse(){
  long started=SystemClock.elapsedRealtime();
  busy=true;
  BatteryManager bat=getSystemService(BatteryManager.class);
  JSONObject data=new JSONObject();
  try{
   data.put("dockReady",isDocked()).put("previewCapable",true).put("focused",hasWindowFocus()).put("battery",bat.getIntProperty(4)).put("charging",bat.isCharging()).put("locked",locked)
    .put("volume",audio.getStreamVolume(3)*100/Math.max(1,audio.getStreamMaxVolume(3))).put("brightness",prefs.getInt("light",75))
    .put("mode",prefs.getString("mode","auto")).put("screen",!front?"background":night?"night":!loaded?"offline":showing).put("baby",cam!=null);
  }catch(Exception ignored){}
  boolean watching=front&&SystemClock.elapsedRealtime()<previewUntil;
  try{
   if(a10){
    int pins=dockFlag("action_pogo_pin_connect_status");
    int bt=dockFlag("action_pogo_pin_connect_bluetooth_status");
    if(pins>=0)data.put("dockPins",pins==1);
    if(bt>=0)data.put("dockBluetooth",bt==1);
    state("Dockcontacten",dockLabel(pins));
    state("Dock via bluetooth",dockLabel(bt));
   }
   state("Scherm",night?"nacht":"dag");
   state("App",front?"voorgrond":"achtergrond");
   state("Laden",bat.isCharging()?"ja":"nee");
   data.put("edges",Edges.current!=null&&Edges.current.blocked).put("nightActive",night);
   String id=prefs.getString("eventId","");
   if(!logAck.equals(id))data.put("logId",id).put("events",prefs.getString("events",""));
  }catch(Exception ignored){}
  Bitmap snapshot=null;
  try{snapshot=preview();}catch(RuntimeException ignored){}
  final Bitmap frame=snapshot;
  io.execute(()->{
   readings(data,watching);
   try{
    JSONObject info=data.getJSONObject("info");
    int port=adbPort.read(watching&&info.optBoolean("adb"),info.optString("ip"));
    if(watching){
     info.put("adbPortChecked",true);
     if(port>0)info.put("adbPort",port);
    }
   }catch(Exception ignored){}
   if(frame!=null){
    try{
     ByteArrayOutputStream bytes=new ByteArrayOutputStream();
     if(frame.compress(Bitmap.CompressFormat.JPEG,78,bytes)&&bytes.size()<450000)
      data.put("clockOnly",true).put("frame",android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP));
    }catch(Exception ignored){}finally{frame.recycle();}
   }
   JSONObject result=null;try{result=request("pulse",data);}catch(Exception ignored){}
   JSONObject r=result;
   runOnUiThread(()->{busy=false;if(!isDestroyed()&&clock!=null){if(reachable==null||reachable!=(r!=null)){reachable=r!=null;record(reachable?"Server bereikbaar":"Geen antwoord van server");}if(r!=null)apply(r);if(a10)taxiLed.accept(front&&!night&&cam==null&&r!=null?r.optJSONObject("signal"):null,started); }});
  });
 }
 // Same off command as Caxilysh A10 Settings > AI dock mode > Light effects.
 // Device-specific: never issue it on other hardware.
 private static final String POGO="com.android.server.permission.POGO_PIN_SERVICE";
 private final boolean a10="Caxilysh".equalsIgnoreCase(Build.BRAND)&&"A10".equals(Build.MODEL)
    &&"A10".equals(Build.DEVICE)&&Build.VERSION.SDK_INT==34;
 private void quiet(){
  NotificationManager nm=getSystemService(NotificationManager.class);
  if(!nm.isNotificationPolicyAccessGranted())return;
  try{
   NotificationManager.Policy p=nm.getNotificationPolicy();
   int hide=NotificationManager.Policy.SUPPRESSED_EFFECT_FULL_SCREEN_INTENT
     |NotificationManager.Policy.SUPPRESSED_EFFECT_LIGHTS
     |NotificationManager.Policy.SUPPRESSED_EFFECT_PEEK
     |NotificationManager.Policy.SUPPRESSED_EFFECT_STATUS_BAR
     |NotificationManager.Policy.SUPPRESSED_EFFECT_BADGE
     |NotificationManager.Policy.SUPPRESSED_EFFECT_AMBIENT
     |NotificationManager.Policy.SUPPRESSED_EFFECT_NOTIFICATION_LIST;
   if((p.suppressedVisualEffects&hide)!=hide)
    nm.setNotificationPolicy(new NotificationManager.Policy(p.priorityCategories,
      p.priorityCallSenders,p.priorityMessageSenders,p.suppressedVisualEffects|hide,p.priorityConversationSenders));
   if(nm.getCurrentInterruptionFilter()!=NotificationManager.INTERRUPTION_FILTER_ALARMS &&
      nm.getCurrentInterruptionFilter()!=NotificationManager.INTERRUPTION_FILTER_NONE)
    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS);
  }catch(SecurityException ex){android.util.Log.w("Kooijklok","Geen toegang tot Niet storen");}
 }
 private boolean watchingPower;
 private int plugged=-1;
 private final BroadcastReceiver power=new BroadcastReceiver(){
  public void onReceive(Context c,Intent i){
   if(Intent.ACTION_BATTERY_CHANGED.equals(i.getAction())){
    int source=i.getIntExtra(BatteryManager.EXTRA_PLUGGED,0);
    if(source==plugged)return;
    plugged=source;record("Voeding "+(source==0?"losgekoppeld":source==1?"netstroom":source==2?"USB":source==4?"draadloos":"dock"));
   }
   restartDock();
  }
 };
 private void watchPower(){
  IntentFilter f=new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
  f.addAction(Intent.ACTION_POWER_CONNECTED);
  f.addAction(Intent.ACTION_POWER_DISCONNECTED);
  registerReceiver(power,f,RECEIVER_NOT_EXPORTED);
  watchingPower=true;
 }
 private final Runnable dockOff=this::sendDockOff;
 private boolean connected;
 private void restartDock(){
  taxiLed.cancel();
  h.removeCallbacks(dockOff);
  h.removeCallbacks(pollDock);
  connected=false;
  pollDock.run();
 }
 private final Runnable pollDock=new Runnable(){
  long nextSend;
  public void run(){
   h.postDelayed(this,1000);
   boolean active=isDocked();
   long now=SystemClock.elapsedRealtime();
   if(active&&!connected){
    h.removeCallbacks(dockOff);
    sendDockOff();
    h.postDelayed(dockOff,1500);
    h.postDelayed(dockOff,5000);
    nextSend=now+30000;
   }else if(active&&now>=nextSend){
    if(!taxiLed.blinking)sendDockOff();
    nextSend=now+30000;
   }else if(!active&&connected)h.removeCallbacks(dockOff);
   connected=active;
  }
 };
 private int dockFlag(String name){
  try{
   int flag=android.provider.Settings.System.getInt(getContentResolver(),name,-1);
   return flag==1||flag==0?flag:-1;
  }catch(SecurityException ex){return -1;}
 }
 private String dockLabel(int flag){return flag==1?"verbonden":flag==0?"niet gedetecteerd":"onbekend";}
 private boolean isDocked(){
  try{return a10&&android.provider.Settings.System.getInt(getContentResolver(),"action_pogo_pin_connect_status",0)==1;}
  catch(SecurityException e){return false;}
 }
 private void sendDockOff(){setDock(false);}
 private void setDock(boolean on){
  if(on&&(!front||night||cam!=null))return;
  if(!isDocked()||checkSelfPermission(POGO)!=PackageManager.PERMISSION_GRANTED)return;
  try{
   Intent off=new Intent("action_pogo_pin_send_data").addFlags(0x00400000);
   off.putExtra("cmd",new byte[]{0x01,0x11});
   off.putExtra("body",new byte[]{(byte)(on?1:2)});
   sendOrderedBroadcast(off,POGO);
   android.util.Log.i("KooijklokDock",on?"Light on requested":"Light off requested");
  }catch(RuntimeException unavailable){
   android.util.Log.w("KooijklokDock","Dock control unavailable");
  }
 }
 final Runnable tick=new Runnable(){
  public void run(){
   h.postDelayed(this,1000);if(clock==null)return;
   java.time.ZonedDateTime now=java.time.ZonedDateTime.now(java.time.ZoneId.of("Europe/Amsterdam"));
   String time=now.format(java.time.format.DateTimeFormatter.ofPattern("HH:mm"));
   String a=prefs.getString("start","22:00"),b=prefs.getString("end","07:00"),m=prefs.getString("mode","auto");
   boolean after=time.compareTo(a)>=0,before=time.compareTo(b)<0;
   night=m.equals("dark")||m.equals("auto")&&prefs.getBoolean("on",false)&&(a.compareTo(b)>0?after||before:after&&before);
   boolean overnight=cam!=null&&videoDay&&m.equals("auto");
   if((night&&!overnight)||(cam!=null&&SystemClock.elapsedRealtime()>=endAt))end();
   if(a10&&(night||cam!=null||!isDocked()))taxiLed.cancel();
   black.setVisibility(night?0:8);
   WindowManager.LayoutParams p=getWindow().getAttributes();float light=night?(cam!=null&&videoDay?0.12f:0f):prefs.getInt("light",75)/100f;
   if(p.screenBrightness!=light){p.screenBrightness=light;getWindow().setAttributes(p);}
   long t=System.currentTimeMillis();
   if(!loaded){
    fallback.setText(time+"\n"+now.format(java.time.format.DateTimeFormatter.ofPattern("EEEE d MMMM yyyy",new Locale("nl","NL"))));
    if(t-attempt>=15000||t<attempt)refresh();
   }
   if(front)syncLock();
   if(!busy&&SystemClock.elapsedRealtime()>=next){next=SystemClock.elapsedRealtime()+10000;
    if(loaded&&front&&!night)clock.evaluateJavascript(
     "(()=>{const visible=s=>document.querySelector(s+':not([hidden])');return visible('#arrival')?(visible('#arrival.near')?'alert':visible('#tripMap')?'map':'taxi'):visible('#picture')?'photo':visible('header')?'message':'clock'})()",
     value->{if(clock!=null&&!isDestroyed()){showing=value.replace("\"","");pulse();}});
    else pulse();}
  }
 };
}
