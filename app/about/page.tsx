import type { Metadata } from "next";
import { LiveTests } from "./live-tests";

export const metadata: Metadata = {
  title: "How it works",
  description: "GraphLock explained step by step, with its message format, honest limits and live tests.",
};

const STEPS: { part: string; title: string; body: string }[] = [
  {
    part: "Visor",
    title: "The password becomes keys",
    body: "A random 16-byte salt is mixed with the password. PBKDF2 repeats this 600,000 times to slow down guessing, then gives three separate keys: one for GraphLock, one for the seal and one for AES.",
  },
  {
    part: "Neck cables",
    title: "The message becomes bytes",
    body: "Text turns into UTF-8 bytes, so Urdu and emoji work. Extra bytes fill the message to a multiple of 16. Each extra byte says how many were added, so they can be removed later.",
  },
  {
    part: "Core rings",
    title: "Four rounds begin with a chain",
    body: "Each round starts with chain addition from the VIC cipher. Every byte is added to its neighbour, forwards and then backwards, so one small change reaches the whole message.",
  },
  {
    part: "Core nodes",
    title: "The path runs through six nodes",
    body: "The key picks one of 336 paths for each round. A path visits every node once. Rail Fence and Route may not be neighbours, because both only move bytes. Neither may the table and Playfair, because both only substitute.",
  },
  {
    part: "Chest armour",
    title: "Keystream and AES close around it",
    body: "The result is combined with a keystream using XOR. If the AES switch is on, AES-256-GCM then encrypts all of it again with its own key.",
  },
  {
    part: "Collar lock",
    title: "A seal goes on last",
    body: "HMAC-SHA256 signs the header and the body. Decryption checks this seal first and stops if anything is different. Only then does it walk every path backwards.",
  },
];

const SOURCES = [
  ["Vigenere, with the Caesar shift", "A different shift per position", "Node V"],
  ["Monoalphabetic with keyword", "Keyed substitution table", "Node K"],
  ["Playfair", "Pair and rectangle rule on a 16x16 grid", "Node P"],
  ["Hill", "2x2 matrix mixing, mod 256", "Node H"],
  ["Rail Fence", "Zigzag reordering, 2 to 7 rails", "Node R"],
  ["Route", "Clockwise spiral reordering, width 3 to 8", "Node O"],
  ["VIC", "Chain addition", "Start of every round"],
  ["Homophonic", "One message, many outputs, through a random salt", "Setup"],
  ["Vernam", "XOR with a keystream", "After the last round"],
];

const FORMAT = [
  ["ZPK1", "4 bytes"],
  ["flags", "1 byte"],
  ["salt", "16 bytes"],
  ["IV", "12 bytes, only with AES"],
  ["body", "your message, encrypted"],
  ["HMAC", "32 bytes"],
];

const LIMITS = [
  "GraphLock is new and has not been reviewed by cryptographers.",
  "The algorithm is public. Security depends only on the key, which is Kerckhoffs's principle.",
  "The secret path is not the main protection. 12.7 billion path combinations is small next to a 256-bit key.",
  "AES-256-GCM is the reviewed layer. If GraphLock has a weakness, AES still protects the message.",
  "A weak password can still be guessed. PBKDF2 only slows guessing down.",
  "The Vernam step uses a generated keystream, so it is not a true one-time pad.",
];

const TEAM = [
  ["Z", "Zaheer Ali"],
  ["P", "Pawan"],
  ["K", "Karan"],
];

