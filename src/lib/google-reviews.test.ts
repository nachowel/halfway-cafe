import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeGoogleReviews, parseSelectedReviews, pickReviews, trimReviewText } from "./google-reviews.ts";

const review = (id: string, rating: unknown, text = `Text ${id}`) => ({
  name: id, rating, text: { text }, authorAttribution: { displayName: "Ann  Example Person" },
});

test("each review keeps the rating its author gave", () => {
  const { reviews, rating, reviewCount } = normalizeGoogleReviews({
    rating: 4.9, userRatingCount: 146, reviews: [review("a", 5), review("b", 3), review("c", 1)],
  });
  assert.deepEqual(reviews.map((entry) => entry.rating), [5, 3, 1]);
  assert.equal(reviews[0].author, "Ann Example");
  assert.deepEqual([rating, reviewCount], [4.9, 146]);
});

test("a missing rating is never replaced by a guess", () => {
  const { reviews, rating } = normalizeGoogleReviews({
    reviews: [review("a", undefined), review("b", 0), review("c", "5"), review("d", 6), review("e", 4, " ")],
  });
  assert.deepEqual(reviews, []);
  assert.equal(rating, null);
  assert.deepEqual(normalizeGoogleReviews(null).reviews, []);
});

test("only chosen reviews appear", () => {
  const { reviews } = normalizeGoogleReviews({ reviews: ["a", "b", "c", "d", "e"].map((id) => review(id, 5)) });
  const ids = (selected: string[] | null) => pickReviews(reviews, selected).map(({ id }) => id);
  assert.deepEqual(ids(null), ["a", "b", "c"]);
  assert.deepEqual(ids(["d", "b", "gone"]), ["b", "d"]);
  assert.deepEqual(ids([]), []);
});

test("no saved choice differs from choosing none", () => {
  assert.equal(parseSelectedReviews(undefined), null);
  assert.equal(parseSelectedReviews("{"), null);
  assert.deepEqual(parseSelectedReviews("[]"), []);
});

test("long text is cut at a word", () => {
  assert.equal(trimReviewText("short"), "short");
  assert.match(trimReviewText("word ".repeat(40).trim()), /word\.\.\.$/);
});
