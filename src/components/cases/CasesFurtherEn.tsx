import { Link } from "react-router-dom";
import { useI18n } from "@/context/language";
import { Icon } from "@/components/Icon";
import { EnCaseStudyArt } from "@/components/cases/EnCaseStudyArt";
import { getEnCaseStudy, studyField } from "@/lib/cases-en-study";
import { LatinRuns } from "@/lib/latin-runs";
import { toRoute } from "@/lib/routes";

type CaseItem = {
  id: string;
  sector: string | null;
};

type Props = {
  items: CaseItem[];
};

export function CasesFurtherEn({ items }: Props) {
  const { lang } = useI18n();
  const text = (value: string) => (lang === "ar" ? <LatinRuns text={value} /> : value);

  return (
    <div className="cases-further-en">
      <ol className="cases-further-en__list editorial-list">
        {items.map((item, i) => {
          const study = getEnCaseStudy(item.id);
          const context = study ? studyField(item.id, "context", lang) : "";
          const title = study ? studyField(item.id, "previewTitle", lang) : "";
          const preview = study ? studyField(item.id, "previewDescription", lang) : "";
          const proof = study ? studyField(item.id, "proofHighlight", lang) : "";
          const image = study?.image?.en;
          const hasMedia = Boolean(image?.src);

          return (
            <li key={item.id}>
              <Link
                className={`cases-further-en__row editorial-row${
                  hasMedia ? " cases-further-en__row--has-media" : ""
                }${image?.mediaFrame === "landscape" ? " cases-further-en__row--landscape" : ""}`}
                to={toRoute(`case.html?id=${item.id}`, lang)}
              >
                <span className="num">{String(i + 1).padStart(2, "0")}</span>
                <span className="cases-further-en__body editorial-row__body">
                  {context ? <span className="kicker">{text(context)}</span> : null}
                  {title ? <h3 className="cases-further-en__title">{text(title)}</h3> : null}
                  {preview ? <span className="cases-further-en__preview">{text(preview)}</span> : null}
                  {proof ? <span className="cases-further-en__proof editorial-row__out">{text(proof)}</span> : null}
                </span>
                {hasMedia && image ? (
                  <span className="cases-further-en__media">
                    <EnCaseStudyArt
                      image={image}
                      variant="preview"
                      className={`cases-further-en__art en-case-study-art cases-further-en__art--${item.id}`}
                    />
                  </span>
                ) : null}
                <Icon name="arrow" rtl={lang === "ar"} />
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
