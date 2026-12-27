/**
 * Speeds up tests that open the same salt and password many times. Every distinct
 * password and salt is still derived for real, with all 600,000 iterations.
 */
import { toHex } from "@/lib/graphlock/bytes";

export function reusePbkdf2() {
  const subtle = crypto.subtle;
  const importKey = subtle.importKey.bind(subtle) as (...a: unknown[]) => Promise<CryptoKey>;
  const deriveBits = subtle.deriveBits.bind(subtle);
  const passwords = new WeakMap<CryptoKey, string>();
  const results = new Map<string, Promise<ArrayBuffer>>();

  Object.defineProperty(subtle, "importKey", {
    value: async (...args: unknown[]) => {
      const key = await importKey(...args);
      if (args[2] === "PBKDF2") passwords.set(key, toHex(args[1] as Uint8Array));
      return key;
    },
  });
  Object.defineProperty(subtle, "deriveBits", {
    value: (params: Pbkdf2Params, key: CryptoKey, length: number) => {
      const id = [passwords.get(key), toHex(params.salt as Uint8Array), params.iterations, length].join();
      const result = results.get(id) ?? deriveBits(params, key, length);
      results.set(id, result);
      return result;
    },
  });
}
