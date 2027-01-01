"use client";

import { useEffect, useState } from "react";

import { saveHolidayHours } from "@/app/admin/site-settings-actions";
import { HOLIDAY_HOURS_KEY, parseHolidayHours, type HolidayHours } from "@/lib/holiday-hours";
import { getLondonDate } from "@/lib/london-time";
import { createClientComponentClient } from "@/lib/supabase";

const FIELD =
  "mt-1 block min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm outline-none focus:border-accent disabled:bg-neutral-100 disabled:text-neutral-400";

export default function HolidayHoursEditor() {
  const [holidays, setHolidays] = useState<HolidayHours[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  useEffect(() => {
    async function load() {
      const { data, error } = await createClientComponentClient()
        .from("site_settings")
        .select("value")
        .eq("key", HOLIDAY_HOURS_KEY);
      // Editing after a failed read would overwrite the saved days.
      if (error) return setFailed(true);
      const today = getLondonDate();
      setHolidays(parseHolidayHours(data?.[0]?.value).filter(({ to }) => to >= today));
    }
    load().catch(() => setFailed(true));
  }, []);

  function update(index: number, changes: Partial<HolidayHours>) {
    setMessage(null);
    setHolidays(
      (current) =>
        current?.map((entry, i) => (i === index ? { ...entry, ...changes } : entry)) ?? null,
    );
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const result = await saveHolidayHours(holidays);
      setMessage(
        result.ok
          ? { error: false, text: "Holiday hours saved." }
          : { error: true, text: result.error },
      );
    } catch {
      setMessage({ error: true, text: "Could not reach the server. Nothing was saved." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-10">
      <h2 className="font-playfair text-xl font-bold text-neutral-900">Holiday hours</h2>
      <p className="mt-1 max-w-2xl text-sm text-neutral-600">
        These replace the weekly hours on the days you choose, on the website and for Google Search.
        Visitors see them from 60 days before. Change your Google Business Profile separately.
      </p>

      {failed ? (
        <p className="mt-4 text-sm text-red-700">
          The holiday hours could not be loaded. Please reload the page.
        </p>
      ) : !holidays ? (
        <p className="mt-4 text-sm text-neutral-600">Loading…</p>
      ) : (
        <>
          <ul className="mt-4 space-y-3">
            {holidays.map((holiday, index) => (
              <li key={index} className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="text-sm font-medium text-neutral-700">
                    Name (optional)
                    <input
                      type="text"
                      maxLength={60}
                      placeholder="Good Friday"
                      value={holiday.name}
                      onChange={(event) => update(index, { name: event.target.value })}
                      className={FIELD}
                    />
                  </label>
                  <label className="text-sm font-medium text-neutral-700">
                    First day
                    <input
                      type="date"
                      value={holiday.from}
                      onChange={(event) => {
                        const from = event.target.value;
                        update(index, { from, to: holiday.to < from ? from : holiday.to });
                      }}
                      className={FIELD}
                    />
                  </label>
                  <label className="text-sm font-medium text-neutral-700">
                    Last day
                    <input
                      type="date"
                      min={holiday.from}
                      value={holiday.to}
                      onChange={(event) => update(index, { to: event.target.value })}
                      className={FIELD}
                    />
                  </label>
                  <label className="text-sm font-medium text-neutral-700">
                    Opens
                    <input
                      type="time"
                      disabled={holiday.closed}
                      value={holiday.open}
                      onChange={(event) => update(index, { open: event.target.value })}
                      className={FIELD}
                    />
                  </label>
                  <label className="text-sm font-medium text-neutral-700">
                    Closes
                    <input
                      type="time"
                      disabled={holiday.closed}
                      value={holiday.close}
                      onChange={(event) => update(index, { close: event.target.value })}
                      className={FIELD}
                    />
                  </label>
                </div>
                <div className="mt-3 flex items-center justify-between gap-4">
                  <label className="flex min-h-11 items-center gap-2 text-sm text-neutral-800">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-[#FF6B35]"
                      checked={holiday.closed}
                      onChange={(event) => update(index, { closed: event.target.checked })}
                    />
                    Closed all day
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMessage(null);
                      setHolidays(holidays.filter((_, i) => i !== index));
                    }}
                    className="min-h-11 rounded-xl border border-neutral-300 px-4 text-sm text-neutral-800 hover:bg-neutral-50"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {holidays.length === 0 ? (
            <p className="text-sm text-neutral-600">No holiday hours. The weekly hours apply every day.</p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMessage(null);
                setHolidays([
                  ...holidays,
                  { from: "", to: "", name: "", closed: true, open: "", close: "" },
                ]);
              }}
              className="min-h-11 rounded-xl border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-900 hover:bg-neutral-50"
            >
              + Add holiday
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="min-h-11 rounded-xl bg-accent px-6 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save holiday hours"}
            </button>
            <p role="status" className={`text-sm ${message?.error ? "text-red-700" : "text-green-700"}`}>
              {message?.text}
            </p>
          </div>
        </>
      )}
    </section>
  );
}
