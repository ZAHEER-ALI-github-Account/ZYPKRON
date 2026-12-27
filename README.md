# ZYPKRON

ZYPKRON encrypts and decrypts text inside your browser. It uses **GraphLock**, a cipher made for this project: your password chooses the order in which six classical cipher parts run. A 3D robot, ZPK-12, shows the real steps while they happen.

It is a university Information Security project. **GraphLock is new and has not been reviewed by cryptographers, so do not rely on it alone for real secrets.** An AES-256-GCM layer is on by default.

![Home page with the ZPK-12 robot](docs/images/home.webp)

| Encrypting | Graph view | Cipher lab |
|---|---|---|
| ![The core during round 3](docs/images/encrypt.webp) | ![The path of a password](docs/images/graph.webp) | ![Twelve cipher modules](docs/images/lab.webp) |

## Name and team

Z, P and K are the team's initials: **Z**aheer Ali, **P**awan and **K**aran. The robot is called ZPK-12 because the project covers 12 classical ciphers.

## Features

- **Encrypt and decrypt** any text up to 100 KB, including Urdu and emoji. Copy, download or open a `.txt` file.
- **Trace-driven animation.** The robot follows the real path of your message. You can skip it, or turn on instant mode.
- **Graph view.** Follow a path step by step with the bytes before and after, or compare two passwords.
- **Cipher lab.** Twelve classical ciphers with keys, steps and known weaknesses.
- **How it works.** An explanation, the honest limits, and live avalanche, randomness and tamper tests.
- **Private.** There is no backend, database, analytics or account. Messages and passwords are never sent or stored.
- Works from 360 px wide, by keyboard, with reduced motion, and without WebGL.

## How GraphLock works

```mermaid
flowchart TD
  P[Password + random 16-byte salt] --> K[PBKDF2-HMAC-SHA256<br/>600,000 iterations]
  K --> C[Core key]
  K --> A[AES key]
  K --> M[MAC key]
  T[Message as UTF-8 bytes, padded to 16] --> R
  C --> R
  subgraph R[Four rounds]
    V[VIC chain, forward and backward] --> N[Six nodes, in the path chosen for this round]
  end
  R --> X[XOR with a Vernam-style keystream]
  X --> G[AES-256-GCM, on by default]
  A --> G
  G --> H[HMAC-SHA256 over header and body]
  M --> H
  H --> O[base64url text]
```

| Source cipher | Part used | Where |
|---|---|---|
| Vigenere, with the Caesar shift | A different shift per position | Node V |
| Monoalphabetic with keyword | Keyed substitution table | Node K |
| Playfair | Pair and rectangle rule on a 16x16 grid | Node P |
| Hill | 2x2 matrix mixing, mod 256 | Node H |
| Rail Fence | Zigzag reordering, 2 to 7 rails | Node R |
| Route | Clockwise spiral reordering, width 3 to 8 | Node O |
| VIC | Chain addition | Start of every round |
| Homophonic | Same message, different output, through a random salt | Setup |
| Vernam | XOR with a keystream | After the last round |

Every round visits each node once. Two pairs may not be neighbours: R and O, because both only move bytes, and K and P, because both only substitute. That leaves 336 paths per round.

Decryption checks the HMAC first and stops if it does not match. Only then does it walk every path backwards.

**Message format:** `"ZPK1" (4) | flags (1) | salt (16) | IV (12, only with AES) | body | HMAC (32)`, encoded as base64url without padding.

### What is new and what is not

The classical ciphers are old, and combining them is not a new idea. Published work already mixes Caesar, Rail Fence and Vigenere, and other work pairs a mod 256 Hill cipher with Rail Fence. Graph theory has also been used in encryption research. See [this paper](https://doi.org/10.1051/matecconf/202439201112) and [this one](https://www.jurnal.polgan.ac.id/index.php/jmp/article/download/16545/4264/32752).

GraphLock's own design is the specific combination: six cipher parts as graph nodes, two forbidden pairs, a new password-chosen path in every round, and VIC chaining between rounds. A short web search found no identical cipher.

## Limits

- GraphLock has not been reviewed by cryptographers.
- The algorithm is public. Security depends on the key (Kerckhoffs's principle).
- The secret path is not the main protection. 12.7 billion combinations is small next to a 256-bit key.
- AES-256-GCM is the reviewed layer. If GraphLock has a weakness, AES still protects the message.
- A weak password can still be guessed. PBKDF2 only slows guessing down.
- The Vernam step uses a generated keystream, so it is not a true one-time pad.
- A lost password cannot be recovered.

## Run it locally

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>. Web Crypto needs `localhost` or HTTPS, so a plain `http://` address on your network will not work.

## Tests

```bash
npm run lint
npm run typecheck
npm test            # unit tests: vectors, round trips, tampering, 12 ciphers, animation order
npm run build
npm run test:e2e    # browser tests, need Google Chrome and a finished build
npm run gate        # lint, unit tests, build and browser tests together, needs Bash
```

`tests/vectors.json` holds test vectors that also pass in the separate Python version, `reference/graphlock_ref.py`.

## Deployment

The site is static and needs no environment variables. In Vercel, choose **Add New Project**, import the repository, keep the Next.js defaults and deploy. Security headers come from `next.config.ts`.

## Optional robot model

ZPK-12 is built in code. To use your own outer shell, add `public/models/robot.glb` and build again. The coded core, eye and animations stay.

- Name the objects with any of these names. Missing ones keep the coded part: `helmet`, `visor`, `jaw`, `neck`, `collar`, `torso`, `back`, `doorLeft`, `doorRight`, `shoulderLeft`, `shoulderRight`, `armLeft`, `armRight`.
- Y is up, the robot faces +Z, the head centre is near `(0, -0.1, 0)` and the core is at `(0, -1.5, 0.2)`.
- Do not use Draco or Meshopt compression.
- **Licence:** only add a model that you made or whose licence allows this use, and credit its author here.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Three.js, React Three Fiber, GSAP, Zustand and `@noble/hashes`. AI tools helped with the design and code.

## Licence

[MIT](LICENSE)
