import "server-only";

import { normalizeGoogleReviews, type GoogleReviews } from "./google-reviews";

/** Google sends at most five reviews of a place and decides which ones. */
export async function fetchGoogleReviews(): Promise<GoogleReviews | null> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  const placeId = process.env.GOOGLE_PLACE_ID;
  if (!apiKey || !placeId) return null;

  try {
    const response = await fetch(
      `https://places.googleapis.com/v1/places/${placeId}?languageCode=en-GB`,
      {
        headers: {
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "displayName,rating,userRatingCount,reviews",
        },
        next: { revalidate: 60 * 60 },
      },
    );
    if (!response.ok) throw new Error(`Google Places request failed with ${response.status}`);
    return normalizeGoogleReviews(await response.json());
  } catch (error) {
    console.error("google-reviews:", error);
    return null;
  }
}
