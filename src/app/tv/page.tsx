import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";

import TvClient from "@/components/tv/TvClient";
import { resolveRequiredPublicImage } from "@/lib/public-images.server";
import { getTvState } from "@/lib/tv/tv-state.server";

export const dynamic = "force-dynamic";

// globals.css overrides the root font variables with plain family names, so the
// TV applies the loaded fonts on its own wrapper.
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

export const metadata: Metadata = {
  title: "TV Menu",
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
  alternates: { canonical: null },
};

export default async function TvPage() {
  const initialState = await getTvState();
  const logo = resolveRequiredPublicImage("Hero/icon-logo.png", "logo");

  return (
    <div className={`${playfair.variable} ${inter.variable}`}>
      {/* Google's opt-out flag, set before the deferred analytics tag loads. */}
      <script
        dangerouslySetInnerHTML={{ __html: 'window["ga-disable-G-3PK8FCF09E"]=true;' }}
      />
      <TvClient initialState={initialState} logoSrc={logo.src} />
    </div>
  );
}
