"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Component, Suspense, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useMedia } from "@/components/ui/use-media";
import { sceneOf } from "./scenes";
import { live, useStage } from "./stage-store";
import { hasWebGL, useRecovery } from "./use-recovery";

const Scene = dynamic(() => import("./scene"), { ssr: false });

const subscribeVisibility = (notify: () => void) => {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
};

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

/** The one 3D canvas of the Graph and Lab pages. The camera travels between the two. On any other page it is removed. */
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
  const pinned = useStage((s) => s.pinned);
  const here = pathname === "/visualize" || pathname === "/lab";
  const { life, down, lost } = useRecovery(() => useStage.setState({ failed: true }));
  const running = !failed && !down && start && here;

  // The flat drawing of the page shows whenever there is no 3D picture.
  useEffect(() => {
    if (!running) return;
    return () => {
      live.warm = { graph: false, lab: false };
      useStage.setState({ ready: false });
    };
  }, [running, life]);

  // A scene that was seen before is ready at once. A new one fades in when its first picture is drawn.
  useEffect(() => {
    if (here) useStage.setState({ ready: live.warm[sceneOf(pathname)] });
  }, [here, pathname]);

  // Text and forms come first: 3D starts once the page is idle, and only where it is used.
  useEffect(() => {
    if (!here) return;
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
  }, [here]);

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
    <div ref={box} className="stage" data-page={pathname} data-away={!here || undefined} data-pinned={pinned || undefined} data-ready={ready || failed || undefined} data-flat={failed || undefined}>
      {running && (
        <Guard key={life}>
          <Suspense>
            <Scene active={visible && onScreen} reduced={reduced} phone={phone} onLost={lost} />
          </Suspense>
        </Guard>
      )}
    </div>
  );
}
