/* Admin — private feedback sent from /review */

"use client";

import { useCallback, useEffect, useState } from "react";
import { createClientComponentClient } from "@/lib/supabase";

interface FeedbackRow {
  id: string;
  rating: number;
  message: string;
  contact: string | null;
  handled: boolean;
  created_at: string;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  dateStyle: "medium",
  timeStyle: "short",
});

export default function FeedbackPage() {
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const fetchRows = useCallback(async () => {
    try {
      const { data, error: err } = await createClientComponentClient()
        .from("review_feedback")
        .select("id, rating, message, contact, handled, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (err) throw err;
      setRows((data as FeedbackRow[]) ?? []);
    } catch {
      setError("Could not load feedback. If this is a new setup, run supabase/review_feedback.sql in Supabase first.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  async function toggleHandled(row: FeedbackRow) {
    setBusyId(row.id);
    setError("");
    try {
      // Selecting the row back catches a write that RLS silently filtered out.
      const { data, error: err } = await createClientComponentClient()
        .from("review_feedback")
        .update({ handled: !row.handled })
        .eq("id", row.id)
        .select("id");
      if (err || !data?.length) throw err ?? new Error("not updated");
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, handled: !row.handled } : r)));
    } catch {
      setError("Could not save. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(row: FeedbackRow) {
    if (!window.confirm("Delete this message? This cannot be undone.")) return;
    setBusyId(row.id);
    setError("");
    try {
      const { data, error: err } = await createClientComponentClient()
        .from("review_feedback")
        .delete()
        .eq("id", row.id)
        .select("id");
      if (err || !data?.length) throw err ?? new Error("not deleted");
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch {
      setError("Could not delete. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  const waiting = rows.filter((row) => !row.handled).length;

  return (
    <div>
      <h1 className="font-playfair text-2xl font-bold text-neutral-900">Customer Feedback</h1>
      <p className="mt-1 text-sm text-neutral-500">
        Private messages from customers who gave 1 to 3 stars.
        {rows.length > 0 && ` ${waiting} waiting.`}
      </p>

      {error && (
        <div role="alert" className="mt-4 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-neutral-500">Loading…</p>
      ) : rows.length === 0 ? (
        !error && <p className="mt-6 text-sm text-neutral-500">No feedback yet.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`rounded-xl border border-neutral-200 bg-white p-5 ${row.handled ? "opacity-60" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-lg text-amber-500" role="img" aria-label={`${row.rating} out of 5 stars`}>
                  {"★".repeat(row.rating)}
                  <span className="text-neutral-300">{"★".repeat(5 - row.rating)}</span>
                </span>
                <span className="text-neutral-500">{dateFormat.format(new Date(row.created_at))}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-neutral-900">{row.message}</p>
              {row.contact && (
                <p className="mt-2 break-words text-sm text-neutral-600">Contact: {row.contact}</p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={busyId === row.id}
                  onClick={() => toggleHandled(row)}
                  className="min-h-11 rounded-lg border border-neutral-300 px-4 text-sm text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                >
                  {row.handled ? "Mark as waiting" : "Mark as done"}
                </button>
                <button
                  type="button"
                  disabled={busyId === row.id}
                  onClick={() => remove(row)}
                  className="min-h-11 rounded-lg px-4 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
