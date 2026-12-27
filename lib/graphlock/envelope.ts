import { equalBytes, fromBase64Url, fromUtf8, utf8 } from "./bytes";
import { coreDecrypt, type OnStep } from "./core";
import { DENIED_TEXT, GraphLockError } from "./errors";
import { allPaths, type Path } from "./graph";
import { hmacSha256 } from "./prf";
import { deriveKeys, importAesKey, MAGIC, sealWith, type Keys } from "./seal";
import { TRACE_BYTES, type Trace, type TraceStep } from "./trace";

export const MAX_MESSAGE_BYTES = 100 * 1024;
export const MAX_CIPHERTEXT_CHARS = 256 * 1024;
export const MIN_PASSWORD_LENGTH = 8;

const SALT_END = 21;
const IV_END = 33;
const HMAC_LENGTH = 32;
const TAG_LENGTH = 16;

export interface EncryptResult {
  token: string;
  paths: Path[];
}
export interface DecryptResult {
  text: string;
  aes: boolean;
  paths: Path[];
}

function recorder() {
  const steps: TraceStep[] = [];
  let start = new Uint8Array(0);
  const onStep: OnStep = (round, step, bytes) => {
    const head = Uint8Array.from(bytes.subarray(0, TRACE_BYTES));
    if (step === null) start = head;
    else steps.push({ round, step, bytes: head });
  };
  const finish = (direction: Trace["direction"], aes: boolean, paths: Path[]): Trace => ({
    direction,
    aes,
    paths,
    start,
    steps,
  });
  return { onStep, finish };
}

function checkEncryptInput(text: string, password: string) {
  if (!text.isWellFormed()) {
    throw new GraphLockError("INPUT", "The message contains a broken character. Please retype it.");
  }
  if (utf8(text).length > MAX_MESSAGE_BYTES) {
    throw new GraphLockError("INPUT", "The message is too long. The limit is 100 KB.");
  }
  if ([...password.normalize("NFKC")].length < MIN_PASSWORD_LENGTH) {
    throw new GraphLockError(
      "INPUT",
      `Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`,
    );
  }
}

async function encrypt(text: string, password: string, aes: boolean, onStep?: OnStep) {
  checkEncryptInput(text, password);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = aes ? crypto.getRandomValues(new Uint8Array(12)) : null;
  const { token, keys } = await sealWith(text, password, salt, iv, onStep);
  return { token, paths: allPaths(keys.core) };
}

export const encryptMessage = (
  text: string,
  password: string,
  aes: boolean,
): Promise<EncryptResult> => encrypt(text, password, aes);

export async function encryptWithTrace(
  text: string,
  password: string,
  aes: boolean,
): Promise<EncryptResult & { trace: Trace }> {
  const { onStep, finish } = recorder();
  const result = await encrypt(text, password, aes, onStep);
  return { ...result, trace: finish("encrypt", aes, result.paths) };
}

const notAMessage = () =>
  new GraphLockError("FORMAT", "This is not a ZYPKRON message. Check that you copied all of it.");

function parse(token: string) {
  const compact = token.replace(/\s+/g, "");
  if (compact.length > MAX_CIPHERTEXT_CHARS) {
    throw new GraphLockError("INPUT", "The encrypted text is too long. The limit is 256 KB.");
  }
  const blob = fromBase64Url(compact);
  if (!blob || blob.length < 69 || !equalBytes(blob.subarray(0, 4), MAGIC) || blob[4] > 1) {
    throw notAMessage();
  }
  const aes = blob[4] === 1;
  const headerEnd = aes ? IV_END : SALT_END;
  const body = blob.slice(headerEnd, -HMAC_LENGTH);
  const coreLength = body.length - (aes ? TAG_LENGTH : 0);
  if (coreLength < 16 || coreLength % 16) throw notAMessage();
  return {
    aes,
    body,
    header: blob.slice(0, headerEnd),
    salt: blob.slice(5, SALT_END),
    iv: blob.slice(SALT_END, IV_END),
    signed: blob.subarray(0, -HMAC_LENGTH),
    tag: blob.subarray(-HMAC_LENGTH),
  };
}

async function decrypt(token: string, password: string, onStep?: OnStep): Promise<DecryptResult> {
  if (!password) throw new GraphLockError("INPUT", "Enter the password.");
  const message = parse(token);
  const keys: Keys = await deriveKeys(password, message.salt);
  if (!equalBytes(hmacSha256(keys.mac, message.signed), message.tag)) {
    throw new GraphLockError("DENIED", DENIED_TEXT);
  }
  try {
    let body = message.body;
    if (message.aes) {
      const aesKey = await importAesKey(keys.aes, "decrypt");
      body = new Uint8Array(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: message.iv, additionalData: message.header },
          aesKey,
          body,
        ),
      );
    }
    const text = fromUtf8(coreDecrypt(body, keys.core, onStep));
    return { text, aes: message.aes, paths: allPaths(keys.core) };
  } catch {
    throw new GraphLockError("DENIED", DENIED_TEXT);
  }
}

export const decryptMessage = (token: string, password: string): Promise<DecryptResult> =>
  decrypt(token, password);

export async function decryptWithTrace(
  token: string,
  password: string,
): Promise<DecryptResult & { trace: Trace }> {
  const { onStep, finish } = recorder();
  const result = await decrypt(token, password, onStep);
  return { ...result, trace: finish("decrypt", result.aes, result.paths) };
}
