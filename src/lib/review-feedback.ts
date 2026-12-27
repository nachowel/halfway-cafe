/* Private feedback from /review: validation, email text and delivery rules. */

export const REVIEW_MESSAGE_MAX = 2000;
export const REVIEW_CONTACT_MAX = 200;

/** Ratings up to this one open the private form; higher ones go to Google. */
export const PRIVATE_FEEDBACK_MAX_RATING = 3;

export interface ReviewFeedback {
  rating: number;
  message: string;
  contact: string | null;
}

export type ParsedReviewFeedback =
  | { ok: true; feedback: ReviewFeedback }
  | { ok: false; message: string };

export function parseReviewFeedback(
  body: Record<string, unknown>,
): ParsedReviewFeedback {
  const { rating } = body;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const contact = typeof body.contact === "string" ? body.contact.trim() : "";

  if (
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > PRIVATE_FEEDBACK_MAX_RATING
  ) {
    return { ok: false, message: "Please choose a star rating." };
  }
  if (!message) {
    return { ok: false, message: "Please tell us what went wrong." };
  }
  if (message.length > REVIEW_MESSAGE_MAX || contact.length > REVIEW_CONTACT_MAX) {
    return { ok: false, message: "Your message is too long." };
  }

  return { ok: true, feedback: { rating, message, contact: contact || null } };
}

export function buildReviewFeedbackEmail(feedback: ReviewFeedback, submittedAt: string) {
  const isEmail = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(feedback.contact ?? "");
  const stars = "★".repeat(feedback.rating) + "☆".repeat(5 - feedback.rating);

  return {
    subject: `Customer feedback: ${feedback.rating} out of 5 stars`,
    replyTo: isEmail ? feedback.contact! : undefined,
    text: [
      "New private feedback from the review page",
      "",
      `Rating: ${stars} (${feedback.rating}/5)`,
      `Contact: ${feedback.contact ?? "not given"}`,
      `Submitted: ${submittedAt}`,
      "",
      "Message:",
      feedback.message,
    ].join("\n"),
  };
}

/**
 * Saves and emails independently, so one failing never loses the message.
 * Returns false only when neither worked, and the customer is told to retry.
 */
export async function deliverReviewFeedback(
  save: () => Promise<void>,
  sendEmail: () => Promise<void>,
  onError: (step: "save" | "email", error: unknown) => void,
): Promise<boolean> {
  const [saved, emailed] = await Promise.allSettled([save(), sendEmail()]);
  if (saved.status === "rejected") onError("save", saved.reason);
  if (emailed.status === "rejected") onError("email", emailed.reason);
  return saved.status === "fulfilled" || emailed.status === "fulfilled";
}
