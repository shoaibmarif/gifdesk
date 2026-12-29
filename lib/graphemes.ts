const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** Splits text into what a reader sees as single characters, so an emoji or an accent is never cut in half. */
export const graphemes = (text: string): string[] =>
  // eslint-disable-next-line no-control-regex -- plain ASCII needs no segmenter
  !segmenter || /^[\x00-\x7f]*$/.test(text) ? Array.from(text) : Array.from(segmenter.segment(text), (part) => part.segment);
