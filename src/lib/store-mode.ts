// The App Store / Google Play version is the same web app inside a native wrapper
// (Capacitor). The wrapper adds "TYPApp" to the user agent (capacitor.config:
// appendUserAgent). In that mode the app never shows prices, buy or upgrade links,
// or anything that points clients at paying outside the app (Apple/Google rules).
// Payments only ever happen on GoHighLevel / the website, so you keep the full amount.
import { headers } from "next/headers";

export const STORE_UA = "TYPApp";

export async function isStoreApp(): Promise<boolean> {
  const h = await headers();
  return (h.get("user-agent") ?? "").includes(STORE_UA);
}
