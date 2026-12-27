"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { currentMoment, stopSequence, useStage } from "@/components/three/stage-store";
import { DENIED_TEXT } from "@/lib/graphlock/errors";
import { NODES, ROUNDS } from "@/lib/graphlock/graph";
import { momentLabel, type Moment } from "@/lib/sequence";
import { CIPHER_NAME } from "@/lib/steps";
import { Button } from "./button";

/** Says what the robot is doing: the round, the real path and the cipher at work. Skip shows the result at once. */
export function SequenceBar() {
  const playing = useStage((s) => s.playing);
  const [moment, setMoment] = useState<Moment | null>(null);
  const progress = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const next = currentMoment();
      setMoment((now) => (now?.beat === next?.beat ? now : next));
      if (next && progress.current && Number.isFinite(playing.duration)) {
        progress.current.style.scale = `${(next.beat.start + next.k * next.beat.duration) / playing.duration} 1`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  if (!playing) return null;
  const { trace, mode } = playing;
  const step = moment?.step ?? null;
  const round = step && step.step !== "VERNAM" ? step.round : null;
  const path = trace && round !== null ? (mode === "decrypt" ? [...trace.paths[round]].reverse() : trace.paths[round]) : null;
  const denied = moment?.beat.kind === "slam" || moment?.beat.kind === "hold";

  // Outside the page content, so the robot never covers it.
  return createPortal(
    <div className="sequence-bar" data-mode={denied ? "denied" : mode === "encrypt" ? "encrypt" : "decrypt"}>
      {/* Changes many times a second, so screen readers get the result announcement instead. */}
      <div aria-hidden="true" className="min-w-0">
        {denied ? (
          <>
            <b className="text-[#ff6b6b]">ACCESS DENIED</b>
            <p>{DENIED_TEXT}</p>
          </>
        ) : (
          <>
            <b>{round !== null ? `Round ${round + 1} of ${ROUNDS}` : (moment && !step && momentLabel(moment)) || (step ? "Last step" : "Getting ready")}</b>
            {path ? (
              <ol data-chain={round! + 1}>
                {path.map((node) => (
                  <li key={node} data-on={node === step?.step || undefined}>
                    {node}
                  </li>
                ))}
              </ol>
            ) : (
              <ol>
                {NODES.map((node) => (
                  <li key={node} data-idle="" />
                ))}
              </ol>
            )}
          </>
        )}
        <span data-testid="animation-step" className={step ? "" : "sr-only"} data-cipher={step ? CIPHER_NAME[step.step] : undefined}>
          {moment ? momentLabel(moment) : ""}
        </span>
      </div>
      <Button onClick={stopSequence} className="shrink-0">
        Skip<span className="sr-only"> animation</span>
      </Button>
      <span ref={progress} aria-hidden="true" className="sequence-progress" />
    </div>,
    document.body,
  );
}
