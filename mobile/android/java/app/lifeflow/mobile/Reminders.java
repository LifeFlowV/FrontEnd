package app.lifeflow.mobile;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Avisos no aparelho: às 9h do dia em que o lembrete passa a valer e, para o que tem horário, uma hora antes.
 * Usa alarmes comuns (não exatos), então o Android pode atrasar alguns minutos para poupar bateria.
 */
final class Reminders {
  private static final String PREFS = "reminders";
  private static final int FLAG_IMMUTABLE = 0x04000000;
  private static final int MAX_ALARMS = 100;

  static void save(Context context, String json) {
    SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    prefs.edit().putString("previous", prefs.getString("items", "[]")).putString("items", json).apply();
  }

  static int schedule(Context context) {
    SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
    cancel(context, alarms, prefs.getString("previous", "[]"));
    int count = 0;
    long now = System.currentTimeMillis();
    try {
      JSONArray items = new JSONArray(prefs.getString("items", "[]"));
      for (int i = 0; i < items.length() && count < MAX_ALARMS; i++) {
        JSONObject item = items.getJSONObject(i);
        String key = item.getString("key");
        String title = item.getString("title");
        String date = item.getString("date");
        String time = item.isNull("startTime") ? null : item.getString("startTime").substring(0, 5);

        long early = millis(item.getString("remindOn") + " 09:00");
        if (early > now) {
          String body = "Para " + br(date) + (time == null ? "" : " às " + time);
          alarms.set(AlarmManager.RTC_WAKEUP, early, intent(context, key + "#dia", title, body));
          count++;
        }
        if (time != null) {
          long soon = millis(date + " " + time) - 60 * 60 * 1000;
          if (soon > now) {
            alarms.set(AlarmManager.RTC_WAKEUP, soon, intent(context, key + "#hora", title, "Começa às " + time));
            count++;
          }
        }
      }
    } catch (JSONException e) {
      return count;
    }
    return count;
  }

  private static void cancel(Context context, AlarmManager alarms, String json) {
    try {
      JSONArray items = new JSONArray(json);
      for (int i = 0; i < items.length(); i++) {
        String key = items.getJSONObject(i).getString("key");
        alarms.cancel(intent(context, key + "#dia", "", ""));
        alarms.cancel(intent(context, key + "#hora", "", ""));
      }
    } catch (JSONException ignored) {
      // lista antiga ilegível: nada a cancelar
    }
  }

  private static PendingIntent intent(Context context, String id, String title, String body) {
    Intent intent = new Intent(context, ReminderReceiver.class);
    intent.setData(Uri.parse("lifeflow://reminder/" + Uri.encode(id)));
    intent.putExtra("title", title);
    intent.putExtra("body", body);
    return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE);
  }

  private static long millis(String dateTime) {
    try {
      Date parsed = new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).parse(dateTime);
      return parsed.getTime();
    } catch (ParseException e) {
      return 0;
    }
  }

  private static String br(String iso) {
    return iso.substring(8, 10) + "/" + iso.substring(5, 7);
  }
}
