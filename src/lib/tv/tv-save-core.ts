import { hasHalfwayAdminClaim, type AuthClaimSubject } from "../admin-auth-core.ts";
import {
  TV_PROMOTIONS_KEY,
  normalizeTvPromotionSettings,
  type TvPromotionSettings,
} from "./tv-promotions.ts";
import { TV_SCREEN_IDS, normalizeTvConfig, tvConfigKey, type TvConfigs } from "./tv-config.ts";

export interface TvSettings extends TvPromotionSettings {
  configs: TvConfigs;
}

export type TvSaveResult = ({ ok: true } & TvSettings) | { ok: false; error: string };

export interface TvSettingRow {
  key: string;
  value: string;
  updated_at: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Checks the admin claim before writing. RLS enforces the same rule in the
 * database. Everything is written together, so moving a category between two
 * TVs cannot be half saved. `write` returns the number of rows really stored.
 */
export async function saveTvSettingsCore({
  input,
  getUser,
  write,
  now = () => new Date(),
}: {
  input: unknown;
  getUser: () => Promise<AuthClaimSubject | null>;
  write: (rows: TvSettingRow[]) => Promise<number>;
  now?: () => Date;
}): Promise<TvSaveResult> {
  try {
    const user = await getUser();
    if (!user) return { ok: false, error: "Your session has expired. Please sign in again." };
    if (!hasHalfwayAdminClaim(user)) {
      return { ok: false, error: "You do not have permission to change TV settings." };
    }
    const screens = isRecord(input) ? input.configs : null;
    if (
      !isRecord(input) ||
      !isRecord(screens) ||
      !TV_SCREEN_IDS.every((screen) => isRecord(screens[screen])) ||
      !Array.isArray(input.promotions)
    ) {
      return { ok: false, error: "The TV settings are not valid." };
    }

    const configs = Object.fromEntries(
      TV_SCREEN_IDS.map((screen) => [screen, normalizeTvConfig(screens[screen], screen)]),
    ) as TvConfigs;
    const promotionSettings = normalizeTvPromotionSettings(input);
    const updated_at = now().toISOString();
    const rows = [
      ...TV_SCREEN_IDS.map((screen) => ({
        key: tvConfigKey(screen),
        value: JSON.stringify(configs[screen]),
        updated_at,
      })),
      { key: TV_PROMOTIONS_KEY, value: JSON.stringify(promotionSettings), updated_at },
    ];
    if ((await write(rows)) === rows.length) return { ok: true, configs, ...promotionSettings };
  } catch {
    // Reported below without exposing database details.
  }
  return { ok: false, error: "The settings could not be saved. Nothing changed on the TVs." };
}
