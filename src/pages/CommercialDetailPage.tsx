import { Link, useLocation } from "react-router-dom";
import { EM } from "@/data/em.js";
import { GEO_PAGES } from "@/data/geo-pages.js";
import { useI18n } from "@/context/language";
import { CtaBand, PageHero } from "@/components/ui-kit";
import { LatinRuns } from "@/lib/latin-runs";
import { caseName, casesArePublic } from "@/lib/em";
import { parsePath, withLang } from "@/lib/i18n-path";
import {
  getRouteById,
  getRouteByPath,
  getRoutesByType,
  type CanonicalRoute,
  type RouteType
} from "@/lib/route-registry.js";
import { NotFoundPage } from "@/pages/NotFoundPage";

type LocalizedString = { ar?: string; en?: string };
type RelatedLink = { text: string; href: string };
type Faq = { question: string; answer: string };
type EvidenceCaseItem = {
  id: string;
  publicName?: LocalizedString;
  anonymousName?: LocalizedString;
  result?: LocalizedString;
  proof?: LocalizedString;
};
type InsightItem = {
  id: string;
  title?: LocalizedString;
  summary?: LocalizedString;
};

type DetailModel = {
  title: string;
  kicker: string;
  lead: string;
  question: string;
  answer: string;
  situationTitle: string;
  situation: string;
  scopeTitle: string;
  scope: string;
  outcomesTitle: string;
  outcomes: string[];
  audienceTitle: string;
  audience: string;
  measurementTitle: string;
  measurement: string;
  methodTitle: string;
  method: string;
  evidenceTitle: string;
  evidenceIntro: string;
  faqs: Faq[];
  relatedServices: CanonicalRoute[];
  relatedSectors: CanonicalRoute[];
  caseIds: string[];
  insightIds: string[];
};

const LABELS = {
  en: {
    home: "Home",
    consulting: "Consulting",
    execution: "Execution",
    sectors: "Sectors",
    questionTitle: "A direct answer",
    outcomesTitle: "What the work can produce",
    relatedServices: "Related services",
    relatedSectors: "Relevant sectors",
    cases: "Related case studies",
    insights: "Further reading",
    faq: "Questions decision-makers ask",
    contactTitle: "Start with the business question",
    contactText: "Tell us what you are trying to resolve. We will respond through the contact channel you choose.",
    inquiry: "Send a consultation inquiry",
    outcome: "The case evidence shown here is limited to approved, published information.",
    consultingKicker: "Growth consulting",
    executionKicker: "Marketing execution",
    sectorsKicker: "Sector experience",
    serviceChallenge: "The business situation",
    serviceScope: "What the work covers",
    measurement: "Measurement follows the objective agreed for the work."
  },
  ar: {
    home: "الرئيسية",
    consulting: "الاستشارات",
    execution: "التنفيذ",
    sectors: "القطاعات",
    questionTitle: "إجابة مباشرة",
    outcomesTitle: "ما الذي يمكن أن ينتج عن العمل؟",
    relatedServices: "خدمات ذات صلة",
    relatedSectors: "قطاعات ذات صلة",
    cases: "دراسات حالة ذات صلة",
    insights: "للمزيد من القراءة",
    faq: "أسئلة يطرحها صناع القرار",
    contactTitle: "ابدؤوا من سؤال العمل",
    contactText: "أخبرونا بما تحاولون حسمه، وسنرد عبر قناة التواصل التي تختارونها.",
    inquiry: "أرسلوا استفسارًا للاستشارة",
    outcome: "يقتصر دليل الحالات المعروض هنا على المعلومات المنشورة والمعتمدة.",
    consultingKicker: "استشارات النمو",
    executionKicker: "التنفيذ التسويقي",
    sectorsKicker: "خبرة القطاعات",
    serviceChallenge: "سياق العمل",
    serviceScope: "ما الذي يشمله العمل؟",
    measurement: "يتبع القياس الهدف المتفق عليه للعمل."
  }
} as const;

const METHOD = {
  en: "Diagnose → Prioritize → Execute → Measure & Improve",
  ar: "نشخّص → نرتّب الأولويات → ننفّذ → نقيس ونحسّن"
};

