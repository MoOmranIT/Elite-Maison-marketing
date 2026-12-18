import { EM } from "@/data/em.js";
import type { Lang } from "@/context/language";
import { absUrl, siteUrl } from "@/lib/seo";
import { withLang } from "@/lib/i18n-path";
import { caseName, casesArePublic } from "@/lib/em";
import { pageId, pageKey } from "@/lib/i18n-path";
import { GEO_PAGES } from "@/data/geo-pages.js";
import { getRouteByPath } from "@/lib/route-registry.js";
import { buildSeo } from "@/lib/seo";

function loc(value: { ar?: string; en?: string } | string | undefined, lang: Lang) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  return value[lang] || value.en || value.ar || "";
}

function org(lang: Lang) {
  const origin = siteUrl();
  const graph: Record<string, unknown> = {
    "@type": "Organization",
    "@id": origin ? `${origin}/#org` : "#org",
    name: "Elite Maison Marketing",
    legalName: "Elite Maison Marketing Consultancies",
    alternateName: ["Elite Maison", "Elite Maison Marketing Consultancies"],
    description: loc(EM.COPY?.home?.lead, lang) || loc(EM.PAGES?.home?.description, lang),
    email: EM.CONFIG.contact.email,
    telephone: EM.CONFIG.contact.phone,
    url: origin || undefined,
    logo: origin ? `${origin}/assets/images/logo-lockup.png` : "/assets/images/logo-lockup.png",
    image: origin ? `${origin}/assets/images/elite-architecture.webp` : "/assets/images/elite-architecture.webp",
    areaServed: [
      { "@type": "AdministrativeArea", name: lang === "ar" ? "دبي، الإمارات العربية المتحدة" : "Dubai, UAE" },
      { "@type": "AdministrativeArea", name: lang === "ar" ? "أسواق الخليج" : "GCC markets" }
    ]
  };
  return graph;
}

function crumbs(items: { name: string; path: string }[], lang: Lang) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absUrl(withLang(item.path, lang))
    }))
  };
}

export function buildJsonLd(path: string, lang: Lang) {
  const route = getRouteByPath(path);
  const key = route?.type || pageKey(path);
  const id = route?.entityId || pageId(path);
  const origin = siteUrl();
  const pageUrl = absUrl(withLang(path, lang));
  const organizationId = origin ? `${origin}/#org` : "#org";
  const websiteId = origin ? `${origin}/#website` : "#website";
  const nodes: Record<string, unknown>[] = [
    org(lang),
    {
      "@type": "WebSite",
      "@id": websiteId,
      name: "Elite Maison Marketing",
      url: origin || undefined,
      inLanguage: ["ar", "en"],
      publisher: { "@id": organizationId }
    }
  ];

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
      nodes.push({
        "@type": "Service",
        name,
        description: detail.description || detail.lead || loc(item.scope, lang),
        serviceType: loc(item.title, lang),
        url: pageUrl,
        inLanguage: lang,
        provider: { "@id": organizationId },
        areaServed: {
          "@type": "AdministrativeArea",
          name: lang === "ar" ? "أسواق الخليج" : "GCC markets"
        }
      });
    }
  }

  if (route && ["consulting-detail", "execution-detail", "sector-detail", "geo"].includes(route.type)) {
    const seo = buildSeo(path, lang);
    const detailName = route.type === "geo"
      ? GEO_PAGES.find((entry: { id: string }) => entry.id === route.entityId)?.copy[lang].title
      : route.type === "sector-detail"
        ? (lang === "ar" ? EM.SECTORS_AR_DETAIL : EM.SECTORS_EN_DETAIL)[route.entityId || ""]?.title
        : route.type === "consulting-detail"
          ? (lang === "ar" ? EM.CONSULTING_AR_DETAIL : EM.CONSULTING_EN_DETAIL)[route.entityId || ""]?.detailTitle
          : (lang === "ar" ? EM.EXECUTION_AR_DETAIL : EM.EXECUTION_EN_DETAIL)[route.entityId || ""]?.detailTitle;
    const crumbItems = [
      { name: lang === "ar" ? "الرئيسية" : "Home", path: "/" }
    ];
    if (route.parentPath) {
      const parentName = route.parentPath === "/consulting"
        ? lang === "ar" ? "الاستشارات" : "Consulting"
        : route.parentPath === "/execution"
          ? lang === "ar" ? "التنفيذ" : "Execution"
          : lang === "ar" ? "القطاعات" : "Sectors";
      crumbItems.push({ name: parentName, path: route.parentPath });
    }
    crumbItems.push({ name: detailName || seo.title, path: route.path });
    nodes.push({
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: detailName || seo.title,
      description: seo.description,
      inLanguage: lang,
      isPartOf: { "@id": websiteId }
    });
    nodes.push(crumbs(crumbItems, lang));
  }

  if (key === "consulting" || key === "execution") {
    const list = key === "consulting" ? EM.CONSULTING : EM.EXECUTION;
    nodes.push({
      "@type": "Service",
      name: key === "consulting"
        ? (lang === "ar" ? "الاستشارات" : "Consulting")
        : (lang === "ar" ? "الحلول التنفيذية" : "Execution solutions"),
      provider: { "@id": origin ? `${origin}/#org` : "#org" },
      description: loc(EM.COPY?.[key]?.lead, lang),
      url: pageUrl,
      serviceType: list.map((item: { title: { ar: string; en: string } }) => loc(item.title, lang))
    });
  }

  if (key === "insight" && id) {
    const item = EM.INSIGHTS.find((entry: { id: string }) => entry.id === id);
    if (item) {
      nodes.push({
        "@type": "Article",
        headline: loc(item.title, lang),
        description: loc(item.answer || item.summary, lang),
        abstract: loc(item.answer || item.summary, lang),
        inLanguage: lang === "ar" ? "ar" : "en",
        mainEntityOfPage: pageUrl,
        publisher: { "@id": origin ? `${origin}/#org` : "#org" },
        author: { "@id": origin ? `${origin}/#org` : "#org" }
      });
      nodes.push(crumbs([
        { name: lang === "ar" ? "الرئيسية" : "Home", path: "/" },
        { name: lang === "ar" ? "الرؤى" : "Insights", path: "/insights" },
        { name: loc(item.title, lang), path }
      ], lang));
    }
  }

  if (key === "case" && id && casesArePublic()) {
    const item = EM.CASES.find((entry: { id: string }) => entry.id === id);
    if (item) {
      const name = caseName(item, (v) => loc(v as { ar: string; en: string }, lang));
      nodes.push({
        "@type": "CreativeWork",
        headline: name,
        name,
        description: loc(item.challenge, lang),
        abstract: loc(item.result, lang),
        inLanguage: lang === "ar" ? "ar" : "en",
        mainEntityOfPage: pageUrl,
        publisher: { "@id": origin ? `${origin}/#org` : "#org" },
        author: { "@id": origin ? `${origin}/#org` : "#org" },
        about: loc(item.challenge, lang),
        text: [loc(item.challenge, lang), loc(item.strategy, lang), loc(item.execution, lang), loc(item.result, lang), loc(item.proof, lang)].filter(Boolean).join(" ")
      });
      nodes.push(crumbs([
        { name: lang === "ar" ? "الرئيسية" : "Home", path: "/" },
        { name: lang === "ar" ? "الدليل" : "Proof", path: "/cases" },
        { name, path }
      ], lang));
    }
  }

  return {
    "@context": "https://schema.org",
    "@graph": nodes
  };
}
