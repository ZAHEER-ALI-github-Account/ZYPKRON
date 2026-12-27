import { BeforeAfter } from "@/components/home/before-after";
import { ChestSection } from "@/components/home/chest-section";
import { CipherCards } from "@/components/home/cipher-cards";
import { Limits, Team } from "@/components/home/closing";
import { GraphBoard } from "@/components/home/graph-board";
import { Hero } from "@/components/home/hero";
import { Layers } from "@/components/home/layers";

export default function Home() {
  return (
    <>
      <Hero />
      <BeforeAfter />
      <ChestSection />
      <GraphBoard />
      <CipherCards />
      <Layers />
      <Limits />
      <Team />
    </>
  );
}
