import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { graphLock } from "@/lib/graphlock/client";
import type { NodeId } from "@/lib/graphlock/graph";
import type { Trace } from "@/lib/graphlock/trace";

export const NAME: Record<NodeId, string> = { V: "Vigenere", K: "Keyword", P: "Playfair", H: "Hill", R: "Rail Fence", O: "Route" };

/** The sample password of the Home page and its real trace. In memory only, and never used for a real message. */
export const useSample = create<{ password: string; trace: Trace | null }>(() => ({ password: "karachi123", trace: null }));

export const setSamplePassword = (password: string) => useSample.setState({ password });

/** Keeps the trace up to date. Used once, by the page. */
export function useSampleTrace() {
  const password = useSample((s) => s.password);
  useEffect(() => {
    if (!password) return;
    let stale = false;
    const wait = setTimeout(
      () =>
        graphLock("demoTrace", "HELLO", password).then(
          (trace) => {
            if (stale) return;
            useSample.setState({ trace });
            if (process.env.NODE_ENV !== "production") Object.assign(window, { PATH: trace.paths[0].join("") });
          },
          () => {},
        ),
      useSample.getState().trace ? 350 : 0,
    );
    return () => {
      stale = true;
      clearTimeout(wait);
    };
  }, [password]);
}

/** True while the element is on screen. */
export function useInView<T extends Element>(margin = "0px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: margin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [margin]);
  return [ref, inView] as const;
}

/** Counts up while `running`. */
export function useTick(running: boolean, ms: number) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setTick((t) => t + 1), ms);
    return () => clearInterval(timer);
  }, [running, ms]);
  return tick;
}
