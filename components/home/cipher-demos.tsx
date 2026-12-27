import type { ComponentType } from "react";
import { CIPHERS } from "@/lib/ciphers";
import { codeTable } from "@/lib/ciphers/homophonic";
import { keywordAlphabet } from "@/lib/ciphers/monoalphabetic";
import { splitPairs } from "@/lib/ciphers/playfair";
import { ALPHABET, codeOf, letterOf } from "@/lib/ciphers/shared";
import { spiralOrder } from "@/lib/graphlock/nodes";
import { utf8 } from "@/lib/graphlock/bytes";

type Demo = ComponentType<{ tick: number }>;

const by = (id: string) => CIPHERS.find((c) => c.id === id)!;
/** Runs the real cipher on a short text. */
const run = (id: string, text = by(id).sample.text) => by(id).encrypt(text, by(id).sample.keys).output;

const HOT = "var(--color-hot)";
const SOFT = "var(--color-soft)";
const PAPER = "var(--color-paper)";
const move = { transition: "transform .5s cubic-bezier(.5,0,.2,1), fill .3s, opacity .3s, stroke .3s" };

function T({ x, y, children, fill = SOFT, size = 16 }: { x: number; y: number; children: React.ReactNode; fill?: string; size?: number }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={size} fill={fill} style={move} className="font-mono">
      {children}
    </text>
  );
}

/** Two alphabets, one shifted. The window stops at each letter of the word. */
const shift = (id: string): Demo =>
  function Shift({ tick }) {
    const word = by(id).sample.text.replace(/[^A-Z]/gi, "").toUpperCase().slice(0, 5);
    const out = run(id, word);
    const i = tick % word.length;
    const c = codeOf(word[i]);
    return (
      <>
        <rect x="96" y="14" width="28" height="62" fill="none" stroke={HOT} strokeWidth="1.5" />
        {[-3, -2, -1, 0, 1, 2, 3].map((d) => (
          <g key={d}>
            <T x={110 + d * 30} y={38} fill={d ? SOFT : PAPER}>
              {letterOf(c + d)}
            </T>
            <T x={110 + d * 30} y={66} fill={d ? SOFT : HOT}>
              {letterOf(codeOf(out[i]) + d)}
            </T>
          </g>
        ))}
        {[...word].map((w, n) => (
          <T key={n} x={74 + n * 18} y={108} fill={n <= i ? HOT : PAPER}>
            {n <= i ? out[n] : w}
          </T>
        ))}
      </>
    );
  };

const Mono: Demo = ({ tick }) => {
  const word = "HELLO";
  const out = run("monoalphabetic", word);
  const i = tick % 5;
  return [...word].map((c, n) => {
    const on = n === i || word[n] === word[i];
    return (
      <g key={n}>
        <T x={34 + n * 38} y={34} fill={on ? PAPER : SOFT}>
          {c}
        </T>
        <path d={`M${34 + n * 38} 46V80`} stroke={on ? HOT : "var(--color-line)"} strokeWidth={on ? 2 : 1} style={move} />
        <T x={34 + n * 38} y={104} fill={on ? HOT : SOFT}>
          {out[n]}
        </T>
      </g>
    );
  });
};

const Keyword: Demo = ({ tick }) => {
  const row = keywordAlphabet("SECURITY");
  const word = "CABLE";
  const at = codeOf(word[tick % 5]);
  return (
    <>
      <rect x={6 + at * 16} y="22" width="16" height="66" fill="none" stroke={HOT} strokeWidth="1.5" style={move} />
      {Array.from({ length: 13 }, (_, n) => (
        <g key={n}>
          <T x={14 + n * 16} y={42} size={14} fill={n === at ? PAPER : SOFT}>
            {ALPHABET[n]}
          </T>
          <T x={14 + n * 16} y={78} size={14} fill={n === at ? HOT : n < 8 ? PAPER : SOFT}>
            {row[n]}
          </T>
        </g>
      ))}
      <path d="M6 96H134" stroke={HOT} strokeWidth="1.5" />
      <T x={70} y={114} size={12}>
        the keyword
      </T>
    </>
  );
};

