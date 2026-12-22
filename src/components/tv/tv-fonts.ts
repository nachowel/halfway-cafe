import { Barlow_Semi_Condensed } from "next/font/google";

/** A narrow face, so names can be larger in the same column. */
const barlow = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-tv",
  display: "swap",
});

export const tvFontClassName = barlow.variable;
