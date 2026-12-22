"use server";

import { revalidatePath } from "next/cache";

import { createServerComponentClient } from "@/lib/supabase-server";
import { saveTvConfigsCore, type TvSaveResult } from "@/lib/tv/tv-save-core";

export async function saveTvConfigs(input: unknown): Promise<TvSaveResult> {
  const supabase = await createServerComponentClient();

  const result = await saveTvConfigsCore({
    input,
    getUser: async () => {
      const response = await supabase?.auth.getUser();
      return response?.data.user ?? null;
    },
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
  if (result.ok) revalidatePath("/admin/tv-menu");
  return result;
}
