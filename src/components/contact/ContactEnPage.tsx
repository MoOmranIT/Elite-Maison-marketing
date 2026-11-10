import { Link } from "react-router-dom";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { Icon } from "@/components/Icon";
import { ContactInquiryForm } from "@/components/contact/ContactInquiryForm";
import { toRoute } from "@/lib/routes";
import { CONTACT_EN } from "@/data/contact-en.js";
import { CONTACT_AR } from "@/data/contact-ar.js";
import { LatinRuns } from "@/lib/latin-runs";

function CopyText({ text, lang }: { text: string; lang: "ar" | "en" }) {
  return lang === "ar" ? <LatinRuns text={text} /> : text;
}

export function ContactEnPage() {
  const { t, lang } = useI18n();
  const COPY = lang === "ar" ? CONTACT_AR : CONTACT_EN;
  const c = EM.CONFIG.contact as { email: string; phone: string; phoneHref: string; whatsappHref: string };
  const method = EM.METHOD as { ar: { title: string }; en: { title: string } }[];
  const text = (value: string) => <CopyText text={value} lang={lang} />;

  return (
    <div className="contact-en">
      <section className="contact-en__desk contact-en__open" aria-labelledby="contact-en-title">
        <div className="contact-en__frame contact-en__open-grid">
          <div className="contact-en__intro">
            <p className="kicker">{text(COPY.hero.eyebrow)}</p>
            <hr className="gold-rule" />
            <h1 id="contact-en-title" className="contact-en__title">{text(COPY.hero.title)}</h1>
            <p className="contact-en__copy">{text(COPY.hero.intro)}</p>
          </div>
          <aside className="contact-en__panel" aria-labelledby="contact-direct-title">
            <h2 id="contact-direct-title">{text(COPY.direct.title)}</h2>
            <p>{text(COPY.direct.text)}</p>
            <ul className="contact-en__channels">
              <li>
                <a href={`mailto:${c.email}`}>
                  <span className="contact-en__channel-label">{t("emailChannelLabel")}</span>
                  <span className="contact-en__channel-value" dir="ltr">
                    <Icon name="mail" rtl={false} />
                    {c.email}
                  </span>
                </a>
              </li>
              <li>
                <a href={c.phoneHref}>
                  <span className="contact-en__channel-label">{t("phoneChannelLabel")}</span>
                  <span className="contact-en__channel-value" dir="ltr">
                    <Icon name="phone" rtl={false} />
                    {c.phone}
                  </span>
                </a>
              </li>
              <li>
                <a href={c.whatsappHref} target="_blank" rel="noopener noreferrer">
                  <span className="contact-en__channel-label">{t("whatsappChannelLabel")}</span>
                  <span className="contact-en__channel-value" dir="ltr">
                    <Icon name="whatsapp" rtl={false} />
                    {c.phone}
                  </span>
                </a>
              </li>
            </ul>
          </aside>
        </div>
      </section>

      <section className="contact-en__desk contact-en__pair" aria-labelledby="contact-process-title">
        <div className="contact-en__frame contact-en__pair-grid">
          <div className="contact-en__process">
            <h2 id="contact-process-title">{text(COPY.process.title)}</h2>
            <p className="contact-en__copy">{text(COPY.process.text)}</p>
            <p className="contact-en__process-lead">{text(COPY.process.lead)}</p>
            <ol className="contact-en__steps">
              {COPY.process.steps.map((step) => (
                <li key={step.id}>
                  <span className="contact-en__step-num">{step.num}</span>
                  <div>
                    <h3>{text(step.title)}</h3>
                    <p>{text(step.text)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <aside className="contact-en__diagnostic" aria-labelledby="contact-diagnostic-title">
            <h2 id="contact-diagnostic-title">{text(COPY.diagnostic.title)}</h2>
            <p>{text(COPY.diagnostic.text1)}</p>
            <p className="contact-en__diagnostic-note">{text(COPY.diagnostic.text2)}</p>
            <div className="contact-en__method" aria-label={lang === "ar" ? "خطوات تشخيص النمو" : "Growth diagnostic process"}>
              {method.map((step, index) => (
                <span key={step.en.title} className="contact-en__method-step">
                  {index > 0 ? <span className="contact-en__method-arrow" aria-hidden="true">{lang === "ar" ? "←" : "→"}</span> : null}
                  <span>{text(lang === "ar" ? step.ar.title : step.en.title)}</span>
                </span>
              ))}
            </div>
          </aside>
        </div>
      </section>

      <section className="contact-en__desk contact-en__directory" aria-labelledby="contact-audience-title">
        <div className="contact-en__frame">
          <h2 id="contact-audience-title">{text(COPY.audience.title)}</h2>
          <p className="contact-en__copy">{text(COPY.audience.text)}</p>
          <ul className="contact-en__industries">
            {COPY.audience.industries.map((label) => (
              <li key={label}>{text(label)}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="contact-en__desk contact-en__convert" aria-labelledby="contact-checklist-title">
        <div className="contact-en__frame contact-en__convert-grid">
          <div className="contact-en__guide">
            <h2 id="contact-checklist-title">{text(COPY.checklist.title)}</h2>
            <p className="contact-en__copy">{text(COPY.checklist.text)}</p>
            <ul className="contact-en__checklist-list">
              {COPY.checklist.items.map((item) => (
                <li key={item}>{text(item)}</li>
              ))}
            </ul>
          </div>
          <ContactInquiryForm
            sectionId="contact-form"
            className="contact-en__form"
            labels={{
              formTitle: COPY.form.title,
              submitLabel: COPY.form.submit,
              sendingLabel: t("sending"),
              successText: COPY.form.success,
              errorTitle: lang === "ar" ? EM.COPY.contact.errorTitle.ar : EM.COPY.contact.errorTitle.en,
              errorText: lang === "ar" ? EM.COPY.contact.errorText.ar : EM.COPY.contact.errorText.en,
              privacyNote: COPY.form.privacy,
              inquiryLegend: COPY.form.title
            }}
          />
        </div>
      </section>

      <section className="contact-en__faq" aria-labelledby="contact-faq-title">
        <div className="contact-en__faq-frame">
          <p className="kicker">{text(COPY.faq.eyebrow)}</p>
          <hr className="gold-rule" />
          <h2 id="contact-faq-title" className="about-faq__title">{text(COPY.faq.title)}</h2>
          <div className="about-faq__list">
            {COPY.faq.items.map((item) => (
              <details key={item.id} className="about-faq__item">
                <summary className="about-faq__question">{text(item.question)}</summary>
                <p className="about-faq__answer">{text(item.answer)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="contact-en__close" aria-labelledby="contact-close-title">
        <div className="contact-en__frame contact-en__close-grid">
          <div>
            <p className="kicker">{text(COPY.cta.eyebrow)}</p>
            <hr className="gold-rule" />
            <h2 id="contact-close-title">{text(COPY.cta.title)}</h2>
            <p>{text(COPY.cta.text)}</p>
          </div>
          <Link className="btn btn--gold" to={toRoute("/contact#contact-form", lang)}>
            {text(COPY.cta.button)} <Icon name="arrow" rtl={lang === "ar"} />
          </Link>
        </div>
      </section>
    </div>
  );
}
