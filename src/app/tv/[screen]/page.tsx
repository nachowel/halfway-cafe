import type { Metadata } from "next";
import { notFound } from "next/navigation";

import TvClient from "@/components/tv/TvClient";
import { tvFontClassName } from "@/components/tv/tv-fonts";
import { resolveRequiredPublicImage } from "@/lib/public-images.server";
import { isTvScreenId } from "@/lib/tv/tv-config";
import { getTvState } from "@/lib/tv/tv-state.server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "TV Menu",
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
  alternates: { canonical: null },
};

export default async function TvPage({ params }: { params: { screen: string } }) {
  const { screen } = params;
  if (!isTvScreenId(screen)) notFound();
  const initialState = await getTvState(screen);
  const logo = resolveRequiredPublicImage("Hero/icon-logo.png", "logo");

  return (
    <div className={tvFontClassName}>
      {/* Google's opt-out flag, set before the deferred analytics tag loads. */}
      <script
        dangerouslySetInnerHTML={{ __html: 'window["ga-disable-G-3PK8FCF09E"]=true;' }}
      />
      <TvClient
        initialState={initialState}
        logoSrc={logo.src}
        screen={screen}
        serverTime={Date.now()}
      />
    </div>
  );
}
