import { describe, expect, it } from "vitest";
import { toHex } from "@/lib/graphlock/bytes";
import { avalanche } from "@/lib/graphlock/demo";
import { decryptMessage, decryptWithTrace, encryptMessage, encryptWithTrace } from "@/lib/graphlock/envelope";
import { allPaths, isAllowed, PATHS } from "@/lib/graphlock/graph";
import { deriveKeys, sealWith } from "@/lib/graphlock/seal";
import { vectorFile, vectors } from "./helpers";

describe("graph", () => {
  it("has exactly 336 valid paths in lexicographic order", () => {
    expect(PATHS).toHaveLength(336);
    expect(PATHS[0].join("")).toBe(vectorFile.firstPath);
    expect(PATHS[335].join("")).toBe(vectorFile.lastPath);
    expect(new Set(PATHS.map((p) => p.join(""))).size).toBe(336);
    for (const p of PATHS) {
      expect(new Set(p).size).toBe(6);
      p.slice(1).forEach((n, i) => expect(isAllowed(p[i], n)).toBe(true));
    }
  });
});

describe("reference vectors", () => {
  it.each(vectors)("encrypts and decrypts %#: $text", async (v) => {
    const { token, keys } = await sealWith(v.text, v.password, v.salt, v.iv);
    expect(allPaths(keys.core).map((p) => p.join(""))).toEqual(v.paths);
    expect(token).toBe(v.token);
    const opened = await decryptMessage(v.token, v.password);
    expect(opened.text).toBe(v.text);
    expect(opened.aes).toBe(v.iv !== null);
    expect(opened.paths.map((p) => p.join(""))).toEqual(v.paths);
  });

  it("matches the full trace of vector 0", async () => {
    const steps: [number, string, string][] = [];
    const v = vectors[0];
    await sealWith(v.text, v.password, v.salt, v.iv, (round, step, bytes) => {
      if (step) steps.push([round, step, toHex(bytes)]);
    });
    expect(steps).toEqual(vectorFile.traceOfVector0);
  });
});

describe("behaviour", () => {
  it("gives different output for the same message and password", async () => {
    const [a, b] = await Promise.all([1, 2].map(() => encryptMessage("same", "same-password", true)));
    expect(a.token).not.toBe(b.token);
  });

  it("records traces that mirror each other", async () => {
    const { token, trace } = await encryptWithTrace("trace me", "trace-password", true);
    const back = await decryptWithTrace(token, "trace-password");
    expect(trace.steps).toHaveLength(29);
    const name = (s: { round: number; step: string }) => `${s.round}${s.step}`;
    expect(back.trace.steps.map(name)).toEqual(trace.steps.map(name).reverse());
    expect(toHex(back.trace.steps.at(-1)!.bytes)).toBe(toHex(trace.start));
  });

  it("changes about half of the core output bits when one message bit flips", async () => {
    const { average } = await avalanche("Attack at dawn, bring the map.", "demo-password");
    expect(average).toBeGreaterThan(0.45);
    expect(average).toBeLessThan(0.55);
  });

  it("derives 32-byte keys", async () => {
    const keys = await deriveKeys("x", new Uint8Array(16));
    expect([keys.core.length, keys.mac.length, keys.aes.length]).toEqual([32, 32, 32]);
  });
});
