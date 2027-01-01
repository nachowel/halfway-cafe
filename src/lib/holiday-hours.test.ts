import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildHolidaySpecification,
  checkHolidayHours,
  findHoliday,
  formatHolidayDates,
  formatHolidayHours,
  getHoursOn,
  getUpcomingHolidays,
  parseHolidayHours,
} from "./holiday-hours.ts";
import { getOpenStatus } from "./open-status.ts";

const weekly = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(
  (day) => ({ day, open: "07:00", close: "15:00", closed: false }),
);
const christmas = { from: "2027-12-25", to: "2027-12-26", name: "Christmas", closed: true, open: "", close: "" };
const newYear = { from: "2028-01-01", to: "2028-01-01", name: "New Year", closed: false, open: "10:00", close: "13:00" };
const holidays = [christmas, newYear];

test("a holiday replaces the weekly hours on its days only", () => {
  assert.equal(getHoursOn(weekly, holidays, "2027-12-24")?.open, "07:00");
  assert.equal(getHoursOn(weekly, holidays, "2027-12-25")?.closed, true);
  assert.equal(getHoursOn(weekly, holidays, "2027-12-26")?.closed, true);
  assert.equal(getHoursOn(weekly, holidays, "2027-12-27")?.closed, false);
  assert.deepEqual(getHoursOn(weekly, holidays, "2028-01-01"), {
    day: "Saturday", open: "10:00", close: "13:00", closed: false,
  });
  assert.equal(findHoliday(holidays, "2027-12-27"), null);
});

test("the open status follows holidays and skips closed days", () => {
  const at = (time: string) => getOpenStatus(weekly, holidays, new Date(time));
  assert.equal(at("2027-12-24T10:00:00Z").isOpen, true);
  assert.deepEqual(at("2027-12-24T16:00:00Z"), { isOpen: false, message: "Closed · Opens Monday at 07:00" });
  assert.equal(at("2027-12-25T10:00:00Z").isOpen, false);
  assert.equal(at("2028-01-01T08:00:00Z").message, "Closed · Opens today at 10:00");
  assert.equal(at("2028-01-01T12:00:00Z").message, "Open · Closes at 13:00");
  assert.equal(at("2028-01-01T14:00:00Z").isOpen, false);
});

test("the day changes at midnight in London, also in summer time", () => {
  const closed = [{ ...christmas, from: "2027-07-01", to: "2027-07-01" }];
  assert.equal(getHoursOn(weekly, closed, "2027-07-01")?.closed, true);
  // 23:30 UTC on 30 June is 00:30 on 1 July in London.
  assert.equal(
    getOpenStatus(weekly, closed, new Date("2027-06-30T23:30:00Z")).message,
    "Closed · Opens Friday at 07:00",
  );
});

test("the schema lists dated hours and drops past ones", () => {
  assert.deepEqual(buildHolidaySpecification(holidays, "2027-12-26"), [
    { "@type": "OpeningHoursSpecification", opens: "00:00", closes: "00:00", validFrom: "2027-12-25", validThrough: "2027-12-26" },
    { "@type": "OpeningHoursSpecification", opens: "10:00", closes: "13:00", validFrom: "2028-01-01", validThrough: "2028-01-01" },
  ]);
  assert.equal(buildHolidaySpecification(holidays, "2027-12-27").length, 1);
});

test("visitors see only current and near holidays", () => {
  assert.equal(getUpcomingHolidays(holidays, "2027-06-01").length, 0);
  assert.equal(getUpcomingHolidays(holidays, "2027-12-26").length, 2);
  assert.equal(formatHolidayDates(christmas), "Sat 25 Dec – Sun 26 Dec");
  assert.equal(formatHolidayHours(newYear), "10:00am – 1:00pm");
});

test("wrong entries are refused with a reason", () => {
  const error = (entry: object, ...more: object[]) => {
    const result = checkHolidayHours([entry, ...more]);
    return result.ok ? null : result.error;
  };
  assert.match(error({ ...newYear, to: "2027-12-31" })!, /before the first day/);
  assert.match(error({ ...newYear, from: "2027-02-30", to: "2027-02-30" })!, /first and a last day/);
  assert.match(error({ ...newYear, open: "" })!, /opening and closing times/);
  assert.match(error({ ...newYear, close: "09:00" })!, /after the opening time/);
  assert.match(error(christmas, { ...newYear, from: "2027-12-26" })!, /entered twice/);
  assert.equal(error(newYear, christmas), null);
});

test("an unreadable setting leaves the weekly hours", () => {
  for (const value of [undefined, null, "", "{", "{}", '[{"from":"x"}]']) {
    assert.deepEqual(parseHolidayHours(value), []);
  }
  assert.deepEqual(parseHolidayHours(JSON.stringify([newYear, christmas])), holidays);
});
