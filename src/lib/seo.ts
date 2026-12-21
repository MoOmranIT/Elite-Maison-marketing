import { EM } from "@/data/em.js";
import type { Lang } from "@/context/language";
import { pageId, pageKey, withLang } from "@/lib/i18n-path";
import { caseName, casesArePublic } from "@/lib/em";
import { GEO_PAGES } from "@/data/geo-pages.js";
import { getRouteByPath, isIndexableRoute } from "@/lib/route-registry.js";
import { normalizePublicBrand, PUBLIC_BRAND_NAME } from "@/lib/brand";

interface InsightSeo {
  title?: { ar?: string; en?: string };
  description?: { ar?: string; en?: string };
  ogTitle?: { ar?: string; en?: string };
  ogDescription?: { ar?: string; en?: string };
}

interface InsightItem {
  id: string;
  seo?: InsightSeo;
}

interface CaseItem {
  id: string;
  publicName?: { ar: string; en: string };
  anonymousName?: { ar: string; en: string };
  challenge?: { ar: string; en: string };
  result?: { ar: string; en: string };
  proof?: { ar: string; en: string };
  seo?: { en?: { title: string; description: string }; ar?: { title: string; description: string } };
}

export function siteUrl() {
  return String(EM.CONFIG.siteUrl || EM.CONFIG.contact?.website || "").replace(/\/$/, "");
}

export function absUrl(path: string) {
  const origin = siteUrl();
  if (!origin) return path;
  return origin + path;
}

function loc(value: { ar?: string; en?: string } | string | undefined, lang: Lang) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  return value[lang] || value.en || value.ar || "";
}

function clip(text: string, n = 158) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= n) return clean;
  return `${clean.slice(0, n - 1).replace(/\s+\S*$/, "")}…`;
}

export type SeoDoc = {
  title: string;
  description: string;
  canonicalPath: string;
  ogType: "website" | "article";
  noindex: boolean;
  ogImage: string;
  ogImageAlt: string;
  ogTitle?: string;
  ogDescription?: string;
};

