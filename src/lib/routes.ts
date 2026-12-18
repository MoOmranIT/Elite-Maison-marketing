import type { Lang } from "@/context/language";
import { parsePath, withLang } from "@/lib/i18n-path";
import {
  getRouteByPath,
  getSectorRoute,
  getServiceRoute,
  LEGACY_ROUTE_PATHS
} from "@/lib/route-registry.js";

export function mapHref(href: string): string {
  if (!href) return "/";
  if (/^(mailto:|tel:|https?:)/.test(href)) return href;
  if (href.startsWith("#")) return href;
  const [filePart, hashPart] = href.split("#");
  const hash = hashPart ? `#${hashPart}` : "";
  const raw = filePart.startsWith("/") ? filePart.slice(1) : filePart;
  const [file, query = ""] = raw.split("?");
  const params = new URLSearchParams(query);
  const id = params.get("id");
  params.delete("id");
  const remainingQuery = params.toString() ? `?${params.toString()}` : "";
  if (file === "consulting.html" && hashPart) {
    const route = getServiceRoute("consulting", hashPart);
    if (route) return route.path + remainingQuery;
  }
  if (file === "execution.html" && hashPart) {
    const route = getServiceRoute("execution", hashPart);
    if (route) return route.path + remainingQuery;
  }
  if (file === "sectors.html" && hashPart) {
    const route = getSectorRoute(hashPart);
    if (route) return route.path + remainingQuery;
  }
  if (file === "case.html") {
    const route = id ? getRouteByPath(`/cases/${id}`) : getRouteByPath("/cases");
    return (route?.path || "/cases") + remainingQuery + hash;
  }
  if (file === "insight.html") {
    const route = id ? getRouteByPath(`/insights/${id}`) : getRouteByPath("/insights");
    return (route?.path || "/insights") + remainingQuery + hash;
  }
  if (file === "" || LEGACY_ROUTE_PATHS[file]) {
    return (LEGACY_ROUTE_PATHS[file] || "/") + remainingQuery + hash;
  }
  if (file.startsWith("cases/") || file.startsWith("insights/") || file.startsWith("about") || file.startsWith("consulting") || file.startsWith("execution") || file.startsWith("sectors") || file.startsWith("contact")) {
    return `/${file}${remainingQuery}${hash}`;
  }
  if (href.startsWith("/")) {
    const pathOnly = href.split("#")[0].split("?")[0];
    return pathOnly + remainingQuery + hash;
  }
  return "/" + hash;
}

export function toRoute(href: string, lang: Lang = "en"): string {
  if (!href) return withLang("/", lang);
  if (/^(mailto:|tel:|https?:)/.test(href)) return href;
  if (href.startsWith("#")) return href;
  const mapped = mapHref(href);
  return withLang(mapped, lang);
}
