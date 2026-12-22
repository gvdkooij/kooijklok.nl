package nl.kooijklok.app;
import android.accessibilityservice.*;
import android.view.*;
import android.view.accessibility.AccessibilityEvent;
public class Edges extends AccessibilityService {
 static Edges current;
 static Main owner;
 private android.widget.Button pressed;
 boolean blocked;
 protected void onServiceConnected(){current=this;blocked=false;if(owner!=null)owner.syncLock();}
 static void set(boolean active){
  Edges e=current;
  if(e==null||android.os.Build.VERSION.SDK_INT<34||e.blocked==active)return;
  AccessibilityServiceInfo info=e.getServiceInfo();
  if(info==null)return;
  e.pressed=null;
  info.setMotionEventSources(active?InputDevice.SOURCE_TOUCHSCREEN:0);
  e.setServiceInfo(info);e.blocked=active;
 }
 public void onAccessibilityEvent(AccessibilityEvent e){}
 // Android 14 consumes the entire touchscreen. Pass only a tap on our visible Stop button.
 public void onMotionEvent(MotionEvent e){
  Main activity=owner;
  if(!blocked||activity==null||!activity.hasWindowFocus()||activity.stop==null){
   pressed=null;return;
  }
  android.widget.Button button=activity.stop;
  android.graphics.Rect bounds=new android.graphics.Rect();
  int[] pos=new int[2];
  button.getLocationOnScreen(pos);
  bounds.set(pos[0],pos[1],pos[0]+button.getWidth(),pos[1]+button.getHeight());
  boolean hit=button.isShown()&&e.getPointerCount()==1&&bounds.contains((int)e.getRawX(),(int)e.getRawY());
  if(!hit||e.getActionMasked()==MotionEvent.ACTION_CANCEL){pressed=null;return;}
  if(e.getActionMasked()==MotionEvent.ACTION_DOWN)pressed=button;
  if(e.getActionMasked()==MotionEvent.ACTION_UP){
   boolean click=pressed==button;pressed=null;
   if(click)button.performClick();
  }
 }
 public void onInterrupt(){set(false);}
 public void onDestroy(){if(current==this){set(false);current=null;}super.onDestroy();}
}
