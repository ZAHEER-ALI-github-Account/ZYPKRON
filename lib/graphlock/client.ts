import type { OperationName, Operations, WorkerRequest, WorkerResponse } from "./api";
import { GraphLockError, type GraphLockErrorCode } from "./errors";

/**
 * Runs one operation in its own Web Worker and then ends the worker,
 * so the password and keys do not stay in its memory.
 */
export function graphLock<K extends OperationName>(
  name: K,
  ...args: Parameters<Operations[K]>
): Promise<Awaited<ReturnType<Operations[K]>>> {
  type Value = Awaited<ReturnType<Operations[K]>>;
  const request = { name, args } as WorkerRequest;
  if (typeof Worker === "undefined") {
    return import("./api").then(({ run }) => run(request) as Promise<Value>);
  }
  return new Promise<Value>((resolve, reject) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      worker.terminate();
      if (data.ok) resolve(data.value as Value);
      else reject(new GraphLockError(data.code as GraphLockErrorCode, data.message));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new GraphLockError("UNAVAILABLE", "The encryption worker could not start. Reload the page."));
    };
    worker.postMessage(request);
  });
}
