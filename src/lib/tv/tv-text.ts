/*
 * Widths of Barlow Semi Condensed 600, in hundredths of the font size, so the
 * layout can place photos in the space beside the text without measuring in a
 * browser. The lighter weight is never wider.
 */
const GROUPS: [number, string][] = [
  [17, "'’|"],
  [23, " ijl,.I"],
  [31, "1!:;()[]\""],
  [35, "ftr-"],
  [44, "7syzv/*?"],
  [49, "0235689abcdeghknopqux£+=<>LFSJQY$TEZ"],
  [55, "4ABCDGHKNOPRUVX–&"],
  [62, "M"],
  [76, "mwW%½¼@"],
];
const WIDTHS = new Map(GROUPS.flatMap(([width, text]) => Array.from(text, (letter) => [letter, width] as const)));
const UNKNOWN = 60;
/** Leans high, so a wrong guess leaves space instead of an overlap. */
export const SAFETY = 1.04;

export function textWidth(text: string, size: number) {
  let units = 0;
  for (const letter of text) units += WIDTHS.get(letter) ?? UNKNOWN;
  return (units / 100) * size * SAFETY;
}

/** Category headings: Barlow Condensed 700, upper case. */
export function headingWidth(text: string, size: number) {
  return textWidth(text.toUpperCase(), size) * 0.93;
}

/** Width of each line, wrapping whole words as the browser does. */
export function lineWidths(text: string, size: number, width: number): number[] {
  const space = textWidth(" ", size);
  const lines = [0];
  for (const word of text.split(/\s+/)) {
    const wordWidth = textWidth(word, size);
    const used = lines[lines.length - 1];
    if (used > 0 && used + space + wordWidth > width) lines.push(wordWidth);
    else lines[lines.length - 1] = used + (used > 0 ? space : 0) + wordWidth;
  }
  return lines;
}

/** Lines a text needs when every letter counts as equally wide. */
export function lineCount(text: string, characterWidth: number, width: number) {
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/)) {
    const wordWidth = word.length * characterWidth;
    if (used > 0 && used + characterWidth + wordWidth > width) {
      lines += 1;
      used = 0;
    }
    used += (used > 0 ? characterWidth : 0) + wordWidth;
  }
  return lines;
}
