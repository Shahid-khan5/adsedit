import { modelLimits } from "./config.ts";

export type ModelStatus = {
  state: "ok" | "waiting" | "backup" | "failed" | "daily-limit";
  message: string;
  at: number;
  day: string;
  callsToday: number;
};

// eve bundles the agent and its routes separately. globalThis lets them share one object.
const store = globalThis as typeof globalThis & { __modelStatus?: ModelStatus };

const today = () => new Date().toISOString().slice(0, 10);

export function modelStatus(): ModelStatus {
  store.__modelStatus ??= { state: "ok", message: "", at: Date.now(), day: today(), callsToday: 0 };
  if (store.__modelStatus.day !== today()) {
    Object.assign(store.__modelStatus, { state: "ok", message: "", day: today(), callsToday: 0 });
  }
  return store.__modelStatus;
}

export function setModelState(state: ModelStatus["state"], message = "") {
  // Shows up in the Cloud Run logs, so a slow reply can be explained later.
  if (state !== "ok") console.warn(`[model] ${state}: ${message} (${modelStatus().callsToday} calls today)`);
  Object.assign(modelStatus(), { state, message, at: Date.now() });
}

/** Counts one request to Google. Returns false when the daily limit is used up. */
export function takeModelCall(): boolean {
  const status = modelStatus();
  if (status.callsToday >= modelLimits.callsPerDay) return false;
  status.callsToday += 1;
  return true;
}
