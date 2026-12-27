import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, JetBrains_Mono, Michroma } from "next/font/google";
import "./globals.css";

const display = Michroma({ variable: "--font-michroma", weight: "400", subsets: ["latin"] });
const sans = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "ZYPKRON", template: "%s | ZYPKRON" },
  description:
    "Encrypt text in your browser with GraphLock, a password-driven graph of classical cipher parts.",
};

export const viewport: Viewport = { themeColor: "#08090B" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
