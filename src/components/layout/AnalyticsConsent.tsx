import { useEffect, useState } from "react";
import { useI18n } from "@/context/language";
import {
  analyticsConsent,
  hasConfiguredAnalytics,
  setAnalyticsConsent
} from "@/lib/analytics";

export function AnalyticsConsent() {
  const { t } = useI18n();
  const [choice, setChoice] = useState<"granted" | "denied" | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setChoice(analyticsConsent());
    setHydrated(true);
  }, []);

  if (!hydrated || !hasConfiguredAnalytics()) return null;

  function choose(granted: boolean) {
    setAnalyticsConsent(granted);
    setChoice(granted ? "granted" : "denied");
    setEditing(false);
    if (granted) window.dispatchEvent(new Event("em-analytics-consent-change"));
  }

  if (choice && !editing) {
    return (
      <button
        className="analytics-consent__manage"
        type="button"
        onClick={() => setEditing(true)}
      >
        {t("analyticsPrivacyChoices")}
      </button>
    );
  }

  return (
    <aside className="analytics-consent" aria-labelledby="analytics-consent-title" aria-describedby="analytics-consent-copy">
      <div className="analytics-consent__copy">
        <h2 id="analytics-consent-title">{t("analyticsConsentTitle")}</h2>
        <p id="analytics-consent-copy">{t("analyticsConsentCopy")}</p>
      </div>
      <div className="analytics-consent__actions">
        <button className="btn btn--gold" type="button" onClick={() => choose(true)}>
          {t("analyticsAllow")}
        </button>
        <button className="btn analytics-consent__reject" type="button" onClick={() => choose(false)}>
          {t("analyticsReject")}
        </button>
      </div>
    </aside>
  );
}
