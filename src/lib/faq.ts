import { EM } from "../data/em.js";
import { CONTACT_AR } from "../data/contact-ar.js";
import { CONTACT_EN } from "../data/contact-en.js";
import { GEO_PAGES } from "../data/geo-pages.js";
import { INSIGHTS_AR } from "../data/insights-ar.js";
import { INSIGHTS_EN } from "../data/insights-en.js";
import { getRouteByPath, type CanonicalRoute } from "./route-registry.js";
import { casesArePublic } from "./em.ts";

export type FaqEntry = { question: string; answer: string };
type Lang = "ar" | "en";
type Localized = { ar?: string; en?: string };

function localized(value: Localized | string | undefined, lang: Lang) {
  if (typeof value === "string") return value;
  return value?.[lang] || "";
}

function localizedFaq(items: { question: Localized; answer: Localized }[], lang: Lang): FaqEntry[] {
  return items
    .map((item) => ({ question: localized(item.question, lang), answer: localized(item.answer, lang) }))
    .filter((item) => item.question && item.answer);
}

export function getCommercialFaqs(route: CanonicalRoute, lang: Lang): FaqEntry[] {
  if (route.type === "geo") {
    const page = GEO_PAGES.find((entry) => entry.id === route.entityId);
    return page?.copy[lang].faq || [];
  }

  if (route.type === "consulting-detail" || route.type === "execution-detail") {
    const consulting = route.type === "consulting-detail";
    const services = consulting ? EM.CONSULTING : EM.EXECUTION;
    const item = services.find((entry: { id: string }) => entry.id === route.entityId);
    const detailSource = consulting
      ? lang === "ar" ? EM.CONSULTING_AR_DETAIL : EM.CONSULTING_EN_DETAIL
      : lang === "ar" ? EM.EXECUTION_AR_DETAIL : EM.EXECUTION_EN_DETAIL;
    const detail = detailSource[route.entityId || ""];
    if (!item || !detail) return [];

    const description = detail.description || detail.lead || localized(item.scope, lang);
    const measurement = consulting
      ? localized(item.measure, lang)
      : detail.successMetrics || localized(item.metrics, lang);
    return consulting
      ? [
          { question: detail.detailQuestion || localized(item.challenge, lang), answer: description },
          {
            question: lang === "ar" ? "ما الذي قد يتضمنه نطاق الاستشارة؟" : "What can the consulting scope include?",
            answer: `${localized(item.scope, lang)} ${localized(item.measure, lang)}`.trim()
          }
        ]
      : [
          { question: detail.detailQuestion || localized(item.objective, lang), answer: description },
          {
            question: lang === "ar" ? "ما المؤشرات التي يمكن الاتفاق عليها؟" : "Which measures can be agreed?",
            answer: measurement
          }
        ];
  }

  if (route.type === "sector-detail") {
    const sector = EM.SECTORS.find((entry: { id: string }) => entry.id === route.entityId);
    const detailSource = lang === "ar" ? EM.SECTORS_AR_DETAIL : EM.SECTORS_EN_DETAIL;
    const detail = detailSource[route.entityId || ""];
    if (!sector || !detail) return [];
    const intro = detail.lead || localized(sector.context, lang);
    return [
      { question: detail.detailQuestion, answer: intro },
      {
        question: lang === "ar" ? "أي جزء من رحلة العميل ينبغي متابعته؟" : "Which part of the customer journey should be measured?",
        answer: detail.journey
      }
    ];
  }

  return [];
}

export function getFaqEntries(path: string, lang: Lang): FaqEntry[] {
  const route = getRouteByPath(path);
  if (!route) return [];

  if (["geo", "consulting-detail", "execution-detail", "sector-detail"].includes(route.type)) {
    return getCommercialFaqs(route, lang);
  }
  if (route.type === "home") return localizedFaq(EM.HOME_FAQ || [], lang);
  if (route.type === "about") return localizedFaq(EM.ABOUT_FAQ || [], lang);
  if (route.type === "consulting") return localizedFaq(EM.CONSULTING_FAQ || [], lang);
  if (route.type === "execution") return localizedFaq(EM.EXECUTION_FAQ || [], lang);
  if (route.type === "sectors") return localizedFaq(EM.SECTORS_FAQ || [], lang);
  if (route.type === "cases") {
    return casesArePublic() ? localizedFaq(EM.CASES_FAQ || [], lang) : [];
  }
  if (route.type === "contact") {
    const contact = lang === "ar" ? CONTACT_AR : CONTACT_EN;
    return contact.faq.items.map(({ question, answer }) => ({ question, answer }));
  }
  if (route.type === "insight") {
    const articles: Record<string, { faq?: FaqEntry[] } | undefined> =
      lang === "ar" ? INSIGHTS_AR : INSIGHTS_EN;
    return articles[route.entityId || ""]?.faq || [];
  }
  return [];
}
