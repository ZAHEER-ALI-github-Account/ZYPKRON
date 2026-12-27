import { expect, it } from "vitest";
import { demoTrace } from "@/lib/graphlock/demo";
import { encryptWithTrace } from "@/lib/graphlock/envelope";
import { fromBase64Url, toHex } from "@/lib/graphlock/bytes";
import vectors from "../vectors.json";

it("the demo shows the same paths as the test vectors", async () => {
  for (const { text, password, paths } of vectors.vectors.slice(0, 2)) {
    const trace = await demoTrace(text, password);
    expect(trace.paths.map((p) => p.join(""))).toEqual(paths);
  }
}, 60_000);

it("real encryption never uses the demo salt or repeats a salt", async () => {
  const salts = await Promise.all(
    [0, 1, 2].map(async () => toHex(fromBase64Url((await encryptWithTrace("HELLO", "karachi123", true)).token)!.slice(5, 21))),
  );
  expect(new Set(salts).size).toBe(3);
  expect(salts).not.toContain("000102030405060708090a0b0c0d0e0f");
}, 60_000);
