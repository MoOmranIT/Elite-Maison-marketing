import { useI18n } from "@/context/language";
import { LatinRuns } from "@/lib/latin-runs";

/** First-word lead typography; full `title` string stays the accessible heading text. */
function DefinitionTitle({ title, id }: { title: string; id?: string }) {
  const { lang } = useI18n();
  if (lang === "ar") {
    return (
      <h2 id={id} className="sectors-definition__title sectors-definition__title--ar">
        <LatinRuns text={title} />
      </h2>
    );
  }
  const space = title.indexOf(" ");
  if (space <= 0) {
    return (
      <h2 id={id} className="sectors-definition__title">
        {title}
      </h2>
    );
  }
  const lead = title.slice(0, space);
  const rest = title.slice(space);
  return (
    <h2 id={id} className="sectors-definition__title">
      <span className="sectors-definition__title-lead">{lead}</span>
      <span className="sectors-definition__title-rest">{rest}</span>
    </h2>
  );
}

function Body({ text }: { text: string }) {
  const { lang } = useI18n();
  return lang === "ar" ? <LatinRuns text={text} /> : text;
}

/** Dual editorial field below the Sectors hero. */
export function SectorsDefinition() {
  const { copy, lang } = useI18n();
  return (
    <section className="sectors-definition" aria-labelledby="sectors-meaning-title">
      <div className="shell">
        <div className="sectors-definition__frame" data-reveal="clip">
          <div className="sectors-definition__grid">
            <article className="sectors-definition__item">
              <p className="sectors-definition__eyebrow">
                {lang === "ar" ? <LatinRuns text={copy("sectors", "meaningEyebrow")} /> : copy("sectors", "meaningEyebrow")}
                <span className="sectors-definition__eyebrow-rule" aria-hidden="true" />
              </p>
              <DefinitionTitle id="sectors-meaning-title" title={copy("sectors", "meaningTitle")} />
              <p className="sectors-definition__body">
                <Body text={copy("sectors", "meaningText")} />
              </p>
            </article>
            <div className="sectors-definition__divider" aria-hidden="true" />
            <article className="sectors-definition__item sectors-definition__item--contrast">
              <p className="sectors-definition__eyebrow">
                {lang === "ar" ? <LatinRuns text={copy("sectors", "selectedEyebrow")} /> : copy("sectors", "selectedEyebrow")}
                <span className="sectors-definition__eyebrow-rule" aria-hidden="true" />
              </p>
              <DefinitionTitle title={copy("sectors", "selectedTitle")} />
              <p className="sectors-definition__body">
                <Body text={copy("sectors", "selectedText")} />
              </p>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
