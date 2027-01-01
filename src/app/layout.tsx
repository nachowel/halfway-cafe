/* Halfway Cafe — Root layout with fonts, metadata & JSON-LD */

import type { Metadata } from "next";
import { DM_Mono, Inter, Playfair_Display } from "next/font/google";
import Script from "next/script";
import CookieBanner from "@/components/CookieBanner";
import "@/styles/globals.css";
import AppChrome from "@/components/layout/AppChrome";
import Footer from "@/components/layout/Footer";
import { openingHours as fallbackHours } from "@/data/opening-hours";
import { HALFWAY_CAFE_PHONE_E164 } from "@/lib/contact";
import {
  buildOpeningHoursSpecification,
  normalizeOpeningHours,
} from "@/lib/opening-hours-format";
import HolidayHoursNote from "@/components/ui/HolidayHoursNote";
import { buildHolidaySpecification } from "@/lib/holiday-hours";
import { getLondonDate } from "@/lib/london-time";
import { getHolidayHours, getOpeningHours } from "@/lib/queries";
import { resolveRequiredPublicImage } from "@/lib/public-images.server";
import type { OpeningHours } from "@/types";

// Public pages read opening hours, social settings and menu data from
// Supabase. Revalidate the public tree every 5 minutes so admin edits appear
// without a redeploy. `/admin/*` and `/qr-menu` opt out with `force-dynamic`.
export const revalidate = 300;

// ─── Fonts ───

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

// ─── Metadata ───

export const metadata: Metadata = {
  metadataBase: new URL("https://halfwaycafe.co.uk"),
  robots: {
    index: true,
    follow: true,
  },
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  title: {
    default: "Halfway Cafe Sidcup | Full English Breakfast & British Caff",
    template: "%s | Halfway Cafe Sidcup",
  },
  alternates: {
    canonical: "/",
  },
  description:
    "Halfway Cafe is a family-run British caff in Sidcup DA15, serving full English breakfasts, burgers, sandwiches and builder's tea. Proudly serving Sidcup, Eltham, Bexley and surrounding areas since 2003.",
  keywords: [
    "Halfway Cafe",
    "cafe Sidcup",
    "breakfast Sidcup",
    "full English breakfast Sidcup",
    "British caff DA15",
    "greasy spoon Sidcup",
    "cafe Eltham",
    "breakfast Eltham",
    "cafe Bexley",
    "cafe Blackfen",
    "cafe Bexleyheath",
    "New Eltham cafe",
    "DA15 cafe",
  ],
  openGraph: {
    title: "Halfway Cafe Sidcup | Full English Breakfast & British Caff",
    description:
      "Family-run British caff in Sidcup DA15. Full English breakfasts, burgers & builder's tea. Serving Sidcup, Eltham, Bexley and surrounding areas.",
    url: "/",
    siteName: "Halfway Cafe",
    locale: "en_GB",
    type: "website",
    images: [
      {
        url: "https://halfwaycafe.co.uk/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Halfway Cafe Sidcup — Full English Breakfast & British Caff",
      },
    ],
  },
  other: {
    "theme-color": "#FF6B35",
  },
};

// ─── Layout ───

function toOpeningHours(row: Record<string, unknown>): OpeningHours {
  return {
    day: typeof row.day_name === "string" ? row.day_name : "Day",
    open: typeof row.open_time === "string" ? row.open_time.slice(0, 5) : "",
    close: typeof row.close_time === "string" ? row.close_time.slice(0, 5) : "",
    closed: row.is_closed === true,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [dbHours, holidays] = await Promise.all([getOpeningHours(), getHolidayHours()]);
  const today = getLondonDate();
  const holidaySpecification = buildHolidaySpecification(holidays, today);
  const openingHours =
    dbHours.length > 0 ? dbHours.map(toOpeningHours) : fallbackHours;
  const normalizedOpeningHours = normalizeOpeningHours(openingHours);
  const logoImage = resolveRequiredPublicImage("Hero/icon-logo.png", "logo");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CafeOrCoffeeShop",
    "@id": "https://halfwaycafe.co.uk/#business",
    name: "Halfway Cafe",
    description:
      "Family-run cafe in Sidcup DA15 serving full English breakfast, sandwiches, burgers and tea.",
    image: "https://halfwaycafe.co.uk/og-image.jpg",
    url: "https://halfwaycafe.co.uk",
    telephone: HALFWAY_CAFE_PHONE_E164,
    address: {
      "@type": "PostalAddress",
      streetAddress: "176 Halfway Street",
      addressLocality: "Sidcup",
      postalCode: "DA15 8DJ",
      addressCountry: "GB",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 51.440755,
      longitude: 0.087568,
    },
    hasMap: "https://maps.google.com/?q=176+Halfway+Street+Sidcup+DA15+8DJ",
    hasMenu: "https://halfwaycafe.co.uk/menu",
    areaServed: "Sidcup",
    sameAs: [
      "https://maps.google.com/?q=176+Halfway+Street+Sidcup+DA15+8DJ",
      "https://instagram.com/halfwaycafesidcup",
      "https://facebook.com/profile.php?id=61580807168670",
    ],
    servesCuisine: ["Breakfast", "British", "Cafe"],
    priceRange: "£",
    // Google reads dated hours here; schema.org defines the second property as
    // the one that overrides the weekly hours.
    openingHoursSpecification: [
      ...buildOpeningHoursSpecification(normalizedOpeningHours),
      ...holidaySpecification,
    ],
    ...(holidaySpecification.length > 0
      ? { specialOpeningHoursSpecification: holidaySpecification }
      : {}),
  };

  return (
    <html
      lang="en"
      className={`${playfair.variable} ${inter.variable} ${dmMono.variable}`}
    >
      <head>
        <noscript>
          <style>{`
            .scroll-reveal {
              opacity: 1 !important;
              transform: none !important;
              transition: none !important;
            }
          `}</style>
        </noscript>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Script id="google-consent-default" strategy="lazyOnload">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}

            gtag('consent', 'default', {
              analytics_storage: 'denied'
            });

            if (typeof window !== 'undefined' &&
                localStorage.getItem('halfway_cookie_consent') === 'accepted') {
              gtag('consent', 'update', {
                analytics_storage: 'granted'
              });
            }
          `}
        </Script>
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-3PK8FCF09E"
          strategy="lazyOnload"
        />
        <Script id="google-analytics" strategy="lazyOnload">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-3PK8FCF09E');
          `}
        </Script>
      </head>
      <body className="overflow-x-hidden">
        <AppChrome
          desktopFooter={<Footer openingHours={normalizedOpeningHours} holidays={holidays} />}
          mobileHolidayNote={
            <HolidayHoursNote
              holidays={holidays}
              today={today}
              className="bg-[#FFF0E8] px-4 py-4 text-ink"
            />
          }
          logoImage={logoImage}
        >
          {children}
        </AppChrome>
        <CookieBanner />
      </body>
    </html>
  );
}
