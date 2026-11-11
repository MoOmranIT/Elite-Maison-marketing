import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { toRoute } from "@/lib/routes";
import { Dots, Icon } from "@/components/Icon";
import { LatinRuns, RtlBrandLead } from "@/lib/latin-runs";
import { LogoChamber } from "@/components/LogoChamber";
import { AtlasVisual, ProofVisual, QuietVisual, RouteVisual, SystemVisual } from "@/components/folio/HeroVisual";

export function hrefIcon(href: string) {
  const path = href.toLowerCase();
  if (path.includes("contact") || path.startsWith("mailto:") || path.startsWith("tel:")) return "contact";
  if (path.includes("consulting") || path.startsWith("/consult")) return "consult";
  if (path.includes("execut")) return "execute";
  if (path.includes("case")) return "proof";
  if (path.includes("insight")) return "insight";
  if (path.includes("sector")) return "sector";
  if (path.includes("about")) return "about";
  if (path === "/" || path.includes("index")) return "home";
  return "contact";
}

const ABOUT_HERO_REVEAL_SQUARE = "/assets/images/about-hero-reveal.webp";
const ABOUT_HERO_REVEAL_WIDE = "/assets/images/about-hero-reveal-wide.webp";

const EXECUTION_HERO_BASE = "/assets/images/execution/execution-hero";
const EXECUTION_HERO_SRCSET = [
  `${EXECUTION_HERO_BASE}-384.webp 384w`,
  `${EXECUTION_HERO_BASE}-512.webp 512w`,
  `${EXECUTION_HERO_BASE}-768.webp 768w`,
  `${EXECUTION_HERO_BASE}-1024.webp 1024w`,
  `${EXECUTION_HERO_BASE}-1280.webp 1280w`,
  `${EXECUTION_HERO_BASE}-1448.webp 1448w`
].join(", ");

const SECTORS_HERO_BASE = "/assets/images/sectors/sectors-hero";
const SECTORS_HERO_SRCSET = [
  `${SECTORS_HERO_BASE}-384.webp 384w`,
  `${SECTORS_HERO_BASE}-512.webp 512w`,
  `${SECTORS_HERO_BASE}-768.webp 768w`,
  `${SECTORS_HERO_BASE}-1024.webp 1024w`,
  `${SECTORS_HERO_BASE}-1280.webp 1280w`,
  `${SECTORS_HERO_BASE}-1448.webp 1448w`
].join(", ");

const PROOF_HERO_BASE = "/assets/images/proof/proof-hero";
const PROOF_HERO_SRCSET = [
  `${PROOF_HERO_BASE}-384.webp 384w`,
  `${PROOF_HERO_BASE}-512.webp 512w`,
  `${PROOF_HERO_BASE}-768.webp 768w`,
  `${PROOF_HERO_BASE}-1024.webp 1024w`,
  `${PROOF_HERO_BASE}-1280.webp 1280w`,
  `${PROOF_HERO_BASE}-1448.webp 1448w`
].join(", ");

const INSIGHTS_HERO_BASE = "/assets/images/insights/insights-hero";
const INSIGHTS_HERO_SRCSET = [
  `${INSIGHTS_HERO_BASE}-384.webp 384w`,
  `${INSIGHTS_HERO_BASE}-512.webp 512w`,
  `${INSIGHTS_HERO_BASE}-768.webp 768w`,
  `${INSIGHTS_HERO_BASE}-1024.webp 1024w`
].join(", ");

const HERO_ART_SIZES = "(max-width: 820px) min(100vw - 2.5rem, 80rem), min(40vw, 36rem)";
/** EN Insights hero slot: stacked shell below 820px; ~46% of the 1.08/0.92 grid above it. */
const INSIGHTS_HERO_SIZES =
  "(max-width: 700px) min(21.25rem, calc(100vw - 1.5rem)), (max-width: 820px) min(34rem, calc(100vw - 2.5rem - 5.5rem)), min(36rem, calc((min(100vw - 2.5rem, 80rem) - 3.25rem) * 0.46))";