export function buildSeo(path: string, lang: Lang, search = ""): SeoDoc {
  const route = getRouteByPath(path);
  const key = route?.type || pageKey(path);
  const id = route?.entityId || pageId(path);
  const pages = EM.PAGES || {};
  const base = pages[route?.metadataRef || key] || pages[key] || pages.home;
  let title = loc(base?.title, lang);
  let description = loc(base?.description, lang);
  const ogType: "website" | "article" = key === "insight" || key === "case" ? "article" : "website";
  let known = Boolean(route);

  if (route?.type === "consulting-detail" || route?.type === "execution-detail") {
    const consulting = route.type === "consulting-detail";
    const item = (consulting ? EM.CONSULTING : EM.EXECUTION)
      .find((entry: { id: string }) => entry.id === route.entityId);
    const detailSource = consulting
      ? lang === "ar" ? EM.CONSULTING_AR_DETAIL : EM.CONSULTING_EN_DETAIL
      : lang === "ar" ? EM.EXECUTION_AR_DETAIL : EM.EXECUTION_EN_DETAIL;
    const detail = detailSource[route.entityId || ""];
    if (item && detail) {
      const name = detail.detailTitle || loc(item.title, lang);
      title = lang === "en" && !consulting ? `${name} Services | ${PUBLIC_BRAND_NAME}` : `${name} | ${PUBLIC_BRAND_NAME}`;
      description = clip(detail.description || detail.lead || loc(item.scope, lang));
    } else {
      known = false;
    }
  }

  if (route?.type === "sector-detail") {
    const detailSource = lang === "ar" ? EM.SECTORS_AR_DETAIL : EM.SECTORS_EN_DETAIL;
    const detail = detailSource[route.entityId || ""];
    if (detail) {
      title = lang === "ar"
        ? `${detail.title} | ${PUBLIC_BRAND_NAME}`
        : `${detail.title} Consulting | ${PUBLIC_BRAND_NAME}`;
      description = clip(detail.lead || detail.context);
    } else {
      known = false;
    }
  }

  if (route?.type === "geo") {
    const page = GEO_PAGES.find((entry: { id: string }) => entry.id === route.entityId);
    if (page) {
      title = page.metadata[lang].title;
      description = page.metadata[lang].description;
    } else {
      known = false;
    }
  }

  if (key === "case" && id) {
    const item = EM.CASES.find((c: { id: string }) => c.id === id) as CaseItem | undefined;
    if (!casesArePublic()) {
      title = lang === "ar"
        ? `دراسة حالة غير متاحة | ${PUBLIC_BRAND_NAME}`
        : `Case study unavailable | ${PUBLIC_BRAND_NAME}`;
      description = lang === "ar"
        ? "دراسة الحالة غير متاحة حاليًا."
        : "This case study is not currently available.";
    } else if (item) {
      const override = lang === "en" ? item.seo?.en : lang === "ar" ? item.seo?.ar : undefined;
      if (override?.title && override?.description) {
        title = override.title;
        description = override.description;
      } else {
        const name = caseName(item, (v) => loc(v as { ar: string; en: string }, lang));
        const proof = loc(item.proof, lang);
        title = lang === "ar"
          ? `${name} — ${proof} | ${PUBLIC_BRAND_NAME}`
          : `${name}: ${proof} | ${PUBLIC_BRAND_NAME}`;
        description = clip(`${loc(item.challenge, lang)} ${loc(item.result, lang)}`);
      }
    } else {
      known = false;
    }
  }

  if (key === "insight" && id) {
    const item = EM.INSIGHTS.find((c: { id: string }) => c.id === id);
    if (item) {
      const seoOverride = (item as InsightItem).seo;
      const overrideTitle = seoOverride?.title?.[lang];
      const overrideDescription = seoOverride?.description?.[lang];
      if (overrideTitle && overrideDescription) {
        title = overrideTitle;
        description = overrideDescription;
      } else {
        title = `${loc(item.title, lang)} | ${PUBLIC_BRAND_NAME}`;
        description = clip(loc(item.answer || item.summary, lang));
      }
    } else {
      known = false;
    }
  }

  if (!known) {
    title = lang === "ar"
      ? `الصفحة غير متاحة | ${PUBLIC_BRAND_NAME}`
      : `Page not available | ${PUBLIC_BRAND_NAME}`;
    description = loc(pages.home?.description, lang);
  }

  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const noindex = !known || (route ? !isIndexableRoute(route) : false) || params.has("step");
  const canonicalPath = withLang(path, lang);
  const ogImage = "/assets/images/og-share.png";
  const ogImageAlt = lang === "ar"
    ? `${PUBLIC_BRAND_NAME} — تركيب بصري للهوية المعمارية`
    : `${PUBLIC_BRAND_NAME} — branded architectural identity mark`;

  const ogTitle = key === "insight" && id
    ? (() => {
        const item = EM.INSIGHTS.find((c: { id: string }) => c.id === id);
        return item ? (item as InsightItem).seo?.ogTitle?.[lang] : undefined;
      })()
    : undefined;
  const ogDescription = key === "insight" && id
    ? (() => {
        const item = EM.INSIGHTS.find((c: { id: string }) => c.id === id);
        return item ? (item as InsightItem).seo?.ogDescription?.[lang] : undefined;
      })()
    : undefined;

  title = normalizePublicBrand(title);
  description = normalizePublicBrand(description);
  return {
    title,
    description,
    canonicalPath,
    ogType,
    noindex,
    ogImage,
    ogImageAlt: normalizePublicBrand(ogImageAlt),
    ogTitle: ogTitle ? normalizePublicBrand(ogTitle) : undefined,
    ogDescription: ogDescription ? normalizePublicBrand(ogDescription) : undefined
  };
}
