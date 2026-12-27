"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { live } from "./stage-store";

/** Turns page scrolling into robot movement on Home and How it works. */
export function ScrollDirector() {
  const pathname = usePathname();
  useEffect(() => {
    live.chapter = 0;
    live.explode = 0;
    gsap.registerPlugin(ScrollTrigger);
    const context = gsap.context(() => {
      document.querySelectorAll<HTMLElement>("[data-chapter]").forEach((section) => {
        const chapter = Number(section.dataset.chapter);
        if (!chapter) return;
        ScrollTrigger.create({
          trigger: section.firstElementChild,
          start: "top bottom",
          end: () => (innerWidth < 1024 ? "center 76%" : "center 60%"),
          invalidateOnRefresh: true,
          onUpdate: ({ progress }) => (live.chapter = chapter - 1 + progress),
        });
      });
      const exploded = document.querySelector<HTMLElement>("[data-exploded]");
      if (exploded) {
        ScrollTrigger.create({
          trigger: exploded.querySelector("ol"),
          start: "top 22%",
          end: "34% 50%",
          onUpdate: ({ progress }) => (live.explode = progress),
        });
        // On phones the robot area scrolls away with the end of this section.
        const stage = document.querySelector<HTMLElement>(".stage");
        ScrollTrigger.create({
          trigger: exploded,
          start: () => `bottom ${(stage?.offsetHeight ?? 0) + 64}px`,
          end: "+=2000",
          onUpdate: (self) => {
            if (stage) stage.style.translate = innerWidth < 1024 ? `0 ${-self.progress * 2000}px` : "";
          },
        });
      }
    });
    return () => {
      context.revert();
      document.querySelector<HTMLElement>(".stage")?.style.removeProperty("translate");
    };
  }, [pathname]);
  return null;
}
