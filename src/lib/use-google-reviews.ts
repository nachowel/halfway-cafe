"use client";

import { useEffect, useState } from "react";

import type { GoogleReview, GoogleReviews } from "./google-reviews";

type ShownReviews = Omit<GoogleReviews, "reviews"> & { reviews: Omit<GoogleReview, "id">[] };

/** The reviews chosen for the homepage. Empty until loaded, and when Google is unavailable. */
export function useGoogleReviews(): ShownReviews {
  const [reviews, setReviews] = useState<ShownReviews>({
    rating: null,
    reviewCount: null,
    reviews: [],
  });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/api/google-reviews", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (response.ok) setReviews((await response.json()) as ShownReviews);
    }
    load().catch(() => null);
    return () => controller.abort();
  }, []);

  return reviews;
}
