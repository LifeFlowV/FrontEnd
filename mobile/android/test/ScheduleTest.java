package app.lifeflow.mobile;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;

/** Testes de Schedule sem Android: rode mobile/android/test.sh */
public class ScheduleTest {
  public static void main(String[] args) {
    long now = at("2026-12-22 14:00");

    check("aviso futuro toca às 9h do dia marcado e uma hora antes",
        plan(now, item("a", "2026-12-24", "15:00:00", "2026-12-23")), "a#dia@2026-12-23 09:00", "a#hora@2026-12-24 14:00");
    check("criado hoje para hoje depois das 9h toca logo",
        plan(now, item("b", "2026-12-22", null, "2026-12-22")), "b#dia@2026-12-22 14:01");
    check("atrasado de dias anteriores não toca",
        plan(now, item("c", "2026-12-10", null, "2026-12-07")));
    check("dia de avisar já passou, data ainda não: próximas 9h",
        plan(now, item("d", "2026-12-26", null, "2026-12-20")), "d#dia@2026-12-23 09:00");
    check("o que já tocou não repete, mas o de uma hora antes continua",
        Schedule.plan(Collections.singletonList(item("e", "2026-12-22", "18:00", "2026-12-21")), now, new HashSet<>(Arrays.asList("e#dia"))),
        "e#hora@2026-12-22 17:00");
    check("horário a menos de uma hora não gera o aviso de antecedência",
        plan(now, item("f", "2026-12-22", "14:30", "2026-12-23")), "f#dia@2026-12-23 09:00");
    System.out.println("Schedule: todos os testes passaram");
  }

  private static Schedule.Item item(String key, String date, String time, String remindOn) {
    return new Schedule.Item(key, "Item " + key, date, time, remindOn);
  }

  private static List<Schedule.Alarm> plan(long now, Schedule.Item item) {
    return Schedule.plan(Collections.singletonList(item), now, new HashSet<String>());
  }

  private static void check(String name, List<Schedule.Alarm> alarms, String... expected) {
    StringBuilder got = new StringBuilder();
    for (Schedule.Alarm alarm : alarms) got.append(alarm.id).append('@').append(format().format(alarm.at)).append(' ');
    String want = expected.length == 0 ? "" : String.join(" ", expected) + " ";
    if (!got.toString().equals(want)) throw new AssertionError(name + ": esperado [" + want + "] obtido [" + got + "]");
  }

  private static SimpleDateFormat format() {
    return new SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US);
  }

  private static long at(String value) {
    try {
      return format().parse(value).getTime();
    } catch (ParseException e) {
      throw new AssertionError(e);
    }
  }
}
