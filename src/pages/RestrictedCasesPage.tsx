import { useI18n } from "@/context/language";

export function CasesPage() {
  const { t } = useI18n();
  return (
    <section className="section shell">
      <h1>{t("proof")}</h1>
      <p>{t("casePublicationPending")}</p>
    </section>
  );
}

export function CaseDetailPage() {
  const { t } = useI18n();
  return (
    <section className="section shell">
      <h1>{t("notFound")}</h1>
    </section>
  );
}
