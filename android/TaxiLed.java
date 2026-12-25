package nl.kooijklok.app;
import android.content.*;
import android.os.*;
import org.json.JSONObject;

final class TaxiLed {
 interface Switch { void set(boolean on); }
 private final Switch light;
 private final Handler timer=new Handler(Looper.getMainLooper());
 private final SharedPreferences prefs;
 boolean blinking;
 TaxiLed(Context context,Switch light){
  this.light=light;
  prefs=context.createDeviceProtectedStorageContext().getSharedPreferences("led",0);
 }
 void cancel(){
  timer.removeCallbacksAndMessages(null);
  if(blinking)light.set(false);
  blinking=false;
 }
 void accept(JSONObject signal,long started){
  if(signal==null){cancel();return;}
  String id=signal.optString("id","");
  long left=Math.min(20,signal.optInt("ttl",0))*1000L-(SystemClock.elapsedRealtime()-started);
  if(left<=0||!id.matches("[0-9a-f]{24}")){cancel();return;}
  if(id.equals(prefs.getString("last","")))return;
  cancel();
  prefs.edit().putString("last",id).apply();
  blinking=true;
  for(int t=0;t<12000&&t<left;t+=5000){
   timer.postDelayed(()->light.set(true),t);
   timer.postDelayed(()->light.set(false),t+2000);
  }
  timer.postDelayed(this::cancel,Math.min(left,12500));
 }
}
