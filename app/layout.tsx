import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, JetBrains_Mono, Michroma } from "next/font/google";
import { ScrollDirector } from "@/components/three/scroll-director";
import { Stage } from "@/components/three/stage";
import { Footer } from "@/components/ui/footer";
import { Navigation } from "@/components/ui/navigation";
import "./globals.css";

const display = Michroma({ variable: "--font-michroma", weight: "400", subsets: ["latin"] });
const sans = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "ZYPKRON: encrypt text with GraphLock", template: "%s | ZYPKRON" },
  description:
    "Encrypt text in your browser with GraphLock, a password-driven graph of classical cipher parts.",
  // Vercel sets this address during the build. Link previews need a full address for the image.
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000",
  ),
  applicationName: "ZYPKRON",
  authors: [{ name: "Zaheer Ali" }, { name: "Pawan" }, { name: "Karan" }],
  openGraph: { type: "website", siteName: "ZYPKRON", locale: "en" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#08090B" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <a
          href="#main"
          className="sr-only z-50 bg-copper px-4 py-3 font-semibold text-void focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <Navigation />
        <Stage />
        <ScrollDirector />
        <main id="main" tabIndex={-1} className="relative z-10 w-full flex-1 pt-16 outline-none">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
