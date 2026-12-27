# ZYPKRON: Build Specification

> **Changed on 2026-12-27:** `REDESIGN.md` replaces sections 5, 6.1, Phase 5 and the robot parts of 6.2 and 6.5 of this file. There is no coded robot body and no `robot.glb`. Everything else here still applies.

You are Claude Code, working inside the project folder that contains this file and a `theme/` folder. Build the complete project described here, test it, and leave it ready for GitHub and Vercel.

- **Website:** ZYPKRON
- **Name meaning:** Z, P and K are the team's initials: **Z**aheer Ali, **P**awan, **K**aran. The spelling is always `ZYPKRON`.
- **Robot:** ZPK-12 (the team's initials plus the 12 classical ciphers)
- **New cipher:** GraphLock, a password-driven graph of classical cipher parts
- **Context:** university Information Security project. It must work correctly, look spectacular, and be easy to explain in a viva.

## 0. How to work

1. Read this whole file first. Then open and look at every image in `theme/`.
2. Work through the phases in section 9 in order. Run each phase's gate before moving on. If a gate fails, fix it; never skip or weaken a test.
3. Continue from phase to phase without asking, with **one planned stop: the robot approval at the end of Phase 5**. Otherwise stop only if you are truly blocked or need something only the user has.
4. Keep `PROGRESS.md` updated (done, next, known issues) so a new session can resume from it.
5. Commit locally at the end of each phase. **Never push, create a remote, or deploy without the user's yes.**
6. Section 3 and Appendix A define the cipher exactly. If prose and Appendix A disagree, Appendix A wins. Do not "improve" the algorithm: the test vectors would break.
7. Talk to the user in simple Roman Urdu mixed with English. The website and code are in English.

## 1. What we are building

A browser-only web app that:
- encrypts and decrypts text with GraphLock, with an optional AES-256-GCM outer layer (on by default)
- shows the real encryption happening inside a 3D robot
- shows the password-chosen path through a 3D graph
- has a lab where each of the 12 listed ciphers works separately

**Privacy rule:** all cryptography runs in the browser. No backend, API routes, database, analytics or accounts. Messages and passwords never go to a server, URL, console log, localStorage or sessionStorage.

## 2. Stack

- Next.js (App Router), TypeScript in strict mode, Tailwind CSS
- Three.js, React Three Fiber, drei, and `@react-three/postprocessing`
- GSAP with ScrollTrigger for page and timeline animation
- Zustand for small UI state (never store passwords in it)
- `@noble/hashes` for synchronous HMAC-SHA256; Web Crypto for PBKDF2, AES-GCM and random bytes
- Vitest for tests, plus one Playwright smoke test

Install current stable versions that are compatible with each other. In particular, the React Three Fiber major version must match the React major version. Commit the lockfile.

## 3. GraphLock v1

### 3.1 The idea

A fixed order of ciphers (including an odd/even pattern) is the same for everyone. In GraphLock the password chooses the order. Six cipher parts are nodes in a graph, and each round walks a path that visits every node exactly once.

### 3.2 What comes from which cipher

| Source | Part used | Where |
|---|---|---|
| Vigenere (includes the Caesar shift) | A different shift per position | Node `V` |
| Monoalphabetic with keyword | Keyed substitution table | Node `K` |
| Playfair | Pair and rectangle rule on a 16x16 grid | Node `P` |
| Hill | 2x2 matrix mixing, mod 256 | Node `H` |
| Rail Fence | Zigzag reordering, 2 to 7 rails | Node `R` |
| Route | Clockwise spiral reordering, width 3 to 8 | Node `O` |
| VIC | Chain addition | Start of every round |
| Homophonic | Same message gives different output, through a random salt | Setup |
| Vernam | XOR with a keystream | After the last round |

ROT-13 and the monoalphabetic cipher without a keyword are in the Lab only. ROT-13 has no key, and the second duplicates node `K`.

### 3.3 Graph rules

- Nodes, in this exact order: `V K P H R O`
- `R` and `O` may not be neighbours (both only move positions)
- `K` and `P` may not be neighbours (both only substitute)
- This leaves **336 valid paths per round**, or 336^4 = 12,745,506,816 combinations over 4 rounds
- Paths are listed in lexicographic order by node index, so index 0 is `VKHRPO` and index 335 is `OHRPVK`

### 3.4 Encryption

1. Normalise the password to Unicode NFKC, then UTF-8. The message is UTF-8 bytes, so Urdu and emoji work.
2. Create a random 16-byte salt. PBKDF2-HMAC-SHA256 with 600,000 iterations gives 96 bytes: core key, MAC key and AES key, 32 bytes each.
3. Pad to a multiple of 16. Always add 1 to 16 bytes, each equal to the pad length.
4. For rounds 0 to 3: VIC chain forward, VIC chain backward, then the six nodes in the path order for that round.
5. XOR with the Vernam-style keystream.
6. If AES is on, encrypt that result with AES-256-GCM using a random 12-byte IV. The header is the additional authenticated data.
7. Compute HMAC-SHA256 over header and body, and append it.

Every subkey is `prf(coreKey, label, length)`. Labels are `path{r}`, `vic{r}`, `{r}{node}` (for example `0V`) and `vernam`.

### 3.5 Message format

```
"ZPK1" (4) | flags (1) | salt (16) | iv (12, only if flags = 1) | body | hmac (32)
flags: 0 = GraphLock only, 1 = GraphLock + AES-256-GCM
```

Encode as base64url without padding.

### 3.6 Decryption

Check the format, derive the keys, then **verify the HMAC before decrypting anything**. After that: undo AES if used, undo the keystream, run rounds 3 to 0 with each path reversed, and undo the VIC chain at the end of each round.

If the HMAC fails, say: "Access denied: wrong password or altered message." The app cannot tell which of the two happened, so never claim to know.

### 3.7 Implementation rules

- Use generic byte arrays (`Uint8Array`). Keep every value in 0 to 255, and handle negative modulo correctly.
- Read the 8-byte path number with `BigInt`.
- Run PBKDF2 and the cipher in a Web Worker so animation never freezes.
- Compare HMACs without early exit.
- Use `crypto.getRandomValues`. `Math.random` is allowed only for visual effects.
- Generate a new salt and IV for every encryption. Production functions must not accept them from the UI; only an internal function used by tests may.
- Limit messages to 100 KB and show a clear error above that. Limit pasted ciphertext to 256 KB.
- Require a password of at least 8 characters when encrypting. Show a strength hint and a "generate strong password" button. When decrypting, accept any non-empty password.
- Provide `encryptWithTrace` and `decryptWithTrace`. A trace holds round, step, path and the first 32 bytes after each step, and lives in memory only.

### 3.8 Honest claims

GraphLock is new and has not been reviewed by cryptographers. **Never write "unbreakable", "100% secure" or "world's most secure" anywhere.** Use these points instead:
- The algorithm is public and security depends on the key (Kerckhoffs's principle).
- The secret path is not the main protection. 12.7 billion combinations is small next to a 256-bit key.
- AES-256-GCM is the reviewed layer. If GraphLock has a weakness, AES still protects the message.
- A weak password can still be guessed. PBKDF2 only slows guessing down.
- The Vernam step uses a generated keystream, so it is not a true one-time pad.

### 3.9 What is new and what is not

Use this wording in the README, `/about` and VIVA:
- The classical ciphers are old, and combining them is not a new idea. Published work already mixes Caesar, Rail Fence and Vigenere, and other work pairs a mod 256 Hill cipher with Rail Fence. Graph theory has also been used in encryption research.
- GraphLock's own design is the specific combination: six cipher parts as graph nodes, two forbidden pairs, a new password-chosen path in every round, and VIC chaining between rounds.
- Say "a short web search found no identical cipher". **Never say "world's first" or "never done before".**
- Related work to link: <https://doi.org/10.1051/matecconf/202439201112> and <https://www.jurnal.polgan.ac.id/index.php/jmp/article/download/16545/4264/32752>

## 4. Cipher Lab: the 12 ciphers

Each cipher gets encrypt, decrypt, key inputs with validation, a short explanation, a step view, its known weakness, and "Part used in GraphLock".

Default text handling: uppercase A to Z. For ciphers that keep layout (1 to 4 and 8), pass other characters through unchanged, and do not advance the Vigenere key on them. For the rest, remove unsupported characters and tell the user.

| # | Cipher | Rules | Required test |
|---|---|---|---|
| 1 | Caesar | Shift 0 to 25 | `HELLO`, 3 → `KHOOR` |
| 2 | ROT-13 | No key | `HELLO` → `URYYB` |
| 3 | Monoalphabetic, no keyword | 26-letter alphabet with a random generator | `HELLO`, `QWERTYUIOPASDFGHJKLZXCVBNM` → `ITSSG` |
| 4 | Monoalphabetic, keyword | Keyword without repeats, then the remaining letters | `HELLO`, `SECURITY` → `YRFFJ` |
| 5 | Homophonic | 100 codes 00 to 99, shared out by English letter frequency, every letter gets at least one, shuffled by a key phrase; pick a code at random each time | Round trip, and repeated `E` gives more than one code |
| 6 | Playfair | 5x5, I/J together; split doubles with X (Q if the letter is X); pad the same way | `HIDETHEGOLDINTHETREESTUMP`, `PLAYFAIREXAMPLE` → `BMODZBXDNABEKUDMUIXMMOUVIF` |
| 7 | Hill | 2x2 or 3x3 mod 26, column vectors; reject keys with no inverse; pad with X | `ACT`, `GYBNQKURP` → `POH` |
| 8 | Vigenere | Repeating keyword | `ATTACKATDAWN`, `LEMON` → `LXFOPVEFRNHR` |
| 9 | Vernam | XOR of UTF-8 bytes, hex output; key at least as long as the message; generate-key button; warn about key reuse | `HELLO`, `XMCKL` → `10080f0703` |
| 10 | VIC (simplified) | Straddling checkerboard, then digit addition mod 10 without carrying | See below |
| 11 | Rail Fence | Rails 2 to 10 | `WEAREDISCOVEREDFLEEATONCE`, 3 → `WECRLTEERDSOEEFEAOCAIVDEN` |
| 12 | Route | Fill rows, pad with X, read a clockwise spiral from top-left | `HELLOWORLD`, width 4 → `HELLRXXDLOWO` |

Playfair and padded ciphers cannot always tell added X letters from real ones. Say so in the interface instead of silently removing them.

**VIC note:** label it "simplified teaching version", because the full spy cipher also has complex key generation and two transpositions. Checkerboard: top row for digits 0 to 9 is `E T _ A O N _ R I S` (blank at 2 and 6), row 2 is `BCDFGHJKLM`, row 6 is `PQ/UVWXYZ.`. Test: `ATTACKATDAWN` → `3113212731223655`, then key `0452` → `3565257935743007`.

## 5. Visual direction

### 5.1 Using `theme/`

The images are **style references only**. Take the mood: matte black machinery, copper and gold accents, sharp cut corners, wide headings, thin technical lines, studio lighting. Do not copy their robots, layouts, logos, brand names or text, and never place, trace, upscale or use the images as textures on the website. They are small and blurry, and they belong to other designers. ZPK-12 must be an original design. Add `theme/` to `.gitignore`, because the images belong to other designers.

### 5.2 Design tokens

| Token | Value | Use |
|---|---|---|
| `void` | `#08090B` | Page background |
| `graphite` | `#15171B` | Panels |
| `steel` | `#2A2E35` | Borders, metal |
| `bone` | `#ECE8E1` | Main text |
| `ash` | `#9AA0A8` | Secondary text |
| `copper` | `#E0A36A` | Primary accent |
| `ember` | `#FF6A1A` | Energy, encrypting |
| `ion` | `#5CC8FF` | Decrypting only |
| `alarm` | `#FF3B3B` | Access denied only |

- Fonts through `next/font`: a wide technical display face for headings, a clean sans for body, and a monospace for ciphertext.
- Cut corners through `clip-path` on buttons and key panels, with a visible keyboard focus style.
- Page counters such as `01 / 05`, thin rules and small technical labels. Labels must show real information, never fake statistics.
- One strong 3D subject per page with plenty of empty space. Avoid glass cards everywhere, purple gradients and random neon.

### 5.3 The robot, ZPK-12

- Build it in code from bevelled and extruded shapes, lathes and instanced details: helmet, curved visor, jaw, neck cables, collar, shoulder plates and an openable chest.
- Inside the chest is the **GraphLock Core**: four rings (four rounds) around six nodes.
- Physically based materials: dark coated metal, brushed copper, smoked visor glass. Studio environment light built in code (Lightformers), copper rim light, soft contact shadow, restrained bloom.
- Every part is a separate named group so it can open and move. Give it idle breathing, small head movement and visor scanning. The head follows the pointer smoothly within natural limits.
- Expose states: `idle`, `listening`, `encrypting`, `locked`, `decrypting`, `unlocked`, `denied`.
- **Optional model:** if `public/models/robot.glb` exists, use it as the outer shell and keep the coded core and states. Check for it at build time to avoid a 404. Document the needed part names and a licence note in the README. Never download a model without asking.

This robot is the heart of the design. Take screenshots from several angles, criticise them honestly, and improve the silhouette, proportions and lighting at least three times. It must not look like stacked boxes.

### 5.4 Sharpness rules

- The robot is always real-time 3D, never a flat picture. The only exception is the no-WebGL fallback, which uses an original SVG drawing or a high-resolution render of ZPK-12 itself.
- Use smooth bevelled geometry with enough segments that curves show no visible corners, plus fine panel lines, bolts and vents.
- Keep antialiasing on, including when postprocessing is active. Automatic quality reduction removes effects first and resolution last.
- All other graphics are SVG or high-resolution renders of our own scenes. Never stretch a small image.
- Take full-page and close-up screenshots at 1440 px and 360 px. Fix any blur, jagged edges, clipping, flickering surfaces, or text covered by the robot.

## 6. Pages

One persistent 3D canvas lives in the layout, and the camera travels between scenes when the page changes.

### 6.1 Home `/`
Full-screen robot, ZYPKRON heading, one-sentence explanation, "Encrypt a message" and "See the graph" buttons. On scroll, the armour opens, the core appears, the six nodes separate and are named, then the armour closes. The information strip shows real facts: 12 ciphers, 6 nodes, 4 rounds, 336 paths per round.

### 6.2 Encrypt / Decrypt `/app`
Two modes, message box, password with show/hide, strength hint, AES switch, result box, copy, download `.txt`, open file, clear all. Below the result, show the four real paths.

**Encrypt sequence, about 6 seconds:**
1. Letters lift off the text box and fly into the chest hexagon.
2. The camera moves to the hexagon and its plates slide open.
3. Each of the four rings spins in turn, while energy visits the six nodes in the **real path order** for that round.
4. The Vernam step appears as two streams crossing.
5. If AES is on, a second outer shell closes around the core.
6. The plates close with a small heavy impact, the eyes flash orange, the camera returns, and the ciphertext appears letter by letter.

**Decrypt:** the real reverse sequence in `ion` blue, ending with the readable message.

**Wrong password:** the plates shut, the eyes and the core turn red, and "ACCESS DENIED" appears with the exact text from section 3.6. No fast flashing: at most two pulses per second.

The animation plays every time by default, and the result appears at its end (changed by the user on 2026-12-27; before, the result never waited). **Skip animation** is visible during the whole animation and shows the result immediately. Keep the "instant mode" switch, off by default. With reduced motion or without WebGL, the result appears directly. A second click cannot start the animation twice. The animation never changes the result.

### 6.3 Graph View `/visualize`
Six machined 3D nodes with allowed connections drawn and the two forbidden pairs marked. The user enters a sample message and password, then energy follows the real path. Controls: play, pause, next, previous, speed, round. A side panel shows the current cipher, what it does, and bytes before and after in hex. A **Compare passwords** mode shows two paths side by side using the same demo salt. Tell users not to enter a real password here.

### 6.4 Cipher Lab `/lab`
Twelve robotic modules in a slowly rotating ring. Selecting one brings it forward, opens it and shows its working tool. A normal searchable list does the same without 3D. Give each module a movement that matches its cipher: Caesar rotates, Rail Fence zigzags, Route spirals, Hill turns like a matrix, and so on.

### 6.5 How it Works `/about`
The robot separates into parts as the user scrolls, and each part explains one step. Include a small team credit explaining the name (Z = Zaheer Ali, P = Pawan, K = Karan), the source table, message format, honest limits from section 3.8, and a live test panel that runs in the browser:
- **Avalanche:** flip one message bit with the same demo key and salt, and measure changed bits in the GraphLock core. Expect an average near 50%. Explain that this is a sign of good mixing, not proof of security.
- **Randomness:** encrypt the same message twice and show that the outputs differ.
- **Tamper check:** change one character and show the rejection.

## 7. Performance, mobile and accessibility

- Load 3D code dynamically with server rendering off. Text and forms must work before 3D loads, and must still work if WebGL is missing or crashes.
- Aim for 60 fps on a normal laptop and at least 30 fps on a mid-range phone. Cap pixel ratio at 1.75 on desktop and 1.25 on mobile, use instancing, pause when the tab is hidden, and dispose of unused resources.
- Detect slow frames and lower quality automatically: fewer particles, no postprocessing, simpler shadows.
- With `prefers-reduced-motion`, replace camera travel and particles with simple fades.
- Work fully from 360 px wide, with no sideways scroll. On phones, keep the robot above the form and never behind text that must be read.
- Every action works by keyboard, inputs have labels, results are announced to screen readers, and text contrast meets WCAG AA. Long ciphertext wraps.

## 8. Suggested structure

```
app/                  layout, page, app/, visualize/, lab/, about/
components/three/     canvas, robot, core, graph, lab ring, effects
components/ui/        buttons, panels, inputs, navigation
lib/graphlock/        prf, graph, nodes, core, envelope, trace, worker
lib/ciphers/          one file per classical cipher, plus a registry
reference/            graphlock_ref.py (Appendix A)
tests/                vectors.json (Appendix B), unit tests, smoke test
docs/VIVA.md
public/models/        optional robot.glb
README.md  PROGRESS.md  LICENSE
```

`lib/graphlock` and `lib/ciphers` must not import React or Three.js.

## 9. Phases and gates

**Phase 1: Setup.** Create the app in this folder without deleting `build.md` or `theme/`. If the generator refuses a non-empty folder, create it in a temporary subfolder and move the files up. Set up git, `.gitignore`, linting, tests, tokens and fonts.
*Gate:* lint, type check and build pass.

**Phase 2: GraphLock.** Save Appendix A and Appendix B as files, then write the TypeScript version and its worker.
*Gate:* there are exactly 336 paths; all vectors match exactly in both directions; the trace of vector 0 matches; random round trips pass for every length from 0 to 100 bytes plus one 100 KB message; changing any header, salt, body or HMAC byte is rejected.

**Phase 3: Twelve ciphers.**
*Gate:* every test in section 4 passes, plus round trips and invalid-key tests.

**Phase 4: Working website without 3D.** All five pages, fully usable and responsive.
*Gate:* the smoke test encrypts, decrypts and rejects a wrong password; layouts checked at 360, 768 and 1440 px.

**Phase 5: Robot and scenes.** Canvas, robot, core, states, lighting, page transitions, Home scroll sequence.
*Gate:* screenshots reviewed and improved at least three times; every rule in 5.4 passes; WebGL-off fallback works.
**Stop here:** show the user the robot screenshots (front, side, three-quarter, close-up, phone) and wait for approval. Apply requested changes before Phase 6.

**Phase 6: Signature animations.** Encrypt, decrypt, denied, graph, lab ring, exploded view.
*Gate:* a test confirms that the animation order comes from the real trace; skip and reduced motion work.

**Phase 7: Finish.** Performance, accessibility, security headers in `next.config` (`nosniff`, strict referrer policy, no framing), page metadata, original icon and social image, README and `docs/VIVA.md`.
*Gate:* all tests, lint, type check and production build pass; no console errors on any page; `git status` shows no secrets and no `theme/` images.

## 10. Documents

- **README.md:** what it is, the name meaning and team, screenshots, features, algorithm summary with a Mermaid diagram, local setup, tests, deployment, limits, licence.
- **docs/VIVA.md, in Roman Urdu:** a 2-minute demo script, every step explained simply, what each cipher gave, and answers to likely questions: What does the name ZYPKRON mean? Why not a fixed order? How does decryption know the path? Why a salt? Why HMAC? Is it the most secure cipher? Why add AES? What are the weaknesses? Why is ROT-13 not used? Is this cipher new, or does it already exist? (section 3.9) Was AI used? (answer honestly: yes, AI tools helped with the design and code)

## 11. GitHub and Vercel

No environment variables are needed. When everything passes, ask the user before running these, and use their repository URL:

```
git remote add origin <repository-url>
git branch -M main
git push -u origin main
```

Then guide them: Vercel → Add New Project → import the repository → keep the Next.js defaults → Deploy. After deployment, test encrypt, decrypt and wrong password on the live HTTPS link, on both a laptop and a phone.

## 12. Finished means

- [ ] Every gate passed, with real test output shown to the user
- [ ] Encrypt on one device and decrypt on another works, including Urdu and emoji
- [ ] The user approved the robot, and it looks premium, sharp and original from every angle shown
- [ ] No image from `theme/` appears on the website or in the repository
- [ ] Animation shows the real path, and Skip works
- [ ] All 12 ciphers work in the Lab
- [ ] The site is usable on a phone and without WebGL
- [ ] No false security claims anywhere
- [ ] README and VIVA are complete

Start now with Phase 1.

---

## Appendix A: Reference implementation

Save as `reference/graphlock_ref.py`. It is for testing only and is not part of the website. The AES path needs the Python `cryptography` package.

```python
"""GraphLock v1 reference implementation. Source of truth for the TypeScript port."""
import base64, hashlib, hmac, itertools, unicodedata

NODES = "VKPHRO"
FORBIDDEN = [{"R", "O"}, {"K", "P"}]
# itertools.permutations order: lexicographic by index in NODES
PATHS = [p for p in itertools.permutations(NODES)
         if all({a, b} not in FORBIDDEN for a, b in zip(p, p[1:]))]
ROUNDS = 4
MAGIC = b"ZPK1"

def prf(key, label, n):
    out, i = b"", 0
    while len(out) < n:
        out += hmac.new(key, label.encode() + b"|" + i.to_bytes(4, "big"), hashlib.sha256).digest()
        i += 1
    return out[:n]

def shuffle(key, label, n):
    a, s = list(range(n)), prf(key, label, 4 * n)
    for i in range(n - 1, 0, -1):
        j = int.from_bytes(s[4 * i:4 * i + 4], "big") % (i + 1)
        a[i], a[j] = a[j], a[i]
    return a

def invert(p):
    out = [0] * len(p)
    for i, v in enumerate(p):
        out[v] = i
    return out

def rail_order(n, rails):
    rows, cyc = [[] for _ in range(rails)], 2 * rails - 2
    for i in range(n):
        m = i % cyc
        rows[min(m, cyc - m)].append(i)
    return sum(rows, [])

def spiral_order(n, width):
    """Fill row by row, read clockwise inward from top-left, skip empty cells."""
    height = -(-n // width)
    top, left, bottom, right, out = 0, 0, height - 1, width - 1, []
    while top <= bottom and left <= right:
        out += [(top, c) for c in range(left, right + 1)]
        out += [(r, right) for r in range(top + 1, bottom + 1)]
        if top < bottom:
            out += [(bottom, c) for c in range(right - 1, left - 1, -1)]
        if left < right:
            out += [(r, left) for r in range(bottom - 1, top, -1)]
        top, left, bottom, right = top + 1, left + 1, bottom - 1, right - 1
    return [i for i in (r * width + c for r, c in out) if i < n]

def node(name, d, key, label, dec):
    n, s = len(d), -1 if dec else 1
    if name == "V":
        ks = prf(key, label, 32)
        return [(b + s * ks[i % 32]) % 256 for i, b in enumerate(d)]
    if name == "K":
        t = shuffle(key, label, 256)
        if dec:
            t = invert(t)
        return [t[b] for b in d]
    if name == "P":
        g = shuffle(key, label, 256)
        pos, out = invert(g), []
        for i in range(0, n, 2):
            r1, c1 = divmod(pos[d[i]], 16)
            r2, c2 = divmod(pos[d[i + 1]], 16)
            if (r1, c1) == (r2, c2):
                r1 = r2 = (r1 + s) % 16
                c1 = c2 = (c1 + s) % 16
            elif r1 == r2:
                c1, c2 = (c1 + s) % 16, (c2 + s) % 16
            elif c1 == c2:
                r1, r2 = (r1 + s) % 16, (r2 + s) % 16
            else:
                c1, c2 = c2, c1
            out += [g[16 * r1 + c1], g[16 * r2 + c2]]
        return out
    if name == "H":
        a, b, c, e = prf(key, label, 4)
        a, b, c, e = a | 1, b | 1, c & 254, e | 1      # determinant is always odd
        if dec:
            v = pow((a * e - b * c) % 256, -1, 256)
            a, b, c, e = e * v % 256, -b * v % 256, -c * v % 256, a * v % 256
        out = []
        for i in range(0, n, 2):
            x, y = d[i], d[i + 1]
            out += [(a * x + b * y) % 256, (c * x + e * y) % 256]
        return out
    q = prf(key, label, 1)[0]
    order = rail_order(n, 2 + q % 6) if name == "R" else spiral_order(n, 3 + q % 6)
    if not dec:
        return [d[i] for i in order]
    out = [0] * n
    for a, i in enumerate(order):
        out[i] = d[a]
    return out

def vic(d, iv, dec):
    """Chain addition: forward pass with iv[0], then backward pass with iv[1]."""
    def add(x, v):
        out = []
        for b in x:
            v = (b + v) % 256
            out.append(v)
        return out
    def sub(x, v):
        out = []
        for b in x:
            out.append((b - v) % 256)
            v = b
        return out
    if not dec:
        return add(add(d, iv[0])[::-1], iv[1])[::-1]
    return sub(sub(d[::-1], iv[1])[::-1], iv[0])

def path(key, r):
    return PATHS[int.from_bytes(prf(key, f"path{r}", 8), "big") % len(PATHS)]

def derive(password, salt):
    pw = unicodedata.normalize("NFKC", password).encode()
    m = hashlib.pbkdf2_hmac("sha256", pw, salt, 600_000, 96)
    return m[:32], m[32:64], m[64:]                     # core, mac, aes

def core_encrypt(msg, key, trace=None):
    p = 16 - len(msg) % 16
    d = list(msg) + [p] * p
    for r in range(ROUNDS):
        d = vic(d, prf(key, f"vic{r}", 2), False)
        if trace is not None: trace.append((r, "VIC", bytes(d).hex()))
        for x in path(key, r):
            d = node(x, d, key, f"{r}{x}", False)
            if trace is not None: trace.append((r, x, bytes(d).hex()))
    d = bytes(a ^ b for a, b in zip(d, prf(key, "vernam", len(d))))
    if trace is not None: trace.append((ROUNDS, "VERNAM", d.hex()))
    return d

def core_decrypt(ct, key):
    d = [a ^ b for a, b in zip(ct, prf(key, "vernam", len(ct)))]
    for r in range(ROUNDS - 1, -1, -1):
        for x in reversed(path(key, r)):
            d = node(x, d, key, f"{r}{x}", True)
        d = vic(d, prf(key, f"vic{r}", 2), True)
    p = d[-1]
    if not 1 <= p <= 16 or d[-p:] != [p] * p:
        raise ValueError("bad padding")
    return bytes(d[:-p])

def seal(text, password, salt, iv=None):
    """iv=None: GraphLock only. 12-byte iv: AES-256-GCM layer on top."""
    core, mac, aes = derive(password, salt)
    body = core_encrypt(text.encode(), core)
    header = MAGIC + bytes([1 if iv else 0]) + salt + (iv or b"")
    if iv:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        body = AESGCM(aes).encrypt(iv, body, header)
    blob = header + body
    blob += hmac.new(mac, blob, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(blob).rstrip(b"=").decode()

def open_(token, password):
    blob = base64.urlsafe_b64decode(token + "=" * (-len(token) % 4))
    if len(blob) < 69 or blob[:4] != MAGIC or blob[4] not in (0, 1):
        raise ValueError("not a ZYPKRON message")
    core, mac, aes = derive(password, blob[5:21])
    if not hmac.compare_digest(hmac.new(mac, blob[:-32], hashlib.sha256).digest(), blob[-32:]):
        raise ValueError("wrong password or altered message")
    h = 33 if blob[4] else 21
    body = blob[h:-32]
    if blob[4]:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        body = AESGCM(aes).decrypt(blob[21:33], body, blob[:h])
    return core_decrypt(body, core).decode()
```

## Appendix B: Test vectors

Save as `tests/vectors.json`. Fixed salts and IVs are for tests only. In the trace, each entry is `[round, step, bytes in hex]`.

```json
{
 "pathCount": 336,
 "firstPath": "VKHRPO",
 "lastPath": "OHRPVK",
 "vectors": [
  {
   "text": "HELLO",
   "password": "karachi123",
   "saltHex": "000102030405060708090a0b0c0d0e0f",
   "ivHex": null,
   "paths": [
    "KRHPOV",
    "HOKVPR",
    "POVKHR",
    "RPHKVO"
   ],
   "token": "WlBLMQAAAQIDBAUGBwgJCgsMDQ4PeoWxSMsft0ak_CgAE_yiBF2kVYdkMPCGuNgVlCvLzQ8X16AWyEZ63-M8I83QdAb6"
  },
  {
   "text": "HELLO",
   "password": "karachi124",
   "saltHex": "000102030405060708090a0b0c0d0e0f",
   "ivHex": null,
   "paths": [
    "OKRVPH",
    "PRHOVK",
    "PRHOVK",
    "HPOVRK"
   ],
   "token": "WlBLMQAAAQIDBAUGBwgJCgsMDQ4PJu5XgJgw88xFrVxOzYbRZXebR_GlvOvR13bRHZouKkxaRZO3XO8qObki4fGPlY9p"
  },
  {
   "text": "",
   "password": "karachi123",
   "saltHex": "000102030405060708090a0b0c0d0e0f",
   "ivHex": null,
   "paths": [
    "KRHPOV",
    "HOKVPR",
    "POVKHR",
    "RPHKVO"
   ],
   "token": "WlBLMQAAAQIDBAUGBwgJCgsMDQ4Pa_g0I4ePtZglXDtpv0LQOM4SSFofiLH977nzeDd04kZGOAl-AX92h6si_5G_LaVI"
  },
  {
   "text": "سلام 👋 ZYPKRON",
   "password": "Pass-word-99",
   "saltHex": "000102030405060708090a0b0c0d0e0f",
   "ivHex": null,
   "paths": [
    "HVOPRK",
    "VOKHPR",
    "RPHKOV",
    "KRHOVP"
   ],
   "token": "WlBLMQAAAQIDBAUGBwgJCgsMDQ4PiCjel9De5tP2tTM1l8oZGLGqZVvp5R_l90mJUMvJyW1H3XhIB2NofUdXNAOhfKhmoXBpWzDyM4FelYANNldV1g"
  },
  {
   "text": "The quick brown fox jumps over the lazy dog",
   "password": "Pass-word-99",
   "saltHex": "000102030405060708090a0b0c0d0e0f",
   "ivHex": "000102030405060708090a0b",
   "paths": [
    "HVOPRK",
    "VOKHPR",
    "RPHKOV",
    "KRHOVP"
   ],
   "token": "WlBLMQEAAQIDBAUGBwgJCgsMDQ4PAAECAwQFBgcICQoLvPN54XkO6mEnNTDkyKzyvet4Ln5OgErmE1LEsYLPbenZ6XnmFzWq7C0J7KKMAKtFnfJDwGTuOD2fQGdh1bYTyp6aH6Vlg4mAoxtv6y5ghn-GJV4uDRcwoIaYg5YnJlRz"
  }
 ],
 "traceOfVector0": [
  [0, "VIC", "9743aac5941489f352a6ef2d6088a5b7"],
  [0, "K", "86dd54e0960c4e30bf26c635756190bc"],
  [0, "R", "8696bf75dde00c30263561bc544ec690"],
  [0, "H", "d462d0d7c9348c80db9339286222be48"],
  [0, "P", "67732dc31c2e347d58f8c048f7692815"],
  [0, "O", "67732d2e58482815f7f834c31c7dc069"],
  [0, "V", "b37873584e46baa7a7259e07a51b7436"],
  [1, "VIC", "a2c774ae90247206f3395add5930ec34"],
  [1, "H", "a5993af2948c147686d1034b97824874"],
  [1, "O", "a5993a8c864b487497d114f294760382"],
  [1, "K", "a55fc3069082340b964e1afffeccd956"],
  [1, "V", "da0e2c45405bf63c0517f2eeb064c60e"],
  [1, "P", "b73509e1101c022b0466eb5487ab066f"],
  [1, "R", "b710048735e11c2b6654ab6f0902eb06"],
  [2, "VIC", "effefdf86cab094b62137022659fd724"],
  [2, "P", "5eb5adf3294872a33c64e6d359d55007"],
  [2, "O", "5eb5adf329645007e64872a33cd559d3"],
  [2, "V", "d9f669003204399d81c7e61132df2ad9"],
  [2, "K", "2adba9f9adf671e9e33c2fceadfb462a"],
  [2, "H", "11579e9da39e56cdc77c2db6ac87e892"],
  [2, "R", "1156ac579ecdb6879ea3c72de89d7c92"],
  [3, "VIC", "2c088e68ebd0e84a2562fccf753354f9"],
  [3, "R", "2ceb25750868d04a62cf33f98ee8fc54"],
  [3, "P", "1f6b4f253de4ea124bddd0de64b47904"],
  [3, "H", "1c4532530168c88ed64bd23a108cfd18"],
  [3, "K", "86f564e5348b4b9200030aa8b308d7a1"],
  [3, "V", "ef3924c9a35946147de81b086533c477"],
  [3, "O", "ef3924c9a3e8c4771b5946147d336508"],
  [4, "VERNAM", "7a85b148cb1fb746a4fc280013fca204"]
 ]
}
```
