/** IDs of the reviews an admin chose for the homepage. Stored in `site_settings`. */
export const SELECTED_REVIEWS_KEY = "selected_google_reviews";
/** Shown until an admin has chosen. */
export const DEFAULT_REVIEW_COUNT = 3;

export interface GoogleReview {
  id: string;
  text: string;
  author: string;
  /** The stars this reviewer gave, 1 to 5. */
  rating: number;
}

export interface GoogleReviews {
  rating: number | null;
  reviewCount: number | null;
  reviews: GoogleReview[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function shortenAuthor(value: unknown) {
  const name = typeof value === "string" ? value.trim().split(/\s+/).slice(0, 2).join(" ") : "";
  if (!name) return "Google reviewer";
  return name.length <= 24 ? name : `${name.slice(0, 21).trim()}...`;
}

export function trimReviewText(value: string, maxLength = 110) {
  if (value.length <= maxLength) return value;
  const shortened = value.slice(0, maxLength);
  const lastSpace = shortened.lastIndexOf(" ");
  return `${(lastSpace > 60 ? shortened.slice(0, lastSpace) : shortened).trim()}...`;
}

/** Google's answer. A review without its own rating or text is left out, never guessed. */
export function normalizeGoogleReviews(payload: unknown): GoogleReviews {
  const place = isRecord(payload) ? payload : {};
  const reviews = (Array.isArray(place.reviews) ? place.reviews : []).flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const { name, rating } = entry;
    const raw = isRecord(entry.text) ? entry.text.text : null;
    const text = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
    if (typeof name !== "string" || !name || !text) return [];
    if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) return [];
    const author = isRecord(entry.authorAttribution) ? entry.authorAttribution.displayName : null;
    return [{ id: name, text, author: shortenAuthor(author), rating }];
  });
  return {
    rating: typeof place.rating === "number" ? place.rating : null,
    reviewCount: typeof place.userRatingCount === "number" ? place.userRatingCount : null,
    reviews,
  };
}

/** The saved choice, or null when nobody has chosen yet. An empty choice shows none. */
export function parseSelectedReviews(value: string | null | undefined): string[] | null {
  try {
    const ids: unknown = value ? JSON.parse(value) : null;
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : null;
  } catch {
    return null;
  }
}

export function pickReviews(reviews: GoogleReview[], selected: string[] | null): GoogleReview[] {
  return selected
    ? reviews.filter(({ id }) => selected.includes(id))
    : reviews.slice(0, DEFAULT_REVIEW_COUNT);
}
