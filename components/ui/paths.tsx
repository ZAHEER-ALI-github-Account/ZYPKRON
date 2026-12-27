import type { Path } from "@/lib/graphlock/graph";
import { nodeLabel } from "@/lib/steps";

/** The four real paths, one row per round. */
export function Paths({ paths }: { paths: readonly Path[] }) {
  return (
    <ol className="divide-y divide-steel border-y border-steel">
      {paths.map((path, round) => (
        <li key={round} className="flex items-center gap-4 py-2">
          <span className="tech w-14 shrink-0">Round {round + 1}</span>
          <span className="flex min-w-0 flex-1 items-center" aria-label={path.map(nodeLabel).join(", then ")} role="img">
            {path.map((node, i) => (
              <span key={node} className="flex flex-1 items-center last:flex-none">
                <span className="grid h-7 w-7 shrink-0 place-items-center border border-copper/60 font-mono text-sm text-copper">
                  {node}
                </span>
                {i < path.length - 1 && <span className="h-px flex-1 bg-copper/40" />}
              </span>
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
}
