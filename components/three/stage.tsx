"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Component, Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { live, useStage } from "./stage-store";

const Scene = dynamic(() => import("./scene"), { ssr: false });

function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const m = matchMedia(query);
      m.addEventListener("change", notify);
      return () => m.removeEventListener("change", notify);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

const subscribeVisibility = (notify: () => void) => {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
};

function hasWebGL() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

class Guard extends Component<{ children: ReactNode }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  componentDidCatch() {
    useStage.setState({ failed: true });
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}

/** The one 3D canvas. It stays mounted while the pages change in front of it. */
export function Stage() {
  const pathname = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const failed = useStage((s) => s.failed);
  const ready = useStage((s) => s.ready);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const phone = useMedia("(max-width: 767px), (pointer: coarse)");
  const visible = useSyncExternalStore(subscribeVisibility, () => !document.hidden, () => true);
  const pinned = useStage((s) => s.pinned || s.playing !== null);

  // Text and forms come first: 3D starts once the page is idle.
  useEffect(() => {
    const begin = () => {
      if (hasWebGL()) setStart(true);
      else useStage.setState({ failed: true });
    };
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(begin, { timeout: 1200 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(begin, 300);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      live.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      live.pointer.y = 1 - (e.clientY / innerHeight) * 2;
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);

  // With reduced motion the camera does not travel. The picture fades instead.
  useEffect(() => {
    if (reduced) box.current?.animate([{ opacity: 0 }, { opacity: 1 }], 350);
  }, [pathname, reduced]);

  useEffect(() => {
    if (!box.current) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className="stage" data-page={pathname} data-pinned={pinned || undefined} data-ready={ready || failed || undefined}>
      {failed ? (
        // eslint-disable-next-line @next/next/no-img-element -- a plain file works without JavaScript image handling
        <img src="/zpk-12.webp" alt="" className="stage-still" />
      ) : (
        start && (
          <Guard>
            <Suspense>
              <Scene active={visible && onScreen} reduced={reduced} phone={phone} />
            </Suspense>
          </Guard>
        )
      )}
    </div>
  );
}
