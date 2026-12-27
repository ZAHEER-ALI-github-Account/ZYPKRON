export const PAGES = [
  { href: "/", label: "Home" },
  { href: "/app", label: "Encrypt" },
  { href: "/visualize", label: "Graph" },
  { href: "/lab", label: "Cipher lab" },
  { href: "/about", label: "How it works" },
] as const;

export type PageHref = (typeof PAGES)[number]["href"];
