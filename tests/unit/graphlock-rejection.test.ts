import { describe, expect, it } from "vitest";
import { fromBase64Url, toBase64Url } from "@/lib/graphlock/bytes";
import { decryptMessage, encryptMessage, MAX_MESSAGE_BYTES } from "@/lib/graphlock/envelope";
import { DENIED_TEXT } from "@/lib/graphlock/errors";
import { inBatches, vectors } from "./helpers";
import { reusePbkdf2 } from "./reuse-pbkdf2";

reusePbkdf2();

describe("rejection", () => {
  it.each([vectors[0], vectors[4]])("rejects a change to any byte of vector $text", async (v) => {
    const blob = fromBase64Url(v.token)!;
    let rejected = 0;
    await inBatches([...blob.keys()], async (i) => {
      const changed = Uint8Array.from(blob);
      changed[i] ^= 1 << (i % 8);
      await expect(decryptMessage(toBase64Url(changed), v.password), `byte ${i}`).rejects.toThrow();
      rejected++;
    });
    expect(rejected).toBe(blob.length);
  });

  it("uses the exact denied text for a wrong password and for a changed body", async () => {
    const v = vectors[4];
    await expect(decryptMessage(v.token, "wrong")).rejects.toMatchObject({
      code: "DENIED",
      message: DENIED_TEXT,
    });
    const blob = fromBase64Url(v.token)!;
    blob[40] ^= 1;
    await expect(decryptMessage(toBase64Url(blob), v.password)).rejects.toThrow(DENIED_TEXT);
  });

  it.each(["", "hello", "WlBLMQ", "!!!!", vectors[0].token.slice(0, -4), `${vectors[0].token}AAAA`])(
    "rejects malformed text %j",
    async (token) => {
      await expect(decryptMessage(token, "karachi123")).rejects.toMatchObject({ code: "FORMAT" });
    },
  );

  it("rejects non-canonical base64url that would decode to the same bytes", () => {
    expect(fromBase64Url("QQ")).toEqual(Uint8Array.of(65));
    expect(fromBase64Url("QR")).toBeNull();
  });

  it("enforces the input limits", async () => {
    const fails = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: "INPUT" });
    await fails(encryptMessage("hi", "1234567", true));
    await fails(encryptMessage("x".repeat(MAX_MESSAGE_BYTES + 1), "long-enough", true));
    await fails(encryptMessage("\uD800", "long-enough", true));
    await fails(decryptMessage("A".repeat(256 * 1024 + 1), "x"));
    await fails(decryptMessage(vectors[0].token, ""));
  });
});
