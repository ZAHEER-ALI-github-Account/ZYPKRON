import Link from "next/link";
import type { ComponentProps } from "react";

const BASE =
  "cut cut-focus inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 px-5 py-2.5 text-[0.9375rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 [--cut:10px]";

const LOOK = {
  primary:
    "text-void [--edge:var(--color-copper)] [--fill:var(--color-copper)] hover:[--edge:#f2bd8b] hover:[--fill:#f2bd8b]",
  ghost:
    "text-bone [--edge:#565c66] [--fill:var(--color-void)] hover:[--edge:var(--color-copper)] hover:[--fill:var(--color-graphite)]",
};

type Look = { look?: keyof typeof LOOK };

export function Button({ look = "ghost", className = "", ...props }: ComponentProps<"button"> & Look) {
  return <button type="button" className={`${BASE} ${LOOK[look]} ${className}`} {...props} />;
}

export function ButtonLink({ look = "ghost", className = "", ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={`${BASE} ${LOOK[look]} ${className}`} {...props} />;
}
