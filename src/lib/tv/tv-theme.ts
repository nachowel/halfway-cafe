import type { TvAccent, TvConfig, TvTemplate } from "./tv-config.ts";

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
  green: "#5fe0a4",
};

export function getTvTheme({ template, accent }: Pick<TvConfig, "template" | "accent">): TvTheme {
  return {
    ...TEMPLATES[template],
    text: "#ffffff",
    muted: "#c6ccd1",
    price: "#ffe88a",
    heading: HEADINGS[accent],
    note: accent === "orange" ? "#ffc53d" : "#ff9c6b",
  };
}
