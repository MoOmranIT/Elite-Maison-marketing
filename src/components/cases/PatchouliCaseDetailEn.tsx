import { useEffect } from "react";
import { Link } from "react-router-dom";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { CtaBand, Crumbs, Go } from "@/components/ui-kit";
import { RelatedPath } from "@/components/folio/RelatedPath";
import { caseName } from "@/lib/em";
import { LatinRuns } from "@/lib/latin-runs";
import { toRoute } from "@/lib/routes";
import { LePatchouliCaseArt, lePatchouliImageSizes } from "@/components/cases/LePatchouliCaseArt";

type CaseItem = {
  id: string;
  sector: string | null;
  publicName: { ar: string; en: string };
  anonymousName: { ar: string; en: string };
};

type RowKey = "challenge" | "strategy" | "execution" | "result";

const LEDGER: { key: RowKey; num: string }[] = [
  { key: "challenge", num: "01" },
  { key: "strategy", num: "02" },
  { key: "execution", num: "03" },
  { key: "result", num: "04" },
];

type ServiceLink = { label: string; href?: string };
type LinkGroup = { label: string; items: ServiceLink[] };

type Props = {
  item: CaseItem;
  prev?: CaseItem;
  next?: CaseItem;
};

function CopyLine({ text, lang }: { text: string; lang: "ar" | "en" }) {
  return lang === "ar" ? <LatinRuns text={text} /> : text;
}

export function PatchouliCaseDetailEn({ item, prev, next }: Props) {
  const { t, copy, loc, lang } = useI18n();
  const featured = EM.COPY.casesFeatured as {
    serviceItems?: { en?: ServiceLink[]; ar?: ServiceLink[] };
    linkGroups?: { ar?: LinkGroup[] };
  };
  const serviceItems = (lang === "ar" ? featured.serviceItems?.ar : featured.serviceItems?.en) ?? [];
  const linkGroups = lang === "ar" ? featured.linkGroups?.ar ?? [] : [];
  const proof = lang === "ar" ? copy("casesFeatured", "proof") : "";
  const phoneHref = (EM.CONFIG.contact as { phoneHref: string }).phoneHref;

  useEffect(() => {
    document.body.classList.add("page-patchouli-en");
    return () => document.body.classList.remove("page-patchouli-en");
  }, []);

  return (
    <>
      <Crumbs
        items={[
          { href: "/", label: t("homeCrumb"), icon: "home" },
          { href: "/cases", label: loc({ ar: "الدليل", en: "Proof" }), icon: "proof" },
          { label: caseName(item, loc) },
        ]}
      />

      <article className="patchouli-case-en">
        <header className="patchouli-case-en__masthead">
          <div className="shell patchouli-case-en__masthead__grid">
            <div className="patchouli-case-en__masthead__copy">
              <p className="patchouli-case-en__context">
                <CopyLine text={copy("casesFeatured", "context")} lang={lang} />
              </p>
              <h1 className="patchouli-case-en__title">
                <CopyLine text={copy("casesFeatured", "detailTitle") || copy("casesFeatured", "title")} lang={lang} />
              </h1>
              <p className="patchouli-case-en__intro">
                <CopyLine text={copy("casesFeatured", "intro")} lang={lang} />
              </p>
            </div>
            <div className="patchouli-case-en__visual-frame">
              <LePatchouliCaseArt
                className="patchouli-case-en__visual le-patchouli-art"
                sizes={lePatchouliImageSizes("detail")}
                loading="eager"
                fetchPriority="high"
              />
            </div>
          </div>
        </header>

        <section className="patchouli-case-en__evidence" aria-labelledby="patchouli-evidence-heading">
          <div className="shell patchouli-case-en__evidence__inner">
            <h2 id="patchouli-evidence-heading" className="sr-only">
              Case evidence
            </h2>
            <table className="patchouli-case-en__ledger">
              <caption className="sr-only">
                {copy("casesFeatured", "title")} — case evidence
              </caption>
              <tbody>
                {[...LEDGER, proof ? { key: "proof" as const, num: "05" } : null]
                  .filter((row): row is { key: RowKey | "proof"; num: string } => row !== null)
                  .map(({ key, num }) => (
                  <tr
                    key={key}
                    className={key === "result" ? "patchouli-case-en__ledger__row--result" : undefined}
                  >
                    <th scope="row">
                      <span className="patchouli-case-en__ledger__num">{num}</span>
                      <span className="patchouli-case-en__ledger__label">
                        {key === "proof" ? copy("casesFeatured", "proofLabel") : copy("casesFeatured", `${key}Label`)}
                      </span>
                    </th>
                    <td>
                      <CopyLine text={copy("casesFeatured", key)} lang={lang} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="patchouli-case-en__closing">
          <div className="shell patchouli-case-en__closing__inner">
            {lang === "en" ? (
              <div className="patchouli-case-en__services">
                <p className="patchouli-case-en__services__label">{copy("casesFeatured", "servicesLabel")}</p>
                <p className="patchouli-case-en__services__list">
                  {serviceItems.map((entry, i) => (
                    <span key={entry.label}>
                      {entry.href ? (
                        <Link className="patchouli-case-en__service-link" to={toRoute(entry.href, lang)}>
                          {entry.label}
                        </Link>
                      ) : (
                        entry.label
                      )}
                      {i < serviceItems.length - 1 ? (
                        <span className="patchouli-case-en__services__sep" aria-hidden="true"> · </span>
                      ) : null}
                    </span>
                  ))}
                </p>
              </div>
            ) : (
              linkGroups.map((group) => (
                <div className="patchouli-case-en__services" key={group.label}>
                  <p className="patchouli-case-en__services__label">
                    <CopyLine text={group.label} lang={lang} />
                  </p>
                  <p className="patchouli-case-en__services__list">
                    {group.items.map((entry, i) => (
                      <span key={entry.label}>
                        {entry.href ? (
                          <Link className="patchouli-case-en__service-link" to={toRoute(entry.href, lang)}>
                            <CopyLine text={entry.label} lang={lang} />
                          </Link>
                        ) : (
                          <CopyLine text={entry.label} lang={lang} />
                        )}
                        {i < group.items.length - 1 ? (
                          <span className="patchouli-case-en__services__sep" aria-hidden="true"> · </span>
                        ) : null}
                      </span>
                    ))}
                  </p>
                </div>
              ))
            )}

            <div className="patchouli-case-en__utilities">
              <RelatedPath id={item.id} kind="case" />
              <nav className="case-pager patchouli-case-en__pager" aria-label={t("caseIndex")}>
                {prev ? <Go href={`case.html?id=${prev.id}`} label={`${t("prevCase")}: ${caseName(prev, loc)}`} /> : <span />}
                {next ? <Go href={`case.html?id=${next.id}`} label={`${t("nextCase")}: ${caseName(next, loc)}`} /> : <span />}
              </nav>
            </div>
          </div>
        </footer>
      </article>

      <CtaBand
        tone="strong"
        kicker={lang === "ar" ? copy("cases", "ctaEyebrow") : t("similarChallenge")}
        title={lang === "ar" ? copy("cases", "ctaTitle") : t("startConversation")}
        text={lang === "ar" ? copy("cases", "ctaText") : undefined}
        href={`contact.html?source=case:${item.id}`}
        label={lang === "ar" ? copy("cases", "ctaLabel") || t("bookCta") : t("bookCta")}
        secondary={lang === "ar" && copy("cases", "ctaPhone") ? { href: phoneHref, label: copy("cases", "ctaPhone") } : undefined}
      />
    </>
  );
}
