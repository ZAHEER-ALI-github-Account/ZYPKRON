export type Keys = Record<string, string>;

export interface KeyField {
  id: string;
  label: string;
  kind: "text" | "number";
  help: string;
  min?: number;
  max?: number;
  /** Makes a random key. Some keys must match the message length. */
  generate?: (text: string) => string;
}

export interface Step {
  title: string;
  lines: string[];
}

export interface CipherResult {
  output: string;
  steps: Step[];
  /** Things the user must know, such as removed characters or padding. */
  notes: string[];
}

export interface Cipher {
  id: string;
  number: number;
  name: string;
  summary: string;
  weakness: string;
  /** Which part GraphLock uses. */
  graphlock: string;
  fields: KeyField[];
  sample: { text: string; keys: Keys };
  encrypt: (text: string, keys: Keys) => CipherResult;
  decrypt: (text: string, keys: Keys) => CipherResult;
}

/** A problem the user can fix, with a message that is safe to show. */
export class CipherError extends Error {}
