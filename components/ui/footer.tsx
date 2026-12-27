import Link from "next/link";
import { PAGES } from "@/lib/site";
import { Mark } from "./navigation";

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-edge bg-low text-[15px] text-soft">
      <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-6 px-[clamp(20px,4.5vw,72px)] py-9">
        <p className="flex items-center gap-3">
          <Mark className="size-6 shrink-0" />A university Information Security project by Zaheer Ali, Pawan and Karan.
        </p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-7">
            {PAGES.map((page) => (
              <li key={page.href}>
                <Link href={page.href} className="line-link block py-2">
                  {page.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="w-full text-sm">Messages and passwords stay in your browser.</p>
      </div>
    </footer>
  );
}
