package com.mindaura.app;
import android.content.*;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
@CapacitorPlugin(name="Playback")
public class PlaybackPlugin extends Plugin {
  private BroadcastReceiver receiver;
  @Override public void load(){
    receiver=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){
      JSObject o=new JSObject();o.put("cmd",i.getStringExtra("cmd"));notifyListeners("control",o);
    }};
    IntentFilter f=new IntentFilter("com.mindaura.app.PLAYBACK_CMD");
    if(Build.VERSION.SDK_INT>=33)getContext().registerReceiver(receiver,f,Context.RECEIVER_NOT_EXPORTED);
    else getContext().registerReceiver(receiver,f);
  }
  @PluginMethod public void start(PluginCall call){
    Intent i=new Intent(getContext(),PlaybackService.class).setAction(PlaybackService.ACTION_START);
    i.putExtra("title",call.getString("title","MindAura"));
    i.putExtra("text",call.getString("text","Now playing"));
    if(Build.VERSION.SDK_INT>=26)getContext().startForegroundService(i);else getContext().startService(i);
    call.resolve();
  }
  @PluginMethod public void stop(PluginCall call){
    Intent i=new Intent(getContext(),PlaybackService.class).setAction(PlaybackService.ACTION_STOP);
    getContext().startService(i);call.resolve();
  }
}
