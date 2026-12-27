import { createEffect, createSignal, type Accessor } from "solid-js";

type ModelStatus = { state: string; message: string };

/** While the agent works, asks the server once a second if Google is busy. */
export function useModelNotice(working: Accessor<boolean>): Accessor<string> {
  const [notice, setNotice] = createSignal("");
  createEffect(working, (on) => {
    if (!on) return;
    const read = async () => {
      const status = await fetch("/eve/v1/model/status")
        .then((r) => (r.ok ? (r.json() as Promise<ModelStatus>) : undefined))
        .catch(() => undefined);
      if (status) setNotice(status.state === "ok" ? "" : status.message);
    };
    void read();
    const timer = setInterval(() => void read(), 1500);
    return () => {
      clearInterval(timer);
      // Read once more, so the last state stays correct after the reply ends.
      void read();
    };
  });
  return notice;
}
