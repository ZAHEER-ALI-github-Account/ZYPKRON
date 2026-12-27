import { caesar } from "./caesar";
import { hill } from "./hill";
import { homophonic } from "./homophonic";
import { monoalphabetic, monoalphabeticKeyword } from "./monoalphabetic";
import { playfair } from "./playfair";
import { railFence } from "./rail-fence";
import { rot13 } from "./rot13";
import { route } from "./route";
import type { Cipher } from "./types";
import { vernam } from "./vernam";
import { vic } from "./vic";
import { vigenere } from "./vigenere";

export * from "./types";

export const CIPHERS: readonly Cipher[] = [
  caesar,
  rot13,
  monoalphabetic,
  monoalphabeticKeyword,
  homophonic,
  playfair,
  hill,
  vigenere,
  vernam,
  vic,
  railFence,
  route,
];