function localized(value: LocalizedString | string | null | undefined, lang: "ar" | "en") {
  if (typeof value === "string") return value;
  return value?.[lang] || "";
}

function text(value: string, lang: "ar" | "en") {
  return lang === "ar" ? <LatinRuns text={value} /> : value;
}

function caseTitle(item: EvidenceCaseItem, lang: "ar" | "en") {
  return caseName(item, (value) => localized(value, lang));
}

function getServiceDetails(route: CanonicalRoute, lang: "ar" | "en"): DetailModel | null {
  const consulting = route.type === "consulting-detail";
  const items = consulting ? EM.CONSULTING : EM.EXECUTION;
  const item = items.find((entry: { id: string }) => entry.id === route.entityId);
  const source = consulting
    ? lang === "ar" ? EM.CONSULTING_AR_DETAIL : EM.CONSULTING_EN_DETAIL
    : lang === "ar" ? EM.EXECUTION_AR_DETAIL : EM.EXECUTION_EN_DETAIL;
  const detail = source[route.entityId || ""];
  if (!item || !detail) return null;

  const labels = LABELS[lang];
  const description = detail.description || detail.lead || localized(item.objective, lang);
  const scope = localized(item.scope, lang);
  const deliverables = Array.isArray(detail.whatYouGet) ? detail.whatYouGet : [];
  const measurement = consulting
    ? localized(item.measure, lang)
    : detail.successMetrics || localized(item.metrics, lang);

  return {
    title: detail.detailTitle || localized(item.title, lang),
    kicker: consulting ? labels.consultingKicker : labels.executionKicker,
    lead: description,
    question: detail.detailQuestion || localized(item.challenge, lang),
    answer: description,
    situationTitle: labels.serviceChallenge,
    situation: localized(item.challenge, lang),
    scopeTitle: labels.serviceScope,
    scope: `${localized(item.objective, lang)} ${scope}`.trim(),
    outcomesTitle: labels.outcomesTitle,
    outcomes: deliverables.length ? deliverables : [localized(item.role || item.impact, lang), measurement].filter(Boolean),
    audienceTitle: lang === "ar" ? "لمن تناسب هذه الخدمة؟" : "Who this service is for",
    audience: detail.bestFor || localized(item.challenge, lang),
    measurementTitle: lang === "ar" ? "ما الذي نتابعه؟" : "What to measure",
    measurement,
    methodTitle: lang === "ar" ? "منهجية العمل" : "How we work",
    method: METHOD[lang],
    evidenceTitle: labels.cases,
    evidenceIntro: labels.outcome,
    faqs: consulting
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
        ],
    relatedServices: (route.relatedServices || [])
      .map((id) => getRouteById(id))
      .filter((entry): entry is CanonicalRoute => Boolean(entry)),
    relatedSectors: (route.relatedSectors || [])
      .map((id) => getRouteById(id))
      .filter((entry): entry is CanonicalRoute => Boolean(entry)),
    caseIds: route.supportingCaseIds || [],
    insightIds: route.supportingInsightIds || []
  };
}

