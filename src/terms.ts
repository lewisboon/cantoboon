import { normalise, spellings } from "./romanisation";

export interface SearchTerm {
  term: string;
  kind: "full" | "word";
}

const FILLER = new Set(["a", "an", "the", "to", "of", "or", "and", "for", "be"]);

/** Works out everything that should find an entry. Used when loading data. */
export function searchTerms(entry: {
  traditional: string;
  simplified: string;
  jyutping: string;
  meanings: string[];
}): SearchTerm[] {
  const full = new Set([entry.traditional, entry.simplified, ...spellings(entry.jyutping)]);
  const words = new Set<string>();
  for (const meaning of entry.meanings) {
    // "to eat; to have a meal (informal)" gives "to eat", "eat", "to have a meal", ...
    for (const part of meaning.replace(/\(.*?\)/g, "").split(/[;,]/)) {
      const phrase = normalise(part);
      if (!phrase) continue;
      full.add(phrase);
      full.add(phrase.replace(/^(to be|to|a|an|the) /, ""));
      for (const word of phrase.split(" ")) if (!FILLER.has(word)) words.add(word);
    }
  }
  return [
    ...[...full].map((term) => ({ term, kind: "full" as const })),
    ...[...words].map((term) => ({ term, kind: "word" as const })),
  ];
}
