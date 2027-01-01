"use client";

import HolidayHoursNote from "@/components/ui/HolidayHoursNote";
import { findHoliday, getWeekdayIndex, type HolidayHours } from "@/lib/holiday-hours";
import { useLondonDate } from "@/lib/use-london-today";

export interface FooterHoursEntry {
  label: string;
  value: string;
  /** Europe/London weekday indexes represented by this row (0 = Sunday). */
  dayIndexes: number[];
}

/**
 * Footer opening hours with a "today" highlight that stays correct on cached
 * pages. The server-provided date is rendered first (matching the cached HTML),
 * then replaced with the visitor's actual Europe/London date after mount. On a
 * holiday the highlight moves from the weekly hours to the holiday ones.
 */
export default function FooterOpeningHours({
  holidays,
  hours,
  initialDate,
}: {
  holidays: HolidayHours[];
  hours: FooterHoursEntry[];
  /** Europe/London date on the server, YYYY-MM-DD. */
  initialDate: string;
}) {
  const today = useLondonDate() ?? initialDate;
  const weekdayIndex = findHoliday(holidays, today) ? null : getWeekdayIndex(today);
  const entries = hours.map((entry) => ({
    ...entry,
    isToday: weekdayIndex !== null && entry.dayIndexes.includes(weekdayIndex),
  }));

  return (
    <>
    <ul className="flex flex-col gap-2">
      {entries.map((entry) => (
        <li
          key={entry.label}
          className="flex justify-between gap-4 font-inter text-sm"
        >
          <span
            className={
              entry.isToday ? "font-bold text-orange-400" : "text-gray-400"
            }
          >
            {entry.label}
          </span>
          <span
            className={
              entry.isToday
                ? "text-right font-bold text-orange-400"
                : "text-right text-gray-500"
            }
          >
            {entry.value}
          </span>
        </li>
      ))}
    </ul>
    <HolidayHoursNote holidays={holidays} today={today} className="mt-4 text-orange-400" />
    </>
  );
}
