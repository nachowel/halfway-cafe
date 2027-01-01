import { unstable_noStore as noStore } from "next/cache";
import { NextResponse } from "next/server";

import { pickReviews, trimReviewText } from "@/lib/google-reviews";
import { fetchGoogleReviews } from "@/lib/google-reviews.server";
import { getSelectedReviews } from "@/lib/queries";

export async function GET() {
  // Built on every request, so a new choice by an admin shows at once. Google's
  // answer and the choice itself are both cached.
  noStore();
  const [google, selected] = await Promise.all([fetchGoogleReviews(), getSelectedReviews()]);

  if (!google) {
    return NextResponse.json(
      { error: "Google reviews unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json({
    rating: google.rating,
    reviewCount: google.reviewCount,
    reviews: pickReviews(google.reviews, selected).map(({ author, rating, text }) => ({
      author,
      rating,
      text: trimReviewText(text),
    })),
  });
}
