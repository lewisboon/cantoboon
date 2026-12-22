/** Lower-cases, drops accents and punctuation, and tidies spaces. */
export function normalise(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const SYLLABLE = /^(ng|gw|kw|[bpmfdtnlgkhwzcsj])?(.*)$/;

/** Converts one Jyutping syllable, without its tone, to Yale without accents. */
function toYale(syllable: string): string {
  if (syllable === "m" || syllable === "ng") return syllable;
  const [, initial = "", rime = ""] = syllable.match(SYLLABLE) ?? [];
  const start = { z: "j", c: "ch", j: rime.startsWith("yu") ? "" : "y" }[initial] ?? initial;
  const end = rime === "aa" ? "a" : rime.replace(/^(oe|eo)/, "eu");
  return start + end;
}

/** Yale marks low tones with an h after the vowel: m4 is written "mh". */
function withLowToneH(yale: string): string {
  if (yale === "m" || yale === "ng") return `${yale}h`;
  return yale.replace(/^([^aeiou]*[aeiou]+)/, "$1h");
}

/** Every spaceless spelling a learner might type for this Jyutping. */
export function spellings(jyutping: string): string[] {
  const syllables = jyutping.split(" ").map((s) => ({ sound: s.slice(0, -1), tone: s.slice(-1) }));
  const join = (spell: (sound: string, tone: string) => string) =>
    syllables.map((s) => spell(s.sound, s.tone)).join("");
  return [
    ...new Set([
      join((s) => s),
      join((s, t) => s + t),
      join((s) => toYale(s)),
      join((s, t) => toYale(s) + t),
      join((s, t) => (t >= "4" ? withLowToneH(toYale(s)) : toYale(s))),
    ]),
  ];
}