const E_CODES = codeTable(by("homophonic").sample.keys)[4];
const Homophonic: Demo = ({ tick }) => {
  const pick = (tick * 5) % E_CODES.length;
  return (
    <>
      <T x={36} y={74} size={34} fill={PAPER}>
        E
      </T>
      {E_CODES.map((code, n) => {
        const [x, y] = [98 + (n % 4) * 32, 36 + Math.floor(n / 4) * 32];
        return (
          <g key={code}>
            {n === pick && <path d={`M54 62L${x - 12} ${y - 5}`} stroke={HOT} strokeWidth="1.5" />}
            <T x={x} y={y} fill={n === pick ? HOT : SOFT}>
              {code}
            </T>
          </g>
        );
      })}
    </>
  );
};

const PAIRS = splitPairs("HIDETHEGOLD");
const PAIRS_OUT = run("playfair", "HIDETHEGOLD");
const SQUARE = by("playfair").encrypt("HI", by("playfair").sample.keys).steps[0].lines.join(" ").split(" ");
const Playfair: Demo = ({ tick }) => {
  const i = tick % PAIRS.length;
  const out = PAIRS_OUT.slice(i * 2, i * 2 + 2);
  return (
    <>
      {SQUARE.map((c, n) => {
        const [x, y] = [18 + (n % 5) * 23, 24 + Math.floor(n / 5) * 23];
        const plain = PAIRS[i].includes(c);
        const cipher = out.includes(c);
        return (
          <g key={c}>
            <rect x={x - 10} y={y - 16} width="21" height="21" fill={cipher ? HOT : "transparent"} stroke={plain ? HOT : "transparent"} style={move} />
            <T x={x} y={y} size={14} fill={cipher ? "var(--color-ink)" : plain ? PAPER : SOFT}>
              {c}
            </T>
          </g>
        );
      })}
      <T x={172} y={52} size={20} fill={PAPER}>
        {PAIRS[i]}
      </T>
      <path d="M172 62V74" stroke={HOT} strokeWidth="2" />
      <T x={172} y={96} size={20} fill={HOT}>
        {out}
      </T>
    </>
  );
};

const Hill: Demo = ({ tick }) => {
  const [text, key] = [by("hill").sample.text, by("hill").sample.keys.key];
  const out = run("hill");
  const i = tick % 3;
  return (
    <>
      <path d="M12 14H6V110H12M114 14H120V110H114M142 14H136V110H142M160 14H166V110H160" fill="none" stroke="var(--color-line)" />
      <rect x="10" y={18 + i * 31} width="106" height="26" fill="none" stroke={HOT} style={move} />
      {[...key].map((c, n) => (
        <T key={n} x={30 + (n % 3) * 34} y={36 + Math.floor(n / 3) * 31} fill={Math.floor(n / 3) === i ? PAPER : SOFT}>
          {codeOf(c)}
        </T>
      ))}
      {[...text].map((c, n) => (
        <T key={c} x={151} y={36 + n * 31} fill={PAPER}>
          {c}
        </T>
      ))}
      {[...out].map((c, n) => (
        <T key={n} x={196} y={36 + n * 31} fill={n === i ? HOT : SOFT}>
          {c}
        </T>
      ))}
      <T x={178} y={67}>
        =
      </T>
    </>
  );
};

const Vigenere: Demo = ({ tick }) => {
  const text = "ATTACK";
  const out = run("vigenere", text);
  const i = tick % 6;
  return (
    <>
      <rect x={18 + i * 31} y="14" width="28" height="100" fill="none" stroke={HOT} strokeWidth="1.5" style={move} />
      {[...text].map((c, n) => (
        <g key={n}>
          <T x={32 + n * 31} y={36} fill={PAPER}>
            {c}
          </T>
          <T x={32 + n * 31} y={68}>
            {"LEMON"[n % 5]}
          </T>
          <T x={32 + n * 31} y={102} fill={n === i ? HOT : SOFT}>
            {out[n]}
          </T>
        </g>
      ))}
    </>
  );
};

