import type { OpeningHours, OpenStatus } from "../types/index.ts";
import { addDays, getHoursOn, getWeekdayIndex, type HolidayHours } from "./holiday-hours.ts";
import { WEEKDAY_NAMES, getLondonDate, getLondonMinutesOfDay } from "./london-time.ts";

function toMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** Whether the cafe is open at this moment, holidays included. */
export function getOpenStatus(
  weekly: OpeningHours[],
  holidays: HolidayHours[],
  now: Date = new Date(),
): OpenStatus {
  const date = getLondonDate(now);
  const minutes = getLondonMinutesOfDay(now);
  const today = getHoursOn(weekly, holidays, date);

  if (today && !today.closed) {
    if (minutes < toMinutes(today.open)) {
      return { isOpen: false, message: `Closed · Opens today at ${today.open}` };
    }
    if (minutes < toMinutes(today.close)) {
      return { isOpen: true, message: `Open · Closes at ${today.close}` };
    }
  }

  for (let days = 1; days <= 31; days++) {
    const next = addDays(date, days);
    const hours = getHoursOn(weekly, holidays, next);
    if (hours && !hours.closed) {
      return {
        isOpen: false,
        message: `Closed · Opens ${WEEKDAY_NAMES[getWeekdayIndex(next)]} at ${hours.open}`,
      };
    }
  }
  return { isOpen: false, message: "Closed" };
}
