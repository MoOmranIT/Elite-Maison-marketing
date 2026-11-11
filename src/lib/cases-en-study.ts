import { EM } from "@/data/em.js";
import { EN_CASE_STUDY_IDS } from "@/data/cases-en-study.js";

type Localized = { en: string; ar?: string };

export type CaseLink = { label: string; href?: string };

export type CaseLinkGroup = { label: string; items: CaseLink[] };

export type EnCaseStudyRecord = {
  context: Localized;
  previewTitle: Localized;
  previewDescription: Localized;
  proofHighlight?: Localized;
  detailTitle: Localized;
  intro: Localized;
  challenge: Localized;
  strategy: Localized;
  execution: Localized;
  result: Localized;
  proof?: Localized;
  markets?: Localized;
  serviceItems?: { en: CaseLink[]; ar?: CaseLink[] };
  linkGroups?: { ar?: CaseLinkGroup[] };
  image?: {
    en: {
      src: string;
      srcSet: string;
      width: number;
      height: number;
      alt: string;
      mediaFrame: "square" | "portrait" | "landscape";
    };
  };
};

export function enCaseStudyIds(): string[] {
  return EN_CASE_STUDY_IDS;
}

export function isEnCaseStudyId(id: string): boolean {
  return EN_CASE_STUDY_IDS.includes(id);
}

export function getEnCaseStudy(id: string): EnCaseStudyRecord | undefined {
  const map = (EM.COPY as { casesEnStudy?: Record<string, EnCaseStudyRecord> }).casesEnStudy;
  return map?.[id];
}

type EnStudyTextKey =
  | "context"
  | "previewTitle"
  | "previewDescription"
  | "proofHighlight"
  | "detailTitle"
  | "intro"
  | "challenge"
  | "strategy"
  | "execution"
  | "result"
  | "proof"
  | "markets";

export function studyField(id: string, key: EnStudyTextKey, lang: "ar" | "en" = "en"): string {
  const study = getEnCaseStudy(id);
  const value = study?.[key];
  if (value && typeof value === "object" && ("en" in value || "ar" in value)) {
    const row = value as { en?: string; ar?: string };
    return (lang === "ar" ? row.ar : row.en) || "";
  }
  return "";
}

export function enStudyField(id: string, key: EnStudyTextKey): string {
  return studyField(id, key, "en");
}

export function studyLinkGroups(id: string, lang: "ar" | "en"): CaseLinkGroup[] {
  if (lang !== "ar") return [];
  return getEnCaseStudy(id)?.linkGroups?.ar ?? [];
}
