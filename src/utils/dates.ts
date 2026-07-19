const DAY_MS = 86400000;

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromISODate(s: string): Date {
  return new Date(`${s}T00:00:00`);
}

/** Monday of the week containing the given date. */
export function getMonday(d: Date): string {
  const copy = new Date(d);
  const shift = (copy.getDay() + 6) % 7; // Mon=0 ... Sun=6
  copy.setDate(copy.getDate() - shift);
  return toISODate(copy);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function currentWeekId(): string {
  return getMonday(new Date());
}

/** The 7 dates (Mon..Sun) of a week. */
export function weekDates(weekId: string): string[] {
  const monday = fromISODate(weekId);
  return Array.from({ length: 7 }, (_, i) => toISODate(new Date(monday.getTime() + i * DAY_MS)));
}

export function addWeeks(weekId: string, n: number): string {
  return toISODate(new Date(fromISODate(weekId).getTime() + n * 7 * DAY_MS));
}

export function prevWeekId(weekId: string): string {
  return addWeeks(weekId, -1);
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function dayName(date: string): string {
  return DAY_NAMES[(fromISODate(date).getDay() + 6) % 7];
}

export function shortDate(date: string): string {
  return fromISODate(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function weekLabel(weekId: string): string {
  const dates = weekDates(weekId);
  const start = fromISODate(dates[0]);
  const end = fromISODate(dates[6]);
  const startStr = start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const endStr = end.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${startStr} – ${endStr}`;
}

/**
 * Estimates are stored in minutes (multiples of 15). Under an hour shows as
 * minutes, an hour or more as decimal hours; 0 means "less than 15 minutes".
 */
export function formatEstimate(min: number): string {
  if (min === 0) return '<15m';
  if (min < 60) return `${min}m`;
  const h = min / 60;
  return `${Number.isInteger(h) ? h : parseFloat(h.toFixed(2))}h`;
}

/** All Mondays whose date falls within the given year. */
export function mondaysOfYear(year: number): string[] {
  const mondays: string[] = [];
  const d = fromISODate(getMonday(new Date(year, 0, 1)));
  if (d.getFullYear() < year) d.setDate(d.getDate() + 7);
  while (d.getFullYear() === year) {
    mondays.push(toISODate(d));
    d.setDate(d.getDate() + 7);
  }
  return mondays;
}
