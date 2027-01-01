"use client";

import { HALFWAY_CAFE_PLACE_URL } from "@/lib/maps";
import { useGoogleReviews } from "@/lib/use-google-reviews";
import ReviewStars from "@/components/ui/ReviewStars";
import ScrollReveal from "@/components/ui/ScrollReveal";

function formatReviewCount(value: number | null) {
  if (!value || value < 1) {
    return null;
  }

  return value.toLocaleString("en-GB");
}

export default function GoogleReviewsSection() {
  const googleReviews = useGoogleReviews();

  if (googleReviews.reviews.length === 0) {
    return null;
  }

  const trustReviewCount = formatReviewCount(googleReviews.reviewCount);

  return (
    <section className="bg-parchment py-12">
      <div className="mx-auto w-full max-w-6xl px-4 md:px-8">
        <ScrollReveal duration={700}>
          <div className="text-center">
            <h2 className="font-playfair text-3xl font-bold text-ink">Selected Google reviews</h2>
            {googleReviews.rating ? (
              <p className="mt-2 font-lora text-sm italic text-ink-light">
                ⭐ {googleReviews.rating.toFixed(1)} Google Rating
                {trustReviewCount ? ` • Based on ${trustReviewCount} reviews` : ""}
              </p>
            ) : null}
          </div>
        </ScrollReveal>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {googleReviews.reviews.map((review, index) => (
            <ScrollReveal
              key={`${review.author}-${review.text}`}
              as="article"
              duration={750}
              delay={index * 100}
              className="w-full rounded-2xl border border-[#E8E0D8] bg-[#F9F6F2] px-5 py-4"
            >
              <ReviewStars
                rating={review.rating}
                className="mb-2 font-inter text-[14px] leading-none tracking-[0.12em] text-[#F5B301]"
              />
              <p
                className="font-inter text-sm leading-6 text-[#1A1A1A]"
                style={{
                  display: "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: 4,
                  overflow: "hidden",
                }}
              >
                &ldquo;{review.text}&rdquo;
              </p>
              <p className="mt-4 text-xs font-medium text-[#6B6B6B]">{review.author}</p>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal duration={700} delay={150}>
          <div className="mt-4 text-center">
            <a
              href={HALFWAY_CAFE_PLACE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-inter text-sm font-medium text-[#8A7C6D] no-underline"
            >
              See all reviews on Google
            </a>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