function getSectorDetails(route: CanonicalRoute, lang: "ar" | "en"): DetailModel | null {
  const sector = EM.SECTORS.find((entry: { id: string }) => entry.id === route.entityId);
  const detailSource = lang === "ar" ? EM.SECTORS_AR_DETAIL : EM.SECTORS_EN_DETAIL;
  const detail = detailSource[route.entityId || ""];
  if (!sector || !detail) return null;
  const labels = LABELS[lang];
  const intro = detail.lead || localized(sector.context, lang);
  const services = (detail.relatedServices || []).map((item: RelatedLink) => item.text);

  return {
    title: detail.title || localized(sector.title, lang),
    kicker: labels.sectorsKicker,
    lead: intro,
    question: detail.detailQuestion,
    answer: intro,
    situationTitle: lang === "ar" ? "السياق التجاري للقطاع" : "The sector's commercial context",
    situation: `${localized(sector.context, lang)} ${localized(sector.challenges, lang)}`.trim(),
    scopeTitle: detail.focusLabel,
    scope: `${detail.focus} ${detail.journey}`.trim(),
    outcomesTitle: lang === "ar" ? "أولويات العمل والقياس" : "Work and measurement priorities",
    outcomes: [localized(sector.priorities, lang)],
    audienceTitle: lang === "ar" ? "لمن يناسب هذا السياق؟" : "Who this context is for",
    audience: lang === "ar"
      ? `للشركات العاملة في قطاع ${localized(sector.title, lang)} التي تراجع النمو أو تجربة العميل أو القنوات.`
      : `Businesses in ${localized(sector.title, lang)} reviewing growth, customer experience or channel choices.`,
    measurementTitle: lang === "ar" ? "رحلة العميل ومؤشرات المتابعة" : "Customer journey and measurement",
    measurement: detail.journey,
    methodTitle: lang === "ar" ? "منهجية العمل" : "How we work",
    method: METHOD[lang],
    evidenceTitle: labels.cases,
    evidenceIntro: detail.proof
      ? `${detail.proofBrand ? `${detail.proofBrand}: ` : ""}${detail.proof}`
      : lang === "ar"
        ? "لا نربط هذا القطاع بدراسة حالة مسماة غير موثقة."
        : "No named case is attributed to this sector without supporting evidence.",
    faqs: [
      { question: detail.detailQuestion, answer: intro },
      {
        question: lang === "ar" ? "أي جزء من رحلة العميل ينبغي متابعته؟" : "Which part of the customer journey should be measured?",
        answer: detail.journey
      }
    ],
    relatedServices: (route.relatedServices || [])
      .map((id) => getRouteById(id))
      .filter((entry): entry is CanonicalRoute => Boolean(entry)),
    relatedSectors: [],
    caseIds: route.supportingCaseIds || [],
    insightIds: route.supportingInsightIds || []
  };
}

function getGeoDetails(route: CanonicalRoute, lang: "ar" | "en"): DetailModel | null {
  const page = GEO_PAGES.find((entry: { id: string }) => entry.id === route.entityId);
  const content = page?.copy?.[lang];
  if (!page || !content) return null;

  return {
    title: content.title,
    kicker: content.kicker,
    lead: content.answer,
    question: content.question,
    answer: content.answer,
    situationTitle: content.contextTitle,
    situation: content.context,
    scopeTitle: lang === "ar" ? "محاور التقييم" : "Areas to assess",
    scope: content.scope,
    outcomesTitle: content.prioritiesTitle,
    outcomes: content.priorities,
    audienceTitle: content.audienceTitle,
    audience: content.audience,
    measurementTitle: content.measurementTitle,
    measurement: content.measurement,
    methodTitle: content.methodTitle,
    method: content.method,
    evidenceTitle: content.evidenceTitle,
    evidenceIntro: content.evidenceIntro,
    faqs: content.faq,
    relatedServices: (route.relatedServices || [])
      .map((id: string) => getRouteById(id))
      .filter((entry: CanonicalRoute | null): entry is CanonicalRoute => Boolean(entry)),
    relatedSectors: (route.relatedSectors || [])
      .map((id: string) => getRouteById(id))
      .filter((entry: CanonicalRoute | null): entry is CanonicalRoute => Boolean(entry)),
    caseIds: route.supportingCaseIds || [],
    insightIds: route.supportingInsightIds || []
  };
}

function routeTitle(route: CanonicalRoute, lang: "ar" | "en") {
  if (route.type === "consulting-detail") {
    const item = EM.CONSULTING.find((entry: { id: string }) => entry.id === route.entityId);
    const detail = (lang === "ar" ? EM.CONSULTING_AR_DETAIL : EM.CONSULTING_EN_DETAIL)[route.entityId || ""];
    return detail?.detailTitle || localized(item?.title, lang);
  }
  if (route.type === "execution-detail") {
    const item = EM.EXECUTION.find((entry: { id: string }) => entry.id === route.entityId);
    const detail = (lang === "ar" ? EM.EXECUTION_AR_DETAIL : EM.EXECUTION_EN_DETAIL)[route.entityId || ""];
    return detail?.detailTitle || localized(item?.title, lang);
  }
  if (route.type === "sector-detail") {
    const detail = (lang === "ar" ? EM.SECTORS_AR_DETAIL : EM.SECTORS_EN_DETAIL)[route.entityId || ""];
    const sector = EM.SECTORS.find((entry: { id: string }) => entry.id === route.entityId);
    return detail?.title || localized(sector?.title, lang);
  }
  return "";
}

