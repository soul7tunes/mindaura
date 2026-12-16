package com.mindaura.app;
import android.app.*;
import android.content.*;
import android.os.*;
import android.graphics.BitmapFactory;
import androidx.core.app.NotificationCompat;
public class PlaybackService extends Service {
  public static final String ACTION_START="com.mindaura.app.START";
  public static final String ACTION_STOP="com.mindaura.app.STOP";
  public static final String ACTION_CONTROL="com.mindaura.app.CONTROL";
  @Override public IBinder onBind(Intent i){return null;}
  private PendingIntent control(String cmd,int code){
    Intent i=new Intent(this,PlaybackService.class).setAction(ACTION_CONTROL).putExtra("cmd",cmd);
    return PendingIntent.getService(this,code,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  }
  @Override public int onStartCommand(Intent intent,int flags,int startId){
    if(intent!=null && ACTION_STOP.equals(intent.getAction())){stopForeground(true);stopSelf();return START_NOT_STICKY;}
    if(intent!=null && ACTION_CONTROL.equals(intent.getAction())){
      Intent b=new Intent("com.mindaura.app.PLAYBACK_CMD").setPackage(getPackageName());
      b.putExtra("cmd",intent.getStringExtra("cmd"));sendBroadcast(b);
      return START_STICKY;
    }
    String title=intent!=null?intent.getStringExtra("title"):"MindAura";
    if(title==null)title="MindAura";
    String text=intent!=null?intent.getStringExtra("text"):null;
    if(text==null)text="Now playing";
    NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
    if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("playback","Playback",NotificationManager.IMPORTANCE_LOW));
    PendingIntent pi=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    Notification n=new NotificationCompat.Builder(this,"playback")
      .setContentTitle(title).setContentText(text)
      .setLargeIcon(BitmapFactory.decodeResource(getResources(),R.mipmap.ic_launcher))
      .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
      .setSmallIcon(R.mipmap.ic_notification).setContentIntent(pi).setOngoing(true)
      .addAction(android.R.drawable.ic_media_previous,"Previous",control("previous",3))
      .addAction(android.R.drawable.ic_media_pause,"Pause",control("pause",1))
      .addAction(android.R.drawable.ic_media_next,"Next",control("next",4))
      .addAction(android.R.drawable.ic_menu_close_clear_cancel,"Stop",control("stop",2))
      .build();
    if(Build.VERSION.SDK_INT>=29)startForeground(1,n,android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
    else startForeground(1,n);
    return START_STICKY;
  }
}
