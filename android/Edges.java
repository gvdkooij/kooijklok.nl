package nl.kooijklok.app;
import android.accessibilityservice.*;
import android.view.*;
import android.view.accessibility.AccessibilityEvent;
public class Edges extends AccessibilityService {
 static Edges current;
 boolean blocked;
 protected void onServiceConnected(){current=this;}
 static void set(boolean active){
  Edges e=current;
  if(e==null||android.os.Build.VERSION.SDK_INT<34||e.blocked==active)return;
  AccessibilityServiceInfo info=e.getServiceInfo();
  if(info==null)return;
  info.setMotionEventSources(active?InputDevice.SOURCE_TOUCHSCREEN:0);
  e.setServiceInfo(info);e.blocked=active;
 }
 public void onAccessibilityEvent(AccessibilityEvent e){}
 public void onMotionEvent(MotionEvent e){}
 public void onInterrupt(){set(false);}
 public void onDestroy(){if(current==this){set(false);current=null;}super.onDestroy();}
}