/** Execution EN hero — 4:3 responsive WebP (width descriptors; no height:100% on img). */
function ExecutionHeroArt({ alt }: { alt: string }) {
  return (
    <figure className="execution-hero-art">
      <picture>
        <source type="image/webp" srcSet={EXECUTION_HERO_SRCSET} sizes={HERO_ART_SIZES} />
        <img
          className="execution-hero-art__img"
          src={`${EXECUTION_HERO_BASE}-1448.webp`}
          srcSet={EXECUTION_HERO_SRCSET}
          sizes={HERO_ART_SIZES}
          width={1448}
          height={1086}
          alt={alt}
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      </picture>
    </figure>
  );
}

/** Proof EN hero — 4:3 responsive WebP (same sizing guards as Execution hero). */
function ProofHeroArt({ alt }: { alt: string }) {
  return (
    <figure className="proof-hero-art">
      <picture>
        <source type="image/webp" srcSet={PROOF_HERO_SRCSET} sizes={HERO_ART_SIZES} />
        <img
          className="proof-hero-art__img"
          src={`${PROOF_HERO_BASE}-1448.webp`}
          srcSet={PROOF_HERO_SRCSET}
          sizes={HERO_ART_SIZES}
          width={1448}
          height={1086}
          alt={alt}
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      </picture>
    </figure>
  );
}

/** EN Insights index hero — source 1024×768 (4:3). No upscaled files above the source. */
function InsightsHeroArt({ alt }: { alt: string }) {
  return (
    <figure className="insights-hero-art">
      <picture>
        <source type="image/webp" srcSet={INSIGHTS_HERO_SRCSET} sizes={INSIGHTS_HERO_SIZES} />
        <img
          className="insights-hero-art__img"
          src={`${INSIGHTS_HERO_BASE}-1024.webp`}
          srcSet={INSIGHTS_HERO_SRCSET}
          sizes={INSIGHTS_HERO_SIZES}
          width={1024}
          height={768}
          alt={alt}
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      </picture>
    </figure>
  );
}

/** Sectors EN hero — 4:3 responsive WebP (same sizing guards as Execution hero). */
function SectorsHeroArt({ alt }: { alt: string }) {
  return (
    <figure className="sectors-hero-art">
      <picture>
        <source type="image/webp" srcSet={SECTORS_HERO_SRCSET} sizes={HERO_ART_SIZES} />
        <img
          className="sectors-hero-art__img"
          src={`${SECTORS_HERO_BASE}-1448.webp`}
          srcSet={SECTORS_HERO_SRCSET}
          sizes={HERO_ART_SIZES}
          width={1448}
          height={1086}
          alt={alt}
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      </picture>
    </figure>
  );
}

/** About page hero — responsive art direction (820px matches PageHero stack). */
function AboutHeroRevealImage({ alt }: { alt: string }) {
  return (
    <figure className="about-hero-visual">
      <picture>
        <source
          media="(max-width: 820px)"
          srcSet={ABOUT_HERO_REVEAL_WIDE}
          type="image/webp"
        />
        <img
          className="about-hero-visual__img"
          src={ABOUT_HERO_REVEAL_SQUARE}
          width={1200}
          height={1200}
          alt={alt}
          fetchPriority="high"
          decoding="async"
        />
      </picture>
    </figure>
  );
}

const HERO_VARIANT: Record<string, string> = {
  quiet: "editorial",
  system: "service",
  story: "proof",
  hush: "conversion",
  editorial: "editorial",
  service: "service",
  proof: "proof",
  conversion: "conversion",
  home: "home"
};

export function GoldRule({ long = false }: { long?: boolean }) {
  return <hr className={`gold-rule${long ? " gold-rule--long" : ""}`} />;
}

