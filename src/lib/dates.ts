import { locale, messages } from "./i18n";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export type Period = "day" | "week" | "month" | "year" | "custom";
export const periodLabels: Record<Period, string> = {
  day: messages.daily,
  week: messages.weekly,
  month: messages.monthly,
  year: messages.yearly,
  custom: messages.dateRange,
};
export function isTimezone(zone: string) {
  try {
    new Intl.DateTimeFormat(locale, { timeZone: zone }).format();
    return true;
  } catch {
    return false;
  }
}
export function localInput(date: Date | string, timezone: string) {
  return formatInTimeZone(date, timezone, "yyyy-MM-dd'T'HH:mm");
}
export function localToDate(value: string, timezone: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
    throw new Error(messages.invalidDateAndTime);
  const date = fromZonedTime(value, timezone);
  if (!Number.isFinite(date.getTime()) || localInput(date, timezone) !== value)
    throw new Error(messages.thisDateOrTimeIs);
  return date;
}
export function displayDate(date: Date | string, timezone: string) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(date));
}
export function periodRange(
  period: Period,
  anchor: string | undefined,
  start: string | undefined,
  end: string | undefined,
  timezone: string,
  now = new Date(),
) {
  const today = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  const validDay = (value?: string) => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T12:00:00Z");
    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  };
  if (anchor !== undefined && !validDay(anchor))
    throw new Error(messages.invalidReferenceDate);
  let a = new Date((validDay(anchor) ? anchor : today) + "T00:00:00Z");
  const addDays = (date: Date, n: number) => {
    const copy = new Date(date);
    copy.setUTCDate(copy.getUTCDate() + n);
    return copy;
  };
  let b: Date;
  if (period === "custom") {
    if (!validDay(start) || !validDay(end) || start! > end!)
      throw new Error(messages.invalidDateRange);
    a = new Date(start + "T00:00:00Z");
    b = addDays(new Date(end + "T00:00:00Z"), 1);
    const limit = new Date(a);
    limit.setUTCFullYear(limit.getUTCFullYear() + 10);
    if (b > limit) throw new Error(messages.theDateRangeCannotExceed);
  } else if (period === "week") {
    a = addDays(a, -(a.getUTCDay() + 6) % 7);
    b = addDays(a, 7);
  } else if (period === "month") {
    a.setUTCDate(1);
    b = new Date(a);
    b.setUTCMonth(b.getUTCMonth() + 1);
  } else if (period === "year") {
    a.setUTCMonth(0, 1);
    b = new Date(a);
    b.setUTCFullYear(b.getUTCFullYear() + 1);
  } else b = addDays(a, 1);
  const stamp = (d: Date) => d.toISOString().slice(0, 10);
  const from = fromZonedTime(stamp(a) + "T00:00:00", timezone);
  const to = fromZonedTime(stamp(b) + "T00:00:00", timezone);
  const days = (b.getTime() - a.getTime()) / 86400000;
  return {
    from,
    to,
    start: stamp(a),
    end: stamp(addDays(b, -1)),
    anchor: validDay(anchor) ? anchor! : today,
    bucket: period === "day" ? "hour" : days > 90 ? "month" : "day",
  };
}
