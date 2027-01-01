"use client";

import { useState } from "react";

import { saveSelectedReviews } from "@/app/admin/site-settings-actions";
import ReviewStars from "@/components/ui/ReviewStars";
import { pickReviews, trimReviewText, type GoogleReview } from "@/lib/google-reviews";

export default function ReviewPicker({
  reviews,
  saved,
}: {
  reviews: GoogleReview[];
  /** Null before the first choice, when the homepage shows the first ones. */
  saved: string[] | null;
}) {
  // Keeps chosen reviews that Google leaves out today, as they can return.
  const [chosen, setChosen] = useState(
    () => saved ?? pickReviews(reviews, null).map(({ id }) => id),
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const shown = pickReviews(reviews, chosen).length;
  const away = chosen.length - shown;

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const result = await saveSelectedReviews(chosen);
      setMessage(
        result.ok ? { error: false, text: "Saved." } : { error: true, text: result.error },
      );
    } catch {
      setMessage({ error: true, text: "Could not reach the server. Nothing was saved." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-6 max-w-3xl">
      <ul className="space-y-3">
        {reviews.map((review) => (
          <li key={review.id}>
            <label className="flex cursor-pointer gap-4 rounded-xl border border-neutral-200 bg-white p-4">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-[#FF6B35]"
                checked={chosen.includes(review.id)}
                onChange={() => {
                  setMessage(null);
                  setChosen((current) =>
                    current.includes(review.id)
                      ? current.filter((id) => id !== review.id)
                      : [...current, review.id],
                  );
                }}
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-neutral-900">{review.author}</span>
                <ReviewStars rating={review.rating} className="my-1 text-base text-[#B45309]" />
                <span className="block text-sm leading-6 text-neutral-700">
                  {trimReviewText(review.text, 400)}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-neutral-700">
        {shown === 0
          ? "No reviews will appear, so the section is hidden on the homepage."
          : `${shown} of ${reviews.length} will appear.`}
        {away > 0
          ? ` ${away} more you chose ${away === 1 ? "is" : "are"} not in Google’s list today and will return if Google sends ${away === 1 ? "it" : "them"} again.`
          : ""}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="min-h-11 rounded-xl bg-accent px-6 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-accent-dark disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save reviews"}
        </button>
        <p role="status" className={`text-sm ${message?.error ? "text-red-700" : "text-green-700"}`}>
          {message?.text}
        </p>
      </div>
    </div>
  );
}
