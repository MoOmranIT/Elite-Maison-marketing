import { useMemo } from "react";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { CtaBand, PageHero } from "@/components/ui-kit";
import { LatinRuns } from "@/lib/latin-runs";
import { ExecutionDefinition, ExecutionServicesIntro } from "@/components/folio/ExecutionIntro";
import { ExecutionCasesLightbox, type ExecutionServiceItem } from "@/components/folio/ExecutionCasesLightbox";
import { ExecutionDeliveryFlip } from "@/components/folio/ExecutionDeliveryFlip";
import { useHashSelect } from "@/hooks/useHashSelect";
import { CommercialRouteLinks } from "@/components/folio/CommercialRouteLinks";

export function ExecutionPage() {
  const { t, copy, lang } = useI18n();
  const heroBody = [copy("execution", "heroDesc1"), copy("execution", "heroDesc2")].filter(Boolean);
  const heroActions = [
    copy("execution", "heroPrimaryCta")
      ? {
          label: copy("execution", "heroPrimaryCta"),
          href: "contact.html?source=page:execution",
          variant: "primary" as const
        }
      : null,
    copy("execution", "heroSecondaryCta")
      ? {
          label: copy("execution", "heroSecondaryCta"),
          href: lang === "ar" ? "#execution-services" : "#performance",
          variant: "secondary" as const
        }
      : null
  ].filter((action): action is { label: string; href: string; variant: "primary" | "secondary" } => action !== null);
  const list = EM.EXECUTION as ExecutionServiceItem[];
  const serviceIds = useMemo(() => list.map((item) => item.id), [list]);
  const [activeId, selectId] = useHashSelect(serviceIds, serviceIds[0]);
  const phoneHref = (EM.CONFIG.contact as { phoneHref: string }).phoneHref;
  const faqEyebrow = copy("execution", "faqEyebrow");
  const faqTitle = copy("execution", "faqTitle");
  const ctaLabel = copy("execution", "ctaLabel") || t("bookCta");

  return (
    <>
      <PageHero
        variant="service"
        visual="executionArt"
        imageAlt={copy("execution", "heroImageAlt")}
        iconName="execute"
        kicker={copy("execution", "eyebrow")}
        title={copy("execution", "title")}
        deck={copy("execution", "heroDeck") || undefined}
        body={heroBody.length ? heroBody : undefined}
        actions={heroActions.length ? heroActions : undefined}
      />
      {copy("execution", "definitionTitle") ? <ExecutionDefinition /> : null}
      {copy("execution", "servicesIntroTitle") ? <ExecutionServicesIntro /> : null}
      <ExecutionCasesLightbox
        items={list}
        activeId={activeId}
        onSelect={selectId}
        serviceIds={serviceIds}
        gridLead={copy("execution", "galleryGridLead")}
      />
      <ExecutionDeliveryFlip />
      <CommercialRouteLinks kind="execution" />
      <CtaBand
        tone="strong"
        kicker={copy("execution", "ctaEyebrow")}
        title={copy("execution", "ctaTitle")}
        text={copy("execution", "ctaText") || undefined}
        href="contact.html?source=page:execution"
        label={ctaLabel}
        secondary={lang === "ar" && copy("execution", "ctaPhone") ? { href: phoneHref, label: copy("execution", "ctaPhone") } : undefined}
      />
      {faqTitle ? (
        <section className="section about-faq">
          <div className="shell">
            {faqEyebrow ? <p className="kicker">{faqEyebrow}</p> : null}
            <hr className="gold-rule" />
            <h2 className="about-faq__title">{lang === "ar" ? <LatinRuns text={faqTitle} /> : faqTitle}</h2>
            <div className="about-faq__list">
              {(EM.EXECUTION_FAQ as { id: string; question: { ar: string; en: string }; answer: { ar: string; en: string } }[]).map((item) => {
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
