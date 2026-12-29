import type { Report } from "./run";

const known = (text: string) => text.replaceAll("\u00b7", "").trim();
const lines = (r: Report) => r.evidence.flatMap((e) => (e.kind === "lines" ? e.lines : []));

/** One sentence or two about a run, only with values of that run. */
export function resultLine(id: string, r: Report, share: number): string {
  const n = r.tried?.done ?? 0;
  const key = (r.key ?? "").replace(/^(Shift|Keyword|Matrix|Digits|Rail count|Width) /, "");
  const right = `${Math.floor(share * 100)}%`;
  switch (id) {
    case "caesar":
      return `Tried ${n} shifts. Shift ${key} gave readable English. Key: ${key}.`;
    case "rot13":
      return "Applied ROT-13 once more, and the message came back. There was no key to find.";
    case "monoalphabetic":
      return `Climbed ${n} times, swapping letters. Found ${[...key].filter((c) => c !== "\u00b7").length} of 26 letters of the key.`;
    case "monoalphabetic-keyword":
      return r.key?.startsWith("Keyword") ? `Climbed ${n} times, swapping letters. Keyword without repeated letters: ${key}.` : `Climbed ${n} times, swapping letters. The text is readable, but the keyword did not show.`;
    case "homophonic":
      return `${n} known codes filled ${key}. That opened ${right} of the second message.`;
    case "playfair":
      return `${r.notes[0]} With the known half, ${right} of the text is clear.`;
    case "hill":
      return `${lines(r).find((l) => l.endsWith("known blocks.")) ?? ""} Key: ${key}.`;
    case "vigenere":
      return `Tested ${n} likely lengths. Length ${key.length} gave readable English. Key: ${key}.`;
    case "vernam":
      return `Tried the known words in ${n} places. They showed "${known(r.text)}" in the second message.`;
    case "vic":
      return `The difference repeats after ${key.length} digits. Key: ${key}.`;
    case "rail-fence":
      return `Tried ${n} rail counts. ${key} rails gave readable English. Key: ${key}.`;
    case "route":
      return `Tried ${n} ${n === 1 ? "width" : "widths"}. Width ${key} gave readable English. Key: ${key}.`;
    default:
      return "";
  }
}
