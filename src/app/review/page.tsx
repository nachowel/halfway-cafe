"use client";

import { useState } from "react";
import {
  PRIVATE_FEEDBACK_MAX_RATING,
  REVIEW_CONTACT_MAX,
  REVIEW_MESSAGE_MAX,
} from "@/lib/review-feedback";

const GOOGLE_REVIEW_URL = "https://g.page/r/CYyuBTDQ9qyAEAE/review";

type Stage = "rating" | "google" | "feedback" | "submitted";

const STARS = [1, 2, 3, 4, 5];

export default function ReviewPage() {
  const [hovered, setHovered] = useState<number>(0);
  const [selected, setSelected] = useState<number>(0);
  const [stage, setStage] = useState<Stage>("rating");
  const [feedback, setFeedback] = useState("");

  const [contact, setContact] = useState("");
  const [company, setCompany] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const handleStarClick = (rating: number) => {
    setSelected(rating);
    if (rating > PRIVATE_FEEDBACK_MAX_RATING) {
      setStage("google");
      window.location.assign(GOOGLE_REVIEW_URL);
      return;
    }
    setStage("feedback");
  };

  const goBack = () => {
    setStage("rating");
    setSelected(0);
    setHovered(0);
    setError("");
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/review-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: selected, message: feedback, contact, company }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setStage("submitted");
      } else {
        setError(data?.message ?? "Sorry, your message could not be sent. Please try again.");
      }
    } catch {
      setError("Sorry, your message could not be sent. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const activeRating = hovered || selected;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-4 py-16">
      <div className="w-full max-w-md rounded-2xl bg-white px-8 py-10 shadow-[0_12px_40px_rgba(26,26,26,0.1)]">

        {/* Header — always visible until a stage change hides it */}
        {stage === "rating" && (
          <>
            <h1 className="font-playfair text-2xl font-bold leading-snug text-ink md:text-3xl">
              We loved having you today! ☀️
            </h1>
            <p className="mt-2 font-inter text-sm text-text-mid">
              We&apos;d love your feedback.
            </p>
            <p className="mt-1 font-inter text-xs text-text-mid/70">
              ⭐ 4.9 stars · 126 Google reviews
            </p>

            {/* Star rating */}
            <div
              className="mt-8 flex justify-center gap-3"
              role="group"
              aria-label="Rate your experience from 1 to 5 stars"
            >
              {STARS.map((star, i) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`${star} star${star > 1 ? "s" : ""}`}
                  onClick={() => handleStarClick(star)}
                  onMouseEnter={() => setHovered(star)}
                  onMouseLeave={() => setHovered(0)}
                  onFocus={() => setHovered(star)}
                  onBlur={() => setHovered(0)}
                  className="text-4xl leading-none transition-transform duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 active:scale-90 md:text-5xl animate-[fadeIn_0.4s_ease-out_forwards]"
                  style={{ opacity: 0, animationDelay: `${i * 100}ms` }}
                >
                  <span
                    className={
                      star <= activeRating
                        ? "text-amber-400 drop-shadow-sm"
                        : "text-gray-400"
                    }
                  >
                    {star <= activeRating ? "★" : "☆"}
                  </span>
                </button>
              ))}
            </div>

            <p className="mt-4 text-center font-inter text-xs text-text-mid">
              {activeRating === 0 && "Join our 126 happy customers — it only takes 10 seconds"}
              {activeRating === 1 && "Very poor"}
              {activeRating === 2 && "Poor"}
              {activeRating === 3 && "Average"}
              {activeRating === 4 && "Good"}
              {activeRating === 5 && "Excellent"}
            </p>
          </>
        )}

        {/* 4 and 5 stars go straight to Google; the button covers a slow redirect. */}
        {stage === "google" && (
          <div className="text-center">
            <p className="font-playfair text-2xl font-bold text-ink">Thank you!</p>
            <p className="mt-3 font-inter text-base text-text-mid">Taking you to Google…</p>
            <a
              href={GOOGLE_REVIEW_URL}
              className="mt-8 flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 font-inter text-sm font-bold uppercase tracking-[0.1em] text-white no-underline transition-colors duration-200 hover:bg-accent-dark hover:!text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <GoogleIcon />
              Leave a Google Review
            </a>
            <button
              type="button"
              onClick={goBack}
              className="mt-6 min-h-11 font-inter text-sm text-text-mid underline hover:text-ink"
            >
              Go back
            </button>
          </div>
        )}

        {/* 1 to 3 stars: a private message to the cafe. The Google link stays:
            hiding it from unhappy customers breaks Google's review policy. */}
        {stage === "feedback" && (
          <div>
            <h1 className="font-playfair text-2xl font-bold text-ink">
              We&apos;re sorry. What went wrong?
            </h1>
            <p className="mt-2 font-inter text-sm text-text-mid">
              Your message goes straight to us, so we can put it right.
            </p>

            <form onSubmit={handleFeedbackSubmit} className="mt-6 flex flex-col gap-4">
              <div>
                <label htmlFor="feedback" className="mb-1.5 block font-inter text-sm font-semibold text-ink">
                  Your message
                </label>
                <textarea
                  id="feedback"
                  name="feedback"
                  rows={5}
                  required
                  maxLength={REVIEW_MESSAGE_MAX}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  className="resize-none w-full rounded-xl border border-border bg-[#FAF8F5] px-4 py-3 font-inter text-base text-ink outline-none transition-[border-color,box-shadow] duration-200 focus:border-accent focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div>
                <label htmlFor="contact" className="mb-1.5 block font-inter text-sm font-semibold text-ink">
                  Phone or email <span className="font-normal text-text-mid">(optional, if you&apos;d like a reply)</span>
                </label>
                <input
                  id="contact"
                  name="contact"
                  type="text"
                  maxLength={REVIEW_CONTACT_MAX}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[#FAF8F5] px-4 py-3 font-inter text-base text-ink outline-none transition-[border-color,box-shadow] duration-200 focus:border-accent focus:ring-2 focus:ring-accent/20"
                />
              </div>
              <div className="hidden" aria-hidden="true">
                <label htmlFor="company">Company</label>
                <input
                  id="company"
                  name="company"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>
              {error && (
                <p role="alert" className="font-inter text-sm text-red-700">{error}</p>
              )}
              <button
                type="submit"
                disabled={sending}
                className="rounded-full bg-accent px-6 py-3.5 font-inter text-sm font-bold uppercase tracking-[0.1em] text-white transition-colors duration-200 hover:bg-accent-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-60"
              >
                {sending ? "Sending…" : "Send to Halfway Cafe"}
              </button>
            </form>

            <div className="mt-4 flex items-center justify-between font-inter text-sm text-text-mid">
              <button type="button" onClick={goBack} className="min-h-11 underline hover:text-ink">
                Go back
              </button>
              <a href={GOOGLE_REVIEW_URL} className="flex min-h-11 items-center text-text-mid underline hover:text-ink">
                Review us on Google
              </a>
            </div>
          </div>
        )}

        {/* Submitted confirmation */}
        {stage === "submitted" && (
          <div className="text-center">
            <span className="block text-4xl">🙏</span>
            <p className="mt-4 font-playfair text-2xl font-bold text-ink">
              Thank you
            </p>
            <p className="mt-2 font-inter text-sm text-text-mid">
              Your message has been sent to the cafe. If you&apos;re still here, please tell our staff too so we can help straight away.
            </p>
          </div>
        )}

      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path fill="#fff" d="M21.8 12.2c0-.7-.1-1.3-.2-2H12v3.8h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.3c1.9-1.8 3-4.4 3-7.5z"/>
      <path fill="#fff" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3v2.6A10 10 0 0 0 12 22z"/>
      <path fill="#fff" d="M6.4 13.9A6 6 0 0 1 6.1 12c0-.7.1-1.3.3-1.9V7.5H3A10 10 0 0 0 2 12c0 1.6.4 3.1 1 4.5l3.4-2.6z"/>
      <path fill="#fff" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3 7.5l3.4 2.6C7.2 7.7 9.4 5.9 12 5.9z"/>
    </svg>
  );
}
