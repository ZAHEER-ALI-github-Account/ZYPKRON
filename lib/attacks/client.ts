import type { AttackName, Report } from "./run";
import type { Loot, Progress } from "./types";

type Message = { started: true } | { progress: Progress } | { report: Report } | { error: string };

/** A browser can fail to start a worker without an error. After this time, a second one is tried. */
const START_MS = 8_000;
const STUCK = "The background worker did not answer. Please try again.";
const aborted = () => new DOMException("Stopped", "AbortError");

/**
 * Starts `job` a second time if it gives no answer in time, so the page never waits for ever. The first answer counts,
 * so a slow phone does not lose the work of the first one. After `last` more milliseconds there is an error.
 */
export async function answerWithin<T>(ms: number, signal: AbortSignal, job: () => Promise<T>, last = ms * 2.5): Promise<T> {
  const jobs: Promise<{ value: T }>[] = [];
  for (const limit of [ms, last]) {
    jobs.push(job().then((value) => ({ value })));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => (timer = setTimeout(resolve, limit, null)));
    const answer = await Promise.race([...jobs, late]).finally(() => clearTimeout(timer));
    signal.throwIfAborted();
    if (answer) return answer.value;
  }
  throw new Error(STUCK);
}

/** Runs one attack in its own Web Worker. Only the loot goes in. `signal` ends it early. */
export function attack(name: AttackName, loot: Loot, onProgress: (p: Progress) => void, signal: AbortSignal, again = true): Promise<Report> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(aborted());
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    const end = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      worker.terminate();
    };
    const stop = () => {
      end();
      reject(aborted());
    };
    const timer = setTimeout(() => {
      end();
      if (again) attack(name, loot, onProgress, signal, false).then(resolve, reject);
      else reject(new Error(STUCK));
    }, START_MS);
    signal.addEventListener("abort", stop);
    worker.onmessage = ({ data }: MessageEvent<Message>) => {
      if (signal.aborted) return;
      if ("started" in data) return clearTimeout(timer);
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
