import { useParams } from "react-router-dom";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { CtaBand, Crumbs, Go, GoldRule, PageHero, SectionIntro } from "@/components/ui-kit";
import { Icon } from "@/components/Icon";
import { RelatedPath } from "@/components/folio/RelatedPath";
import { CasesFeaturedEn } from "@/components/cases/CasesFeaturedEn";
import { PatchouliCaseDetailEn } from "@/components/cases/PatchouliCaseDetailEn";
import { EnCaseStudyDetail } from "@/components/cases/EnCaseStudyDetail";
import { CasesFurtherEn } from "@/components/cases/CasesFurtherEn";
import { isEnCaseStudyId } from "@/lib/cases-en-study";
import { LatinRuns } from "@/lib/latin-runs";
import { caseName, casesArePublic, featuredCase } from "@/lib/em";

type CaseItem = {
  id: string;
  sector: string | null;
  related: string[];
  publicName: { ar: string; en: string };
  anonymousName: { ar: string; en: string };
  challenge: { ar: string; en: string };
  strategy: { ar: string; en: string };
  execution: { ar: string; en: string };
  result: { ar: string; en: string };
  proof: { ar: string; en: string };
  metric?: { value: string; unit: { ar: string; en: string }; context?: { ar: string; en: string } };
  beats?: { value: string; label: { ar: string; en: string } }[];
  markets?: { ar: string; en: string }[];
};

function sectorTitle(id: string | null, loc: (v: { ar: string; en: string }) => string) {
  if (!id) return "";
  const sector = EM.SECTORS.find((s: { id: string }) => s.id === id);
  return sector ? loc(sector.title) : "";
}

