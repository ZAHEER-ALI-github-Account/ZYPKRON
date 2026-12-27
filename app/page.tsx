import { ButtonLink } from "@/components/ui/button";
import { NODES, PATHS, ROUNDS } from "@/lib/graphlock/graph";
import { CIPHERS } from "@/lib/ciphers";
import { STEP_INFO } from "@/lib/steps";

const FACTS = [
  [CIPHERS.length, "classical ciphers"],
  [NODES.length, "nodes in the graph"],
  [ROUNDS, "rounds"],
  [PATHS.length, "possible paths per round"],
] as const;

function Chapter({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section data-chapter={n} className="flex min-h-[86svh] items-end py-16 lg:min-h-svh lg:items-center">
      <div className="max-w-md">
        <p className="tech mb-5 flex items-center gap-3">
          <span className="text-copper">0{n} / 04</span>
          <span className="h-px w-16 bg-steel" />
        </p>
        <h2 className="title-xl">{title}</h2>
        <div className="mt-5 text-lg leading-relaxed text-ash">{children}</div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="mx-auto max-w-[1520px] px-4 sm:px-8">
      <div className="stage-space" />
      <section data-chapter={0} className="flex flex-col justify-end pt-6 pb-8 lg:min-h-[calc(100svh-4rem)] lg:pt-0">
        <div className="lg:mb-auto lg:pt-[21svh]">
          <h1 className="font-display text-[clamp(2.3rem,6.6vw,6.4rem)] leading-none">ZYPKRON</h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ash">
            Lock a message inside your browser with six classical ciphers. Your password chooses the
            order they run in.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/app" look="primary">
              Encrypt a message
            </ButtonLink>
            <ButtonLink href="/visualize">See the graph</ButtonLink>
          </div>
        </div>
        <dl className="mt-10 grid max-w-xl grid-cols-2 gap-x-6 gap-y-4 border-t border-steel pt-5 sm:grid-cols-4">
          {FACTS.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm leading-snug text-ash">{label}</dt>
              <dd className="font-display text-xl">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Chapter n={1} title="The armour opens">
        <p>
          ZPK-12 carries the GraphLock Core in its chest. Four rings turn around it, one for each
          round of encryption.
        </p>
      </Chapter>
      <Chapter n={2} title="Six nodes, six old ciphers">
        <p>Each node does one job taken from a classical cipher.</p>
        <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 text-base">
          {NODES.map((id) => (
            <li key={id} className="flex items-baseline gap-3 border-t border-steel pt-2">
              <span className="font-mono text-copper">{id}</span>
              <span className="text-bone">{STEP_INFO[id].source.replace(" with keyword", "")}</span>
            </li>
          ))}
        </ul>
      </Chapter>
      <Chapter n={3} title="Your password draws the path">
        <p>
          In every round, the message visits all six nodes once. A different password gives a
          different route, and two pairs of nodes may never be neighbours.
        </p>
      </Chapter>
      <Chapter n={4} title="Locked, sealed, checked">
        <p>
          AES-256-GCM adds a well-reviewed outer layer. A final seal detects a wrong password or any
          changed character before anything is decrypted.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/app" look="primary">
            Encrypt a message
          </ButtonLink>
          <ButtonLink href="/about">How it works</ButtonLink>
        </div>
      </Chapter>
    </div>
  );
}
