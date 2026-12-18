import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { CtaBand, PageHero } from "@/components/ui-kit";
import { LatinRuns } from "@/lib/latin-runs";
import { SectorsDefinition } from "@/components/folio/SectorsIntro";
import { SectorsNavigator } from "@/components/folio/SectorsNavigator";
import { CommercialRouteLinks } from "@/components/folio/CommercialRouteLinks";

export function SectorsPage() {
  const { t, copy, lang } = useI18n();
  const heroBody = [copy("sectors", "heroDesc1"), copy("sectors", "heroDesc2")].filter(Boolean);
  const heroActions = [
    copy("sectors", "heroPrimaryCta")
      ? {
          label: copy("sectors", "heroPrimaryCta"),
          href: "contact.html?source=page:sectors",
          variant: "primary" as const
        }
      : null,
    copy("sectors", "heroSecondaryCta")
      ? {
          label: copy("sectors", "heroSecondaryCta"),
          href: "#sectors",
          variant: "secondary" as const
        }
      : null
  ].filter((action): action is { label: string; href: string; variant: "primary" | "secondary" } => action !== null);
  const phoneHref = (EM.CONFIG.contact as { phoneHref: string }).phoneHref;
  const ctaLabel = copy("sectors", "ctaLabel") || t("bookCta");
  const faqEyebrow = copy("sectors", "faqEyebrow");
  const faqTitle = copy("sectors", "faqTitle");

  return (
    <>
      <PageHero
        variant="service"
        visual="sectorsArt"
        imageAlt={copy("sectors", "heroImageAlt")}
        iconName="sector"
        kicker={copy("sectors", "eyebrow")}
        title={copy("sectors", "title")}
        deck={copy("sectors", "heroDeck") || undefined}
        body={heroBody.length ? heroBody : undefined}
        actions={heroActions.length ? heroActions : undefined}
      />
      {copy("sectors", "meaningTitle") ? <SectorsDefinition /> : null}
      <section className="section section--veiled" id="sectors">
        <div className="shell">
          <SectorsNavigator />
        </div>
      </section>
      <CommercialRouteLinks kind="sectors" />
      <CtaBand
        tone="sand"
        kicker={copy("sectors", "ctaEyebrow")}
        title={copy("sectors", "ctaTitle")}
        text={copy("sectors", "ctaText") || undefined}
        href="contact.html?source=page:sectors"
        label={ctaLabel}
        secondary={lang === "ar" && copy("sectors", "ctaPhone") ? { href: phoneHref, label: copy("sectors", "ctaPhone") } : undefined}
      />
      {faqTitle ? (
        <section className="section about-faq">
          <div className="shell">
            {faqEyebrow ? <p className="kicker">{faqEyebrow}</p> : null}
            <hr className="gold-rule" />
            <h2 className="about-faq__title">{lang === "ar" ? <LatinRuns text={faqTitle} /> : faqTitle}</h2>
            <div className="about-faq__list">
              {(EM.SECTORS_FAQ as { id: string; question: { ar: string; en: string }; answer: { ar: string; en: string } }[]).map((item) => {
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
      ) : null}
    </>
  );
}
