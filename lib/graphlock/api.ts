/** The operations the interface may run, shared by the worker and the no-worker fallback. */
import { avalanche, demoTrace } from "./demo";
import { decryptWithTrace, encryptWithTrace } from "./envelope";

export const operations = {
  encrypt: encryptWithTrace,
  decrypt: decryptWithTrace,
  demoTrace,
  avalanche,
};

export type Operations = typeof operations;
export type OperationName = keyof Operations;

export type WorkerRequest = {
  [K in OperationName]: { name: K; args: Parameters<Operations[K]> };
}[OperationName];

export type WorkerResponse =
  | { ok: true; value: unknown }
  | { ok: false; code: string; message: string };

export const run = ({ name, args }: WorkerRequest): Promise<unknown> =>
  (operations[name] as (...a: unknown[]) => Promise<unknown>)(...args);
