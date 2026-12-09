package com.mindaura.app;
import android.app.*;
import android.content.*;
import android.os.*;
import androidx.core.app.NotificationCompat;
public class PlaybackService extends Service {
  public static final String ACTION_START="com.mindaura.app.START";
  public static final String ACTION_STOP="com.mindaura.app.STOP";
  @Override public IBinder onBind(Intent i){return null;}
  @Override public int onStartCommand(Intent intent,int flags,int startId){
    if(intent!=null && ACTION_STOP.equals(intent.getAction())){stopForeground(true);stopSelf();return START_NOT_STICKY;}
    String title=intent!=null?intent.getStringExtra("title"):"MindAura";
    if(title==null)title="MindAura";
    NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
    if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel("playback","Playback",NotificationManager.IMPORTANCE_LOW));
    Intent open=new Intent(this,MainActivity.class);
    PendingIntent pi=PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    Notification n=new NotificationCompat.Builder(this,"playback")
      .setContentTitle(title).setContentText("MindAura chal raha hai")
      .setSmallIcon(R.mipmap.ic_launcher).setContentIntent(pi).setOngoing(true).build();
    if(Build.VERSION.SDK_INT>=29)startForeground(1,n,android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
    else startForeground(1,n);
    return START_STICKY;
  }
}
