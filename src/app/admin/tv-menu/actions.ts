"use server";

import { revalidatePath } from "next/cache";

import { createServerComponentClient } from "@/lib/supabase-server";
import { saveTvConfigCore, type TvSaveResult } from "@/lib/tv/tv-save-core";

export async function saveTvConfig(input: unknown): Promise<TvSaveResult> {
  const supabase = await createServerComponentClient();

  const result = await saveTvConfigCore({
    input,
    getUser: async () => {
      const result = await supabase?.auth.getUser();
      return result?.data.user ?? null;
    },
    write: async (row) => {
      if (!supabase) return false;
      // Selecting the row back catches a write that RLS silently filtered out.
      const { data, error } = await supabase
        .from("site_settings")
        .upsert(row, { onConflict: "key" })
        .select("key");
      if (error) console.error("TV settings save failed:", error.code);
      return !error && data.length === 1;
    },
  });

  // Drops the browser's cached copy of the editor, so returning to it cannot
  // reopen, and then save, the previous settings.
  if (result.ok) revalidatePath("/admin/tv-menu");
  return result;
}
