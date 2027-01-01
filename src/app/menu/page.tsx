import type { Metadata } from "next";
import DesktopMenuPage from "@/components/DesktopMenuPage";
import MenuPageSwitcher from "@/components/MenuPageSwitcher";
import MobileBottomNav from "@/components/MobileBottomNav";
import MobileFooter from "@/components/MobileFooter";
import MobileMenuPageServer from "@/components/MobileMenuPageServer";
import MenuPriceList from "@/components/menu/MenuPriceList";
import { getMenuWithPrices } from "@/lib/queries";

const TITLE = "Halfway Cafe Menu & Prices | Breakfast & Lunch in Sidcup";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description:
    "Browse the full Halfway Cafe menu — breakfasts, sandwiches, burgers, panini, extras and drinks. Fresh food served daily in Sidcup DA15.",
  alternates: {
    canonical: "/menu",
  },
};

export default async function MenuPage() {
  const categories = await getMenuWithPrices();

  return (
    <>
      <MenuPageSwitcher desktopMenu={<DesktopMenuPage />} mobileMenu={<MobileMenuPageServer />} />
      {/* Once for both layouts, so the page does not repeat every dish. */}
      <MenuPriceList categories={categories} />
      <div className="pb-[calc(58px+env(safe-area-inset-bottom,0px))] md:hidden">
        <MobileFooter />
        <MobileBottomNav />
      </div>
    </>
  );
}