export function Frame({
  href,
  iconName,
  title,
  text,
  kicker,
  level = 3
}: {
  href?: string;
  iconName: string;
  title: string;
  text?: string;
  kicker?: string;
  level?: 2 | 3;
}) {
  const { lang } = useI18n();
  const Heading = level === 2 ? "h2" : "h3";
  const inner = (
    <>
      <span className="icon-well"><Icon name={iconName} rtl={lang === "ar"} /></span>
      <div className="frame__body">
        {kicker ? <small className="kicker">{kicker}</small> : null}
        <Heading className="frame__title">{title}</Heading>
        {text ? <p>{text}</p> : null}
      </div>
      {href ? <Icon name="arrow" className="icon icon-go" rtl={lang === "ar"} /> : <span className="icon-go" aria-hidden="true" />}
    </>
  );
  if (href) return <Link className="frame" to={toRoute(href, lang)}>{inner}</Link>;
  return <div className="frame">{inner}</div>;
}

export function DoorLink({
  to,
  iconName,
  children,
  end,
  variant = "nav"
}: {
  to: string;
  iconName: string;
  children: ReactNode;
  end?: boolean;
  variant?: "nav" | "drawer" | "footer" | "crumb";
}) {
  const { lang } = useI18n();
  const hideIcon = variant === "footer" || variant === "drawer";
  const home = to === "/" || to === "index.html";
  return (
    <NavLink
      to={toRoute(to, lang)}
      end={end ?? home}
      className={`door door--${variant}`}
      aria-label={typeof children === "string" ? children : undefined}
    >
      {hideIcon ? null : (
        <span className="icon-well icon-well--sm">
          <Icon name={iconName} rtl={lang === "ar"} />
        </span>
      )}
      <span>{children}</span>
    </NavLink>
  );
}

export function Go({ href, label, iconName }: { href: string; label: string; iconName?: string }) {
  const { lang } = useI18n();
  if (!label || !label.trim()) return null;
  return (
    <Link className="go" to={toRoute(href, lang)}>
      {iconName ? (
        <span className="icon-well icon-well--sm"><Icon name={iconName} rtl={lang === "ar"} /></span>
      ) : null}
      <span>{lang === "ar" ? <LatinRuns text={label} /> : label}</span>
      <Icon name="arrow" rtl={lang === "ar"} />
    </Link>
  );
}

export function SectionIntro({
  kicker,
  title,
  text,
  wide = false
}: {
  kicker?: string;
  title: string;
  text?: string;
  wide?: boolean;
}) {
  const { lang } = useI18n();
  const showKicker = kicker && kicker.trim() && kicker.trim() !== title.trim() ? kicker : null;
  const copyText = (value: string) => (lang === "ar" ? <LatinRuns text={value} /> : value);
  return (
    <header className={`head${wide ? " head--wide" : ""}`} data-reveal="clip">
      {showKicker ? <p className="kicker">{copyText(showKicker)}</p> : null}
      <GoldRule />
      <h2>{copyText(title)}</h2>
      {text ? <p className="intro">{copyText(text)}</p> : null}
    </header>
  );
}

/** English-only direct contact prompt beneath page closing CTAs. */
export function CtaDirectContact({ className }: { className?: string }) {
  const { lang } = useI18n();
  if (lang !== "en") return null;

  const contact = EM.CONFIG.contact as { email: string; phone: string; phoneHref?: string };
  const phoneHref = contact.phoneHref || `tel:${contact.phone.replace(/\s/g, "")}`;

  return (
    <div className={className ? `cta-direct ${className}` : "cta-direct"}>
      <p className="cta-direct__label">Prefer to talk?</p>
      <p className="cta-direct__line">
        Call{" "}
        <a href={phoneHref} dir="ltr">{contact.phone}</a>
        {" or email "}
        <a href={`mailto:${contact.email}`} dir="ltr">{contact.email}</a>
      </p>
    </div>
  );
}

