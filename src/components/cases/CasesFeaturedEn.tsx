import { useI18n } from "@/context/language";
import { Go } from "@/components/ui-kit";
import { featuredCase } from "@/lib/em";
import { LatinRuns } from "@/lib/latin-runs";
import { LePatchouliCaseArt, lePatchouliImageSizes } from "@/components/cases/LePatchouliCaseArt";

export function CasesFeaturedEn() {
  const { t, copy, lang } = useI18n();
  const featured = featuredCase();
  const text = (value: string) => (lang === "ar" ? <LatinRuns text={value} /> : value);

  return (
    <div className="case-feature-en case-feature-en--preview">
      <div className="case-feature-en__lead">
        <p className="case-feature-en__eyebrow">{text(copy("casesFeatured", "eyebrow"))}</p>
        <h2 className="case-feature-en__title">{text(copy("casesFeatured", "title"))}</h2>
        <p className="case-feature-en__preview">{text(copy("casesFeatured", "preview"))}</p>
      </div>
      <LePatchouliCaseArt
        className="case-feature-en__visual le-patchouli-art"
        sizes={lePatchouliImageSizes("preview")}
        loading="eager"
        fetchPriority="high"
      />
      <div className="case-feature-en__actions">
        <Go href={`case.html?id=${featured.id}`} label={t("viewCase")} />
      </div>
    </div>
  );
}
