/* Supabase query helpers — used in Server Components */

import "server-only";

import { SELECTED_REVIEWS_KEY, parseSelectedReviews } from "./google-reviews";
import { HOLIDAY_HOURS_KEY, parseHolidayHours, type HolidayHours } from "./holiday-hours";
import { createPublicServerClient, createTaggedPublicServerClient } from "./supabase-public";
import {
  getPublicCategoriesForRequest,
  getPublicMenuItemsByCategoryForRequest,
} from "./public-menu-data.server";
import { markPublicDataUncacheable } from "./public-cache";
import { buildQrMenuData, type QrMenuCategory } from "./qr-menu-data";
import { toSiteSettingsMap } from "./site-settings";

// ─── Categories ───

export async function getCategories() {
  try {
    const supabase = createPublicServerClient();
    if (!supabase) throw new Error("Supabase public environment is not configured.");
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, slug, image_url")
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch (e) {
    markPublicDataUncacheable("getCategories", e);
    return [];
  }
}

export async function getLiveCategories() {
  try {
    return await getPublicCategoriesForRequest();
  } catch (e) {
    markPublicDataUncacheable("getCategories", e);
    return [];
  }
}

// ─── Menu Items ───

export async function getMenuItems() {
  try {
    const supabase = createPublicServerClient();
    if (!supabase) throw new Error("Supabase public environment is not configured.");
    const { data, error } = await supabase
      .from("menu_items")
      .select("*")
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch (e) {
    markPublicDataUncacheable("getMenuItems", e);
    return [];
  }
}

export async function getMenuItemsByCategory(category: string) {
  try {
    const supabase = createPublicServerClient();
    if (!supabase) throw new Error("Supabase public environment is not configured.");
    const { data, error } = await supabase
      .from("menu_items")
      .select("*")
      .eq("active", true)
      .eq("category", category)
      .order("sort_order", { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch (e) {
    markPublicDataUncacheable("getMenuItemsByCategory", e);
    return [];
  }
}

export async function getLiveMenuItemsByCategory(category: string) {
  try {
    return await getPublicMenuItemsByCategoryForRequest(category);
  } catch (e) {
    markPublicDataUncacheable("getMenuItemsByCategory", e);
    return [];
  }
}

export async function getFeaturedItems() {
  try {
    const supabase = createPublicServerClient();
    if (!supabase) throw new Error("Supabase public environment is not configured.");
    const { data, error } = await supabase
      .from("menu_items")
      .select("*")
      .eq("active", true)
      .eq("featured", true)
      .order("sort_order", { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch (e) {
    markPublicDataUncacheable("getFeaturedItems", e);
    return [];
  }
}

/** Every category with its dishes and prices, in menu order. */
export async function getMenuWithPrices(): Promise<QrMenuCategory[]> {
  try {
    const [categories, items] = await Promise.all([getCategories(), getMenuItems()]);
    return buildQrMenuData(
      categories.map((category, index) => ({ ...category, sort_order: index, active: true })),
      items,
    ).filter(({ products }) => products.length > 0);
  } catch (e) {
    markPublicDataUncacheable("getMenuWithPrices", e);
    return [];
  }
}

// ─── Opening Hours ───

export async function getOpeningHours() {
  try {
    const supabase = createPublicServerClient();
    if (!supabase) throw new Error("Supabase public environment is not configured.");
    const { data, error } = await supabase
      .from("opening_hours")
      .select("*")
      .order("day_order", { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch (e) {
    markPublicDataUncacheable("getOpeningHours", e);
    return [];
  }
}

// ─── Gallery Images ───

export async function getGalleryImages() {
  try {
    const supabase = createPublicServerClient();
    if (!supabase) throw new Error("Supabase public environment is not configured.");
    const { data, error } = await supabase
      .from("gallery_images")
      .select("*")
      .eq("active", true)
      .order("sort_order", { ascending: true });

    if (error) throw error;
    return data ?? [];
  } catch (e) {
    markPublicDataUncacheable("getGalleryImages", e);
    return [];
  }
}

// ─── Settings with their own admin screen ───

/** Cleared when an admin saves one of these, so the change shows at once. */
export const ADMIN_SETTINGS_TAG = "admin-settings";

async function getAdminSetting(key: string): Promise<string | null> {
  try {
    const supabase = createTaggedPublicServerClient(ADMIN_SETTINGS_TAG);
    if (!supabase) throw new Error("Supabase public environment is not configured.");
    const { data, error } = await supabase.from("site_settings").select("value").eq("key", key);

    if (error) throw error;
    return data?.[0]?.value ?? null;
  } catch (e) {
    markPublicDataUncacheable(`getAdminSetting ${key}`, e);
    return null;
  }
}

export async function getHolidayHours(): Promise<HolidayHours[]> {
  return parseHolidayHours(await getAdminSetting(HOLIDAY_HOURS_KEY));
}

/** IDs of the chosen Google reviews, or null before the first choice. */
export async function getSelectedReviews(): Promise<string[] | null> {
  return parseSelectedReviews(await getAdminSetting(SELECTED_REVIEWS_KEY));
}

// ─── Site Settings ───

export async function getSiteSettings(): Promise<Record<string, string>> {
  try {
    const supabase = createPublicServerClient();
    if (!supabase) throw new Error("Supabase public environment is not configured.");
    const { data, error } = await supabase
      .from("site_settings")
      .select("key, value");

    if (error) throw error;
    if (!data) return {};

    return toSiteSettingsMap(data);
  } catch (e) {
    markPublicDataUncacheable("getSiteSettings", e);
    return {};
  }
}

export async function getSiteSettingsByKeys(keys: string[]): Promise<Record<string, string>> {
  try {
    const supabase = createPublicServerClient();
    if (!supabase) throw new Error("Supabase public environment is not configured.");
    const { data, error } = await supabase
      .from("site_settings")
      .select("key, value")
      .in("key", keys);

    if (error) throw error;
    return toSiteSettingsMap(data ?? []);
  } catch (e) {
    markPublicDataUncacheable("getSiteSettingsByKeys", e);
    return {};
  }
}
