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
    live.part = -1;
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
        exploded.querySelectorAll<HTMLElement>("[data-part]").forEach((item) => {
          const part = Number(item.dataset.part);
          ScrollTrigger.create({
            trigger: item.querySelector("h2"),
            // The first part is already on screen, so it waits for the first scroll.
            start: part ? "top bottom" : () => `top ${Math.min(innerHeight, item.querySelector("h2")!.getBoundingClientRect().top + scrollY - 40)}px`,
            end: () => (innerWidth < 1024 ? "top 70%" : "top 50%"),
            invalidateOnRefresh: true,
            onUpdate: ({ progress }) => (live.part = part - 1 + progress),
          });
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
