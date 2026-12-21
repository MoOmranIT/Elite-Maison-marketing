import { EM } from "@/data/em.js";
import type { Lang } from "@/context/language";
import { absUrl, siteUrl } from "@/lib/seo";
import { withLang } from "@/lib/i18n-path";
import { caseName, casesArePublic } from "@/lib/em";
import { pageId, pageKey } from "@/lib/i18n-path";
import { GEO_PAGES } from "@/data/geo-pages.js";
import { getRouteByPath } from "@/lib/route-registry.js";
import { buildSeo } from "@/lib/seo";
import { getFaqEntries } from "@/lib/faq";
import { getOfficialProfiles, normalizePublicBrand, PUBLIC_BRAND_NAME } from "@/lib/brand";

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
    name: PUBLIC_BRAND_NAME,
    description: normalizePublicBrand(loc(EM.COPY?.home?.lead, lang) || loc(EM.PAGES?.home?.description, lang)),
    email: EM.CONFIG.contact.email,
    telephone: EM.CONFIG.contact.phone.replace(/[^\d+]/g, ""),
    url: origin || undefined,
    logo: origin ? `${origin}/assets/images/logo-lockup.png` : "/assets/images/logo-lockup.png",
    image: origin ? `${origin}/assets/images/elite-architecture.webp` : "/assets/images/elite-architecture.webp",
    ...(getOfficialProfiles().length
      ? { sameAs: getOfficialProfiles().map((profile) => profile.url) }
      : {})
  };
  return graph;
}

function areaServed(routeId: string | undefined, lang: Lang) {
  const country = (en: string, ar: string) => ({ "@type": "Country", name: lang === "ar" ? ar : en });
  if (routeId === "dubai") {
    return [
      { "@type": "City", name: lang === "ar" ? "دبي" : "Dubai" },
      country("United Arab Emirates", "الإمارات العربية المتحدة")
    ];
  }
  if (routeId === "uae") return [country("United Arab Emirates", "الإمارات العربية المتحدة")];
  if (routeId === "saudi-arabia") return [country("Saudi Arabia", "المملكة العربية السعودية")];
  return [
    { "@type": "City", name: lang === "ar" ? "دبي" : "Dubai" },
    { "@type": "AdministrativeArea", name: lang === "ar" ? "أسواق الخليج" : "GCC markets" },
    country("United Arab Emirates", "الإمارات العربية المتحدة"),
    country("Saudi Arabia", "المملكة العربية السعودية")
  ];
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
  const webpageId = `${pageUrl}#webpage`;
  const faqs = getFaqEntries(path, lang);
  const nodes: Record<string, unknown>[] = [
    org(lang),
    {
      "@type": "WebSite",
      "@id": websiteId,
      name: PUBLIC_BRAND_NAME,
      url: origin || undefined,
      inLanguage: ["ar", "en"],
      publisher: { "@id": organizationId }
    }
  ];

  const seo = buildSeo(path, lang);
  nodes.push({
    "@type": "WebPage",
    "@id": webpageId,
    url: pageUrl,
    name: seo.title,
    description: seo.description,
    inLanguage: lang,
    isPartOf: { "@id": websiteId },
    ...(faqs.length ? { mainEntity: { "@id": `${pageUrl}#faq` } } : {})
  });

  if (key === "home" || route?.type === "geo") {
    const geoPage = route?.type === "geo"
      ? GEO_PAGES.find((entry: { id: string }) => entry.id === route.entityId)
      : undefined;
    nodes.push({
      "@type": "Service",
      "@id": `${pageUrl}#service`,
      name: geoPage?.copy[lang].title || (lang === "ar" ? "استشارات النمو والتسويق" : "Growth and marketing consultancy"),
      description: geoPage?.copy[lang].answer || seo.description,
      serviceType: lang === "ar" ? "استشارات النمو والتسويق" : "Growth and marketing consultancy",
      url: pageUrl,
      inLanguage: lang,
      provider: { "@id": organizationId },
      areaServed: areaServed(geoPage?.id, lang)
    });
  }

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
        "@id": `${pageUrl}#service`,
        name,
        description: detail.description || detail.lead || loc(item.scope, lang),
        serviceType: loc(item.title, lang),
        url: pageUrl,
        inLanguage: lang,
        provider: { "@id": organizationId },
        areaServed: areaServed(undefined, lang)
      });
    }
  }

  if (route && ["consulting-detail", "execution-detail", "sector-detail", "geo"].includes(route.type)) {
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

  if (faqs.length) {
    nodes.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      url: pageUrl,
      inLanguage: lang,
      isPartOf: { "@id": webpageId },
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer }
      }))
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": nodes
  };
}
