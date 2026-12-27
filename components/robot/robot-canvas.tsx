"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useStage } from "@/components/three/stage-store";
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
export function RobotCanvas({ className, closeUp = false, onFrame, onDrawn, onReady }: {
  className?: string;
  /** The camera of this one can go near the chest, so it always loads the large picture. */
  closeUp?: boolean;
  onFrame: (frame: Frame) => void;
  /** Runs after the robot is drawn, for things that must move with it in the same frame. */
  onDrawn?: (frame: Frame) => void;
  /** Runs once the robot can be drawn, or with false if it has to be the still picture. */
  onReady?: (live: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const frame = useEffectEvent(onFrame);
  const drawnFrame = useEffectEvent((f: Frame) => onDrawn?.(f));
  const ready = useEffectEvent((live: boolean) => onReady?.(live));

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
      if (!closeUp) useStage.setState({ robotReady: false });
      setFailed(true);
      ready(false);
    };
    const pointer = { x: 0, y: 0 };
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = 1 - (e.clientY / innerHeight) * 2;
    };
    const observer = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting));
    observer.observe(el);
    addEventListener("pointermove", move, { passive: true });
    el.addEventListener("webglcontextlost", fail);

    createRobot(el, !closeUp && innerWidth < 900, closeUp ? 1.5 : undefined)
      .then((robot) => {
        if (!robot) return fail();
        if (gone) return robot.dispose();
        stop = robot.dispose;
        const s = robot.state;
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
        let last = performance.now();
        const loop = (ms: number) => {
          request = requestAnimationFrame(loop);
          if (!onScreen || document.hidden) {
            last = ms;
            return;
          }
          const dt = Math.min(0.05, (ms - last) / 1000);
          last = ms;
          s.t = reduced ? 0 : ms / 1000;
          s.x += ((reduced ? 0 : pointer.x) - s.x) * 0.05;
          s.y += ((reduced ? 0 : pointer.y) - s.y) * 0.05;
          if (reduced) opening(s, 9);
          const f = { light: s, now: ms / 1000, dt };
          frame(f);
          robot.draw();
          drawnFrame(f);
        };
        if (!closeUp) useStage.setState({ robotReady: true });
        setDrawn(true);
        ready(true);
        request = requestAnimationFrame(loop);
      })
      .catch(fail);

    return () => {
      gone = true;
      cancelAnimationFrame(request);
      observer.disconnect();
      removeEventListener("pointermove", move);
      el.removeEventListener("webglcontextlost", fail);
      if (!closeUp) useStage.setState({ robotReady: false });
      stop();
    };
  }, [reduced, closeUp]);

  const label = "ZPK-12, a white armoured robot with glowing orange eyes";
  const kind = closeUp ? "data-chest" : "data-robot";
  return failed ? (
    // eslint-disable-next-line @next/next/no-img-element -- a prepared file that needs no processing
    <img src="/robot/robot-1024.webp" alt={label} {...{ [kind]: "still" }} className={className} />
  ) : (
    <canvas ref={canvas} role="img" aria-label={label} {...{ [kind]: "live" }} data-ready={drawn || undefined} className={className} />
  );
}
