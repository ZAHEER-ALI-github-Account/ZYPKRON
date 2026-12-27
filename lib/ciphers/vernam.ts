import { fromHex, fromUtf8, toHex, utf8 } from "@/lib/graphlock/bytes";
import { preview, randomInt } from "./shared";
import { CipherError, type Cipher, type CipherResult, type Keys } from "./types";

const KEY_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const REUSE = "Use each key for one message only. Two messages with the same key reveal each other.";

function xor(data: Uint8Array, keys: Keys): { bytes: Uint8Array; steps: CipherResult["steps"] } {
  const key = utf8(keys.key ?? "");
  if (key.length < data.length) {
    throw new CipherError(
      `The key must be at least as long as the message: ${data.length} bytes needed, ${key.length} given.`,
    );
  }
  const bytes = data.map((b, i) => b ^ key[i]);
  const hex = (b: number) => b.toString(16).padStart(2, "0");
  return {
    bytes,
    steps: [
      {
        title: "Byte by byte (hex)",
        lines: preview(Array.from(bytes, (b, i) => `${hex(data[i])} XOR ${hex(key[i])} = ${hex(b)}`)),
      },
    ],
  };
}

export const vernam: Cipher = {
  id: "vernam",
  number: 9,
  name: "Vernam",
  summary: "Each byte of the message is combined with one byte of the key using XOR.",
  weakness: "It is only safe with a truly random key, as long as the message, that is never used again.",
  graphlock: "The last step: XOR with a keystream made from the key. That is not a true one-time pad.",
  fields: [
    {
      id: "key",
      label: "Key",
      kind: "text",
      help: "At least as long as the message",
      generate: (text) =>
        Array.from({ length: Math.max(utf8(text).length, 1) }, () => KEY_CHARS[randomInt(KEY_CHARS.length)]).join(""),
    },
  ],
  sample: { text: "HELLO", keys: { key: "XMCKL" } },
  encrypt(text, keys) {
    const { bytes, steps } = xor(utf8(text), keys);
    return { output: toHex(bytes), steps, notes: [REUSE] };
  },
  decrypt(text, keys) {
    const hex = text.replace(/\s+/g, "");
    if (!/^([0-9a-f]{2})*$/i.test(hex)) {
      throw new CipherError("Enter hex, two characters per byte, such as 10080f0703.");
    }
    const { bytes, steps } = xor(fromHex(hex), keys);
    try {
      return { output: fromUtf8(bytes), steps, notes: [] };
    } catch {
      throw new CipherError("The result is not readable text. The key is probably wrong.");
    }
  },
};
