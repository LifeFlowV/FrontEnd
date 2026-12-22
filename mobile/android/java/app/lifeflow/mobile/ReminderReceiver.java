package app.lifeflow.mobile;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class ReminderReceiver extends BroadcastReceiver {
  private static final String CHANNEL = "lembretes";

  @Override
  public void onReceive(Context context, Intent intent) {
    NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
    Notification.Builder builder = new Notification.Builder(context)
        .setSmallIcon(R.drawable.ic_stat)
        .setContentTitle(intent.getStringExtra("title"))
        .setContentText(intent.getStringExtra("body"))
        .setAutoCancel(true)
        .setContentIntent(PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class), 0x04000000));
    if (Build.VERSION.SDK_INT >= 26) channel(manager, builder);
    manager.notify(intent.getDataString().hashCode(), builder.build());
  }

  /** Canais existem a partir do Android 8; o android.jar usado no build é mais antigo, por isso a reflexão. */
  private static void channel(NotificationManager manager, Notification.Builder builder) {
    try {
      Class<?> type = Class.forName("android.app.NotificationChannel");
      Object channel = type.getConstructor(String.class, CharSequence.class, int.class).newInstance(CHANNEL, "Lembretes", 3);
      NotificationManager.class.getMethod("createNotificationChannel", type).invoke(manager, channel);
      Notification.Builder.class.getMethod("setChannelId", String.class).invoke(builder, CHANNEL);
    } catch (ReflectiveOperationException e) {
      throw new IllegalStateException(e);
    }
  }
}
