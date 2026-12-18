import { EM } from "../data/em.js";
import { GEO_PAGES } from "../data/geo-pages.js";

const MODIFIED_ON_EXPANSION = "2026-12-17";

export const LEGACY_ROUTE_PATHS = Object.freeze({
  "index.html": "/",
  "about.html": "/about",
  "consulting.html": "/consulting",
  "execution.html": "/execution",
  "sectors.html": "/sectors",
  "cases.html": "/cases",
  "insights.html": "/insights",
  "contact.html": "/contact"
});

export const LEGACY_REDIRECTS = Object.freeze({
  "/index.html": "/en",
  "/about.html": "/en/about",
  "/consulting.html": "/en/consulting",
  "/execution.html": "/en/execution",
  "/sectors.html": "/en/sectors",
  "/cases.html": "/en/cases",
  "/insights.html": "/en/insights",
  "/contact.html": "/en/contact"
});

const serviceRoutes = [
  {
    type: "consulting-detail",
    parentPath: "/consulting",
    entries: [
      ["growth", "business-growth", "Growth and business development consulting", "Business growth priorities and a usable roadmap", ["growth-guide"]],
      ["sales", "sales-development", "Sales and revenue development consulting", "Conversion, sales progression and revenue development", ["sales-article"]],
      ["expansion", "market-entry", "Market-entry consulting", "Commercial readiness and market-entry decisions", ["expansion-brief", "gcc-market-entry-readiness"]],
      ["product", "business-model", "Business-model development consulting", "Offer clarity, product development and scalable business models", []],
      ["franchise", "franchise-development", "Franchise development consulting", "Repeatable franchise systems and customer experience", []],
      ["private-label", "private-label", "Private-label development consulting", "Private-label offer, distribution and route to market", []],
      ["journey", "customer-experience", "Customer-experience consulting", "Customer journeys, friction and experience design", ["cx-check"]],
      ["executive", "executive-growth", "Executive growth management", "Cross-team growth priorities, ownership and measurement", []]
    ]
  },
  {
    type: "execution-detail",
    parentPath: "/execution",
    entries: [
      ["performance", "performance-marketing", "Performance marketing services", "Paid demand, conversion paths and performance follow-up", []],
      ["campaigns", "digital-campaigns", "Digital campaign and channel management", "Campaign planning and coordinated channel execution", []],
      ["systems", "marketing-operations", "Marketing operations and business systems", "CRM, dashboards, workflows and operational follow-up", []],
      ["automation", "ai-automation", "AI and marketing automation services", "Defined workflows, automation and applied AI", ["ai-insight"]],
      ["branding", "branding", "Branding and creative identity services", "Brand identity, messaging and creative systems", []],
      ["activation", "marketing-activation", "Marketing activation and optimization", "Campaign launch, performance follow-up and ongoing adjustment", []]
    ]
  }
];

const sectorRoutes = [
  ["healthcare", "healthcare", "Healthcare marketing and growth consulting", "Healthcare marketing, patient experience and appointment journeys", []],
  ["hospitality", "food-beverage-hospitality", "Food, beverage and hospitality growth consulting", "Food, beverage and hospitality marketing, customer experience and repeatable growth", []],
  ["fmcg", "fmcg", "FMCG growth and marketing consulting", "Consumer products, distribution and repeat purchase", []],
  ["retail", "retail-distribution", "Retail and distribution growth consulting", "Retail growth, distribution channels and market expansion", ["gcc-market-entry-readiness"]],
  ["ecommerce", "ecommerce", "E-commerce marketing and growth consulting", "E-commerce purchase journeys, conversion and customer value", ["cx-check"]],
  ["education", "education-training", "Education and training marketing consulting", "Education and training offers, enrolment and customer journeys", []]
];

