export type RouteType =
  | "home"
  | "about"
  | "consulting"
  | "consulting-detail"
  | "execution"
  | "execution-detail"
  | "sectors"
  | "sector-detail"
  | "cases"
  | "case"
  | "insights"
  | "insight"
  | "contact"
  | "geo";

export type RouteIntent = {
  primary: string;
  topic: string;
  secondary: string;
  geography: string;
  audience: string;
  distinction: string;
  cases: string[];
  insights: string[];
};

export type CanonicalRoute = {
  id: string;
  path: string;
  type: RouteType;
  parentPath: string | null;
  entityId?: string;
  metadataRef: string;
  indexable?: boolean;
  lastmod?: string;
  intent?: { ar: RouteIntent; en: RouteIntent };
  relatedServices?: string[];
  relatedSectors?: string[];
  supportingCaseIds?: string[];
  supportingInsightIds?: string[];
};

export const LEGACY_ROUTE_PATHS: Readonly<Record<string, string>>;
export const LEGACY_REDIRECTS: Readonly<Record<string, string>>;
export const ROUTE_REGISTRY: CanonicalRoute[];
export function normalizeCanonicalPath(path: string): string;
export function getRouteByPath(path: string): CanonicalRoute | null;
export function getRouteById(id: string): CanonicalRoute | null;
export function getRoutesByType(type: RouteType): CanonicalRoute[];
export function getCanonicalRoutes(): CanonicalRoute[];
export function isIndexableRoute(route: CanonicalRoute): boolean;
export function getIndexableRoutes(): CanonicalRoute[];
export function getRenderableRoutes(): CanonicalRoute[];
export function getLocalizedRoutePath(route: CanonicalRoute, lang: "ar" | "en"): string;
export function getServiceRoute(entityType: "consulting" | "execution", entityId: string): CanonicalRoute | null;
export function getSectorRoute(entityId: string): CanonicalRoute | null;
export function getGeoPage(entityId: string): typeof import("../data/geo-pages.js").GEO_PAGES[number] | null;
