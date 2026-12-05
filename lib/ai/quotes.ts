// Quote checks (D-006): an AI rating or adjustment counts only when its quote is found word for
// word in the physician's own text.

const QUOTE = "['‘’`]";
const DOUBLE = '["“”]';

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** One word of a quote as a pattern that ignores curly versus straight quotes. */
function wordPattern(word: string): string {
  return Array.from(word)
    .map((ch) => {
      if (/['‘’`]/.test(ch)) return QUOTE;
      if (/["“”]/.test(ch)) return DOUBLE;
      return escapeRegExp(ch);
    })
    .join("");
}

/**
 * Finds `quote` inside one of `texts`, word for word. Capital letters, runs of spaces and curly
 * quotes don't count as differences. Returns the text exactly as it is in the source (so the screen
 * shows the physician's own words), or null when it isn't there. A quote under 6 characters is too
 * short to prove anything and never matches (`minLength` lowers that for checking a CV's own
 * short lines such as "CVC").
 */
export function findQuote(texts: readonly string[], quote: string, minLength = 6): string | null {
  const words = quote.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.join(" ").length < minLength) return null;
  const pattern = new RegExp(words.map(wordPattern).join("\\s+"), "iu");
  for (const text of texts) {
    const hit = text.match(pattern);
    if (hit) return hit[0];
  }
  return null;
}

/** Whether the text (a whole CV) holds the quote word for word. */
export function textHasQuote(text: string, quote: string, minLength = 6): boolean {
  return findQuote([text], quote, minLength) !== null;
}
