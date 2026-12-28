"use client";

import dynamic from "next/dynamic";
import { Component, useRef, useState, type ReactNode, type RefObject } from "react";
import type { ChestDrive, DrawCore } from "./chest-core";
import { RobotCanvas, type Frame } from "./robot-canvas";

const ChestCore = dynamic(() => import("./chest-core"), { ssr: false });

class Guard extends Component<{ onBreak: () => void; children: ReactNode }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  componentDidCatch() {
    this.props.onBreak();
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}

/**
 * The robot with a chest that can open: the picture in front and the 3D core behind it, drawn in the same frame.
 * Used by the Home page scroll and by the encrypt and decrypt animation.
 */
export function ChestRobot({ kind, className, drive, onFrame, onReady, onLost }: {
  kind: "robot" | "chest";
  className?: string;
  drive: RefObject<ChestDrive>;
  /** Sets the lamps, the camera and the core. Returns the width of the picture when the camera is nearest. */
  onFrame: (frame: Frame) => number | undefined;
  /** Runs once everything can move, or with false if only the still picture is possible. */
  onReady?: (live: boolean) => void;
  /** Runs when the browser took the robot away for a moment. `onReady` runs again when it is back. */
  onLost?: () => void;
}) {
  const [size, setSize] = useState(0);
  const [failed, setFailed] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  const core = useRef<DrawCore | null>(null);
  const warm = useRef(0);
  const shut = useRef(false);

  function fail() {
    setFailed(true);
    onReady?.(false);
  }
  function frame(f: Frame) {
    const largest = onFrame(f);
    if (largest && largest !== size) setSize(largest);
    // Without the core there is nothing behind the plates, so they stay shut until it is back.
    if (shut.current) f.light.slide = 0;
  }
  function drawn({ light, now }: Frame) {
    // When the chest is shut, the last picture of the core must not show behind the robot.
    if (layer.current) layer.current.style.visibility = light.slide > 0 ? "visible" : "hidden";
    if (!core.current || !layer.current) return;
    // The first pictures take longest, so they are drawn before anyone can see them.
    const first = warm.current < 4;
    if (light.slide > 0 || first) core.current(light, layer.current.clientWidth, now);
    if (first && ++warm.current === 4) onReady?.(true);
  }

  return (
    <>
      {!failed && (
        <div ref={layer} className={className} style={{ visibility: "hidden" }}>
          {size > 0 && (
            <Guard onBreak={fail}>
              <ChestCore
                size={size}
                drive={drive}
                onBreak={fail}
                onCreated={(draw) => {
                  core.current = draw;
                  shut.current = false;
                }}
                onLost={() => {
                  core.current = null;
                  shut.current = true;
                }}
              />
            </Guard>
          )}
        </div>
      )}
      <RobotCanvas
        closeUp
        kind={kind}
        className={className}
        onFrame={frame}
        onDrawn={drawn}
        onReady={(ok) => !ok && fail()}
        onLost={() => {
          warm.current = 0;
          if (layer.current) layer.current.style.visibility = "hidden";
          onLost?.();
        }}
      />
    </>
  );
}
