import TvMenuManager from "@/components/admin/tv/TvMenuManager";
import { tvFontClassName } from "@/components/tv/tv-fonts";
import { resolveRequiredPublicImage } from "@/lib/public-images.server";
import { getTvAdminState } from "@/lib/tv/tv-state.server";

export default async function TvMenuAdminPage() {
  const state = await getTvAdminState();

  // Never open the editor on defaults after a failed read: saving would
  // overwrite the settings that could not be loaded.
  if (!state) {
    return (
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h1 className="font-playfair text-2xl font-bold text-neutral-900">TV Menu Manager</h1>
        <p className="mt-3 text-sm text-neutral-600">
          The menu or TV settings could not be loaded, so editing is paused. The TV is not
          affected.
        </p>
        <a
          href="/admin/tv-menu"
          className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#FF6B35] px-5 text-sm font-semibold text-white no-underline"
        >
          Try again
        </a>
      </div>
    );
  }

  return (
    <TvMenuManager
      categories={state.categories}
      fontClassName={tvFontClassName}
      initialConfigs={state.configs}
      initialAlternate={state.alternate}
      initialPromotions={state.promotions}
      photos={state.photos}
      promotionPhotos={state.promotionPhotos}
      logoSrc={resolveRequiredPublicImage("Hero/icon-logo.png", "logo").src}
    />
  );
}
