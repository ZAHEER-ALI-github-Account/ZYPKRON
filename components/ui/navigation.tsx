"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PAGES } from "@/lib/site";
import { ButtonLink } from "./button";

export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <path d="M14 1.5 25 7.8v12.4L14 26.5 3 20.2V7.8Z" stroke="var(--color-paper)" strokeWidth="2" />
      <path d="M9 9.5h10L9.5 18.5H19" stroke="var(--color-hot)" strokeWidth="2.6" />
    </svg>
  );
}

const Logo = ({ onClick }: { onClick?: () => void }) => (
  <Link href="/" onClick={onClick} className="flex items-center gap-3 max-[380px]:gap-2 max-[380px]:text-xl font-display text-[22px] leading-none font-bold tracking-[0.06em]">
    <Mark className="size-7" />
    ZYPKRON
  </Link>
);

const PAD = "px-[clamp(20px,4.5vw,72px)]";

/** Transparent over the top of a page, solid grey after scrolling. */
export function Navigation() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();

  useEffect(() => {
    const update = () => setScrolled(scrollY > 24);
    update();
    addEventListener("scroll", update, { passive: true });
    return () => removeEventListener("scroll", update);
  }, [pathname]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 flex items-center gap-10 py-6 transition-[background-color,padding] duration-300 max-[900px]:gap-3 max-[380px]:gap-1.5 ${PAD} ${scrolled ? "bg-mid lg:py-3.5" : ""}`}
      >
        <Logo />
        <nav aria-label="Main" className="ml-auto max-[900px]:hidden">
          <ul className="flex gap-[30px] text-[15px] leading-[1.55] font-medium">
            {PAGES.map((page) => (
              <li key={page.href}>
                <Link href={page.href} aria-current={page.href === pathname ? "page" : undefined} className="line-link block py-2">
                  {page.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ButtonLink href="/app" look="primary" className="max-[900px]:ml-auto max-[900px]:px-4 max-[900px]:py-[13px] max-[900px]:text-sm/none max-[380px]:px-3 max-[380px]:text-[13px]/none">
          Encrypt now
        </ButtonLink>
        <button
          type="button"
          aria-label="Open the menu"
          onClick={() => menu.current?.showModal()}
          className="-mr-2 grid size-11 cursor-pointer place-items-center min-[901px]:hidden"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" stroke="currentColor" strokeWidth="2">
            <path d="M3 7h18M3 12h18M9 17h12" />
          </svg>
        </button>
      </header>

      <dialog
        ref={menu}
        aria-label="Menu"
        className="m-0 h-dvh max-h-none w-full max-w-none bg-low text-paper open:flex open:flex-col backdrop:bg-low"
      >
        <div className={`flex items-center justify-between py-6 ${PAD}`}>
          <Logo onClick={close} />
          <button type="button" aria-label="Close the menu" onClick={close} className="-mr-2 grid size-11 cursor-pointer place-items-center">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" stroke="currentColor" strokeWidth="2">
              <path d="m5 5 14 14M19 5 5 19" />
            </svg>
          </button>
        </div>
        <nav aria-label="Menu" className={`flex flex-1 flex-col justify-center ${PAD}`}>
          <ul>
            {PAGES.map((page) => (
              <li key={page.href} className="border-b border-edge">
                <Link
                  href={page.href}
                  onClick={close}
                  aria-current={page.href === pathname ? "page" : undefined}
                  className="block py-4 font-display text-3xl font-semibold text-soft aria-[current=page]:text-hot"
                >
                  {page.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className={`py-8 text-sm text-soft ${PAD}`}>Messages and passwords stay in your browser.</p>
      </dialog>
    </>
  );
}
