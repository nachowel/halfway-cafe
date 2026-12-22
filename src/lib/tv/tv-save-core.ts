import { hasHalfwayAdminClaim, type AuthClaimSubject } from "../admin-auth-core.ts";
import { normalizeTvConfig, TV_CONFIG_KEY, type TvConfig } from "./tv-config.ts";

export type TvSaveResult = { ok: true; config: TvConfig } | { ok: false; error: string };

export interface TvSettingRow {
  key: string;
  value: string;
  updated_at: string;
}

/**
 * Checks the admin claim before writing. RLS enforces the same rule in the
 * database; `write` must report whether a row was really stored.
 */
export async function saveTvConfigCore({
  input,
  getUser,
  write,
  now = () => new Date(),
}: {
  input: unknown;
  getUser: () => Promise<AuthClaimSubject | null>;
  write: (row: TvSettingRow) => Promise<boolean>;
  now?: () => Date;
}): Promise<TvSaveResult> {
  try {
    const user = await getUser();
    if (!user) return { ok: false, error: "Your session has expired. Please sign in again." };
    if (!hasHalfwayAdminClaim(user)) {
      return { ok: false, error: "You do not have permission to change TV settings." };
    }
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return { ok: false, error: "The TV settings are not valid." };
    }

    const config = normalizeTvConfig(input);
    const stored = await write({
      key: TV_CONFIG_KEY,
      value: JSON.stringify(config),
      updated_at: now().toISOString(),
    });
    if (stored) return { ok: true, config };
  } catch {
    // Reported below without exposing database details.
  }
  return { ok: false, error: "The settings could not be saved. Nothing changed on the TV." };
}
