export const TV_CONFIG_KEY = "tv_config:main";

/** Only "menu" is rendered today; the other modes arrive with TV media support. */
export type TvMode = "menu" | "menu-media" | "rotation" | "slideshow";

export interface TvConfig {
  schemaVersion: 1;
  mode: TvMode;
  /** Empty means every active category. */
  categorySlugs: string[];
  /** Hidden rather than selected, so new products appear without a config change. */
  hiddenItemIds: string[];
  showDescriptions: boolean;
  showQr: boolean;
  menuPageSeconds: number;
}

export const DEFAULT_TV_CONFIG: TvConfig = {
  schemaVersion: 1,
  mode: "menu",
  categorySlugs: [],
  hiddenItemIds: [],
  showDescriptions: true,
  showQr: true,
  menuPageSeconds: 20,
};

const TV_MODES: readonly TvMode[] = ["menu", "menu-media", "rotation", "slideshow"];

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(value.filter((entry): entry is string => typeof entry === "string" && entry !== "")),
  );
}

function booleanOr(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeTvConfig(value: unknown): TvConfig {
  if (typeof value !== "object" || value === null) return DEFAULT_TV_CONFIG;

  const input = value as Record<string, unknown>;
  const seconds = input.menuPageSeconds;

  return {
    schemaVersion: 1,
    mode: TV_MODES.find((mode) => mode === input.mode) ?? DEFAULT_TV_CONFIG.mode,
    categorySlugs: stringList(input.categorySlugs),
    hiddenItemIds: stringList(input.hiddenItemIds),
    showDescriptions: booleanOr(input.showDescriptions, DEFAULT_TV_CONFIG.showDescriptions),
    showQr: booleanOr(input.showQr, DEFAULT_TV_CONFIG.showQr),
    menuPageSeconds:
      typeof seconds === "number" && Number.isFinite(seconds)
        ? Math.min(120, Math.max(5, Math.round(seconds)))
        : DEFAULT_TV_CONFIG.menuPageSeconds,
  };
}

export function parseTvConfig(value: string | null | undefined): TvConfig {
  if (!value) return DEFAULT_TV_CONFIG;
  try {
    return normalizeTvConfig(JSON.parse(value));
  } catch {
    return DEFAULT_TV_CONFIG;
  }
}
