package app.focusgrove.mobile;

import android.app.*;
import android.content.*;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

public final class PushService extends FirebaseMessagingService {
    @Override public void onNewToken(String token) {
        getSharedPreferences("push",0).edit().putString("token",token).apply();
        sendBroadcast(new Intent("app.focusgrove.mobile.NEW_TOKEN").setPackage(getPackageName()));
    }

    @Override public void onMessageReceived(RemoteMessage message) {
        String uid=getSharedPreferences("push",0).getString("uid","");
        String body=message.getData().get("body");
        if(uid.isEmpty() || !uid.equals(message.getData().get("uid")) ||
            body==null || body.length()>200) return;
        NotificationManager manager=getSystemService(NotificationManager.class);
        if(!manager.areNotificationsEnabled()) return;
        manager.createNotificationChannel(new NotificationChannel("kit-notices","KIT notices",NotificationManager.IMPORTANCE_HIGH));
        Intent launch=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
        manager.notify(message.getMessageId(),4,new Notification.Builder(this,"kit-notices")
            .setSmallIcon(R.drawable.timer).setContentTitle("KIT").setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body)).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(this,4,launch,PendingIntent.FLAG_IMMUTABLE)).build());
    }
}
