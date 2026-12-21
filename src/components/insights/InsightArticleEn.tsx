import { Link } from "react-router-dom";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { CtaBand, Crumbs, Go, GoldRule } from "@/components/ui-kit";
import { Icon } from "@/components/Icon";
import { RelatedPath } from "@/components/folio/RelatedPath";
import { caseName, casesArePublic } from "@/lib/em";
import { toRoute } from "@/lib/routes";
import { InsightArticleBody } from "@/components/insights/InsightArticleBody";
import { InsightReadingRail, InsightReadingRailMobile } from "@/components/insights/InsightReadingRail";
import { buildInsightNavItems } from "@/lib/insight-section-id";
import { LatinRuns } from "@/lib/latin-runs";
import { PUBLIC_BRAND_NAME } from "@/lib/brand";

export type InsightArticleSectionEn = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  subsections?: {
    heading: string;
    paragraphs?: string[];
  }[];
};

export type InsightArticleEn = {
  h1: string;
  quickAnswer?: string;
  deck?: string;
  introParagraphs?: string[];
  numbered?: boolean;
  sections: InsightArticleSectionEn[];
  closingParagraphs?: string[];
  supportingLinks?: { href: string; label: string }[];
  faq: { question: string; answer: string }[];
};

type InsightItemEn = {
  id: string;
  topic: { ar: string; en: string };
  format: { ar: string; en: string };
  title: { ar: string; en: string };
  relatedCase?: string;
};

export function InsightArticleEnView({
  item,
  article
}: {
  item: InsightItemEn;
  article: InsightArticleEn;
}) {
  const { t, loc, copy, lang } = useI18n();
  const text = (value: string) => (lang === "ar" ? <LatinRuns text={value} /> : value);
  const quickAnswerId = `${item.id}-quick-answer`;
  const navItems = buildInsightNavItems(item.id, article.sections);
  const articleClass = [
    "insight-article-en",
    article.numbered ? "insight-article-en--numbered" : "",
    item.id === "gcc-market-entry-readiness" ? "insight-article-en--long" : "",
    navItems.length >= 2 ? "insight-article-en--with-rail" : ""
  ].filter(Boolean).join(" ");

  return (
    <article className={articleClass}>
      <div className="insight-article-en__crumbs-wrap shell">
        <Crumbs items={[
          { href: "/", label: t("homeCrumb"), icon: "home" },
          { href: "/insights", label: loc({ ar: "الرؤى", en: "Insights" }), icon: "insight" },
          { label: article.h1 }
        ]} />
      </div>

      <header className="insight-article-en__masthead">
        <div className="shell insight-article-en__masthead-inner">
          <p className="insight-article-en__meta">
            <span>{text(loc(item.topic))}</span>
            <span className="insight-article-en__meta-sep" aria-hidden="true">·</span>
            <span>{text(loc(item.format))}</span>
          </p>
          <div className={`insight-article-en__masthead-layout${article.quickAnswer ? " insight-article-en__masthead-layout--split" : ""}`}>
            <div className="insight-article-en__title-block">
              <h1>{text(article.h1)}</h1>
              {article.deck ? <p className="insight-article-en__deck">{text(article.deck)}</p> : null}
              <p className="insight-attribution">{lang === "ar" ? text(`بقلم ${PUBLIC_BRAND_NAME}`) : `By ${PUBLIC_BRAND_NAME}`}</p>
            </div>
            {article.quickAnswer ? (
              <aside className="insight-article-en__quick-answer" aria-labelledby={quickAnswerId}>
                <p className="insight-article-en__quick-label" id={quickAnswerId}>{lang === "ar" ? "إجابة مباشرة" : "Quick answer"}</p>
                <p className="insight-article-en__quick-text">{text(article.quickAnswer)}</p>
              </aside>
            ) : null}
          </div>
        </div>
      </header>

      <div className="shell insight-article-en__reading-shell">
        <InsightReadingRailMobile items={navItems} />
        <div className="insight-article-en__reading-grid">
          <div className="insight-article-en__main">
            {article.introParagraphs?.length ? (
              <div className="insight-article-en__intro">
                {article.introParagraphs.map((paragraph) => <p key={paragraph}>{text(paragraph)}</p>)}
              </div>
            ) : null}
            <InsightArticleBody
              articleId={item.id}
              sections={article.sections}
              numbered={article.numbered}
            />
            {article.closingParagraphs?.length ? (
              <div className="insight-article-en__closing">
                {article.closingParagraphs.map((paragraph) => (
                  <p key={paragraph}><strong>{text(paragraph)}</strong></p>
                ))}
              </div>
            ) : null}

            {article.supportingLinks?.length ? (
              <nav className="insight-article-en__supporting" aria-label="Related reading">
                {article.supportingLinks.map((link) => (
                  <Link
                    className="insight-article-en__supporting-link"
                    to={toRoute(link.href, lang)}
                    key={link.href}
                  >
                    <span>{text(link.label)}</span>
                    <Icon name="arrow" rtl={lang === "ar"} />
                  </Link>
                ))}
              </nav>
            ) : null}

            {lang === "en" ? (
              <div className="insight-article-en__related-paths">
                <GoldRule />
                <RelatedPath id={item.id} kind="insight" />
                {item.relatedCase && casesArePublic() ? (
                  <Go
                    href={`case.html?id=${item.relatedCase}`}
                    label={`${t("relatedCase")}: ${caseName(EM.CASES.find((entry: { id: string }) => entry.id === item.relatedCase), loc)}`}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
          <InsightReadingRail items={navItems} articleId={item.id} />
        </div>
      </div>

      <CtaBand
        tone="strong"
        kicker={copy("insights", "ctaEyebrow")}
        title={copy("insights", "ctaTitle")}
        text={lang === "ar" ? copy("insights", "ctaText") : undefined}
        href={`contact.html?source=insight:${item.id}`}
        label={copy("insights", "ctaLabel") || t("bookCta")}
      />

      {article.faq.length ? (
        <section className="section about-faq">
          <div className="shell">
            <p className="kicker">{lang === "ar" ? "FAQ" : "FAQs"}</p>
            <hr className="gold-rule" />
            <h2 className="about-faq__title">{lang === "ar" ? "أسئلة شائعة عن هذه الرؤية" : "Common questions about this insight"}</h2>
            <div className="about-faq__list">
              {article.faq.map((faqItem) => (
                <details key={faqItem.question} className="about-faq__item">
                  <summary className="about-faq__question">{text(faqItem.question)}</summary>
                  <p className="about-faq__answer">{text(faqItem.answer)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </article>
  );
}