function Breadcrumbs({ route, lang }: { route: CanonicalRoute; lang: "ar" | "en" }) {
  const labels = LABELS[lang];
  const parents: { path: string; title: string }[] = [{ path: "/", title: labels.home }];
  if (route.parentPath) {
    const parent = getRouteByPath(route.parentPath);
    if (parent) {
      const parentLabel = parent.type === "consulting" ? labels.consulting
        : parent.type === "execution" ? labels.execution
          : labels.sectors;
      parents.push({ path: parent.path, title: parentLabel });
    }
  }
  const title = routeTitle(route, lang);
  if (route.type === "geo") {
    const page = GEO_PAGES.find((entry: { id: string }) => entry.id === route.entityId);
    parents.push({ path: route.path, title: page?.copy[lang].title || title });
  } else {
    parents.push({ path: route.path, title });
  }

  return (
    <nav className="commercial-breadcrumbs shell" aria-label={lang === "ar" ? "مسار التنقل" : "Breadcrumb"}>
      <ol>
        {parents.map((item, index) => (
          <li key={item.path}>
            {index === parents.length - 1
              ? <span aria-current="page">{text(item.title, lang)}</span>
              : <Link to={withLang(item.path, lang)}>{text(item.title, lang)}</Link>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function RelatedLinks({
  title,
  routes,
  lang
}: {
  title: string;
  routes: CanonicalRoute[];
  lang: "ar" | "en";
}) {
  if (!routes.length) return null;
  return (
    <section className="commercial-detail__related-group">
      <h3>{text(title, lang)}</h3>
      <ul className="commercial-detail__link-list">
        {routes.map((route) => (
          <li key={route.id}>
            <Link to={withLang(route.path, lang)}>{text(routeTitle(route, lang), lang)}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CaseEvidence({ ids, lang }: { ids: string[]; lang: "ar" | "en" }) {
  if (!casesArePublic()) return null;
  const items = ids
    .map((id) => EM.CASES.find((entry: { id: string }) => entry.id === id))
    .filter((item): item is EvidenceCaseItem => Boolean(item));
  if (!items.length) return null;
  return (
    <ul className="commercial-detail__evidence-list">
      {items.map((item) => (
        <li key={item.id}>
          <Link to={withLang(`/cases/${item.id}`, lang)}>{text(caseTitle(item, lang), lang)}</Link>
          <p>{text(localized(item.result, lang), lang)}</p>
          <span>{text(localized(item.proof, lang), lang)}</span>
        </li>
      ))}
    </ul>
  );
}

function InsightLinks({ ids, lang }: { ids: string[]; lang: "ar" | "en" }) {
  const items = ids
    .map((id) => EM.INSIGHTS.find((entry: { id: string }) => entry.id === id))
    .filter((item): item is InsightItem => Boolean(item));
  if (!items.length) return null;
  return (
    <ul className="commercial-detail__link-list">
      {items.map((item) => (
        <li key={item.id}>
          <Link to={withLang(`/insights/${item.id}`, lang)}>{text(localized(item.title, lang), lang)}</Link>
          <p>{text(localized(item.summary, lang), lang)}</p>
        </li>
      ))}
    </ul>
  );
}

export function CommercialDetailPage({ routeType }: { routeType: Extract<RouteType, "consulting-detail" | "execution-detail" | "sector-detail" | "geo"> }) {
  const location = useLocation();
  const { lang } = useI18n();
  const { path } = parsePath(location.pathname);
  const route = getRouteByPath(path);
  if (!route || route.type !== routeType) return <NotFoundPage />;

  const model = route.type === "consulting-detail" || route.type === "execution-detail"
    ? getServiceDetails(route, lang)
    : route.type === "sector-detail"
      ? getSectorDetails(route, lang)
      : getGeoDetails(route, lang);
  if (!model) return <NotFoundPage />;

  const labels = LABELS[lang];
  const breadcrumbs = <Breadcrumbs route={route} lang={lang} />;
  const contactHref = `/contact?source=page:${route.type}`;
  const faqTitleId = `${route.id}-faq-title`;

  return (
    <article className="commercial-detail">
      {breadcrumbs}
      <PageHero
        variant="service"
        visual="none"
        iconName={route.type === "execution-detail" ? "execute" : route.type === "sector-detail" ? "sector" : "consult"}
        kicker={model.kicker}
        title={model.title}
        lead={model.lead}
        actions={[{ label: labels.inquiry, href: contactHref, variant: "primary" }]}
      />

      <section className="section section--tight commercial-detail__answer" aria-labelledby={`${route.id}-answer-title`}>
        <div className="shell commercial-detail__answer-inner">
          <p className="kicker">{labels.questionTitle}</p>
          <hr className="gold-rule" />
          <h2 id={`${route.id}-answer-title`}>{text(model.question, lang)}</h2>
          <p className="commercial-detail__answer-copy">{text(model.answer, lang)}</p>
        </div>
      </section>

      <section className="section section--veiled commercial-detail__context">
        <div className="shell commercial-detail__columns">
          <div>
            <h2>{text(model.situationTitle, lang)}</h2>
            <p>{text(model.situation, lang)}</p>
          </div>
          <div>
            <h2>{text(model.scopeTitle, lang)}</h2>
            <p>{text(model.scope, lang)}</p>
          </div>
        </div>
      </section>

      <section className="section commercial-detail__work">
        <div className="shell commercial-detail__columns">
          <div>
            <p className="kicker">{model.outcomesTitle}</p>
            <hr className="gold-rule" />
            <h2>{text(model.outcomesTitle, lang)}</h2>
            <ul className="commercial-detail__list">
              {model.outcomes.map((item, index) => <li key={`${route.id}-outcome-${index}`}>{text(item, lang)}</li>)}
            </ul>
            <h3 className="commercial-detail__subheading">{text(model.audienceTitle, lang)}</h3>
            <p>{text(model.audience, lang)}</p>
          </div>
          <div>
            <p className="kicker">{model.methodTitle}</p>
            <hr className="gold-rule" />
            <h2>{lang === "ar" ? "كيف نربط القرار بالعمل؟" : "How does the decision connect to action?"}</h2>
            <p>{text(model.method, lang)}</p>
            <h3 className="commercial-detail__subheading">{text(model.measurementTitle, lang)}</h3>
            <p>{text(model.measurement, lang)}</p>
          </div>
        </div>
      </section>

      <section className="section section--plate commercial-detail__related" aria-label={lang === "ar" ? "مسارات ذات صلة" : "Related routes"}>
        <div className="shell">
          <RelatedLinks title={labels.relatedServices} routes={model.relatedServices} lang={lang} />
          <RelatedLinks title={labels.relatedSectors} routes={model.relatedSectors} lang={lang} />
          {model.caseIds.length && casesArePublic() ? (
            <div className="commercial-detail__related-group">
              <h3>{text(model.evidenceTitle, lang)}</h3>
              <p>{text(model.evidenceIntro, lang)}</p>
              <CaseEvidence ids={model.caseIds} lang={lang} />
            </div>
          ) : null}
          {model.insightIds.length ? (
            <div className="commercial-detail__related-group">
              <h3>{text(labels.insights, lang)}</h3>
              <InsightLinks ids={model.insightIds} lang={lang} />
            </div>
          ) : null}
        </div>
      </section>

      {model.faqs.length ? (
        <section className="section about-faq commercial-detail__faq" aria-labelledby={faqTitleId}>
          <div className="shell">
            <p className="kicker">{text(model.kicker, lang)}</p>
            <hr className="gold-rule" />
            <h2 id={faqTitleId} className="about-faq__title">{text(labels.faq, lang)}</h2>
            <div className="about-faq__list">
              {model.faqs.map((faq, index) => (
                <details key={`${route.id}-faq-${index}`} className="about-faq__item">
                  <summary className="about-faq__question">{text(faq.question, lang)}</summary>
                  <p className="about-faq__answer">{text(faq.answer, lang)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <CtaBand
        tone="ink"
        kicker={model.kicker}
        title={labels.contactTitle}
        text={labels.contactText}
        href={contactHref}
        label={labels.inquiry}
      />
    </article>
  );
}