const link = "text-copper underline decoration-copper/40 underline-offset-4 hover:decoration-copper";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[1520px] px-4 pt-8 sm:px-8 lg:pt-12">
      <div className="stage-space" />
      <div data-exploded className="lg:w-[46%] lg:max-w-xl">
        <h1 className="title-xl">How a message gets locked</h1>
        <p className="mt-4 text-lg text-ash">
          Scroll to take ZPK-12 apart. Each part stands for one step of the encryption.
        </p>
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.part} data-part={i} className="flex min-h-[60svh] flex-col justify-center py-10 lg:min-h-[85svh]">
              <p className="tech mb-4 flex items-center gap-3">
                <span className="text-copper">
                  0{i + 1} / 0{STEPS.length}
                </span>
                <span className="h-px w-10 bg-steel" />
                {s.part}
              </p>
              <h2 className="title-xl">{s.title}</h2>
              <p className="mt-4 text-lg leading-relaxed text-ash">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="relative -mx-4 space-y-20 border-t border-steel bg-void px-4 py-20 sm:-mx-8 sm:px-8">
        <section aria-labelledby="tests">
          <h2 id="tests" className="title-xl">
            Test it yourself
          </h2>
          <p className="mt-3 mb-8 max-w-2xl text-ash">These run the real code in your browser, on sample text.</p>
          <LiveTests />
        </section>

        <section aria-labelledby="sources">
          <h2 id="sources" className="title-xl mb-6">
            What came from which cipher
          </h2>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="sources">
            <table className="w-full min-w-[34rem] max-w-4xl text-left">
              <thead className="border-b border-copper text-sm">
                <tr>
                  <th className="py-2 pr-4">Cipher</th>
                  <th className="py-2 pr-4">Part used</th>
                  <th className="py-2">Where</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel">
                {SOURCES.map(([cipher, part, where]) => (
                  <tr key={cipher}>
                    <td className="py-2.5 pr-4">{cipher}</td>
                    <td className="py-2.5 pr-4 text-ash">{part}</td>
                    <td className="py-2.5 text-copper">{where}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-2xl text-ash">
            ROT-13 and the monoalphabetic cipher without a keyword are in the lab only. ROT-13 has no
            key, and the second one would repeat node K.
          </p>
        </section>

        <section aria-labelledby="format">
          <h2 id="format" className="title-xl mb-6">
            Inside an encrypted message
          </h2>
          <ol className="grid max-w-5xl gap-px border border-steel bg-steel xs:grid-cols-2 md:grid-cols-6">
            {FORMAT.map(([name, size]) => (
              <li key={name} className="bg-graphite p-4">
                <p className="font-mono text-copper">{name}</p>
                <p className="mt-1 text-sm text-ash">{size}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 max-w-2xl text-ash">
            Everything is joined and written as base64url text, so it is safe to paste into a chat or
            an email.
          </p>
        </section>

        <section aria-labelledby="limits" className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
          <div>
            <h2 id="limits" className="title-xl mb-6">
              Honest limits
            </h2>
            <ul className="space-y-3">
              {LIMITS.map((l) => (
                <li key={l} className="border-l-2 border-copper pl-4 text-ash">
                  {l}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="title-xl mb-6">What is new, and what is not</h2>
            <div className="space-y-4 text-ash">
              <p>
                The classical ciphers are old, and combining them is not a new idea. Published work
                already{" "}
                <a className={link} href="https://doi.org/10.1051/matecconf/202439201112">
                  mixes Caesar, Rail Fence and Vigenere
                </a>
                , and other work{" "}
                <a className={link} href="https://www.jurnal.polgan.ac.id/index.php/jmp/article/download/16545/4264/32752">
                  pairs a mod 256 Hill cipher with Rail Fence
                </a>
                . Graph theory has also been used in encryption research.
              </p>
              <p>
                GraphLock&apos;s own design is the specific combination: six cipher parts as graph
                nodes, two forbidden pairs, a new password-chosen path in every round, and VIC
                chaining between rounds. A short web search found no identical cipher.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="team">
          <h2 id="team" className="title-xl mb-6">
            The name and the team
          </h2>
          <ul className="flex flex-wrap gap-x-12 gap-y-6">
            {TEAM.map(([letter, name]) => (
              <li key={name} className="flex items-center gap-4">
                <span className="font-display text-4xl text-copper">{letter}</span>
                <span className="text-lg">{name}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-2xl text-ash">
            ZYPKRON carries our initials, and so does the robot. The 12 in ZPK-12 stands for the
            twelve classical ciphers in the lab.
          </p>
        </section>
      </div>
    </div>
  );
}
