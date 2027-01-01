import type { OpeningHours } from "../types/index.ts";
import { WEEKDAY_NAMES } from "./london-time.ts";

/** Days with their own hours, which replace the weekly ones. Stored in `site_settings`. */
export const HOLIDAY_HOURS_KEY = "holiday_hours";
/** How far ahead visitors see the dates. */
const SHOW_DAYS = 60;

export interface HolidayHours {
  /** First and last day, as YYYY-MM-DD in Europe/London. */
  from: string;
  to: string;
  name: string;
  closed: boolean;
  /** HH:MM, empty when closed. */
  open: string;
  close: string;
}

const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** What is wrong with an entry, or null. */
function getProblem(entry: Record<string, unknown>): string | null {
  if (!isDate(entry.from) || !isDate(entry.to)) return "Choose a first and a last day.";
  if (entry.to < entry.from) return "The last day is before the first day.";
  if (entry.closed === true) return null;
  const { open, close } = entry;
  if (typeof open !== "string" || typeof close !== "string" || !TIME.test(open) || !TIME.test(close)) {
    return "Enter opening and closing times, or choose Closed.";
  }
  return open < close ? null : "The closing time must be after the opening time.";
}

/** Checks what an admin entered. Nothing is dropped without saying so. */
export function checkHolidayHours(
  input: unknown,
): { ok: true; holidays: HolidayHours[] } | { ok: false; error: string } {
  if (!Array.isArray(input) || input.length > 100) {
    return { ok: false, error: "The holiday hours are not valid." };
  }
  const holidays: HolidayHours[] = [];
  for (const entry of input as Record<string, unknown>[]) {
    const name = typeof entry?.name === "string" ? entry.name.trim().slice(0, 60) : "";
    const problem = getProblem(entry ?? {});
    if (problem) return { ok: false, error: name ? `${name}: ${problem}` : problem };
    const closed = entry.closed === true;
    holidays.push({
      from: entry.from as string,
      to: entry.to as string,
      name,
      closed,
      open: closed ? "" : (entry.open as string),
      close: closed ? "" : (entry.close as string),
    });
  }
  holidays.sort((left, right) => left.from.localeCompare(right.from));
  const clash = holidays.find((entry, index) => index > 0 && entry.from <= holidays[index - 1].to);
  return clash
    ? { ok: false, error: `${formatHolidayDates(clash)} is entered twice.` }
    : { ok: true, holidays };
}

/** The saved setting. Anything unreadable leaves the weekly hours in place. */
export function parseHolidayHours(value: string | null | undefined): HolidayHours[] {
  try {
    const result = checkHolidayHours(JSON.parse(value || "[]"));
    return result.ok ? result.holidays : [];
  } catch {
    return [];
  }
}

export function findHoliday(holidays: HolidayHours[], date: string): HolidayHours | null {
  return holidays.find(({ from, to }) => from <= date && date <= to) ?? null;
}

export function addDays(date: string, days: number): string {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** 0 = Sunday, as in `london-time`. */
export function getWeekdayIndex(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** The hours on one day: the holiday's when there is one, otherwise the weekly ones. */
export function getHoursOn(
  weekly: OpeningHours[],
  holidays: HolidayHours[],
  date: string,
): OpeningHours | null {
  const day = WEEKDAY_NAMES[getWeekdayIndex(date)];
  const holiday = findHoliday(holidays, date);
  if (holiday) return { day, open: holiday.open, close: holiday.close, closed: holiday.closed };
  return weekly.find((entry) => entry.day.trim().toLowerCase() === day.toLowerCase()) ?? null;
}

/** Today's and the coming holidays. */
export function getUpcomingHolidays(
  holidays: HolidayHours[],
  today: string,
  days = SHOW_DAYS,
): HolidayHours[] {
  const last = addDays(today, days);
  return holidays.filter(({ from, to }) => to >= today && from <= last);
}

export function formatHolidayDates({ from, to }: Pick<HolidayHours, "from" | "to">): string {
  const format = (date: string) =>
    new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
      .format(new Date(`${date}T00:00:00Z`))
      .replace(",", "");
  return from === to ? format(from) : `${format(from)} – ${format(to)}`;
}

function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")}${hours >= 12 ? "pm" : "am"}`;
}

export function formatHolidayHours({ closed, open, close }: HolidayHours): string {
  return closed ? "Closed" : `${formatTime(open)} – ${formatTime(close)}`;
}

/** Dated schema.org hours. Google reads 00:00 to 00:00 as closed all day. */
export function buildHolidaySpecification(holidays: HolidayHours[], today: string) {
  return getUpcomingHolidays(holidays, today, 365).map((holiday) => ({
    "@type": "OpeningHoursSpecification" as const,
    opens: holiday.closed ? "00:00" : holiday.open,
    closes: holiday.closed ? "00:00" : holiday.close,
    validFrom: holiday.from,
    validThrough: holiday.to,
  }));
}
