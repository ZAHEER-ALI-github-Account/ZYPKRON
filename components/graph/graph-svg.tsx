import { FORBIDDEN, isAllowed, NODES, type NodeId, type Path } from "@/lib/graphlock/graph";
import type { StepId } from "@/lib/graphlock/trace";
import { STEP_INFO } from "@/lib/steps";

const R = 150;
/** Node order around the ring. */
const ORDER: NodeId[] = ["V", "K", "P", "H", "R", "O"];
const POINT = Object.fromEntries(
  ORDER.map((id, i) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return [id, [Math.round(Math.cos(a) * R * 1.12), Math.round(Math.sin(a) * R)]];
  }),
) as Record<NodeId, [number, number]>;

const EDGES = NODES.flatMap((a, i) => NODES.slice(i + 1).map((b) => [a, b] as const));

export function GraphSvg({
  path,
  active,
  title,
}: {
  path: Path;
  /** The step that is running now. Edges up to it are lit. */
  active?: StepId;
  title: string;
}) {
  const reached = active === "VIC" ? -1 : active === "VERNAM" || !active ? 5 : path.indexOf(active);
  return (
    <svg viewBox="-235 -205 470 420" role="img" aria-label={title} className="h-auto w-full">
      {EDGES.filter(([a, b]) => isAllowed(a, b)).map(([a, b]) => (
        <line key={a + b} x1={POINT[a][0]} y1={POINT[a][1]} x2={POINT[b][0]} y2={POINT[b][1]} stroke="#6a7077" />
      ))}
      {FORBIDDEN.map(([a, b]) => {
        const [x, y] = [(POINT[a][0] + POINT[b][0]) / 2, (POINT[a][1] + POINT[b][1]) / 2];
        return (
          <g key={a + b} stroke="#ff6b6b">
            <line x1={POINT[a][0]} y1={POINT[a][1]} x2={POINT[b][0]} y2={POINT[b][1]} strokeDasharray="3 7" />
            <circle cx={x} cy={y} r="11" fill="#1b1d20" />
            <path d={`M${x - 4} ${y - 4}l8 8m0-8l-8 8`} strokeWidth="2" />
          </g>
        );
      })}
      {path.slice(1).map((node, i) => {
        const [from, to] = [POINT[path[i]], POINT[node]];
        return (
          <line
            key={node}
            x1={from[0]}
            y1={from[1]}
            x2={to[0]}
            y2={to[1]}
            stroke={i < reached ? "#ff7a1a" : "#ff7a1a"}
            strokeWidth={i < reached ? 4 : 1.5}
            strokeOpacity={i < reached ? 1 : 0.55}
          />
        );
      })}
      {NODES.map((id) => {
        const [x, y] = POINT[id];
        const on = active === id;
        const position = path.indexOf(id) + 1;
        return (
          <g key={id} transform={`translate(${x} ${y})`}>
            <path
              d="M-24-32h40l16 16v40l-8 8h-40l-16-16v-40z"
              fill={on ? "#ff7a1a" : "#34383d"}
              stroke={on ? "#ff7a1a" : "#ff7a1a"}
              strokeWidth="1.5"
            />
            <text textAnchor="middle" y="1" fontSize="22" fontWeight="600" fill={on ? "#1b1d20" : "#f2f0ec"} className="font-mono">
              {id}
            </text>
            <text textAnchor="middle" y="19" fontSize="12.5" fontWeight={on ? 600 : 400} fill={on ? "#1b1d20" : "#c3c7cc"}>
              {STEP_INFO[id].name}
            </text>
            <g transform="translate(-30 -34)">
              <circle r="11" fill="#ff7a1a" />
              <text textAnchor="middle" y="4.5" fontSize="13" fontWeight="700" fill="#1b1d20">
                {position}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
