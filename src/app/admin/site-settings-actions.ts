"use server";

import { revalidateTag } from "next/cache";

import { hasHalfwayAdminClaim } from "@/lib/admin-auth-core";
import { SELECTED_REVIEWS_KEY } from "@/lib/google-reviews";
import { HOLIDAY_HOURS_KEY, checkHolidayHours } from "@/lib/holiday-hours";
import { ADMIN_SETTINGS_TAG } from "@/lib/queries";
import { createServerComponentClient } from "@/lib/supabase-server";

export type SaveSettingResult = { ok: true } | { ok: false; error: string };

const NOT_SAVED = "The change could not be saved. Please try again.";

async function saveSetting(key: string, value: unknown): Promise<SaveSettingResult> {
  try {
    const supabase = await createServerComponentClient();
    if (!supabase) return { ok: false, error: NOT_SAVED };
    const { data } = await supabase.auth.getUser();
    if (!data.user) return { ok: false, error: "Your session has expired. Please sign in again." };
    if (!hasHalfwayAdminClaim(data.user)) {
      return { ok: false, error: "You do not have permission to change this." };
    }
    const { data: rows, error } = await supabase
      .from("site_settings")
      .upsert(
        { key, value: JSON.stringify(value), updated_at: new Date().toISOString() },
        { onConflict: "key" },
      )
      .select("key");
    if (error || rows?.length !== 1) return { ok: false, error: NOT_SAVED };
  } catch {
    return { ok: false, error: NOT_SAVED };
  }
  // A tag rather than a path: clearing every path would also send unsent menu
  // changes to the TVs.
  revalidateTag(ADMIN_SETTINGS_TAG);
  return { ok: true };
}

export async function saveHolidayHours(input: unknown): Promise<SaveSettingResult> {
  const checked = checkHolidayHours(input);
  return checked.ok ? saveSetting(HOLIDAY_HOURS_KEY, checked.holidays) : checked;
}

export async function saveSelectedReviews(input: unknown): Promise<SaveSettingResult> {
  if (
    !Array.isArray(input) ||
    input.length > 50 ||
    !input.every((id) => typeof id === "string" && id.length > 0 && id.length <= 300)
  ) {
    return { ok: false, error: "The chosen reviews are not valid." };
  }
  return saveSetting(SELECTED_REVIEWS_KEY, Array.from(new Set(input)));
}
