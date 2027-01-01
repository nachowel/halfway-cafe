import {
  formatHolidayDates,
  formatHolidayHours,
  getUpcomingHolidays,
  type HolidayHours,
} from "@/lib/holiday-hours";

/** The days that differ from the weekly hours. Nothing when there are none soon. */
export default function HolidayHoursNote({
  className = "",
  holidays,
  today,
}: {
  className?: string;
  holidays: HolidayHours[];
  /** Europe/London date, YYYY-MM-DD. */
  today: string;
}) {
  const upcoming = getUpcomingHolidays(holidays, today);
  if (upcoming.length === 0) return null;

  return (
    <div className={`font-inter text-sm ${className}`}>
      <p className="font-semibold">Holiday hours</p>
      <ul className="mt-1 space-y-1">
        {upcoming.map((holiday) => (
          <li
            key={holiday.from}
            className={`flex justify-between gap-4 ${holiday.from <= today ? "font-bold" : ""}`}
          >
            <span>
              {formatHolidayDates(holiday)}
              {holiday.name ? ` (${holiday.name})` : ""}
            </span>
            <span className="shrink-0 text-right">{formatHolidayHours(holiday)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
