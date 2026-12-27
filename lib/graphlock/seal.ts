/**
 * Internal: takes a caller-supplied salt and IV. Only `envelope.ts` and the tests may import this.
 * Reusing a salt and IV would break AES-GCM, so the interface must never reach it.
 */
import { concat, toBase64Url, utf8, type Bytes } from "./bytes";
import { coreEncrypt, type OnStep } from "./core";
import { GraphLockError } from "./errors";
import { hmacSha256 } from "./prf";

export const MAGIC = utf8("ZPK1");
export const PBKDF2_ITERATIONS = 600_000;

export interface Keys {
  core: Bytes;
  mac: Bytes;
  aes: Bytes;
}

export async function deriveKeys(password: string, salt: Uint8Array): Promise<Keys> {
  if (!globalThis.crypto?.subtle) {
    throw new GraphLockError(
      "UNAVAILABLE",
      "This browser only allows encryption on a secure page. Open the site over HTTPS.",
    );
  }
  const material = await crypto.subtle.importKey(
    "raw",
    utf8(password.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: Uint8Array.from(salt), iterations: PBKDF2_ITERATIONS },
    material,
    96 * 8,
  );
  const all = new Uint8Array(bits);
  return { core: all.slice(0, 32), mac: all.slice(32, 64), aes: all.slice(64) };
}

export const importAesKey = (raw: Bytes, usage: "encrypt" | "decrypt") =>
  crypto.subtle.importKey("raw", raw, "AES-GCM", false, [usage]);

export async function sealWith(
  text: string,
  password: string,
  salt: Uint8Array,
  iv: Bytes | null,
  onStep?: OnStep,
): Promise<{ token: string; keys: Keys }> {
  const keys = await deriveKeys(password, salt);
  let body = coreEncrypt(utf8(text), keys.core, onStep);
  const header = concat(MAGIC, Uint8Array.of(iv ? 1 : 0), salt, iv ?? new Uint8Array(0));
  if (iv) {
    const aesKey = await importAesKey(keys.aes, "encrypt");
    body = new Uint8Array(
      await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: header }, aesKey, body),
    );
  }
  const blob = concat(header, body);
  return { token: toBase64Url(concat(blob, hmacSha256(keys.mac, blob))), keys };
}
