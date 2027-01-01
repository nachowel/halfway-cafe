import MobileMenuPage, {
  type CategoryRow,
  type MobileMenuData,
  type OpeningHoursRow,
} from "./MobileMenuPage";
import { getCategories, getHolidayHours, getMenuItems, getOpeningHours } from "@/lib/queries";
import { getLondonDate } from "@/lib/london-time";
import { resolvePublicImage } from "@/lib/public-images.server";
import { withoutImageSource } from "@/lib/public-image-data";

export default async function MobileMenuPageServer() {
  const [categories, items, openingHours, holidays] = await Promise.all([
    getCategories(), getMenuItems(), getOpeningHours(), getHolidayHours(),
  ]);
  const itemCounts = items.reduce<Record<string, number>>((counts, item) => {
    const slug = typeof item.category === "string" ? item.category.trim() : "";
    if (slug) counts[slug] = (counts[slug] ?? 0) + 1;
    return counts;
  }, {});
  const data: MobileMenuData = {
    categories: (categories as CategoryRow[]).map((category) => {
      return {
        ...withoutImageSource(category),
        image: resolvePublicImage(category.image_url, "thumbnail"),
      };
    }),
    openingHours: openingHours as OpeningHoursRow[],
    holidays,
    itemCounts,
    today: getLondonDate(),
  };
  return <MobileMenuPage data={data} />;
}
