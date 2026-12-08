// Joining words stay lowercase in display titles unless they start or end the
// name. A Set is like Python's set or C++ unordered_set for quick membership tests.
const minorWords = new Set([
  "a",
  "an",
  "and",
  "at",
  "by",
  "da",
  "das",
  "de",
  "del",
  "des",
  "di",
  "do",
  "dos",
  "du",
  "el",
  "en",
  "et",
  "for",
  "la",
  "las",
  "le",
  "les",
  "of",
  "on",
  "or",
  "the",
  "to",
  "van",
  "von",
  "with",
  "y",
]);

// Keep common organization abbreviations uppercase.
const acronyms = new Set(["BCF", "DRC", "ETM", "ICBF", "LWB", "UK", "USA", "VGR"]);

const hasUppercase = (value: string) => /\p{Lu}/u.test(value);
const hasLowercase = (value: string) => /\p{Ll}/u.test(value);

function formatWord(word: string, isFirst: boolean, isLast: boolean) {
  if (!/[\p{L}\p{N}]/u.test(word)) return word;

  // Split at hyphens/dashes to format each name part while preserving punctuation.
  return word
    .split(/([\-/–—])/u)
    .map((part, partIndex, parts) => {
      if (/^[\-/–—]$/u.test(part)) return part;

      const match = part.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u);
      if (!match) return part;
      const [, prefix, core, suffix] = match;
      if (!core) return part;

      if (acronyms.has(core.toLocaleUpperCase()))
        return `${prefix}${core.toLocaleUpperCase()}${suffix}`;

      // Preserve intentional mixed-case names such as eMalahleni or McAllen.
      if (hasUppercase(core) && hasLowercase(core)) return part;

      const lower = core.toLocaleLowerCase();
      const atNameEdge = (isFirst && partIndex === 0) || (isLast && partIndex === parts.length - 1);
      if (!atNameEdge && minorWords.has(lower)) return `${prefix}${lower}${suffix}`;

      const capitalized = lower
        .replace(/\p{L}/u, (letter) => letter.toLocaleUpperCase())
        .replace(
          /([,(])([\p{L}])/gu,
          (_match, separator: string, letter: string) =>
            `${separator}${letter.toLocaleUpperCase()}`,
        );
      return `${prefix}${capitalized}${suffix}`;
    })
    .join("");
}

/**
 * Normalizes capitalization for display without altering a listing's stored name.
 * Spelling, punctuation, word order, and search data remain untouched.
 */
export function formatChurchName(name: string) {
  // Preserve names written in scripts whose capitalization conventions differ from English title case.
  if (/\p{Script=Cyrillic}/u.test(name)) return name;
  const words = name.split(/(\s+)/u);
  const contentIndexes = words.flatMap((word, index) =>
    /[\p{L}\p{N}]/u.test(word) ? [index] : [],
  );
  const first = contentIndexes[0];
  const last = contentIndexes.at(-1);
  return words.map((word, index) => formatWord(word, index === first, index === last)).join("");
}
