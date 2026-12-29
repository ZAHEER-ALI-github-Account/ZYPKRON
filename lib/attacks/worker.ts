import { runAttack, type AttackName } from "./run";
import type { Loot } from "./types";

self.onmessage = async ({ data }: MessageEvent<{ name: AttackName; loot: Loot }>) => {
  // The page waits for this sign. Without it, it starts a new worker.
  self.postMessage({ started: true });
  let last = 0;
  try {
    const report = await runAttack(data.name, data.loot, (progress) => {
      // The page cannot draw more often than this.
      if (performance.now() - last < 30) return;
      last = performance.now();
      self.postMessage({ progress });
    });
    self.postMessage({ report });
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : "The attack stopped." });
  }
};
