"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { currentMoment, stopSequence, useStage } from "@/components/three/stage-store";
import { momentLabel } from "@/lib/sequence";
import { Button } from "./button";

/** Says what the robot is showing right now, and lets the user skip it. The result is already on the page. */
export function SequenceBar() {
  const playing = useStage((s) => s.playing);
  const label = useRef<HTMLSpanElement>(null);
  const progress = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const moment = currentMoment();
      if (moment && label.current && progress.current) {
        const text = momentLabel(moment);
        if (label.current.textContent !== text) label.current.textContent = text;
        progress.current.style.scale = `${(moment.beat.start + moment.k * moment.beat.duration) / playing.duration} 1`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  if (!playing) return null;
  // Outside the page content, so the 3D view never covers it.
  return createPortal(
    <div className="fixed inset-x-4 top-[calc(var(--stage-height)-0.75rem)] z-30 flex items-center justify-between gap-4 border border-steel bg-graphite p-3 pl-4 lg:top-auto lg:right-8 lg:bottom-4 lg:left-auto lg:w-[26rem]">
      {/* Changes many times a second, so screen readers get the result announcement instead. */}
      <span ref={label} data-testid="animation-step" aria-hidden="true" className="tech min-w-0" />
      <Button onClick={stopSequence} className="shrink-0">
        Skip animation
      </Button>
      <span ref={progress} aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-copper" />
    </div>,
    document.body,
  );
}