export function CasesPage() {
  const { t, copy, lang } = useI18n();
  const featured = featuredCase() as CaseItem;
  const rest = (EM.CASES as CaseItem[]).filter((item) => item.id !== featured.id);
  const heroBody = [copy("cases", "heroDesc1"), copy("cases", "heroDesc2")].filter(Boolean);
  const heroActions = [
    copy("cases", "heroPrimaryCta")
      ? { label: copy("cases", "heroPrimaryCta"), href: "#case-studies", variant: "primary" as const }
      : null,
    copy("cases", "heroSecondaryCta")
      ? { label: copy("cases", "heroSecondaryCta"), href: "contact.html?source=page:cases", variant: "secondary" as const }
      : null
  ].filter((action): action is { label: string; href: string; variant: "primary" | "secondary" } => action !== null);
  const phoneHref = (EM.CONFIG.contact as { phoneHref: string }).phoneHref;
  const faqTitle = copy("cases", "faqTitle");
  const faqEyebrow = copy("cases", "faqEyebrow");

  return (
    <>
      <PageHero
        variant="proof"
        visual={copy("cases", "heroImageAlt") ? "proofArt" : "proof"}
        imageAlt={copy("cases", "heroImageAlt") || undefined}
        iconName="proof"
        kicker={copy("cases", "eyebrow")}
        title={copy("cases", "title")}
        deck={copy("cases", "heroDeck") || undefined}
        body={heroBody.length ? heroBody : undefined}
        actions={heroActions.length ? heroActions : undefined}
      />

      <section className="section section--ink case-feature" id="case-studies">
        <div className="shell">
          {casesArePublic() ? <CasesFeaturedEn /> : <p>{t("casePublicationPending")}</p>}
        </div>
      </section>

      {casesArePublic() ? (
        <section className="section section--veiled cases-further">
          <div className="shell">
            <SectionIntro kicker={copy("cases", "otherLabel")} title={copy("cases", "otherLabel")} />
          </div>
          <CasesFurtherEn items={rest} />
        </section>
      ) : null}

      <CtaBand
        tone="ink"
        kicker={copy("cases", "ctaEyebrow")}
        title={copy("cases", "ctaTitle")}
        text={copy("cases", "ctaText") || undefined}
        href="contact.html?source=page:cases"
        label={copy("cases", "ctaLabel") || t("bookCta")}
        secondary={lang === "ar" && copy("cases", "ctaPhone") ? { href: phoneHref, label: copy("cases", "ctaPhone") } : undefined}
      />

      {casesArePublic() && faqTitle ? (
        <section className="section about-faq">
          <div className="shell">
            {faqEyebrow ? <p className="kicker">{faqEyebrow}</p> : null}
            <hr className="gold-rule" />
            <h2 className="about-faq__title">{lang === "ar" ? <LatinRuns text={faqTitle} /> : faqTitle}</h2>
            <div className="about-faq__list">
              {(EM.CASES_FAQ as { id: string; question: { ar: string; en: string }; answer: { ar: string; en: string } }[]).map(
                (item) => {
                  const question = lang === "ar" ? item.question.ar : item.question.en;
                  const answer = lang === "ar" ? item.answer.ar : item.answer.en;
                  if (!question || !answer) return null;
                  return (
                    <details key={item.id} className="about-faq__item">
                      <summary className="about-faq__question">{lang === "ar" ? <LatinRuns text={question} /> : question}</summary>
                      <p className="about-faq__answer">{lang === "ar" ? <LatinRuns text={answer} /> : answer}</p>
                    </details>
                  );
                }
              )}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}

export function CaseDetailPage() {
  const { id } = useParams();
  const { t, loc, lang } = useI18n();
  const list = EM.CASES as CaseItem[];
  const item = list.find((c) => c.id === id);
  if (!item || !casesArePublic()) {
    return (
      <div className="not-found shell">
        <h1>{t("notFound")}</h1>
        <Go href="/" label={t("backHome")} iconName="home" />
      </div>
    );
  }
  const sequence = (EM.CASE_SEQUENCE as string[])
    .map((caseId) => list.find((entry) => entry.id === caseId))
    .filter(Boolean) as CaseItem[];
  const currentIndex = Math.max(0, sequence.findIndex((entry) => entry.id === item.id));
  const prev = sequence[currentIndex - 1];
  const next = sequence[currentIndex + 1];
  const sector = sectorTitle(item.sector, loc);

  if (item.id === "patchouli") {
    return <PatchouliCaseDetailEn item={item} prev={prev} next={next} />;
  }

  if (isEnCaseStudyId(item.id)) {
    return <EnCaseStudyDetail item={item} prev={prev} next={next} />;
  }

  return (
    <>
      <Crumbs items={[
        { href: "/", label: t("homeCrumb"), icon: "home" },
        { href: "/cases", label: loc({ ar: "الدليل", en: "Proof" }), icon: "proof" },
        { label: caseName(item, loc) }
      ]} />

      <header className="hero hero-proof hero--proof case-hero">
        <div className="shell case-hero__grid">
          <div className="hero-seq">
            <p className="kicker kicker-row">
              <span className="icon-well icon-well--sm"><Icon name="proof" rtl={lang === "ar"} /></span>
              {sector || t("proof")}
            </p>
            <GoldRule />
            <h1 className="hero__title"><span className="hero__ink">{caseName(item, loc)}</span></h1>
            <p className="lead">{loc(item.challenge)}</p>
          </div>
          <p className="case-hero__proof" data-reveal="rise">
            <span className="kicker">{t("proof")}</span>
            {loc(item.proof)}
          </p>
        </div>
      </header>

      <section className="section section--ink">
        <div className="shell story-col">
          <article data-reveal="clip">
            <h2 className="kicker kicker-row">
              <span className="icon-well icon-well--sm"><Icon name="consult" rtl={lang === "ar"} /></span>
              {t("strategy")}
            </h2>
            <GoldRule />
            <p className="story-col__lead">{loc(item.strategy)}</p>
          </article>
        </div>
      </section>

      <section className="section section--plate">
        <div className="shell story-col">
          <article data-reveal="rise">
            <h2 className="kicker kicker-row">
              <span className="icon-well icon-well--sm"><Icon name="execute" rtl={lang === "ar"} /></span>
              {t("execution")}
            </h2>
            <GoldRule />
            <p>{loc(item.execution)}</p>
            {item.markets ? (
              <ul className="market-set" aria-label={t("marketsEntered")}>
                {item.markets.map((market) => (
                  <li key={market.en}>{loc(market)}</li>
                ))}
              </ul>
            ) : null}
          </article>
        </div>
      </section>

      <section className="section section--plum">
        <div className="shell story-col">
          <article data-reveal="rise">
            <h2 className="kicker">{t("result")}</h2>
            <GoldRule />
            <p className="result-statement">{loc(item.result)}</p>
            {casesArePublic() && item.beats ? (
              <ol className="result-beats">
                {item.beats.map((beat) => (
                  <li key={beat.value}>
                    <strong>{beat.value}</strong>
                    <span>{loc(beat.label)}</span>
                  </li>
                ))}
              </ol>
            ) : null}
          </article>
        </div>
      </section>

      <section className="section">
        <div className="shell story-col">
          <article className="proof-block" data-reveal="clip">
            <h2 className="kicker kicker-row">
              <span className="icon-well icon-well--sm"><Icon name="proof" rtl={lang === "ar"} /></span>
              {item.id === "ai-brains" ? t("awardProof") : t("proof")}
            </h2>
            <GoldRule />
            <p>{loc(item.proof)}</p>
          </article>
          <RelatedPath id={item.id} kind="case" />
          <nav className="case-pager" aria-label={t("caseIndex")}>
            {prev ? <Go href={`case.html?id=${prev.id}`} label={`${t("prevCase")}: ${caseName(prev, loc)}`} /> : <span />}
            {next ? <Go href={`case.html?id=${next.id}`} label={`${t("nextCase")}: ${caseName(next, loc)}`} /> : <span />}
          </nav>
        </div>
      </section>

      <CtaBand
        tone="strong"
        kicker={t("similarChallenge")}
        title={t("startConversation")}
        href={`contact.html?source=case:${item.id}`}
        label={t("bookCta")}
      />
    </>
  );
}
