import { Inter, Playfair_Display } from "next/font/google";

// globals.css overrides the root font variables with plain family names, so TV
// screens apply the loaded fonts on their own wrapper.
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

export const tvFontClassName = `${playfair.variable} ${inter.variable}`;
