import { redirect } from "next/navigation";

// A prerendered redirect is served without a Location header.
export const dynamic = "force-dynamic";

export default function TvIndexPage() {
  redirect("/tv/1");
}
