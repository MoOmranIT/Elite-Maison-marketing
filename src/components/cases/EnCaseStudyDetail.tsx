import { useEffect } from "react";
import { Link } from "react-router-dom";
import { EM } from "@/data/em.js";
import { useI18n } from "@/context/language";
import { CtaBand, Crumbs, Go } from "@/components/ui-kit";
import { RelatedPath } from "@/components/folio/RelatedPath";
import { caseName } from "@/lib/em";
import { EnCaseStudyArt } from "@/components/cases/EnCaseStudyArt";
import { getEnCaseStudy, studyField, studyLinkGroups, type CaseLink } from "@/lib/cases-en-study";
import { LatinRuns } from "@/lib/latin-runs";
import { toRoute } from "@/lib/routes";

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

type Props = {
  item: CaseItem;
  prev?: CaseItem;
  next?: CaseItem;
};

function CopyLine({ text, lang }: { text: string; lang: "ar" | "en" }) {
  return lang === "ar" ? <LatinRuns text={text} /> : text;
}

function ServiceLine({ items, lang }: { items: CaseLink[]; lang: "ar" | "en" }) {
  return (
    <p className="patchouli-case-en__services__list">
      {items.map((entry, i) => (
        <span key={entry.label}>
          {entry.href ? (
            <Link className="patchouli-case-en__service-link" to={toRoute(entry.href, lang)}>
              <CopyLine text={entry.label} lang={lang} />
            </Link>
          ) : (
            <CopyLine text={entry.label} lang={lang} />
          )}
          {i < items.length - 1 ? (
            <span className="patchouli-case-en__services__sep" aria-hidden="true"> · </span>
          ) : null}
        </span>
      ))}
    </p>
  );
}

export function EnCaseStudyDetail({ item, prev, next }: Props) {
  const { t, copy, loc, lang } = useI18n();
  const study = getEnCaseStudy(item.id);
  const serviceItems = study?.serviceItems?.en ?? [];
  const linkGroups = studyLinkGroups(item.id, lang);
  const image = study?.image?.en;
  const hasImage = Boolean(image?.src);
  const proof = studyField(item.id, "proof", lang);
  const markets = studyField(item.id, "markets", lang);
  const phoneHref = (EM.CONFIG.contact as { phoneHref: string }).phoneHref;

  useEffect(() => {
    document.body.classList.add("page-en-case-study");
    return () => document.body.classList.remove("page-en-case-study");
  }, []);

  if (!study) {
    return null;
  }

  const id = item.id;

  return (
    <>
      <Crumbs
        items={[
          { href: "/", label: t("homeCrumb"), icon: "home" },
          { href: "/cases", label: loc({ ar: "الدليل", en: "Proof" }), icon: "proof" },
          { label: caseName(item, loc) },
        ]}
      />

      <article className="patchouli-case-en case-study-en">
        <header className="patchouli-case-en__masthead">
          <div
            className={`shell patchouli-case-en__masthead__grid${
              hasImage ? "" : " patchouli-case-en__masthead__grid--solo"
            }`}
          >
            <div className="patchouli-case-en__masthead__copy">
              <p className="patchouli-case-en__context">
                <CopyLine text={studyField(id, "context", lang)} lang={lang} />
              </p>
              <h1 className="patchouli-case-en__title">
                <CopyLine text={studyField(id, "detailTitle", lang)} lang={lang} />
              </h1>
              <p className="patchouli-case-en__intro">
                <CopyLine text={studyField(id, "intro", lang)} lang={lang} />
              </p>
            </div>
            {hasImage && image ? (
              <div
                className={`patchouli-case-en__visual-frame case-study-en__visual-frame case-study-en__visual-frame--${image.mediaFrame}`}
              >
                <EnCaseStudyArt
                  image={image}
                  variant="detail"
                  className="en-case-study-art case-study-en__art"
                />
              </div>
            ) : null}
          </div>
        </header>

        <section className="patchouli-case-en__evidence" aria-labelledby={`${id}-evidence-heading`}>
          <div className="shell patchouli-case-en__evidence__inner">
            <h2 id={`${id}-evidence-heading`} className="sr-only">Case evidence</h2>
            <table className="patchouli-case-en__ledger">
              <caption className="sr-only">{studyField(id, "detailTitle", lang)} — case evidence</caption>
              <tbody>
                {[
                  ...LEDGER,
                  proof ? { key: "proof" as const, num: "05" } : null,
                  markets ? { key: "markets" as const, num: "06" } : null
                ]
                  .filter((row): row is { key: RowKey | "proof" | "markets"; num: string } => row !== null)
                  .map(({ key, num }) => (
                  <tr
                    key={key}
                    className={key === "result" ? "patchouli-case-en__ledger__row--result" : undefined}
                  >
                    <th scope="row">
                      <span className="patchouli-case-en__ledger__num">{num}</span>
                      <span className="patchouli-case-en__ledger__label">
                        {key === "proof"
                          ? copy("casesFeatured", "proofLabel")
                          : key === "markets"
                            ? copy("casesFeatured", "marketsLabel")
                            : copy("casesFeatured", `${key}Label`)}
                      </span>
                    </th>
                    <td>
                      <CopyLine text={studyField(id, key, lang)} lang={lang} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="patchouli-case-en__closing">
          <div className="shell patchouli-case-en__closing__inner">
            {lang === "en" && serviceItems.length > 0 ? (
              <div className="patchouli-case-en__services">
                <p className="patchouli-case-en__services__label">{copy("casesFeatured", "servicesLabel")}</p>
                <ServiceLine items={serviceItems} lang={lang} />
              </div>
            ) : null}
            {linkGroups.map((group) => (
              <div className="patchouli-case-en__services" key={group.label}>
                <p className="patchouli-case-en__services__label">
                  <CopyLine text={group.label} lang={lang} />
                </p>
                <ServiceLine items={group.items} lang={lang} />
              </div>
            ))}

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
