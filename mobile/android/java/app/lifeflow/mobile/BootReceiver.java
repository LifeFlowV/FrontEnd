package app.lifeflow.mobile;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Os alarmes somem quando o aparelho reinicia ou o app é atualizado; aqui eles são recriados. */
public class BootReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context context, Intent intent) {
    String action = intent.getAction();
    if (Intent.ACTION_BOOT_COMPLETED.equals(action) || "android.intent.action.MY_PACKAGE_REPLACED".equals(action)) {
      Reminders.schedule(context);
    }
  }
}
