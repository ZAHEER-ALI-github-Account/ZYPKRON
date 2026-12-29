/** What an attack found out. The page draws these next to the result. */
export type Evidence =
  /** Every key that was tried, with the start of the text it gives. */
  | { kind: "tries"; title: string; rows: { label: string; text: string; best?: boolean }[]; more?: number }
  /** One number for each key length. `line` is the value that English text reaches. */
  | { kind: "bars"; title: string; label: string; bars: { label: string; value: number; on?: boolean }[]; line?: { value: number; label: string } }
  /** Parts of the key: what each sign stands for. */
  | { kind: "map"; title: string; cells: [from: string, to: string][]; on?: string[] }
  | { kind: "lines"; title: string; lines: string[] };

export interface Finding {
  /** The recovered text. A dot stands for a letter that is still unknown. */
  text: string;
  /** The recovered key, or null if there is none. */
  key: string | null;
  evidence: Evidence[];
  /** Plain sentences about what happened, also when it went wrong. */
  notes: string[];
}

export interface Progress {
  done: number;
  total: number;
  /** What is counted, such as "shifts". */
  unit: string;
  /** The best text so far. */
  text?: string;
}

/** An attack sees these texts and nothing else. No key is ever in here, except for `changedText`: there the real receiver opens a changed message. */
export type Loot = Record<string, string>;
export type Attack = (loot: Loot, report: (p: Progress) => void) => Finding | Promise<Finding>;

/** The sign for a letter that is not known yet. */
export const UNKNOWN = "·";
