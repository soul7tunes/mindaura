package com.mindaura.app;
import android.content.*;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
@CapacitorPlugin(name="Playback")
public class PlaybackPlugin extends Plugin {
  @PluginMethod public void start(PluginCall call){
    Intent i=new Intent(getContext(),PlaybackService.class).setAction(PlaybackService.ACTION_START);
    i.putExtra("title",call.getString("title","MindAura"));
    if(Build.VERSION.SDK_INT>=26)getContext().startForegroundService(i);else getContext().startService(i);
    call.resolve();
  }
  @PluginMethod public void stop(PluginCall call){
    Intent i=new Intent(getContext(),PlaybackService.class).setAction(PlaybackService.ACTION_STOP);
    getContext().startService(i);call.resolve();
  }
}
