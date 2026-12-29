import type { AttackName, Report } from "./run";
import type { Loot, Progress } from "./types";

type Message = { progress: Progress } | { report: Report } | { error: string };

/** Runs one attack in its own Web Worker. Only the loot goes in. `signal` ends it early. */
export function attack(name: AttackName, loot: Loot, onProgress: (p: Progress) => void, signal?: AbortSignal): Promise<Report> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    const end = () => worker.terminate();
    signal?.addEventListener("abort", () => {
      end();
      reject(new DOMException("Stopped", "AbortError"));
    });
    worker.onmessage = ({ data }: MessageEvent<Message>) => {
      if (signal?.aborted) return;
      if ("progress" in data) return onProgress(data.progress);
      end();
      if ("report" in data) resolve(data.report);
      else reject(new Error(data.error));
    };
    worker.onerror = () => {
      end();
      reject(new Error("The attack could not start. Reload the page."));
    };
    worker.postMessage({ name, loot });
  });
}
