/** Datas do modo demonstração, sempre no formato AAAA-MM-DD e no fuso do aparelho. */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function parse(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const today = () => iso(new Date());

export function addDays(value: string, days: number): string {
  const d = parse(value);
  d.setDate(d.getDate() + days);
  return iso(d);
}

/** Dia do mês limitado ao último dia existente (31 de abril vira 30). */
export function monthDay(year: number, month: number, day: number): string {
  const last = new Date(year, month + 1, 0).getDate();
  return iso(new Date(year, month, Math.min(day, last)));
}

export function addMonths(value: string, months: number, day = parse(value).getDate()): string {
  const d = parse(value);
  return monthDay(d.getFullYear(), d.getMonth() + months, day);
}

export const monthOf = (value: string) => value.slice(0, 7);

export const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);

export interface Rule {
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  interval: number;
  weekdays: string[];
  monthMode: 'DAY_OF_MONTH' | 'LAST_DAY' | 'LAST_BUSINESS_DAY' | null;
  monthDay: number | null;
  until: string | null;
  start: string;
}

const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

/** Ocorrências de uma repetição dentro do intervalo (inclusive). Cobre o suficiente para a demonstração. */
export function occurrences(rule: Rule, from: string, to: string): string[] {
  const out: string[] = [];
  const end = rule.until && rule.until < to ? rule.until : to;
  const start = parse(rule.start);
  const step = Math.max(1, rule.interval || 1);
  const push = (date: string) => {
    if (date >= rule.start && date >= from && date <= end) out.push(date);
  };
  if (rule.frequency === 'DAILY') {
    for (let d = rule.start; d <= end; d = addDays(d, step)) push(d);
  } else if (rule.frequency === 'WEEKLY') {
    const days = rule.weekdays.length ? rule.weekdays : [WEEKDAYS[start.getDay()]];
    const weekStart = addDays(rule.start, -((start.getDay() + 6) % 7));
    for (let w = weekStart; w <= end; w = addDays(w, 7 * step)) {
      for (let i = 0; i < 7; i += 1) {
        const d = addDays(w, i);
        if (days.includes(WEEKDAYS[parse(d).getDay()])) push(d);
      }
    }
  } else if (rule.frequency === 'MONTHLY') {
    for (let i = 0; i < 600; i += step) {
      const year = start.getFullYear();
      const month = start.getMonth() + i;
      let date = monthDay(year, month, rule.monthDay ?? start.getDate());
      if (rule.monthMode === 'LAST_DAY' || rule.monthMode === 'LAST_BUSINESS_DAY') {
        const last = new Date(year, month + 1, 0);
        if (rule.monthMode === 'LAST_BUSINESS_DAY') while (last.getDay() === 0 || last.getDay() === 6) last.setDate(last.getDate() - 1);
        date = iso(last);
      }
      if (date > end) break;
      push(date);
    }
  } else {
    for (let i = 0; i < 100; i += step) {
      const date = monthDay(start.getFullYear() + i, start.getMonth(), start.getDate());
      if (date > end) break;
      push(date);
    }
  }
  return out;
}
