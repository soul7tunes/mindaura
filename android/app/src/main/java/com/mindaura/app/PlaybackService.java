package com.mindaura.app;
import android.app.*;
import android.content.*;
import android.os.*;
import androidx.core.app.NotificationCompat;
public class PlaybackService extends Service {
  public static final String ACTION_START="com.mindaura.app.START";
  public static final String ACTION_STOP="com.mindaura.app.STOP";
  public static final String ACTION_PAUSE="com.mindaura.app.PAUSE";
  @Override public IBinder onBind(Intent i){return null;}
  @Override public int onStartCommand(Intent intent,int flags,int startId){
    if(intent!=null && ACTION_STOP.equals(intent.getAction())){stopForeground(true);stopSelf();return START_NOT_STICKY;}
    if(intent!=null && ACTION_PAUSE.equals(intent.getAction())){
      Intent open=new Intent(this,MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      startActivity(open);stopForeground(true);stopSelf();return START_NOT_STICKY;
    }
    String title=intent!=null?intent.getStringExtra("title"):"MindAura";
    if(title==null)title="MindAura";
    NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
    if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("playback","Playback",NotificationManager.IMPORTANCE_LOW));
    Intent open=new Intent(this,MainActivity.class);
    PendingIntent pi=PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    Notification n=new NotificationCompat.Builder(this,"playback")
      .setContentTitle(title).setContentText("Now playing · MindAura")
      .setSmallIcon(R.mipmap.ic_notification).setContentIntent(pi).setOngoing(true)
      .addAction(android.R.drawable.ic_media_previous,"Previous",PendingIntent.getActivity(this,3,new Intent(this,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE))
      .addAction(android.R.drawable.ic_media_pause,"Pause",PendingIntent.getService(this,1,new Intent(this,PlaybackService.class).setAction(ACTION_PAUSE),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE))
      .addAction(android.R.drawable.ic_media_next,"Next",PendingIntent.getActivity(this,4,new Intent(this,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE))
      .addAction(android.R.drawable.ic_menu_close_clear_cancel,"Stop",PendingIntent.getService(this,2,new Intent(this,PlaybackService.class).setAction(ACTION_STOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE))
      .build();
    if(Build.VERSION.SDK_INT>=29)startForeground(1,n,android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
    else startForeground(1,n);
    return START_STICKY;
  }
}
