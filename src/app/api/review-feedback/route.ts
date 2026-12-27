import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

import {
  buildReviewFeedbackEmail,
  deliverReviewFeedback,
  parseReviewFeedback,
} from "@/lib/review-feedback";
import { createLivePublicServerClient } from "@/lib/supabase-public";

// In-memory limit: 5 messages per IP per 10 minutes. Customers on the cafe
// Wi-Fi share one IP, so keep this from getting much stricter.
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || now > entry.resetAt) {
    attempts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
}

function fail(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const json = await req.json();
    if (!json || typeof json !== "object") throw new Error("not an object");
    body = json;
  } catch {
    return fail("Invalid request.", 400);
  }

  // Honeypot: people never see this field, so only bots fill it in.
  if (body.company) {
    return NextResponse.json({ success: true });
  }

  const parsed = parseReviewFeedback(body);
  if (!parsed.ok) {
    return fail(parsed.message, 400);
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (isRateLimited(ip)) {
    return fail("Too many messages. Please try again later.", 429);
  }

  const { feedback } = parsed;

  const delivered = await deliverReviewFeedback(
    async () => {
      const supabase = createLivePublicServerClient();
      if (!supabase) throw new Error("Supabase is not configured");
      const { error } = await supabase.from("review_feedback").insert(feedback);
      if (error) throw new Error(`Supabase ${error.code}`);
    },
    async () => {
      const user = process.env.EMAIL_USER;
      const pass = process.env.EMAIL_PASS;
      if (!user || !pass) throw new Error("EMAIL_USER or EMAIL_PASS is not set");

      const submittedAt = new Date().toLocaleString("en-GB", {
        timeZone: "Europe/London",
        dateStyle: "full",
        timeStyle: "short",
      });

      await nodemailer
        .createTransport({
          host: "smtp.zoho.eu",
          port: 465,
          secure: true,
          auth: { user, pass },
        })
        .sendMail({
          from: `"Halfway Cafe Website" <${user}>`,
          to: "info@halfwaycafe.co.uk",
          ...buildReviewFeedbackEmail(feedback, submittedAt),
        });
    },
    (step, error) =>
      console.error(
        `Review feedback: ${step} failed:`,
        error instanceof Error ? error.message : "unknown error",
      ),
  );

  return delivered
    ? NextResponse.json({ success: true })
    : fail("Sorry, your message could not be sent. Please try again.", 500);
}
