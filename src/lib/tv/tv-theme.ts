import type { TvAccent, TvConfig, TvTemplate } from "./tv-config.ts";

export interface TvTheme {
  background: string;
  stripe: string;
  text: string;
  muted: string;
  heading: string;
  rule: string;
  rail: string;
  railText: string;
  /** Prices on the menu background. */
  price: string;
  /** Highlights on the brand rail. */
  railAccent: string;
  /** Decorative lines. */
  line: string;
}

type BaseTheme = Omit<TvTheme, "price" | "railAccent" | "line">;
type AccentTheme = Pick<TvTheme, "price" | "railAccent" | "line">;

const BASE: Record<TvTemplate, BaseTheme> = {
  "green-gold": {
    background: "#f6f0e2",
    stripe: "#ebe2cc",
    text: "#17352b",
    muted: "#50645b",
    heading: "#14382d",
    rule: "#ded3bd",
    rail: "#14382d",
    railText: "#ffffff",
  },
  cream: {
    background: "#fffaf0",
    stripe: "#f5ecda",
    text: "#2b2118",
    muted: "#665a4c",
    heading: "#2b2118",
    rule: "#e8dcc4",
    rail: "#f1e6cf",
    railText: "#2b2118",
  },
  dark: {
    background: "#171411",
    stripe: "#231e19",
    text: "#f7f2e8",
    muted: "#bdb3a5",
    heading: "#ffffff",
    rule: "#38312a",
    rail: "#0d0b09",
    railText: "#f7f2e8",
  },
};

const ON_LIGHT: Record<TvAccent, string> = {
  gold: "#80570f",
  orange: "#a8401c",
  green: "#1c6344",
};

const ON_DARK: Record<TvAccent, string> = {
  gold: "#e4c16f",
  orange: "#f59a70",
  green: "#8fd6ae",
};

const LINES: Record<TvAccent, string> = {
  gold: "#c9a24a",
  orange: "#d85f2f",
  green: "#3f9169",
};

function accentTheme(template: TvTemplate, accent: TvAccent): AccentTheme {
  return {
    price: template === "dark" ? ON_DARK[accent] : ON_LIGHT[accent],
    railAccent: template === "cream" ? ON_LIGHT[accent] : ON_DARK[accent],
    line: LINES[accent],
  };
}

export function getTvTheme({ template, accent }: Pick<TvConfig, "template" | "accent">): TvTheme {
  return { ...BASE[template], ...accentTheme(template, accent) };
}
