import { EM } from "../data/em.js";

export const PUBLIC_BRAND_NAME = String(EM.CONFIG.brandName || "Elite Maison Marketing");

export function normalizePublicBrand(value: string) {
  return value.replace(
    /Elite Maison Marketing Consultancies|Elite Maison(?!\s+Marketing)/g,
    PUBLIC_BRAND_NAME
  );
}

export function getOfficialProfiles() {
  const configured = EM.CONFIG.socialProfiles || {};
  const profiles = [
    { platform: "linkedin", url: configured.linkedin },
    { platform: "googleBusinessProfile", url: configured.googleBusinessProfile }
  ];

  return profiles.flatMap(({ platform, url }) => {
    if (!url) return [];
    try {
      const parsed = new URL(url);
      const verifiedHost = platform === "linkedin"
        ? parsed.hostname === "www.linkedin.com" && /^\/company\/[^/]+\/?$/.test(parsed.pathname)
        : ["g.page", "maps.app.goo.gl", "www.google.com", "google.com"].includes(parsed.hostname)
          && (parsed.hostname !== "google.com" || parsed.pathname.startsWith("/maps/place/"))
          && (parsed.hostname !== "www.google.com" || parsed.pathname.startsWith("/maps/place/"));
      if (parsed.protocol !== "https:" || !verifiedHost || parsed.username || parsed.password) return [];
      return [{ platform, url: parsed.toString() }];
    } catch {
      return [];
    }
  });
}
