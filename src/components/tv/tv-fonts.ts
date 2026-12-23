import { Barlow_Condensed, Barlow_Semi_Condensed } from "next/font/google";

/** A narrow face, so names can be larger in the same column. */
const text = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-tv",
  display: "swap",
});

const headings = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-tv-heading",
  display: "swap",
});

export const tvFontClassName = `${text.variable} ${headings.variable}`;
