"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { PAGES } from "@/lib/site";

export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <path d="M4 5h24v5L13.5 22H28v5H4v-5L18.5 10H4z" fill="currentColor" />
      <path d="M4 13.2h6.4L4 18.4zM28 18.8h-6.4l6.4-5.2z" fill="var(--color-ember)" />
    </svg>
  );
}

export function Navigation() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const index = PAGES.findIndex((p) => p.href === pathname);

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-steel/70 bg-void/95">
      <div className="mx-auto flex h-16 max-w-[1520px] items-center justify-between gap-6 px-4 sm:px-8">
        <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-3 font-display text-[0.95rem]">
          <Mark className="h-6 w-6 text-copper" />
          ZYPKRON
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen(!open)}
          className="min-h-11 cursor-pointer px-2 text-sm font-semibold lg:hidden"
        >
          {open ? "Close" : "Menu"}
        </button>
        <nav
          id="site-menu"
          aria-label="Main"
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className={`${open ? "block" : "hidden"} absolute inset-x-0 top-16 border-b border-steel bg-void p-4 lg:static lg:block lg:border-0 lg:bg-transparent lg:p-0`}
        >
          <ul className="flex flex-col lg:flex-row lg:items-center lg:gap-2">
            {PAGES.map((page) => (
              <li key={page.href}>
                <Link
                  href={page.href}
                  aria-current={page.href === pathname ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className="relative block px-3 py-3 text-[0.9375rem] text-ash transition-colors hover:text-bone aria-[current=page]:text-bone aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-1.5 aria-[current=page]:after:h-0.5 aria-[current=page]:after:bg-copper"
                >
                  {page.label}
                </Link>
              </li>
            ))}
            {index >= 0 && (
              <li aria-hidden="true" className="tech ml-6 hidden border-l border-steel pl-6 lg:block">
                <span className="text-bone">0{index + 1}</span> / 0{PAGES.length}
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}
