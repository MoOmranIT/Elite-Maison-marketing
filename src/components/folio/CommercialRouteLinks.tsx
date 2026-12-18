import { Link } from "react-router-dom";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { getGeoPage, getRoutesByType, type RouteType } from "@/lib/route-registry.js";
import { withLang } from "@/lib/i18n-path";
import { LatinRuns } from "@/lib/latin-runs";

type HubKind = "consulting" | "execution" | "sectors" | "regions";

function routeCopy(route: { type: RouteType; entityId?: string }, lang: "ar" | "en") {
  if (route.type === "geo") {
    const page = getGeoPage(route.entityId || "");
    return {
      title: page?.copy[lang].title || "",
      summary: page?.copy[lang].answer || ""
    };
  }
  if (route.type === "consulting-detail") {
    const source = lang === "ar" ? EM.CONSULTING_AR_DETAIL : EM.CONSULTING_EN_DETAIL;
    const item = EM.CONSULTING.find((entry: { id: string }) => entry.id === route.entityId);
    const detail = source[route.entityId || ""];
    return {
      title: detail?.detailTitle || item?.title?.[lang] || "",
      summary: item?.scope?.[lang] || ""
    };
  }
  if (route.type === "execution-detail") {
    const source = lang === "ar" ? EM.EXECUTION_AR_DETAIL : EM.EXECUTION_EN_DETAIL;
    const item = EM.EXECUTION.find((entry: { id: string }) => entry.id === route.entityId);
    const detail = source[route.entityId || ""];
    return {
      title: detail?.detailTitle || item?.title?.[lang] || "",
      summary: item?.scope?.[lang] || ""
    };
  }
  const sector = EM.SECTORS.find((entry: { id: string }) => entry.id === route.entityId);
  const source = lang === "ar" ? EM.SECTORS_AR_DETAIL : EM.SECTORS_EN_DETAIL;
  const detail = source[route.entityId || ""];
  return {
    title: detail?.title || sector?.title?.[lang] || "",
    summary: detail?.lead || sector?.context?.[lang] || ""
  };
}

export function CommercialRouteLinks({ kind }: { kind: HubKind }) {
  const { lang } = useI18n();
  const type: RouteType = kind === "regions"
    ? "geo"
    : kind === "consulting"
      ? "consulting-detail"
      : kind === "execution"
        ? "execution-detail"
        : "sector-detail";
  const routes = getRoutesByType(type);
  const labels = {
    en: {
      consulting: ["Consulting services", "Explore each consulting service", "Independent pages explain the challenge, scope and related work behind each capability."],
      execution: ["Execution services", "Explore each execution service", "See how each execution capability differs in scope, measurement and commercial role."],
      sectors: ["Sector expertise", "Explore each sector", "Read the commercial context and customer journey relevant to each sector."],
      regions: ["Regional consulting and market opportunities", "Explore our regional services", "See how our consulting and execution work relates to Dubai, the UAE and Saudi market opportunities."]
    },
    ar: {
      consulting: ["خدمات الاستشارات", "استكشفوا كل خدمة استشارية", "تعرّفوا على التحدي والنطاق والأعمال ذات الصلة بكل قدرة."],
      execution: ["خدمات التنفيذ", "استكشفوا كل خدمة تنفيذية", "اكتشفوا اختلاف نطاق كل خدمة تنفيذية وقياسها ودورها التجاري."],
      sectors: ["خبرة القطاعات", "استكشفوا كل قطاع", "اقرؤوا السياق التجاري ورحلة العميل في كل قطاع."],
      regions: ["استشارات النمو في أسواق المنطقة", "استكشفوا خدماتنا حسب السوق", "تعرّفوا على ارتباط الاستشارات والتنفيذ بدبي والإمارات وفرص السوق السعودي."]
    }
  }[lang][kind];
  const [kicker, title, lead] = labels;
  const headingId = `commercial-route-index-${kind}`;

  return (
    <section className="section section--tight commercial-route-index" aria-labelledby={headingId}>
      <div className="shell">
        <p className="kicker">{lang === "ar" ? <LatinRuns text={kicker} /> : kicker}</p>
        <hr className="gold-rule" />
        <h2 id={headingId}>{lang === "ar" ? <LatinRuns text={title} /> : title}</h2>
        <p className="commercial-route-index__lead">{lang === "ar" ? <LatinRuns text={lead} /> : lead}</p>
        <ul className="commercial-route-index__list">
          {routes.map((route) => {
            const copy = routeCopy(route, lang);
            return (
              <li key={route.id}>
                <Link className="commercial-route-index__link" to={withLang(route.path, lang)}>
                  <span className="commercial-route-index__title">{lang === "ar" ? <LatinRuns text={copy.title} /> : copy.title}</span>
                  <span className="commercial-route-index__summary">{lang === "ar" ? <LatinRuns text={copy.summary} /> : copy.summary}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
