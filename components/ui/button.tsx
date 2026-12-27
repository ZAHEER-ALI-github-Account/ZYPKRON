import Link from "next/link";
import type { ComponentProps } from "react";

const LOOK = { primary: "btn", ghost: "btn btn-soft" };

type Look = { look?: keyof typeof LOOK };

export function Button({ look = "ghost", className = "", ...props }: ComponentProps<"button"> & Look) {
  return <button type="button" className={`${LOOK[look]} ${className}`} {...props} />;
}

export function ButtonLink({ look = "ghost", className = "", ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={`${LOOK[look]} ${className}`} {...props} />;
}
