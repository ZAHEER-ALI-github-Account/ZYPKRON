import type { Metadata } from "next";
import { CipherConsole } from "./cipher-console";

export const metadata: Metadata = {
  title: "Encrypt and decrypt",
  description: "Encrypt or decrypt text with GraphLock and AES-256-GCM. Nothing leaves your browser.",
};

export default function AppPage() {
  return <CipherConsole />;
}
