"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath, revalidateTag } from "next/cache";

import { hasHalfwayAdminClaim } from "@/lib/admin-auth-core";
import { createServerComponentClient } from "@/lib/supabase-server";
import {
  checkTvUpload,
  checkTvVideoUpload,
  createTvUploadTicket,
  type TvUploadCheckResult,
  type TvUploadTicketResult,
  type TvVideoCheckResult,
} from "@/lib/tv/tv-media-core";
import { getCloudinaryKeys } from "@/lib/tv/tv-photos.server";
import { saveTvSettingsCore, type TvSaveResult } from "@/lib/tv/tv-save-core";
import { TV_STATE_TAG, getTvAdminState } from "@/lib/tv/tv-state.server";

async function getUser() {
  const supabase = await createServerComponentClient();
  const response = await supabase?.auth.getUser();
  return response?.data.user ?? null;
}

/** Step 1 of an upload: the browser then sends the file straight to Cloudinary. */
export async function requestTvUpload(kind?: unknown): Promise<TvUploadTicketResult> {
  return createTvUploadTicket({
    getUser,
    keys: getCloudinaryKeys(),
    uuid: randomUUID,
    kind: kind === "video" ? "video" : "image",
  });
}

/** Step 2: verifies Cloudinary's answer and returns the signed image URLs. */
export async function confirmTvUpload(input: unknown): Promise<TvUploadCheckResult> {
  return checkTvUpload({ input, getUser, keys: getCloudinaryKeys() });
}

export async function confirmTvVideoUpload(input: unknown): Promise<TvVideoCheckResult> {
  return checkTvVideoUpload({ input, getUser, keys: getCloudinaryKeys() });
}

export async function saveTvSettings(input: unknown): Promise<TvSaveResult> {
  const supabase = await createServerComponentClient();

  const result = await saveTvSettingsCore({
    input,
    getUser,
    write: async (rows) => {
      if (!supabase) return 0;
      // Selecting the rows back catches a write that RLS silently filtered out.
      const { data, error } = await supabase
        .from("site_settings")
        .upsert(rows, { onConflict: "key" })
        .select("key");
      if (error) console.error("TV settings save failed:", error.code);
      return error ? 0 : data.length;
    },
  });

  // Drops the browser's cached copy of the editor, so returning to it cannot
  // reopen, and then save, the previous settings.
  if (result.ok) {
    revalidatePath("/admin/tv-menu");
    revalidateTag(TV_STATE_TAG);
  }
  return result;
}

/** Sends the current products and prices to the TVs, which never check by themselves. */
export async function pushMenuToTvs(): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Your session has expired. Please sign in again." };
  if (!hasHalfwayAdminClaim(user)) {
    return { ok: false, error: "You do not have permission to change the TVs." };
  }
  // Keep the menu on the TVs when the new one cannot be read.
  if (!(await getTvAdminState())) {
    return { ok: false, error: "The menu could not be read. The TVs have not changed." };
  }
  revalidateTag(TV_STATE_TAG);
  return { ok: true };
}