const CORE_ROUTES = [
  { id: "home", path: "/", type: "home", parentPath: null, metadataRef: "home", lastmod: MODIFIED_ON_EXPANSION },
  { id: "about", path: "/about", type: "about", parentPath: "/", metadataRef: "about" },
  { id: "consulting", path: "/consulting", type: "consulting", parentPath: "/", metadataRef: "consulting", lastmod: MODIFIED_ON_EXPANSION },
  { id: "execution", path: "/execution", type: "execution", parentPath: "/", metadataRef: "execution", lastmod: MODIFIED_ON_EXPANSION },
  { id: "sectors", path: "/sectors", type: "sectors", parentPath: "/", metadataRef: "sectors", lastmod: MODIFIED_ON_EXPANSION },
  { id: "cases", path: "/cases", type: "cases", parentPath: "/", metadataRef: "cases" },
  { id: "insights", path: "/insights", type: "insights", parentPath: "/", metadataRef: "insights" },
  { id: "contact", path: "/contact", type: "contact", parentPath: "/", metadataRef: "contact" }
];

function serviceRouteEntries() {
  return serviceRoutes.flatMap(({ type, parentPath, entries }) => entries.map(([entityId, slug, topic, secondary, insightIds]) => {
    const category = type === "consulting-detail" ? "consulting" : "execution";
    const item = EM[category === "consulting" ? "CONSULTING" : "EXECUTION"].find((entry) => entry.id === entityId);
    const caseIds = EM.CASE_LINKS?.[entityId] || [];
    const relatedHref = EM.CONTEXTUAL_PATHS?.[entityId] || "";
    const relatedId = relatedHref.split("#")[1] || "";
    const relatedCategory = relatedHref.includes("execution") ? "execution" : "consulting";
    const relatedServices = relatedId ? [`${relatedCategory}-${relatedId}`] : [];
    const relatedSectors = EM.SECTORS
      .filter((sector) => (sector.capabilities || []).some((href) =>
        href.includes(`${category}.html#${entityId}`)
      ))
      .map((sector) => `sector-${sector.id}`);

    return {
      id: `${category}-${entityId}`,
      path: `${parentPath}/${slug}`,
      type,
      parentPath,
      entityId,
      metadataRef: `${type}:${entityId}`,
      lastmod: MODIFIED_ON_EXPANSION,
      intent: {
        en: {
          primary: "Commercial investigation",
          topic,
          secondary,
          geography: "Dubai, UAE, Saudi Arabia and GCC markets",
          audience: "Business decision-makers considering the related service",
          distinction: `A standalone page about ${topic.toLowerCase()}, distinct from its hub and related service routes.`,
          cases: caseIds,
          insights: insightIds
        },
        ar: {
          primary: "بحث تجاري",
          topic: `${item?.title?.ar || topic} في أسواق الخليج`,
          secondary: "الاستراتيجية والتنفيذ والقياس وفق احتياج العمل",
          geography: "دبي والإمارات والسعودية وأسواق الخليج",
          audience: "صناع القرار في الشركات الذين يدرسون الخدمة ذات الصلة",
          distinction: `صفحة مستقلة تشرح ${item?.title?.ar || topic}، وتختلف عن الصفحة الجامعة والخدمات الأخرى.`,
          cases: caseIds,
          insights: insightIds
        }
      },
      relatedServices,
      relatedSectors,
      supportingCaseIds: caseIds,
      supportingInsightIds: insightIds
    };
  }));
}