export function CtaBand({
  title,
  href,
  label,
  kicker,
  tone,
  text,
  secondary
}: {
  title: string;
  href: string;
  label: string;
  kicker?: string;
  tone?: "strong" | "sand" | "ink";
  text?: string;
  secondary?: { href: string; label: string };
}) {
  const { lang } = useI18n();
  const cls = tone === "strong"
    ? "section section--plum"
    : tone === "ink"
      ? "section section--ink"
      : "section section--sand";
  const labelNode = (value: string) => {
    if (lang !== "ar") return value;
    const phone = value.match(/^(.*?)(\+\d[\d\s]+)$/);
    if (!phone) return <LatinRuns text={value} />;
    return (
      <>
        {phone[1]}
        <bdi dir="ltr">{phone[2].trim()}</bdi>
      </>
    );
  };
  const secondaryLink = secondary ? (
    /^(mailto:|tel:|https?:)/.test(secondary.href) ? (
      <a className="btn btn--ghost" href={secondary.href}>
        {labelNode(secondary.label)}
      </a>
    ) : (
      <Link className="btn btn--ghost" to={toRoute(secondary.href, lang)}>
        {labelNode(secondary.label)} <Icon name="arrow" rtl={lang === "ar"} />
      </Link>
    )
  ) : null;
  return (
    <section className={cls}>
      <div className="shell cta-band cta-band--folio">
        <div className="head">
          {kicker ? <p className="kicker">{labelNode(kicker)}</p> : null}
          <GoldRule />
          <h2>{labelNode(title)}</h2>
          {text ? <p className="close-text">{labelNode(text)}</p> : null}
        </div>
        <div className="cta-band__actions">
          <Link className="btn btn--gold" to={toRoute(href, lang)}>
            {labelNode(label)} <Icon name="arrow" rtl={lang === "ar"} />
          </Link>
          {secondaryLink}
          <CtaDirectContact />
        </div>
      </div>
    </section>
  );
}

export type PageHeroAction = {
  label: string;
  href: string;
  variant?: "primary" | "secondary";
};

export type PageHeroTitleRtl = {
  pre: string;
  brand: string;
  line2: string;
};

