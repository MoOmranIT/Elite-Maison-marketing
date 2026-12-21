import { Fragment, useCallback } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/context/language";
import { Dots } from "@/components/ui-kit";
import { Icon } from "@/components/Icon";
import { LatinRuns } from "@/lib/latin-runs";
import { toRoute } from "@/lib/routes";
import { EM } from "@/data/em.js";
import { CommercialRouteLinks } from "@/components/folio/CommercialRouteLinks";
import {
  ClosingSection,
  DeliveryPath,
  FourIsSection,
  HomeFaq,
  ImpactLedger,
  SectorsSection,
  TwoPaths
} from "@/components/home/sections";

const HOME_CRED_STRIP_EN =
  (EM.COPY.home as { credStripEn?: string[] }).credStripEn ?? [];
const HOME_CRED_STRIP_AR =
  (EM.COPY.home as { credStripAr?: string[] }).credStripAr ?? [];

export function HomePage() {
  const { t, copy, lang } = useI18n();

  const openDock = useCallback(() => {
    window.dispatchEvent(new Event("open-contact-dock"));
  }, []);

  const showProof = useCallback(() => {
    const target = document.getElementById("proof");
    if (!target) return;
    const header = document.querySelector(".topbar")?.getBoundingClientRect().height ?? 0;
    const top = target.getBoundingClientRect().top + window.scrollY - header - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
  }, []);

  return (
    <>
      <header className="hero folio-hero">
        <div className="shell folio-hero__grid">
          <div className="folio-hero__copy">
            <p className="kicker" data-hero="kicker"><bdi dir="ltr">{copy("home", "eyebrow")}</bdi></p>
            <p className="kicker kicker--hero-position" data-hero="position">
              {copy("home", "heroPositioning")}
            </p>
            <Dots />
            <h1 className="hero__title hero__title--commercial" data-hero="title">
              {copy("home", "commercialTitle")}
            </h1>
            <p className="hero__title hero__tagline">
              <span className="hero__ink hero__ink--primary">{copy("home", "title")}</span>
              {" "}
              <span className="hero__ink hero__ink--secondary">{copy("home", "accent")}</span>
              {" "}
              <span className="hero__ink hero__ink--outcome">{copy("home", "outcome")}</span>
            </p>
            <span className="hero__rule" aria-hidden="true" />
            <p className="lead" data-hero="lead">{lang === "ar" ? <LatinRuns text={copy("home", "lead")} /> : copy("home", "lead")}</p>
            {copy("home", "heroStatement") ? (
              <p className="lead" data-hero="statement">{lang === "ar" ? <LatinRuns text={copy("home", "heroStatement")} /> : copy("home", "heroStatement")}</p>
            ) : null}
            <div className="hero-actions" data-hero="actions">
              <Link className="btn btn--gold" to={toRoute("/contact", lang)}>
                {copy("home", "heroPrimaryCta")} <Icon name="arrow" rtl={lang === "ar"} />
              </Link>
              {lang === "en" ? (
                <button type="button" className="go" onClick={openDock}>
                  <span className="icon-well icon-well--sm"><Icon name="mail" /></span>
                  <span>{t("heroInquiry")}</span>
                  <Icon name="arrow" />
                </button>
              ) : (
                <button type="button" className="go" onClick={showProof}>
                  <span className="icon-well icon-well--sm"><Icon name="mail" rtl /></span>
                  <span>{copy("home", "heroSecondaryCta")}</span>
                  <Icon name="arrow" rtl />
                </button>
              )}
            </div>
          </div>
          <figure className="loggia loggia--four-is">
            <picture>
              <source srcSet="/assets/images/hero-growth.webp" type="image/webp" />
              <img
                className="loggia__img"
                src="/assets/images/hero-growth.webp"
                width={1536}
                height={1024}
                fetchPriority="high"
                decoding="async"
                alt={copy("home", "photoAlt")}
              />
            </picture>
            <span className="loggia__veil loggia__veil--soft" aria-hidden="true" />
          </figure>
        </div>
      </header>

      <div className="shell">
        <div className="cred-strip" aria-label={t("proofBar")}>
          {(lang === "en" ? HOME_CRED_STRIP_EN : HOME_CRED_STRIP_AR).map((label, index) => (
            <Fragment key={label}>
              {index > 0 ? <span className="cred-strip__rule" aria-hidden="true" /> : null}
              <span className="cred-strip__item">
                <span>{lang === "ar" ? <LatinRuns text={label} /> : label}</span>
              </span>
            </Fragment>
          ))}
        </div>
      </div>
      <ImpactLedger />
      <FourIsSection />
      <DeliveryPath />
      <TwoPaths />
      <SectorsSection />
      <CommercialRouteLinks kind="regions" />
      <HomeFaq />
      <ClosingSection />
    </>
  );
}