function sectorRouteEntries() {
  return sectorRoutes.map(([entityId, slug, topic, secondary, insightIds]) => {
    const caseIds = EM.CASE_LINKS?.[entityId] || [];
    const sector = EM.SECTORS.find((entry) => entry.id === entityId);
    const detail = EM.SECTORS_EN_DETAIL[entityId];
    const relatedServices = (detail?.relatedServices || [])
      .map((link) => link.href.split("#")[1])
      .filter(Boolean)
      .map((relatedId) => `${detail.relatedServices.find((link) => link.href.endsWith(`#${relatedId}`))?.href.includes("execution") ? "execution" : "consulting"}-${relatedId}`);

    return {
      id: `sector-${entityId}`,
      path: `/sectors/${slug}`,
      type: "sector-detail",
      parentPath: "/sectors",
      entityId,
      metadataRef: `sector:${entityId}`,
      lastmod: MODIFIED_ON_EXPANSION,
      intent: {
        en: {
          primary: "Commercial investigation",
          topic,
          secondary,
          geography: "Dubai, UAE and GCC markets",
          audience: `Decision-makers in ${sector?.title?.en || topic}`,
          distinction: `Sector-specific commercial context and capability, distinct from generic service pages and other sector routes.`,
          cases: caseIds,
          insights: insightIds
        },
        ar: {
          primary: "بحث تجاري",
          topic: `${sector?.title?.ar || topic} والنمو`,
          secondary: "تحديات القطاع؛ رحلة العميل؛ أولويات القياس",
          geography: "دبي والإمارات وأسواق الخليج",
          audience: `صناع القرار في قطاع ${sector?.title?.ar || topic}`,
          distinction: "سياق تجاري خاص بالقطاع، يختلف عن صفحات الخدمات العامة والقطاعات الأخرى.",
          cases: caseIds,
          insights: insightIds
        }
      },
      relatedServices,
      supportingCaseIds: caseIds,
      supportingInsightIds: insightIds
    };
  });
}

function editorialRouteEntries() {
  const cases = EM.CASES.map((item) => ({
    id: `case-${item.id}`,
    path: `/cases/${item.id}`,
    type: "case",
    parentPath: "/cases",
    entityId: item.id,
    metadataRef: `case:${item.id}`,
    indexable: EM.CONFIG.publicationApproved !== false && !EM.CONFIG.anonymizeCases,
    supportingCaseIds: [item.id],
    supportingInsightIds: item.relatedInsights || []
  }));
  const insights = EM.INSIGHTS.map((item) => ({
    id: `insight-${item.id}`,
    path: `/insights/${item.id}`,
    type: "insight",
    parentPath: "/insights",
    entityId: item.id,
    metadataRef: `insight:${item.id}`,
    supportingCaseIds: [],
    supportingInsightIds: [item.id]
  }));
  return [...cases, ...insights];
}

function geographicRouteEntries() {
  return GEO_PAGES.map((page) => ({
    id: `geo-${page.id}`,
    path: page.path,
    type: "geo",
    parentPath: null,
    entityId: page.id,
    metadataRef: `geo:${page.id}`,
    lastmod: MODIFIED_ON_EXPANSION,
    intent: page.intent,
    relatedServices: page.relatedServices,
    relatedSectors: page.relatedSectors,
    supportingCaseIds: page.intent.en.cases,
    supportingInsightIds: page.intent.en.insights
  }));
}

export const ROUTE_REGISTRY = [
  ...CORE_ROUTES,
  ...serviceRouteEntries(),
  ...sectorRouteEntries(),
  ...editorialRouteEntries(),
  ...geographicRouteEntries()
];

const routeByPath = new Map(ROUTE_REGISTRY.map((route) => [route.path, route]));
const routeById = new Map(ROUTE_REGISTRY.map((route) => [route.id, route]));

export function normalizeCanonicalPath(path) {
  const clean = `/${String(path || "/").replace(/^\/+|\/+$/g, "")}`;
  return clean === "/" ? "/" : clean;
}

export function getRouteByPath(path) {
  return routeByPath.get(normalizeCanonicalPath(path)) || null;
}

export function getRouteById(id) {
  return routeById.get(id) || null;
}

export function getRoutesByType(type) {
  return ROUTE_REGISTRY.filter((route) => route.type === type);
}

export function getCanonicalRoutes() {
  return ROUTE_REGISTRY;
}

export function isIndexableRoute(route) {
  if (route.type === "case") {
    return EM.CONFIG.publicationApproved !== false && !EM.CONFIG.anonymizeCases;
  }
  return route.indexable !== false;
}

export function getIndexableRoutes() {
  return ROUTE_REGISTRY.filter(isIndexableRoute);
}

export function getRenderableRoutes() {
  return ROUTE_REGISTRY.filter((route) => route.type !== "case" || isIndexableRoute(route));
}

export function getLocalizedRoutePath(route, lang) {
  return `/${lang}${route.path === "/" ? "" : route.path}`;
}

export function getServiceRoute(entityType, entityId) {
  const type = entityType === "consulting" ? "consulting-detail" : "execution-detail";
  return ROUTE_REGISTRY.find((route) => route.type === type && route.entityId === entityId) || null;
}

export function getSectorRoute(entityId) {
  return ROUTE_REGISTRY.find((route) => route.type === "sector-detail" && route.entityId === entityId) || null;
}

export function getGeoPage(entityId) {
  return GEO_PAGES.find((page) => page.id === entityId) || null;
}