export function PageHero({
  kicker,
  title,
  titleRtl,
  lead,
  deck,
  body,
  actions,
  variant = "quiet",
  iconName,
  visual,
  imageAlt
}: {
  kicker: string;
  title: string;
  /** Arabic two-line H1: «pre Brand:» then line2 — avoids BiDi reordering in one string. */
  titleRtl?: PageHeroTitleRtl;
  lead?: string;
  /** Optional line between H1 and lead/body — subordinate to title, above body copy. */
  deck?: string;
  /** Optional supporting paragraphs below deck/lead (e.g. About EN hero). */
  body?: string[];
  /** Optional hero CTAs (e.g. Execution EN hero). */
  actions?: PageHeroAction[];
  variant?: "quiet" | "system" | "story" | "hush" | "editorial" | "service" | "proof" | "conversion";
  iconName?: string;
  visual?: "none" | "chamber" | "route" | "system" | "atlas" | "proof" | "quiet" | "image" | "executionArt" | "sectorsArt" | "proofArt" | "insightsArt";
  /** Alt text when `visual="image"` (About), `visual="executionArt"` (Execution EN), `visual="sectorsArt"` (Sectors EN), `visual="proofArt"` (Proof EN), or `visual="insightsArt"` (Insights EN). */
  imageAlt?: string;
}) {
  const { lang } = useI18n();
  const resolved = HERO_VARIANT[variant] || "editorial";
  const media = visual ?? (resolved === "proof" ? "chamber" : resolved === "service" ? "none" : "none");
  const figure = media === "route" ? <RouteVisual />
    : media === "system" ? <SystemVisual />
    : media === "atlas" ? <AtlasVisual />
    : media === "proof" ? <ProofVisual />
    : media === "quiet" ? <QuietVisual />
    : media === "chamber" ? <LogoChamber compact />
    : media === "image" && imageAlt ? <AboutHeroRevealImage alt={imageAlt} />
    : media === "executionArt" && imageAlt ? <ExecutionHeroArt alt={imageAlt} />
    : media === "sectorsArt" && imageAlt ? <SectorsHeroArt alt={imageAlt} />
    : media === "proofArt" && imageAlt ? <ProofHeroArt alt={imageAlt} />
    : media === "insightsArt" && imageAlt ? <InsightsHeroArt alt={imageAlt} />
    : null;
  const richCopy = Boolean(deck || (body && body.length));
  const useRtlTitle = lang === "ar" && titleRtl;
  return (
    <header
      className={`hero hero-${variant} hero-${resolved}${richCopy ? " hero--rich-copy" : ""}${media !== "none" && media !== "chamber" ? ` hero--${media}` : ""}`}
    >
      <div className={`shell hero__grid${figure ? "" : " hero__grid--solo"}`}>
        <div className="hero-seq" dir={lang === "ar" ? "rtl" : undefined}>
          <p className="kicker kicker-row">
            {iconName ? (
              <span className="icon-well icon-well--sm"><Icon name={iconName} rtl={lang === "ar"} /></span>
            ) : null}
            {lang === "ar" ? <LatinRuns text={kicker} /> : kicker}
          </p>
          <GoldRule />
          <h1
            className={`hero__title${useRtlTitle ? " hero__title--rtl-split" : ""}`}
            dir={lang === "ar" ? "rtl" : undefined}
            lang={useRtlTitle ? "ar" : undefined}
            aria-label={useRtlTitle ? `${titleRtl.pre} ${titleRtl.brand} ${titleRtl.line2}` : undefined}
          >
            {useRtlTitle ? (
              <>
                <span className="hero__title-line hero__title-line--lead hero__ink">
                  <RtlBrandLead pre={titleRtl.pre} brand={titleRtl.brand} />
                </span>
                <span className="hero__title-line hero__ink">{titleRtl.line2}</span>
              </>
            ) : (
              <span className="hero__ink">{lang === "ar" ? <LatinRuns text={title} /> : title}</span>
            )}
          </h1>
          {deck ? <p className="hero__deck">{lang === "ar" ? <LatinRuns text={deck} /> : deck}</p> : null}
          {lead ? <p className="lead">{lang === "ar" ? <LatinRuns text={lead} /> : lead}</p> : null}
          {body?.map((paragraph, index) => (
            <p className="hero__desc" key={index}>{lang === "ar" ? <LatinRuns text={paragraph} /> : paragraph}</p>
          ))}
          {actions?.length ? (
            <div className="hero-actions">
              {actions.map((action) =>
                action.variant === "secondary" ? (
                  <Go key={`${action.href}-${action.label}`} href={action.href} label={action.label} />
                ) : (
                  <Link
                    key={`${action.href}-${action.label}`}
                    className="btn btn--gold"
                    to={toRoute(action.href, lang)}
                  >
                    {action.label} <Icon name="arrow" rtl={lang === "ar"} />
                  </Link>
                )
              )}
            </div>
          ) : null}
        </div>
        {figure ? <div className="hero-media">{figure}</div> : null}
      </div>
    </header>
  );
}

export function Crumbs({
  items
}: {
  items: { href?: string; label: string; icon?: string }[];
}) {
  const { lang, t } = useI18n();
  return (
    <nav className="crumb" aria-label={t("breadcrumb")}>
      <div className="shell">
        {items.map((item, i) => (
          <span className="crumb__item" key={`${item.label}-${i}`}>
            {i > 0 ? <span className="crumb__sep" aria-hidden="true">/</span> : null}
            {item.href ? (
              <Link className="crumb__link" to={toRoute(item.href, lang)}>
                {item.icon ? <Icon name={item.icon} rtl={lang === "ar"} /> : null}
                {item.label}
              </Link>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
          </span>
        ))}
      </div>
    </nav>
  );
}

export function GeoAnswer({ label, text }: { label: string; text: string }) {
  if (!text) return null;
  return (
    <section className="section section--tight geo-answer">
      <div className="shell story-col">
        <article className="exec-answer" data-reveal="clip">
          {label ? <h2 className="kicker">{label}</h2> : null}
          <GoldRule />
          <p className="exec-answer__text">{text}</p>
        </article>
      </div>
    </section>
  );
}

export { Dots };
