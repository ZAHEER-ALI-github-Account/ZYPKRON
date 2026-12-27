"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { currentMoment, live, useStage } from "@/components/three/stage-store";

const MOST = 110;

interface Letter {
  text: string;
  /** Place inside the text box. */
  x: number;
  y: number;
}

/** Measures where each visible letter of a text box is, by laying the same text out in a hidden copy. */
function lettersIn(box: HTMLElement, text: string): Letter[] {
  const style = getComputedStyle(box);
  const copy = document.createElement("div");
  for (const name of ["font-family", "font-size", "font-weight", "line-height", "letter-spacing", "padding", "border", "word-break", "overflow-wrap", "box-sizing", "direction", "text-align"]) {
    copy.style.setProperty(name, style.getPropertyValue(name));
  }
  copy.style.cssText += ";position:absolute;left:0;top:0;visibility:hidden;white-space:pre-wrap";
  copy.style.width = `${box.clientWidth + parseFloat(style.borderLeftWidth) * 2}px`;
  copy.dir = "auto";
  const all = Array.from(new Intl.Segmenter().segment(text.slice(0, 1200)), (s) => s.segment);
  const spans = all.map((t) => {
    const span = document.createElement("span");
    span.textContent = t;
    copy.append(span);
    return span;
  });
  document.body.append(copy);
  const origin = copy.getBoundingClientRect();
  const letters = spans.flatMap((span, i) => {
    const r = span.getBoundingClientRect();
    const [x, y] = [r.left - origin.left + r.width / 2, r.top - origin.top + r.height / 2 - box.scrollTop];
    return all[i].trim() && y > 4 && y < box.clientHeight - 4 ? [{ text: all[i], x, y }] : [];
  });
  copy.remove();
  // A long text sends an even selection of its letters.
  const step = Math.max(1, letters.length / MOST);
  return Array.from({ length: Math.min(MOST, letters.length) }, (_, i) => letters[Math.floor(i * step)]);
}

/** A steady pseudo-random number for each letter. For looks only. */
const noise = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/** The letters of the message, on their way into the chest or back out of it. They are removed as soon as they arrive. */
export function FlyingLetters() {
  const playing = useStage((s) => s.playing !== null);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let shown = "";
    let box: HTMLElement | null = null;
    let letters: (Letter & { el: HTMLElement })[] = [];

    const load = (kind: string) => {
      layer.current?.replaceChildren();
      letters = [];
      shown = kind;
      const out = kind === "emerge";
      box = document.querySelector<HTMLElement>(out ? "[data-glyph-target]" : "[data-glyph-source]");
      if (!box || !live.sequence) return;
      const style = getComputedStyle(box);
      letters = lettersIn(box, out ? (box.textContent ?? "") : live.sequence.text).map((letter) => {
        const el = document.createElement("span");
        el.textContent = letter.text;
        el.style.fontFamily = style.fontFamily;
        el.style.fontSize = style.fontSize;
        layer.current?.append(el);
        return { ...letter, el };
      });
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const moment = currentMoment();
      const kind = moment?.beat.kind;
      const moving = kind === "lift" || kind === "emerge";
      // The result box appears a moment after its beat begins, so keep looking for it.
      if (moving && (shown !== kind || (kind === "emerge" && !letters.length))) load(kind);
      if (!moving) {
        if (shown) {
          layer.current?.replaceChildren();
          letters = [];
          shown = "";
        }
        return;
      }
      if (!box || !moment) return;
      const rect = box.getBoundingClientRect();
      const { x: hx, y: hy, r } = live.hexagon;
      letters.forEach((letter, i) => {
        const own = (moment.k - (i / letters.length) * 0.5) / 0.5;
        const t = kind === "lift" ? smooth(own) : 1 - smooth(own);
        // On a small screen the box can be below the window. Letters then cross its edge.
        const from = [rect.left + letter.x, Math.min(innerHeight + 30, rect.top + letter.y)];
        const to = [hx + (noise(i, 4) - 0.5) * r * 0.6, hy + (noise(i, 5) - 0.5) * r * 0.6];
        const bend = [from[0] + (to[0] - from[0]) * (0.2 + noise(i, 6) * 0.35), Math.min(from[1], to[1]) - 30 - noise(i, 1) * 130];
        const u = 1 - t;
        const x = from[0] * u * u + bend[0] * 2 * u * t + to[0] * t * t;
        const y = from[1] * u * u + bend[1] * 2 * u * t + to[1] * t * t;
        const spin = t * u * 4 * (0.6 + noise(i, 3)) * (i % 2 ? 150 : -150);
        // Nearer to the viewer in the middle of the flight, small when it enters the core.
        const scale = 1 + 4 * t * u * (0.7 + noise(i, 2) * 0.9) - 0.55 * t * t;
        letter.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) perspective(260px) rotateY(${spin}deg) rotateZ(${spin * 0.12}deg) scale(${scale})`;
        letter.el.style.opacity = t >= 1 ? "0" : String(Math.min(1, (1 - t) * 6));
        letter.el.toggleAttribute("data-hot", t > 0.35);
      });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  if (!playing) return null;
  return createPortal(<div ref={layer} className="flying-letters" data-mode={live.sequence?.data.mode} aria-hidden="true" />, document.body);
}
