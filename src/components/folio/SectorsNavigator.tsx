import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Link, useLocation, useNavigate } from "react-router-dom";

import { EM } from "@/data/em.js";

import { useI18n } from "@/context/language";

import { Icon } from "@/components/Icon";

import { GoldRule } from "@/components/ui-kit";

import { useCompact } from "@/hooks/useHashSelect";

import { LatinRuns } from "@/lib/latin-runs";
import { toRoute } from "@/lib/routes";
import { casesArePublic } from "@/lib/em";
import { PUBLIC_BRAND_NAME } from "@/lib/brand";

const SECTOR_IDS = (EM.SECTORS as { id: string }[]).map((item) => item.id);

const LOGO_MARK = "/assets/images/logo-mark.png";

type SectorItem = {
  id: string;
  title: { ar: string; en: string };
};

type NavigatorMeta = {
  navigatorQuestion: string;
};

type RelatedLink = { text: string; href: string };

type SectorDetail = {
  title: string;
  detailQuestion: string;
  lead: string;
  context: string;
  focusLabel: string;
  focus: string;
  journeyLabel: string;
  journey: string;
  proofLabel?: string;
  proofBrand?: string;
  proof?: string;
  relatedServicesLabel: string;
  relatedServices: RelatedLink[];
  relatedInsightLabel?: string;
  relatedInsight?: RelatedLink;
};

function safeHash(hash: string) {
  const raw = hash.replace(/^#/, "");
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function navigatorMeta(id: string, lang: "ar" | "en"): NavigatorMeta {
  const map = (lang === "ar" ? EM.SECTORS_AR_NAVIGATOR : EM.SECTORS_EN_NAVIGATOR) as Record<string, NavigatorMeta>;
  return map[id] ?? { navigatorQuestion: "" };
}

function sectorDetail(id: string, lang: "ar" | "en"): SectorDetail | null {
  const map = (lang === "ar" ? EM.SECTORS_AR_DETAIL : EM.SECTORS_EN_DETAIL) as Record<string, SectorDetail>;
  return map[id] ?? null;
}

function Mixed({ text, lang }: { text: string; lang: "ar" | "en" }) {
  if (lang !== "ar") return text;
  const parts = text.split(/(\([^)]*[A-Za-z][^)]*\))/g);
  return parts.map((part, index) => {
    if (part.startsWith("(") && /[A-Za-z]/.test(part)) {
      return (
        <bdi key={index} dir="ltr">
          {part}
        </bdi>
      );
    }
    return <LatinRuns key={index} text={part} />;
  });
}

function sectorById(list: SectorItem[], id: string | null) {
  if (!id) return null;
  return list.find((item) => item.id === id) ?? null;
}