const bits = (n: number) => n.toString(2).padStart(8, "0");
const Vernam: Demo = ({ tick }) => {
  const i = tick % 5;
  const [m, k] = [utf8("HELLO")[i], utf8("XMCKL")[i]];
  return [bits(m), bits(k), bits(m ^ k)].map((row, r) => (
    <g key={r}>
      <T x={22} y={36 + r * 34} fill={r === 2 ? HOT : PAPER}>
        {["HELLO"[i], "XMCKL"[i], "="][r]}
      </T>
      {[...row].map((b, n) => (
        <rect key={n} x={46 + n * 20} y={22 + r * 34} width="15" height="17" fill={b === "1" ? (r === 2 ? HOT : SOFT) : "transparent"} stroke="var(--color-line)" style={move} />
      ))}
    </g>
  ));
};

const Vic: Demo = ({ tick }) => {
  const [plain, out] = by("vic").encrypt("ATTACK", by("vic").sample.keys).steps[2].lines;
  const i = tick % plain.length;
  return (
    <>
      {[...plain].map((d, n) => (
        <g key={n}>
          <T x={26 + n * 24} y={36} fill={PAPER}>
            {d}
          </T>
          <T x={26 + n * 24} y={66}>
            {"0452"[n % 4]}
          </T>
          <T x={26 + n * 24} y={104} fill={n <= i ? HOT : "transparent"}>
            {out[n]}
          </T>
        </g>
      ))}
      <path d="M14 78H206" stroke="var(--color-line)" />
    </>
  );
};

const RailFence: Demo = ({ tick }) => {
  const word = "WEAREDISCOV";
  const rail = tick % 3;
  const at = [...word].map((_, n) => [20 + n * 18, 28 + [0, 1, 2, 1][n % 4] * 34, [0, 1, 2, 1][n % 4]]);
  return (
    <>
      <polyline points={at.map(([x, y]) => `${x},${y - 5}`).join(" ")} fill="none" stroke="var(--color-line)" />
      <path d={`M8 ${23 + rail * 34}H212`} stroke={HOT} strokeOpacity=".5" strokeWidth="22" />
      {[...word].map((c, n) => (
        <T key={n} x={at[n][0]} y={at[n][1]} fill={at[n][2] === rail ? PAPER : SOFT}>
          {c}
        </T>
      ))}
    </>
  );
};

const GRID = "HELLOWORLDXX";
const SPIRAL = spiralOrder(12, 4);
const Route: Demo = ({ tick }) => {
  const place = (n: number) => [50 + (n % 4) * 40, 30 + Math.floor(n / 4) * 36];
  const lit = (tick * 2) % 14;
  return (
    <>
      <polyline points={Array.from(SPIRAL.slice(0, lit + 1), (n) => place(n).map((v, a) => v - a * 5).join(",")).join(" ")} fill="none" stroke={HOT} strokeWidth="22" strokeOpacity=".45" />
      {[...GRID].map((c, n) => (
        <T key={n} x={place(n)[0]} y={place(n)[1]} fill={SPIRAL.indexOf(n) <= lit ? PAPER : SOFT}>
          {c}
        </T>
      ))}
    </>
  );
};

export const DEMO: Record<string, Demo> = {
  caesar: shift("caesar"),
  rot13: shift("rot13"),
  monoalphabetic: Mono,
  "monoalphabetic-keyword": Keyword,
  homophonic: Homophonic,
  playfair: Playfair,
  hill: Hill,
  vigenere: Vigenere,
  vernam: Vernam,
  vic: Vic,
  "rail-fence": RailFence,
  route: Route,
};
