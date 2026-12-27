import { describe, expect, it } from "vitest";
import { CIPHERS, CipherError } from "@/lib/ciphers";
import { codeTable } from "@/lib/ciphers/homophonic";

const cipher = (id: string) => CIPHERS.find((c) => c.id === id)!;
const enc = (id: string, text: string, keys = {}) => cipher(id).encrypt(text, keys).output;
const dec = (id: string, text: string, keys = {}) => cipher(id).decrypt(text, keys).output;

it("lists 12 numbered ciphers", () => {
  expect(CIPHERS.map((c) => c.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  expect(new Set(CIPHERS.map((c) => c.id)).size).toBe(12);
});

describe("required results from the specification", () => {
  it.each([
    ["caesar", "HELLO", { shift: "3" }, "KHOOR"],
    ["rot13", "HELLO", {}, "URYYB"],
    ["monoalphabetic", "HELLO", { alphabet: "QWERTYUIOPASDFGHJKLZXCVBNM" }, "ITSSG"],
    ["monoalphabetic-keyword", "HELLO", { keyword: "SECURITY" }, "YRFFJ"],
    ["playfair", "HIDETHEGOLDINTHETREESTUMP", { keyword: "PLAYFAIREXAMPLE" }, "BMODZBXDNABEKUDMUIXMMOUVIF"],
    ["hill", "ACT", { key: "GYBNQKURP" }, "POH"],
    ["vigenere", "ATTACKATDAWN", { keyword: "LEMON" }, "LXFOPVEFRNHR"],
    ["vernam", "HELLO", { key: "XMCKL" }, "10080f0703"],
    ["vic", "ATTACKATDAWN", { digits: "0" }, "3113212731223655"],
    ["vic", "ATTACKATDAWN", { digits: "0452" }, "3565257935743007"],
    ["rail-fence", "WEAREDISCOVEREDFLEEATONCE", { rails: "3" }, "WECRLTEERDSOEEFEAOCAIVDEN"],
    ["route", "HELLOWORLD", { width: "4" }, "HELLRXXDLOWO"],
  ])("%s: %s", (id, text, keys, expected) => {
    expect(enc(id, text, keys)).toBe(expected);
  });

  it("homophonic: gives more than one code for a repeated E, and still decrypts", () => {
    const keys = { phrase: "copper lantern" };
    const text = "E".repeat(60);
    const out = enc("homophonic", text, keys);
    expect(new Set(out.split(" ")).size).toBeGreaterThan(1);
    expect(dec("homophonic", out, keys)).toBe(text);
  });

  it("homophonic: shares all 100 codes, with at least one for each letter", () => {
    const table = codeTable({ phrase: "x" });
    expect(table).toHaveLength(26);
    expect(table.every((codes) => codes.length > 0)).toBe(true);
    expect(new Set(table.flat()).size).toBe(100);
    expect(codeTable({ phrase: "y" })).not.toEqual(table);
  });
});

describe("round trips", () => {
  it.each(CIPHERS.map((c) => [c.id, c] as const))("%s restores its sample", (_, c) => {
    const { output } = c.encrypt(c.sample.text, c.sample.keys);
    const plain = c.decrypt(output, c.sample.keys).output;
    const expected = {
      homophonic: "MEETMEHERE",
      playfair: "HIDETHEGOLDINTHETREXESTUMP",
      route: "HELLOWORLDXX",
    }[c.id];
    expect(plain).toBe(expected ?? c.sample.text);
  });

  const alphabet = "THEQUICKBROWNFOXJUMPSOVERTHELAZYDOG";
  it.each([
    ["caesar", Array.from({ length: 26 }, (_, i) => ({ shift: `${i}` }))],
    ["rail-fence", Array.from({ length: 9 }, (_, i) => ({ rails: `${i + 2}` }))],
    ["vigenere", [{ keyword: "a" }, { keyword: "Zebra" }]],
    ["hill", [{ key: "DDCF" }, { key: "gybnqkurp" }]],
    ["route", Array.from({ length: 11 }, (_, i) => ({ width: `${i + 2}` }))],
    ["vic", [{ digits: "7" }, { digits: "90210" }]],
    ["homophonic", [{ phrase: "کلید" }]],
  ])("%s restores text of every length with many keys", (id, keyList) => {
    for (const keys of keyList) {
      for (let n = 0; n <= alphabet.length; n++) {
        const text = alphabet.slice(0, n);
        const back = dec(id, enc(id, text, keys), keys);
        expect(back.slice(0, n)).toBe(text);
        expect(back.slice(n)).toMatch(/^X*$/);
      }
    }
  });

  it("generated keys work", () => {
    for (const c of CIPHERS) {
      for (const field of c.fields.filter((f) => f.generate)) {
        const text = c.id === "vernam" ? "سلام 👋" : "HELLO";
        const keys = { [field.id]: field.generate!(text) };
        expect(c.decrypt(c.encrypt(text, keys).output, keys).output).toBe(text);
      }
    }
  });
});

describe("text handling", () => {
  it("keeps layout and does not advance the Vigenere key on other characters", () => {
    expect(enc("caesar", "Hello, World! 1", { shift: "3" })).toBe("KHOOR, ZRUOG! 1");
    expect(enc("vigenere", "attack at-dawn", { keyword: "LEMON" })).toBe("LXFOPV EF-RNHR");
  });

  it("tells the user about removed characters and padding", () => {
    const { output, notes } = cipher("route").encrypt("Hello, World", { width: "4" });
    expect(output).toHaveLength(12);
    expect(notes.join()).toMatch(/2 unsupported characters.*2 X letters/);
  });

  it("splits double X with Q in Playfair", () => {
    const keys = { keyword: "PLAYFAIREXAMPLE" };
    expect(dec("playfair", enc("playfair", "AXXA", keys), keys)).toBe("AXXA");
    expect(dec("playfair", enc("playfair", "XXA", keys), keys)).toBe("XQXA");
    expect(dec("playfair", enc("playfair", "X", keys), keys)).toBe("XQ");
    expect(cipher("playfair").decrypt("BM", keys).notes.join()).toMatch(/cannot tell/);
  });
});

describe("invalid keys and text", () => {
  it.each([
    ["caesar", { shift: "26" }],
    ["caesar", { shift: "-1" }],
    ["caesar", { shift: "1.5" }],
    ["caesar", { shift: "" }],
    ["monoalphabetic", { alphabet: "ABC" }],
    ["monoalphabetic", { alphabet: "AACDEFGHIJKLMNOPQRSTUVWXYZ" }],
    ["monoalphabetic-keyword", { keyword: "123" }],
    ["homophonic", { phrase: "  " }],
    ["playfair", { keyword: "" }],
    ["hill", { key: "ABC" }],
    ["hill", { key: "AAAA" }],
    ["hill", { key: "CAAB" }],
    ["vigenere", { keyword: "!" }],
    ["vernam", { key: "HI" }],
    ["vic", { digits: "12a" }],
    ["vic", { digits: "" }],
    ["rail-fence", { rails: "1" }],
    ["rail-fence", { rails: "11" }],
    ["route", { width: "1" }],
  ])("%s rejects key %j", (id, keys) => {
    expect(() => cipher(id).encrypt("HELLO", keys)).toThrow(CipherError);
    expect(() => cipher(id).decrypt("10080f0703", keys)).toThrow(CipherError);
  });

  it.each([
    ["homophonic", "123", { phrase: "x" }],
    ["playfair", "ABC", { keyword: "KEY" }],
    ["playfair", "AABC", { keyword: "KEY" }],
    ["hill", "ABCD", { key: "GYBNQKURP" }],
    ["vernam", "xyz", { key: "LONGKEY" }],
    ["vernam", "ff", { key: "A" }],
    ["vic", "2", { digits: "0" }],
    ["route", "ABCDE", { width: "4" }],
  ])("%s rejects text %j when decrypting", (id, text, keys) => {
    expect(() => cipher(id).decrypt(text, keys)).toThrow(CipherError);
  });
});
