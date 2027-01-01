"use client";

import { useState } from "react";

import { pushMenuToTvs } from "@/app/admin/tv-menu/actions";

/** The TVs keep the last pushed menu, so price changes wait for this button. */
export default function PushToTvsButton() {
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function push() {
    setSending(true);
    setMessage(null);
    try {
      const result = await pushMenuToTvs();
      setMessage(
        result.ok
          ? { error: false, text: "Sent. The TVs update within 20 seconds." }
          : { error: true, text: result.error },
      );
    } catch {
      setMessage({ error: true, text: "Could not reach the server. The TVs have not changed." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={push}
        disabled={sending}
        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-neutral-300 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-neutral-900 transition-colors hover:bg-neutral-50 disabled:opacity-60"
      >
        {sending ? "Sending…" : "Send menu to TVs"}
      </button>
      <p
        role="status"
        className={`mt-1 text-xs ${message?.error ? "text-red-700" : "text-neutral-600"}`}
      >
        {message?.text ?? "Press after changing prices or products."}
      </p>
    </div>
  );
}
