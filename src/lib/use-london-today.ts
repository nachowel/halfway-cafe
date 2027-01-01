"use client";

import { useEffect, useState } from "react";
import { getLondonDate } from "./london-time";

/**
 * Current Europe/London date (YYYY-MM-DD) once mounted, or `null` during
 * server rendering and the hydration pass.
 *
 * Callers must fall back to a server-provided value while this is `null`, so
 * the first client render matches the cached HTML exactly. The value then
 * self-corrects (within a minute) when the visitor's day differs from the day
 * the page was cached on, without triggering a hydration mismatch.
 */
export function useLondonDate(): string | null {
  const [date, setDate] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setDate(getLondonDate());

    sync();
    const interval = window.setInterval(sync, 60_000);

    return () => window.clearInterval(interval);
  }, []);

  return date;
}
