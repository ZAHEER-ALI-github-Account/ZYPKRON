import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Stage } from "@/components/three/stage";
import { Footer } from "@/components/ui/footer";
import { Navigation } from "@/components/ui/navigation";
import { SiteMotion } from "@/components/ui/site-motion";
import "./globals.css";

const display = localFont({
  variable: "--font-chakra",
  src: [
    { path: "./fonts/chakra-petch-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/chakra-petch-latin-700-normal.woff2", weight: "700" },
  ],
});
const sans = localFont({
  variable: "--font-plex",
  src: [
    { path: "./fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/ibm-plex-sans-latin-500-normal.woff2", weight: "500" },
  ],
});
const mono = localFont({
  variable: "--font-plex-mono",
  src: "./fonts/ibm-plex-mono-latin-400-normal.woff2",
  weight: "400",
  preload: false,
});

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

export const viewport: Viewport = { themeColor: "#1b1d20" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">
        <a
          href="#main"
          className="sr-only z-50 bg-hot px-4 py-3 font-medium text-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <SiteMotion />
        <Navigation />
        <Stage />
        <main id="main" tabIndex={-1} className="relative z-10 w-full flex-1 outline-none">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
