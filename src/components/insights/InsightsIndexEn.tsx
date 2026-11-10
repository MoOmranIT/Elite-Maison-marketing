import { Link } from "react-router-dom";
import { EM } from "@/data/em.js";
import { INSIGHTS_EN, INSIGHTS_EN_INDEX } from "@/data/insights-en.js";
import { INSIGHTS_AR, INSIGHTS_AR_INDEX } from "@/data/insights-ar.js";
import { useI18n } from "@/context/language";
import { Go } from "@/components/ui-kit";
import { Icon } from "@/components/Icon";
import { LatinRuns } from "@/lib/latin-runs";
import { toRoute } from "@/lib/routes";

const MOSAIC_LAYOUT: { id: string; cols: 7 | 5 | 4 }[] = [
  { id: "sales-article", cols: 7 },
  { id: "expansion-brief", cols: 5 },
  { id: "ai-insight", cols: 4 },
  { id: "cx-check", cols: 4 },
  { id: "gcc-market-entry-readiness", cols: 4 },
];

type InsightListItem = {
  id: string;
  topic: { en: string; ar: string };
  title: { en: string; ar: string };
  summary: { en: string; ar: string };
};

export function InsightsIndexEn() {
  const { loc, lang } = useI18n();
  const text = (value: string) => (lang === "ar" ? <LatinRuns text={value} /> : value);
  const list = EM.INSIGHTS as InsightListItem[];
  const byId = Object.fromEntries(list.map((item) => [item.id, item])) as Record<string, InsightListItem>;
  const featured = lang === "ar" ? INSIGHTS_AR_INDEX.featured : INSIGHTS_EN_INDEX.featured;
  const articles = (lang === "ar" ? INSIGHTS_AR : INSIGHTS_EN) as Record<string, { h1: string }>;
  const listTitle = lang === "ar" ? INSIGHTS_AR_INDEX.listTitle : INSIGHTS_EN_INDEX.listTitle;
  const eyebrowParts = featured.eyebrow.split(" · ");
  const startLabel = eyebrowParts[0] || "Start here";
  const topicLabel = eyebrowParts.slice(1).join(" · ") || eyebrowParts[0];

  const indexForId = (id: string) => {
    const idx = list.findIndex((item) => item.id === id);
    return idx >= 0 ? String(idx + 1).padStart(2, "0") : "";
  };

  return (
    <div className="insights-en-index">
      <section className="insights-en-index__featured" aria-labelledby="insights-en-featured-title">
        <div className="shell insights-en-index__frame">
          <article className="insights-en-index__cover">
            <div className="insights-en-index__cover-main">
              <span className="insights-en-index__index-mark" aria-hidden="true">
                01 / 06
              </span>
              <span className="insights-en-index__start">{text(startLabel)}</span>
              <p className="insights-en-index__topic">{text(topicLabel)}</p>
              <span className="insights-en-index__rail-rule" aria-hidden="true" />
              <h2 id="insights-en-featured-title">{text(featured.title)}</h2>
            </div>
            <aside className="insights-en-index__cover-aside">
              <p className="insights-en-index__featured-preview">{text(featured.preview)}</p>
              <Go href={featured.href} label={featured.action} />
            </aside>
          </article>
        </div>
      </section>

      <section className="insights-en-index__mosaic-section" aria-labelledby="insights-en-mosaic-title">
        <div className="shell insights-en-index__frame">
          <header className="insights-en-index__mosaic-head">
            <h2 id="insights-en-mosaic-title">{text(listTitle)}</h2>
          </header>
          <ol className="insights-en-index__mosaic">
            {MOSAIC_LAYOUT.map(({ id, cols }) => {
              const item = byId[id];
              if (!item) return null;
              const title = articles[item.id]?.h1 || loc(item.title);
              return (
                <li key={item.id} className={`insights-en-index__mosaic-item-wrap insights-en-index__mosaic-item-wrap--${cols}`}>
                  <Link
                    className="insights-en-index__mosaic-item"
                    to={toRoute(`insight.html?id=${item.id}`, lang)}
                  >
                  <span className="insights-en-index__mosaic-meta">
                    <span className="insights-en-index__mosaic-num">{indexForId(item.id)}</span>
                    <span className="insights-en-index__mosaic-topic">{text(loc(item.topic))}</span>
                  </span>
                  <span className="insights-en-index__mosaic-title">{text(title)}</span>
                  <span className="insights-en-index__mosaic-preview">{text(loc(item.summary))}</span>
                  <span className="insights-en-index__mosaic-go" aria-hidden="true">
                    <Icon name="arrow" rtl={lang === "ar"} />
                  </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
    </div>
  );
}
