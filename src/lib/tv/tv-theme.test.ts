import test from "node:test";
import assert from "node:assert/strict";

import { TV_ACCENTS, TV_TEMPLATES } from "./tv-config.ts";
import { getTvTheme } from "./tv-theme.ts";

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(left: string, right: string) {
  const [high, low] = [luminance(left), luminance(right)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

test("text stays readable in every template and accent", () => {
  for (const template of TV_TEMPLATES) {
    for (const accent of TV_ACCENTS) {
      const theme = getTvTheme({ template, accent });
      const pairs = [
        ...(["text", "muted", "heading", "price"] as const).flatMap((key) => [
          [key, theme[key], theme.background],
          [`${key} on stripe`, theme[key], theme.stripe],
        ]),
        ["railText", theme.railText, theme.rail],
        ["railAccent", theme.railAccent, theme.rail],
      ];
      for (const [name, text, background] of pairs) {
        const ratio = contrast(text, background);
        assert.ok(ratio >= 4.5, `${template}/${accent} ${name}: ${ratio.toFixed(2)}`);
      }
    }
  }
});
