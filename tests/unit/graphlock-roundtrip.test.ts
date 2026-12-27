import { describe, expect, it } from "vitest";
import { toHex, utf8 } from "@/lib/graphlock/bytes";
import { coreDecrypt, coreEncrypt } from "@/lib/graphlock/core";
import { decryptMessage, encryptMessage, MAX_MESSAGE_BYTES } from "@/lib/graphlock/envelope";
import { randomBytes } from "./helpers";
import { reusePbkdf2 } from "./reuse-pbkdf2";

reusePbkdf2();

describe("round trips", () => {
  it("restores every length from 0 to 100 bytes", () => {
    for (let n = 0; n <= 100; n++) {
      const key = randomBytes(32);
      const message = randomBytes(n);
      expect(toHex(coreDecrypt(coreEncrypt(message, key), key))).toBe(toHex(message));
    }
  });

  it.each([true, false])("restores a 100 KB message (AES %s)", async (aes) => {
    const text = "GraphLock! ".repeat(10_000).slice(0, MAX_MESSAGE_BYTES);
    expect(utf8(text)).toHaveLength(MAX_MESSAGE_BYTES);
    const { token } = await encryptMessage(text, "large-message", aes);
    expect((await decryptMessage(token, "large-message")).text === text).toBe(true);
  });

  it("keeps Urdu, emoji, line breaks and a leading BOM", async () => {
    const text = "\uFEFFسلام دنیا 👋🏽\r\n\tZYPKRON \u0000 end";
    const { token } = await encryptMessage(text, "پاس ورڈ مضبوط", true);
    expect((await decryptMessage(token, "پاس ورڈ مضبوط")).text).toBe(text);
  });

  it("treats NFKC-equal passwords as the same password", async () => {
    const { token } = await encryptMessage("hi", "ﬁne-password-é", true);
    expect((await decryptMessage(token, "fine-password-e\u0301")).text).toBe("hi");
  });
});
