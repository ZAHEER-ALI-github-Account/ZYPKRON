import { useEffect, useEffectEvent, useRef, useState } from "react";

/** Waits before each new try, in milliseconds. A graphics driver needs a moment after a crash. */
const WAITS = [1000, 3000, 8000];
/** After this time without a problem, the count starts again. */
const CALM = 60_000;

export function hasWebGL() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/**
 * The browser may take a WebGL context away at any time: a driver restart, sleep, or too many 3D pages.
 * Call `lost` when it happens. While `down` is true the page shows its still version, and then `life` changes.
 * Used as a `key`, it builds the 3D again on a new canvas. `giveUp` runs when that keeps failing.
 */
export function useRecovery(giveUp: () => void) {
  const [life, setLife] = useState(0);
  const [down, setDown] = useState(false);
  const memory = useRef({ tries: 0, last: 0, timer: undefined as ReturnType<typeof setTimeout> | undefined });
  const end = useEffectEvent(giveUp);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    const m = memory.current;
    return () => clearTimeout(m.timer);
  }, []);
  useEffect(() => {
    if (ended) end();
  }, [ended]);

  function lost() {
    const m = memory.current;
    if (performance.now() - m.last > CALM) m.tries = 0;
    m.last = performance.now();
    setDown(true);
    clearTimeout(m.timer);
    if (m.tries >= WAITS.length) return setEnded(true);
    m.timer = setTimeout(() => {
      if (!hasWebGL()) return lost();
      setLife((n) => n + 1);
      setDown(false);
    }, WAITS[m.tries++]);
  }
  return { life, down, lost };
}
