import type {
  TvAccent,
  TvConfig,
  TvNameColor,
  TvPriceColor,
  TvTemplate,
} from "./tv-config.ts";

export interface TvTheme {
  background: string;
  /** Header and photo cards. */
  panel: string;
  rule: string;
  text: string;
  muted: string;
  price: string;
  heading: string;
  /** Notes and the Roll, Sandwich, Baguette labels. */
  note: string;
}

const TEMPLATES: Record<TvTemplate, Pick<TvTheme, "background" | "panel" | "rule">> = {
  charcoal: { background: "#16191c", panel: "#22272c", rule: "#434b53" },
  green: { background: "#0b211a", panel: "#143329", rule: "#33594b" },
  black: { background: "#070707", panel: "#191919", rule: "#3d3d3d" },
};

const HEADINGS: Record<TvAccent, string> = {
  gold: "#ffc53d",
  orange: "#ff9257",
  green: "#4fe0c0",
};

const NAMES: Record<TvNameColor, string> = { white: "#ffffff", cream: "#fff0d2" };

const PRICES: Record<TvPriceColor, string> = {
  gold: "#ffcf5c",
  yellow: "#ffe88a",
  white: "#ffffff",
};

const NOTES: Record<TvAccent, string> = {
  gold: "#ff9c6b",
  orange: "#ffc53d",
  green: "#9ed8cb",
};

export function getTvTheme({
  template,
  accent,
  nameColor,
  priceColor,
}: Pick<TvConfig, "template" | "accent" | "nameColor" | "priceColor">): TvTheme {
  return {
    ...TEMPLATES[template],
    text: NAMES[nameColor],
    muted: "#c6ccd1",
    price: PRICES[priceColor],
    heading: HEADINGS[accent],
    note: NOTES[accent],
  };
}
