import { Fragment } from "react";

const LATIN_CHAR = "A-Za-z0-9\\u00C0-\\u024F";
const LATIN = new RegExp(
  `([${LATIN_CHAR}](?:[${LATIN_CHAR}@.&+%'’:/\\\\-]| (?=[${LATIN_CHAR}])| / (?=[${LATIN_CHAR}]))*)`,
  "g"
);

/** Neutral punctuation that should stay with a preceding Latin brand in RTL copy. */
const AFTER_LATIN = /^[:：]/;

/** First line: Arabic lead-in + isolated Latin brand (right-aligned block). */
export function RtlBrandLead({ pre, brand }: { pre: string; brand: string }) {
  return (
    <span className="rtl-brand-lead" dir="rtl" lang="ar">
      <span className="rtl-brand-lead__pre">{pre}</span>
      {"\u00A0"}
      <bdi className="rtl-brand-lead__brand" dir="ltr" lang="en">
        {brand}
      </bdi>
    </span>
  );
}

/** Keep Latin brands, numbers, and addresses in order inside Arabic copy. */
function mergeTrailingPunct(parts: string[]) {
  const out = parts.map((part) => part);
  for (let i = 1; i < out.length; i += 2) {
    const next = out[i + 1];
    if (!next) continue;
    const match = next.match(AFTER_LATIN);
    if (match) {
      out[i] += match[0];
      out[i + 1] = next.slice(match[0].length);
    }
  }
  return out;
}

export function LatinRuns({ text }: { text: string }) {
  const parts = mergeTrailingPunct(text.split(LATIN));
  return (
    <>
      {parts.map((part, index) => {
        if (index % 2 === 1) {
          return (
            <bdi key={index} dir="ltr">
              {part}
            </bdi>
          );
        }
        const fixed =
          index > 0 && part && AFTER_LATIN.test(part)
            ? `\u200F${part}`
            : part;
        return <Fragment key={index}>{fixed}</Fragment>;
      })}
    </>
  );
}
