import type { Metadata } from "next";
import styles from "@/components/pages/pages.module.css";
import { ButtonLink } from "@/components/ui/button";
import { NODES, PATHS } from "@/lib/graphlock/graph";
import { CIPHER_NAME, STEP_INFO } from "@/lib/steps";
import { GraphExplorer } from "./graph-explorer";

export const metadata: Metadata = {
  title: "Graph view",
  description: "Follow the real path a password chooses through the GraphLock graph, step by step.",
};

/** All orders of six nodes. */
const ORDERS = 720;

export default function VisualizePage() {
  return (
    <>
      <GraphExplorer />
      <section className={`${styles.band} ${styles.dark}`} aria-labelledby="ways-title">
        <h2 id="ways-title" className="title-xl">
          Why there are {PATHS.length} paths
        </h2>
        <div className={styles.sum}>
          <div>
            <b>{ORDERS}</b>
            <span>orders for six nodes, if every link were allowed</span>
          </div>
          <em aria-label="minus">−</em>
          <div>
            <b>{ORDERS - PATHS.length}</b>
            <span>orders that put a forbidden pair side by side</span>
          </div>
          <em aria-label="equals">=</em>
          <div>
            <b>{PATHS.length}</b>
            <span>paths the key can choose from, again in every round</span>
          </div>
        </div>
        <ul className={styles.nodes}>
          {NODES.map((id) => (
            <li key={id}>
              <span className={styles.hex} aria-hidden="true">
                {id}
              </span>
              <div>
                <h3>{CIPHER_NAME[id]}</h3>
                <p>{STEP_INFO[id].does}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className={styles.pairs}>
          <div>
            <h3>
              Rail Fence <span>may not touch</span> Route
            </h3>
            <p>Both only move bytes. Two moves in a row are just one bigger move.</p>
          </div>
          <div>
            <h3>
              Keyword <span>may not touch</span> Playfair
            </h3>
            <p>Both only swap values for other values. Side by side, they would do nearly the same work twice.</p>
          </div>
        </div>
        <div className="mt-12 flex flex-wrap gap-3">
          <ButtonLink href="/app" look="primary">
            Encrypt a message
          </ButtonLink>
          <ButtonLink href="/lab">Try each cipher alone</ButtonLink>
        </div>
      </section>
    </>
  );
}
