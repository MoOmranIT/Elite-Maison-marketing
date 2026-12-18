import { getRouteByPath } from "@/lib/route-registry.js";
import { EM } from "@/data/em.js";

export type AnalyticsEventName =
  | "generate_lead"
  | "click_whatsapp"
  | "click_email"
  | "click_phone"
  | "contact_form_start";

type Consent = "granted" | "denied" | null;
type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: IArguments[];
    gtag?: Gtag;
  }
}

const CONSENT_STORAGE_KEY = "em-analytics-consent";
const measurementId = String(import.meta.env?.VITE_GA_MEASUREMENT_ID || "").trim();
const SITE_ORIGIN = String(EM.CONFIG.siteUrl || "").replace(/\/$/, "");
let ephemeralConsent: Consent = null;
let lastPageLocation = "";
let initialized = false;

export function hasConfiguredAnalytics() {
  return /^G-[A-Z0-9]+$/.test(measurementId);
}

export function analyticsConsent(): Consent {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (stored === "granted" || stored === "denied") return stored;
  } catch {
    return ephemeralConsent;
  }
  return ephemeralConsent;
}

export function localizedAnalyticsPath(pathname: string) {
  const cleanPath = String(pathname || "").split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  const match = cleanPath.match(/^\/(ar|en)(\/.*)?$/);
  if (!match) return null;
  const route = getRouteByPath(match[2] || "/");
  return route ? `/${match[1]}${route.path === "/" ? "" : route.path}` : null;
}

export function analyticsEventParameters(eventName: AnalyticsEventName, pathname: string) {
  const pagePath = localizedAnalyticsPath(pathname);
  if (!pagePath) return null;
  return eventName === "generate_lead"
    ? { page_path: pagePath, form_type: "contact_inquiry" }
    : { page_path: pagePath };
}

function safeReferrer() {
  if (lastPageLocation) return lastPageLocation;
  try {
    const referrer = new URL(document.referrer);
    if (referrer.origin === SITE_ORIGIN) {
      const path = localizedAnalyticsPath(referrer.pathname);
      return path ? new URL(path, SITE_ORIGIN).href : `${SITE_ORIGIN}/`;
    }
    return referrer.origin;
  } catch {
    return `${SITE_ORIGIN}/`;
  }
}

function pageLocation(path: string) {
  return new URL(path, SITE_ORIGIN).href;
}

function initializeAnalytics(path: string) {
  if (!hasConfiguredAnalytics() || analyticsConsent() !== "granted" || typeof window === "undefined") return false;
  if (!window.dataLayer) window.dataLayer = [];
  if (!window.gtag) {
    window.gtag = function () {
      window.dataLayer?.push(arguments);
    };
  }
  if (!initialized) {
    window.gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });
    window.gtag("js", new Date());
    window.gtag("config", measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: pageLocation(path),
      page_referrer: safeReferrer()
    });
    const script = document.createElement("script");
    script.async = true;
    script.dataset.emAnalytics = "true";
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
    initialized = true;
  }
  window.gtag("set", {
    page_location: pageLocation(path),
    page_referrer: safeReferrer()
  });
  return true;
}

export function trackPageView(pathname: string) {
  const path = localizedAnalyticsPath(pathname);
  if (!path || !initializeAnalytics(path)) return;
  const location = pageLocation(path);
  if (lastPageLocation === location) return;
  window.gtag?.("event", "page_view", {
    page_path: path,
    page_title: document.title
  });
  lastPageLocation = location;
}

export function trackAnalyticsEvent(eventName: AnalyticsEventName) {
  if (typeof window === "undefined") return;
  const parameters = analyticsEventParameters(eventName, window.location.pathname);
  if (!parameters || !initializeAnalytics(parameters.page_path)) return;
  window.gtag?.("event", eventName, parameters);
}

function clearAnalyticsCookies() {
  const names = document.cookie
    .split(";")
    .map((cookie) => cookie.trim().split("=", 1)[0])
    .filter((name) => /^_ga(?:_|$)|^_gid$/.test(name));
  const hostname = window.location.hostname;
  const rootDomain = hostname.replace(/^www\./, "");
  const domains = hostname.includes(".") && !/^\d+(?:\.\d+){3}$/.test(hostname)
    ? ["", `; Domain=${hostname}`, `; Domain=.${hostname}`, `; Domain=${rootDomain}`, `; Domain=.${rootDomain}`]
    : [""];
  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; Path=/${domain}; SameSite=Lax`;
    }
  }
}

export function setAnalyticsConsent(granted: boolean) {
  const previous = analyticsConsent();
  ephemeralConsent = granted ? "granted" : "denied";
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, ephemeralConsent);
  } catch {
    // The explicit choice remains valid for this page session only.
  }
  if (!granted && previous === "granted" && typeof window !== "undefined") {
    clearAnalyticsCookies();
    window.location.reload();
  }
}
