import type { Metadata } from "next";
import { ByteCharts } from "./byte-charts";
import { Journey } from "./journey";

export const metadata: Metadata = {
  title: "Why ciphers fail",
  description: "Watch real attacks break 12 classical ciphers in your browser, and see what the same attacks do to GraphLock.",
};

export default function BreakPage() {
  return (
    <Journey>
      <ByteCharts />
    </Journey>
  );
}
