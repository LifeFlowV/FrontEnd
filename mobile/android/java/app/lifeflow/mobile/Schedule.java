package app.lifeflow.mobile;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Quando cada aviso deve tocar. Sem dependências do Android, para poder ser testado no computador.
 *
 * Cada lembrete gera um aviso às 9h do dia em que passa a valer e, se tiver horário, outro uma hora antes.
 * Se as 9h daquele dia já passaram e o aviso ainda não tocou (app instalado depois, item criado hoje,
 * celular desligado), ele toca logo se o dia é hoje, ou às próximas 9h antes da data.
 */
final class Schedule {
  static final long SOON = 60 * 1000;
  private static final int MAX_ALARMS = 100;

  static final class Item {
    final String key;
    final String title;
    final String date;
    final String startTime;
    final String remindOn;

    Item(String key, String title, String date, String startTime, String remindOn) {
      this.key = key;
      this.title = title;
      this.date = date;
      this.startTime = startTime == null || startTime.length() < 5 ? null : startTime.substring(0, 5);
      this.remindOn = remindOn;
    }
  }

  static final class Alarm {
    final String id;
    final long at;
    final String title;
    final String body;

    Alarm(String id, long at, String title, String body) {
      this.id = id;
      this.at = at;
      this.title = title;
      this.body = body;
    }
  }

  /** {@code fired}: ids de avisos que já tocaram, para não repetir. */
  static List<Alarm> plan(List<Item> items, long now, Set<String> fired) {
    List<Alarm> alarms = new ArrayList<>();
    String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));
    for (Item item : items) {
      String dayId = item.key + "#dia";
      long nine = millis(item.remindOn, "09:00");
      if (nine > 0 && !fired.contains(dayId)) {
        long at = nine;
        if (at <= now) {
          if (item.date.equals(today) || item.remindOn.equals(today)) {
            at = now + SOON;
          } else {
            long next = nextNine(now);
            at = next <= millis(item.date, "23:59") ? next : 0; // data já passou: não insiste
          }
        }
        if (at > 0) {
          String body = "Para " + br(item.date) + (item.startTime == null ? "" : " às " + item.startTime);
          alarms.add(new Alarm(dayId, at, item.title, body));
        }
      }
      if (item.startTime != null) {
        long before = millis(item.date, item.startTime) - 60 * 60 * 1000;
        if (before > now) alarms.add(new Alarm(item.key + "#hora", before, item.title, "Começa às " + item.startTime));
      }
    }
    Collections.sort(alarms, new Comparator<Alarm>() {
      @Override
      public int compare(Alarm a, Alarm b) {
        return Long.compare(a.at, b.at);
      }
    });
    return alarms.size() > MAX_ALARMS ? new ArrayList<>(alarms.subList(0, MAX_ALARMS)) : alarms;
  }

  private static long nextNine(long now) {
    Calendar calendar = Calendar.getInstance();
    calendar.setTimeInMillis(now);
    calendar.set(Calendar.HOUR_OF_DAY, 9);
    calendar.set(Calendar.MINUTE, 0);
    calendar.set(Calendar.SECOND, 0);
    calendar.set(Calendar.MILLISECOND, 0);
    if (calendar.getTimeInMillis() <= now) calendar.add(Calendar.DAY_OF_MONTH, 1);
    return calendar.getTimeInMillis();
  }

  private static long millis(String date, String time) {
    try {
      return new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).parse(date + " " + time).getTime();
    } catch (ParseException e) {
      return 0;
    }
  }

  private static String br(String iso) {
    return iso.length() < 10 ? iso : iso.substring(8, 10) + "/" + iso.substring(5, 7);
  }
}
