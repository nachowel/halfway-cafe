import { hasHalfwayAdminClaim, type AuthClaimSubject } from "../admin-auth-core.ts";
import { TV_SCREEN_IDS, normalizeTvConfig, tvConfigKey, type TvConfigs } from "./tv-config.ts";

export type TvSaveResult = { ok: true; configs: TvConfigs } | { ok: false; error: string };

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
 * database. All TVs are written together, so moving a category between two
 * TVs cannot be half saved. `write` returns the number of rows really stored.
 */
export async function saveTvConfigsCore({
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
    if (!isRecord(input) || !TV_SCREEN_IDS.every((screen) => isRecord(input[screen]))) {
      return { ok: false, error: "The TV settings are not valid." };
    }

    const configs = Object.fromEntries(
      TV_SCREEN_IDS.map((screen) => [screen, normalizeTvConfig(input[screen], screen)]),
    ) as TvConfigs;
    const updatedAt = now().toISOString();
    const stored = await write(
      TV_SCREEN_IDS.map((screen) => ({
        key: tvConfigKey(screen),
        value: JSON.stringify(configs[screen]),
        updated_at: updatedAt,
      })),
    );
    if (stored === TV_SCREEN_IDS.length) return { ok: true, configs };
  } catch {
    // Reported below without exposing database details.
  }
  return { ok: false, error: "The settings could not be saved. Nothing changed on the TVs." };
}
