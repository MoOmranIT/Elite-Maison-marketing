import { useMemo } from "react";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { CtaBand, GoldRule, PageHero } from "@/components/ui-kit";
import { LatinRuns } from "@/lib/latin-runs";
import { ConsultingCasesLightbox, type ConsultServiceItem } from "@/components/folio/ConsultingCasesLightbox";
import { useHashSelect } from "@/hooks/useHashSelect";
import { CommercialRouteLinks } from "@/components/folio/CommercialRouteLinks";

const CONSULT_IDS = (EM.CONSULTING as { id: string }[]).map((item) => item.id);

export function ConsultingPage() {
  const { t, copy, lang } = useI18n();
  const list = EM.CONSULTING as ConsultServiceItem[];
  const ids = useMemo(() => CONSULT_IDS, []);
  const [activeId, selectId] = useHashSelect(ids, list[0].id);
  const heroDeck = lang === "ar" ? copy("consulting", "heroDeck") : undefined;
  const heroBody =
    lang === "ar"
      ? [copy("consulting", "heroDesc1"), copy("consulting", "heroDesc2")].filter(Boolean)
      : undefined;
  const heroActions =
    lang === "ar"
      ? [
          {
            label: copy("consulting", "heroPrimaryCta"),
            href: "contact.html?source=page:consulting",
            variant: "primary" as const
          },
          {
            label: copy("consulting", "heroSecondaryCta"),
            href: "#consulting-services",
            variant: "secondary" as const
          }
        ]
      : undefined;

  return (
    <>
      <PageHero
        variant="service"
        visual="route"
        iconName="consult"
        kicker={copy("consulting", "eyebrow")}
        title={copy("consulting", "title")}
        deck={heroDeck || undefined}
        lead={lang === "en" ? copy("consulting", "lead") : undefined}
        body={heroBody?.length ? heroBody : undefined}
        actions={heroActions}
      />
      <section className="section section--tight consulting-definition" aria-labelledby="consulting-definition-title">
        <div className="shell consulting-definition__grid">
          <div className="consulting-definition__primary">
            <div className="consulting-definition__lead">
              <h2 id="consulting-definition-title" className="consulting-definition__title">{copy("consulting", "answerLabel")}</h2>
              <GoldRule />
            </div>
            <p className="consulting-definition__text">{lang === "ar" ? <LatinRuns text={copy("consulting", "answer")} /> : copy("consulting", "answer")}</p>
          </div>
          <aside className="consulting-definition__audience" aria-labelledby="consulting-definition-audience">
            <h3 id="consulting-definition-audience" className="consulting-definition__audience-title">{copy("consulting", "audienceTitle")}</h3>
            <p className="consulting-definition__audience-text">{copy("consulting", "audienceText")}</p>
          </aside>
        </div>
      </section>
      <ConsultingCasesLightbox
        items={list}
        activeId={activeId}
        onSelect={selectId}
        serviceIds={ids}
        intro={{
          kicker: copy("consulting", "decisionEyebrow"),
          title: copy("consulting", "decisionTitle"),
          text: copy("consulting", "decisionText")
        }}
      />
      <CommercialRouteLinks kind="consulting" />
      <CtaBand
        tone="ink"
        kicker={copy("consulting", "ctaEyebrow")}
        title={copy("consulting", "ctaTitle")}
        text={copy("consulting", "ctaText")}
        href="contact.html?source=page:consulting"
        label={lang === "ar" ? copy("consulting", "ctaPrimary") : t("bookCta")}
        secondary={
          lang === "ar"
            ? { href: (EM.CONFIG.contact as { phoneHref: string }).phoneHref, label: copy("consulting", "ctaPhone") }
            : undefined
        }
      />
      <section className="section about-faq">
        <div className="shell">
          {copy("consulting", "faqEyebrow") ? <p className="kicker">{copy("consulting", "faqEyebrow")}</p> : null}
          <hr className="gold-rule" />
          <h2 className="about-faq__title">{lang === "ar" ? <LatinRuns text={copy("consulting", "faqTitle")} /> : copy("consulting", "faqTitle")}</h2>
          <div className="about-faq__list">
            {(EM.CONSULTING_FAQ as { id: string; question: { ar: string; en: string }; answer: { ar: string; en: string } }[]).map((item) => {
              const question = lang === "ar" ? item.question.ar : item.question.en;
              const answer = lang === "ar" ? item.answer.ar : item.answer.en;
              if (!question || !answer) return null;
              return (
                <details key={item.id} className="about-faq__item">
                  <summary className="about-faq__question">{lang === "ar" ? <LatinRuns text={question} /> : question}</summary>
                  <p className="about-faq__answer">{lang === "ar" ? <LatinRuns text={answer} /> : answer}</p>
                </details>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
