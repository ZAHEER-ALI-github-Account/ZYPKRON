"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** The thin scroll line at the top, and heading lines on touch screens, where nothing can hover. */
export function SiteMotion() {
  const pathname = usePathname();
  const line = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () => {
      const room = document.documentElement.scrollHeight - innerHeight;
      if (line.current) line.current.style.transform = `scaleX(${room > 0 ? Math.min(1, scrollY / room) : 0})`;
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
  }, [pathname]);

  useEffect(() => {
    if (!matchMedia("(hover: none)").matches) return;
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.setAttribute("data-seen", "");
          observer.unobserve(e.target);
        }),
      { threshold: 0.8 },
    );
    document.querySelectorAll("main h1, main h2").forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [pathname]);

  return <div ref={line} aria-hidden="true" className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left scale-x-0 bg-hot" />;
}
