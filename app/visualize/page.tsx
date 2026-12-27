import type { Metadata } from "next";
import { GraphExplorer } from "./graph-explorer";

export const metadata: Metadata = {
  title: "Graph view",
  description: "Follow the real path a password chooses through the GraphLock graph, step by step.",
};

export default function VisualizePage() {
  return <GraphExplorer />;
}
