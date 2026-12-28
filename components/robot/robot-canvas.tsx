"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRecovery } from "@/components/three/use-recovery";
import { useMedia } from "@/components/ui/use-media";
import { createRobot, opening, type RobotLight } from "./renderer";

export interface Frame {
  light: RobotLight;
  /** Seconds since the page opened. */
  now: number;
  /** Seconds since the last frame. */
  dt: number;
}

/**
 * The live robot. `onFrame` sets its lamps. Without WebGL the prepared still picture takes its place,
 * and with reduced motion it is lit once and stays still.
 */
export function RobotCanvas({ className, closeUp = false, kind = "robot", onFrame, onDrawn, onReady, onLost }: {
  className?: string;
  /** The camera of this one can go near the chest, so it always loads the large picture. */
  closeUp?: boolean;
  /** The scene on Home is a second robot on the page, so it has its own name. */
  kind?: "robot" | "chest";
  onFrame: (frame: Frame) => void;
  /** Runs after the robot is drawn, for things that must move with it in the same frame. */
  onDrawn?: (frame: Frame) => void;
  /** Runs once the robot can be drawn, or with false if it has to be the still picture. */
  onReady?: (live: boolean) => void;
  /** Runs when the browser took the 3D away. The still picture shows until `onReady` runs again. */
  onLost?: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const frame = useEffectEvent(onFrame);
  const drawnFrame = useEffectEvent((f: Frame) => onDrawn?.(f));
  const ready = useEffectEvent((live: boolean) => onReady?.(live));
  // The part of the picture that was last seen, so the still picture stands in the same place.
  const [view, setView] = useState<RobotLight["view"] | null>(null);
  const { life, down, lost } = useRecovery(() => {
    setFailed(true);
    onReady?.(false);
  });
  const away = useEffectEvent((last: RobotLight["view"] | null) => {
    setView(last);
    setDrawn(false);
    onLost?.();
    lost();
  });

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let gone = false;
    let request = 0;
    let onScreen = true;
    let stop = () => {};
    const fail = () => {
      if (gone) return;
      gone = true;
      cancelAnimationFrame(request);
      setFailed(true);
      ready(false);
    };
    let last: RobotLight | null = null;
    const lose = () => {
      if (gone) return;
      gone = true;
      cancelAnimationFrame(request);
      away(last && [...last.view]);
    };
    const pointer = { x: 0, y: 0 };
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = 1 - (e.clientY / innerHeight) * 2;
    };
    const observer = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting));
    observer.observe(el);
    addEventListener("pointermove", move, { passive: true });
    el.addEventListener("webglcontextlost", lose);

    createRobot(el, !closeUp && innerWidth < 900, closeUp ? 1.5 : undefined)
      .then((robot) => {
        if (!robot) return fail();
        if (gone) return robot.dispose();
        stop = robot.dispose;
        const s = (last = robot.state);
        if (process.env.NODE_ENV !== "production" && !closeUp) {
          // Lets the picture scripts hold the opening at a moment.
          Object.assign(window, {
            SEEK: (T: number) => {
              cancelAnimationFrame(request);
              Object.assign(s, { x: 0, y: 0 });
              opening(s, T);
              dispatchEvent(new CustomEvent("zpk-seek", { detail: T }));
              robot.draw();
            },
            READY: 1,
          });
        }
        let before = performance.now();
        const loop = (ms: number) => {
          request = requestAnimationFrame(loop);
          if (!onScreen || document.hidden) {
            before = ms;
            return;
          }
          const dt = Math.min(0.05, (ms - before) / 1000);
          before = ms;
          s.t = reduced ? 0 : ms / 1000;
          s.x += ((reduced ? 0 : pointer.x) - s.x) * 0.05;
          s.y += ((reduced ? 0 : pointer.y) - s.y) * 0.05;
          if (reduced) opening(s, 9);
          const f = { light: s, now: ms / 1000, dt };
          frame(f);
          robot.draw();
          drawnFrame(f);
        };
        setDrawn(true);
        ready(true);
        request = requestAnimationFrame(loop);
      })
      .catch(() => (el.getContext("webgl")?.isContextLost() ? lose() : fail()));

    return () => {
      gone = true;
      cancelAnimationFrame(request);
      observer.disconnect();
      removeEventListener("pointermove", move);
      el.removeEventListener("webglcontextlost", lose);
      stop();
    };
  }, [reduced, closeUp, life, down]);

  const label = "ZPK-12, a white armoured robot with glowing orange eyes";
  const name = `data-${kind}`;
  // A close-up shows a part of the picture. Its still version is moved to the same part.
  const [left, bottom, width, height] = view ?? [0, 0, 1, 1];
  const place = down && closeUp && view ? ({ position: "absolute", left: `${(-left / width) * 100}%`, bottom: `${(-bottom / height) * 100}%`, width: `${100 / width}%`, maxWidth: "none", pointerEvents: "none" } as const) : undefined;
  return failed || down ? (
    // eslint-disable-next-line @next/next/no-img-element -- a prepared file that needs no processing
    <img src="/robot/robot-1024.webp" alt={label} {...{ [name]: "still" }} className={place ? undefined : className} style={place} />
  ) : (
    <canvas key={life} ref={canvas} role="img" aria-label={label} {...{ [name]: "live" }} data-ready={drawn || undefined} className={className} />
  );
}
