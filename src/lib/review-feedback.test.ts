import assert from "node:assert/strict";
import test from "node:test";

import {
  buildReviewFeedbackEmail,
  deliverReviewFeedback,
  parseReviewFeedback,
  REVIEW_MESSAGE_MAX,
} from "./review-feedback.ts";

test("accepts 1 to 3 stars and trims the text", () => {
  for (const rating of [1, 2, 3]) {
    assert.deepEqual(parseReviewFeedback({ rating, message: "  Cold food ", contact: " " }), {
      ok: true,
      feedback: { rating, message: "Cold food", contact: null },
    });
  }
});

test("rejects bad ratings, empty messages and long text", () => {
  for (const rating of [0, 4, 5, 2.5, "2", undefined]) {
    assert.equal(parseReviewFeedback({ rating, message: "Hi" }).ok, false);
  }
  assert.equal(parseReviewFeedback({ rating: 2, message: "  " }).ok, false);
  assert.equal(parseReviewFeedback({ rating: 2, message: "a".repeat(REVIEW_MESSAGE_MAX + 1) }).ok, false);
  assert.equal(parseReviewFeedback({ rating: 2, message: "Hi", contact: "a".repeat(201) }).ok, false);
});

test("replies only to a single valid email address", () => {
  const reply = (contact: string | null) =>
    buildReviewFeedbackEmail({ rating: 2, message: "Hi", contact }, "now").replyTo;
  assert.equal(reply("guest@example.com"), "guest@example.com");
  assert.equal(reply("07000 000000"), undefined);
  assert.equal(reply("a@example.com,b@example.com"), undefined);
  assert.equal(reply(null), undefined);
});

test("email carries the rating, contact and message", () => {
  const email = buildReviewFeedbackEmail({ rating: 2, message: "Cold food", contact: null }, "today");
  assert.match(email.subject, /2 out of 5/);
  assert.match(email.text, /★★☆☆☆ \(2\/5\)/);
  assert.match(email.text, /not given/);
  assert.match(email.text, /Cold food/);
});

test("succeeds when either saving or emailing works", async () => {
  const works = async () => {};
  const fails = async () => { throw new Error("down"); };
  const run = async (save: () => Promise<void>, email: () => Promise<void>) => {
    const steps: string[] = [];
    const ok = await deliverReviewFeedback(save, email, (step) => steps.push(step));
    return { ok, steps };
  };
  assert.deepEqual(await run(works, works), { ok: true, steps: [] });
  assert.deepEqual(await run(fails, works), { ok: true, steps: ["save"] });
  assert.deepEqual(await run(works, fails), { ok: true, steps: ["email"] });
  assert.deepEqual(await run(fails, fails), { ok: false, steps: ["save", "email"] });
});
