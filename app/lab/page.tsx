import type { Metadata } from "next";
import { CipherLab } from "./cipher-lab";

export const metadata: Metadata = {
  title: "Cipher lab",
  description: "Try 12 classical ciphers one by one, with keys, steps and known weaknesses.",
};

export default function LabPage() {
  return <CipherLab />;
}
