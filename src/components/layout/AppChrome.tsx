"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import StickyContactBar from "@/components/layout/StickyContactBar";
import type { ResolvedPublicImage } from "@/types/public-image";

export default function AppChrome({
  children,
  desktopFooter,
  mobileHolidayNote,
  logoImage,
}: {
  children: React.ReactNode;
  desktopFooter: React.ReactNode;
  /** For the pages that print the weekly hours and have no footer on phones. */
  mobileHolidayNote: React.ReactNode;
  logoImage: ResolvedPublicImage;
}) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");
  const showStickyContactBar =
    pathname !== "/" &&
    pathname !== "/menu" &&
    !pathname.startsWith("/menu/") &&
    pathname !== "/gallery" &&
    !pathname.startsWith("/gallery/") &&
    pathname !== "/contact" &&
    !pathname.startsWith("/contact/");

  // Full-screen display: no site chrome.
  if (pathname.startsWith("/tv/")) {
    return <>{children}</>;
  }

  // Opened from the QR code at the table: the menu has its own navigation.
  if (pathname === "/qr-menu") {
    return <main>{children}</main>;
  }

  if (isAdminRoute) {
    return <main className="overflow-x-clip">{children}</main>;
  }

  return (
    <>
      <div className="hidden md:block">
        <Navbar logoImage={logoImage} />
      </div>
      <main className="overflow-x-hidden">{children}</main>
      <div className="hidden md:block">{desktopFooter}</div>
      {showStickyContactBar ? (
        <>
          <div className="md:hidden">{mobileHolidayNote}</div>
          <StickyContactBar />
        </>
      ) : null}
    </>
  );
}
