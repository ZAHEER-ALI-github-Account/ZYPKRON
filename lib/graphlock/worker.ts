import { run, type WorkerRequest, type WorkerResponse } from "./api";
import { GraphLockError } from "./errors";

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  let response: WorkerResponse;
  try {
    response = { ok: true, value: await run(event.data) };
  } catch (error) {
    response =
      error instanceof GraphLockError
        ? { ok: false, code: error.code, message: error.message }
        : { ok: false, code: "UNAVAILABLE", message: "Something went wrong. Please try again." };
  }
  self.postMessage(response);
};