function SectorDetailBody({
  sectorId,
  index,
  lang
}: {
  sectorId: string;
  index: number;
  lang: "ar" | "en";
}) {
  const detail = sectorDetail(sectorId, lang);
  if (!detail) return null;

  return (
    <div className="sectors-navigator__detail-inner" key={sectorId}>
      <p className="sectors-navigator__detail-num">{String(index + 1).padStart(2, "0")}</p>

      <h2 className="sectors-navigator__detail-title" id="sectors-navigator-detail-title">
        <Mixed text={detail.title} lang={lang} />
      </h2>

      <h3 className="sectors-navigator__detail-question">
        <Mixed text={detail.detailQuestion} lang={lang} />
      </h3>

      <GoldRule long />

      <p className="sectors-navigator__lead">
        <Mixed text={detail.lead} lang={lang} />
      </p>

      <p className="sectors-navigator__context">
        <Mixed text={detail.context} lang={lang} />
      </p>

      <div className="sectors-navigator__facts">
        <div className="sectors-navigator__fact">
          <p className="sectors-navigator__fact-label">{detail.focusLabel}</p>
          <p className="sectors-navigator__fact-body">
            <Mixed text={detail.focus} lang={lang} />
          </p>
        </div>
        <div className="sectors-navigator__fact">
          <p className="sectors-navigator__fact-label">{detail.journeyLabel}</p>
          <p className="sectors-navigator__fact-body">
            <Mixed text={detail.journey} lang={lang} />
          </p>
        </div>
      </div>

      {detail.proof && casesArePublic() ? (
        <div className="sectors-navigator__proof">
          <p className="sectors-navigator__proof-label">{detail.proofLabel}</p>
          <p className="sectors-navigator__proof-body">
            {detail.proofBrand ? (
              <bdi dir="ltr">{detail.proofBrand}:</bdi>
            ) : null}{" "}
            <Mixed text={detail.proof} lang={lang} />
          </p>
        </div>
      ) : null}

      <div className="sectors-navigator__related">
        <p className="sectors-navigator__related-label">{detail.relatedServicesLabel}</p>
        <ul className="sectors-navigator__related-list">
          {detail.relatedServices.map((item) => (
            <li key={item.href}>
              <Link className="sectors-navigator__related-link" to={toRoute(item.href, lang)}>
                <span>
                  <Mixed text={item.text} lang={lang} />
                </span>
                <Icon name="arrow" className="sectors-navigator__related-link-icon" rtl={lang === "ar"} />
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {detail.relatedInsight ? (
        <div className="sectors-navigator__insight">
          <p className="sectors-navigator__insight-label">{detail.relatedInsightLabel}</p>
          <Link className="sectors-navigator__insight-link" to={toRoute(detail.relatedInsight.href, lang)}>
            <span>
              <Mixed text={detail.relatedInsight.text} lang={lang} />
            </span>
            <Icon name="arrow" className="sectors-navigator__insight-link-icon" rtl={lang === "ar"} />
          </Link>
        </div>
      ) : null}
    </div>
  );
}

/** Interactive sector index + detail stage. */
export function SectorsNavigator() {
  const { t, loc, lang, copy } = useI18n();

  const list = EM.SECTORS as SectorItem[];

  const ids = useMemo(() => SECTOR_IDS, []);

  const location = useLocation();

  const navigate = useNavigate();

  const compact = useCompact("(max-width: 768px)");

  const stageRef = useRef<HTMLElement>(null);

  const [committedId, setCommittedId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;

    const hash = safeHash(window.location.hash);

    return ids.includes(hash) ? hash : null;
  });

  const [previewId, setPreviewId] = useState<string | null>(null);

  const [canHoverPreview, setCanHoverPreview] = useState(false);

  useEffect(() => {
    const hash = safeHash(location.hash);

    setCommittedId(ids.includes(hash) ? hash : null);
  }, [location.hash, ids]);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");

    const sync = () => setCanHoverPreview(mq.matches);

    sync();

    mq.addEventListener("change", sync);

    return () => mq.removeEventListener("change", sync);
  }, []);

  const displayId = previewId ?? committedId;

  const displayItem = sectorById(list, displayId);

  const displayIndex = displayItem ? list.findIndex((item) => item.id === displayItem.id) : -1;

  const isIdle = displayId === null;

  useEffect(() => {
    if (!displayId) return;

    const root = stageRef.current;

    root?.classList.add("is-visible");

    root?.querySelectorAll(".gold-rule").forEach((node) => node.classList.add("is-draw"));
  }, [displayId]);

  const commit = useCallback(
    (id: string) => {
      setPreviewId(null);

      setCommittedId(id);

      navigate(
        {
          pathname: location.pathname,
          search: location.search,
          hash: `#${id}`
        },
        { replace: true }
      );
    },
    [location.pathname, location.search, navigate]
  );

  function handleCommit(id: string) {
    commit(id);

    if (compact) {
      requestAnimationFrame(() => {
        stageRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  function handleRowPointerEnter(id: string) {
    if (!canHoverPreview) return;
    setPreviewId(id);
  }

  function handleRowFocus(id: string) {
    setPreviewId(id);
  }

  function clearPreview() {
    setPreviewId(null);
  }

  function handleNavPointerLeave() {
    if (canHoverPreview) clearPreview();
  }

  function handleNavFocusOut(event: React.FocusEvent<HTMLElement>) {
    const next = event.relatedTarget;

    if (next instanceof Node && event.currentTarget.contains(next)) return;

    clearPreview();
  }

  return (
    <div className="sectors-navigator">
      <nav
        className="sectors-navigator__index"
        aria-label={t("sectorNav")}
        onMouseLeave={handleNavPointerLeave}
        onBlurCapture={handleNavFocusOut}
      >
        <ul className="sectors-navigator__list">
          {list.map((item, index) => {
            const isCommitted = item.id === committedId;

            const isPreview = item.id === previewId && item.id !== committedId;

            const rowQuestion = navigatorMeta(item.id, lang).navigatorQuestion;

            return (
              <li key={item.id} className="sectors-navigator__item">
                <button
                  type="button"
                  className={[
                    "sectors-navigator__row",
                    isCommitted ? " is-active" : "",
                    isPreview ? " is-preview" : ""
                  ].join("")}
                  onClick={() => handleCommit(item.id)}
                  onMouseEnter={() => handleRowPointerEnter(item.id)}
                  onFocus={() => handleRowFocus(item.id)}
                  aria-pressed={isCommitted}
                >
                  <span className="sectors-navigator__num">{String(index + 1).padStart(2, "0")}</span>

                  <span className="sectors-navigator__copy">
                    <span className="sectors-navigator__name">{loc(item.title)}</span>
                    <span className="sectors-navigator__question">
                      {lang === "ar" ? <LatinRuns text={rowQuestion} /> : rowQuestion}
                    </span>
                  </span>

                  <span className="sectors-navigator__trail" aria-hidden="true">
                    {isCommitted ? (
                      <Icon name="check" className="sectors-navigator__committed-mark" />
                    ) : (
                      <span className="sectors-navigator__arrow">{lang === "ar" ? "←" : "→"}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <article
        ref={stageRef}
        className={["sectors-navigator__stage", isIdle ? " is-idle" : " is-revealed"].join("")}
        data-motif={displayId ?? undefined}
        aria-labelledby={isIdle ? undefined : "sectors-navigator-detail-title"}
      >
        <div className="sectors-navigator__brand-state" aria-hidden="true">
          <div className="sectors-navigator__medallion">
            <span className="sectors-navigator__medallion-ring" aria-hidden="true" />

            <span className="sectors-navigator__medallion-orbit" aria-hidden="true" />

            <img className="sectors-navigator__medallion-mark" src={LOGO_MARK} width={72} height={72} alt="" />
          </div>

          <p className="sectors-navigator__brand-wordmark">{PUBLIC_BRAND_NAME}</p>
          <p className="sectors-navigator__brand-hint">{copy("sectors", "idleHint")}</p>
        </div>

        <div className="sectors-navigator__detail-surface" aria-hidden={isIdle}>
          {displayId && displayIndex >= 0 ? (
            <SectorDetailBody sectorId={displayId} index={displayIndex} lang={lang} />
          ) : null}
        </div>
      </article>
    </div>
  );
}
