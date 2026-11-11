import { Link } from "react-router-dom";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { Frame, PageHero } from "@/components/ui-kit";
import { Icon } from "@/components/Icon";
import { LatinRuns } from "@/lib/latin-runs";
import { toRoute } from "@/lib/routes";

function AboutText({ text }: { text: string }) {
  const { lang } = useI18n();
  if (lang !== "ar") return <>{text}</>;
  return <LatinRuns text={text} />;
}

export function AboutPage() {
  const { loc, copy, lang } = useI18n();
  const fourTexts = (EM.COPY.about as { fourTexts?: Record<string, { ar: string; en: string }> }).fourTexts ?? {};
  const heroDeck = copy("about", "heroDeck") || undefined;
  const heroBody = [copy("about", "heroDesc1"), copy("about", "heroDesc2")].filter(Boolean);
  const pillarsIntro = copy("about", "pillarsIntro");
  const engageIntro = copy("about", "engageIntro");
  const closeBook = copy("about", "ctaCloseBook");

  return (
    <>
      <PageHero
        iconName="about"
        visual="image"
        imageAlt={copy("about", "heroImageAlt")}
        kicker={copy("about", "eyebrow")}
        title={copy("about", "title")}
        titleRtl={
          lang === "ar"
            ? {
                pre: copy("about", "titlePre"),
                brand: copy("about", "titleBrand"),
                line2: copy("about", "title")
              }
            : undefined
        }
        deck={heroDeck}
        body={heroBody.length ? heroBody : undefined}
      />
      <section className="section about-who">
        <div className="shell">
          <p className="kicker">{copy("about", "whoEyebrow")}</p>
          <hr className="gold-rule" />
          <div className="head">
            <h2><AboutText text={copy("about", "whoTitle")} /></h2>
            <p className="intro"><AboutText text={copy("about", "whoText")} /></p>
          </div>
          <div className="stack">
            {EM.ABOUT.map((block: { title: { ar: string; en: string }; text: { ar: string; en: string } }, i: number) => (
              <article className="frame" key={i}>
                <span className="icon-well"><Icon name={["about", "consult", "insight"][i] || "about"} /></span>
                <div className="frame__body">
                  <h3 className="frame__title"><AboutText text={loc(block.title)} /></h3>
                  <p><AboutText text={loc(block.text)} /></p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="section section--plum about-pillars">
        <div className="shell">
          <p className="kicker kicker-row" dir="ltr">
            <span className="icon-well icon-well--sm"><Icon name="about" /></span>
            Four I's. One Vision.
          </p>
          <hr className="gold-rule" />
          <h2><AboutText text={copy("about", "pillarsTitle")} /></h2>
          {pillarsIntro ? <p className="about-pillars__intro"><AboutText text={pillarsIntro} /></p> : null}
          <div className="method" style={{ marginTop: "2rem" }}>
            {EM.PILLARS.map((item: { id: string; ar: string; en: string; text: { ar: string; en: string } }) => (
              <article key={item.id}>
                <p className="kicker" dir="ltr">{item.en}</p>
                <hr className="gold-rule" />
                <p><AboutText text={fourTexts[item.id] ? loc(fourTexts[item.id]) : loc(item.text)} /></p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="section section--tight about-engage">
        <div className="shell">
          <p className="kicker">{copy("about", "engageEyebrow")}</p>
          <hr className="gold-rule" />
          <h2><AboutText text={copy("about", "engageTitle")} /></h2>
          {engageIntro ? <p className="about-engage__intro"><AboutText text={engageIntro} /></p> : null}
          <div className="stack about-engage__cards">
            {EM.ENGAGE.map((item: { id?: string; kicker?: string | { ar: string; en: string }; title: { ar: string; en: string }; text: { ar: string; en: string } }, i: number) => (
              <Frame
                key={i}
                href={`/contact?source=engagement:${item.id}`}
                iconName={item.id === "systems" ? "execute" : item.id === "end-to-end" ? "execute" : item.id === "growth" ? "revenue" : "consult"}
                kicker={item.kicker ? (typeof item.kicker === "object" ? loc(item.kicker) : item.kicker) : undefined}
                title={loc(item.title)}
                text={loc(item.text)}
              />
            ))}
          </div>
        </div>
      </section>
      <section className="section section--ink about-close">
        <div className="shell">
          <div className="about-close__frame">
            <hr className="gold-rule about-close__rule" />
            <div className="about-close__copy">
              <h2 className="about-close__title"><AboutText text={copy("about", "ctaCloseTitle")} /></h2>
              <p className="about-close__text"><AboutText text={copy("about", "ctaCloseText")} /></p>
            </div>
            <div className="about-close__action">
              <div className="about-close__actions">
                <Link className="btn btn--gold about-close__btn" to={toRoute("/consulting", lang)}>
                  {copy("about", "ctaCloseLabel")} <Icon name="arrow" rtl={lang === "ar"} />
                </Link>
                {closeBook ? (
                  <Link className="btn btn--ghost about-close__btn" to={toRoute("/contact", lang)}>
                    {closeBook} <Icon name="arrow" rtl={lang === "ar"} />
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="section about-faq">
        <div className="shell">
          {copy("about", "faqEyebrow") ? <p className="kicker">{copy("about", "faqEyebrow")}</p> : null}
          <hr className="gold-rule" />
          <h2 className="about-faq__title"><AboutText text={copy("about", "faqTitle")} /></h2>
          <div className="about-faq__list">
            {EM.ABOUT_FAQ.map((item: { id: string; question: { ar: string; en: string }; answer: { ar: string; en: string } }) => (
              <details key={item.id} className="about-faq__item">
                <summary className="about-faq__question"><AboutText text={loc(item.question)} /></summary>
                <p className="about-faq__answer"><AboutText text={loc(item.answer)} /></p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
