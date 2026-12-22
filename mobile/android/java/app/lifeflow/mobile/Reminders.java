package app.lifeflow.mobile;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Avisos agendados no próprio aparelho, sem serviço externo: chegam com o app fechado.
 * Usa alarmes não exatos (que não pedem permissão especial), então o Android pode atrasar alguns minutos.
 */
final class Reminders {
  private static final String PREFS = "reminders";
  private static final int FLAG_IMMUTABLE = 0x04000000;

  static void save(Context context, String json) {
    prefs(context).edit().putString("items", json).apply();
  }

  static boolean allowed(Context context) {
    return Build.VERSION.SDK_INT < 33 || context.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == 0;
  }

  /** Refaz os alarmes a partir da última lista recebida. Devolve quantos ficaram agendados. */
  static synchronized int schedule(Context context) {
    SharedPreferences prefs = prefs(context);
    AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
    cancel(context, alarms);

    List<Schedule.Item> items = parse(prefs.getString("items", "[]"));
    Set<String> fired = new HashSet<>(prefs.getStringSet("fired", new HashSet<String>()));
    // esquece os avisos de itens que não existem mais na lista
    Set<String> stillThere = new HashSet<>();
    for (Schedule.Item item : items) {
      if (fired.contains(item.key + "#dia")) stillThere.add(item.key + "#dia");
    }

    Set<String> scheduled = new HashSet<>();
    for (Schedule.Alarm alarm : Schedule.plan(items, System.currentTimeMillis(), stillThere)) {
      set(alarms, alarm.at, intent(context, alarm.id, alarm.title, alarm.body));
      scheduled.add(alarm.id);
    }
    prefs.edit().putStringSet("scheduled", scheduled).putStringSet("fired", stillThere).apply();
    return scheduled.size();
  }

  /** Sessão encerrada: nada da conta anterior deve continuar avisando. */
  static synchronized void clear(Context context) {
    cancel(context, (AlarmManager) context.getSystemService(Context.ALARM_SERVICE));
    prefs(context).edit().clear().apply();
  }

  /** Aviso de teste daqui a um minuto, pelo mesmo caminho dos lembretes. */
  static void test(Context context) {
    AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
    set(alarms, System.currentTimeMillis() + Schedule.SOON,
        intent(context, "teste", "Aviso de teste do Tempo e Troco", "Os lembretes estão funcionando neste celular."));
  }

  static synchronized void markFired(Context context, String id) {
    Set<String> fired = new HashSet<>(prefs(context).getStringSet("fired", new HashSet<String>()));
    fired.add(id);
    prefs(context).edit().putStringSet("fired", fired).apply();
  }

  private static SharedPreferences prefs(Context context) {
    return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
  }

  private static void set(AlarmManager alarms, long at, PendingIntent intent) {
    // "allow while idle": sem isso o modo de economia de bateria segura o aviso por horas
    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent);
  }

  private static void cancel(Context context, AlarmManager alarms) {
    for (String id : prefs(context).getStringSet("scheduled", new HashSet<String>())) {
      alarms.cancel(intent(context, id, "", ""));
    }
  }

  private static List<Schedule.Item> parse(String json) {
    List<Schedule.Item> items = new ArrayList<>();
    try {
      JSONArray array = new JSONArray(json);
      for (int i = 0; i < array.length(); i++) {
        JSONObject item = array.getJSONObject(i);
        items.add(new Schedule.Item(item.getString("key"), item.getString("title"), item.getString("date"),
            item.isNull("startTime") ? null : item.getString("startTime"), item.getString("remindOn")));
      }
    } catch (JSONException e) {
      return items;
    }
    return items;
  }

  private static PendingIntent intent(Context context, String id, String title, String body) {
    Intent intent = new Intent(context, ReminderReceiver.class);
    intent.setData(Uri.parse("lifeflow://reminder/" + Uri.encode(id)));
    intent.putExtra("id", id);
    intent.putExtra("title", title);
    intent.putExtra("body", body);
    return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE);
  }
}
