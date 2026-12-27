# ZYPKRON redesign

This replaces sections 5, 6.1 and the robot parts of 6.2, 6.5 and Phase 5 in `build.md`. Everything else in `build.md` still applies. Do not change the cipher code or its tests. First, note this change at the top of `build.md` and in `PROGRESS.md`.

## 1. Rule number one: the robot

The coded 3D robot is rejected. Delete its body code. **Never model, draw, trace or regenerate the robot yourself.** It already exists as prepared picture layers in `public/robot/`:

| File | Purpose |
|---|---|
| `robot.webp` (2048 px) | Robot with transparent background |
| `robot-1024.webp` | Phone and no-WebGL version |
| `glow.webp` | Lamp mask: red = eyes, green = chest core, blue = armour lines |
| `bloom.png` | Soft halo, same channels |
| `depth.png` | Depth, for the small parallax turn |

`design/robot-hero.js` is a working WebGL shader that lights the robot, ignites its lamps and turns it slightly with the pointer. `design/hero.html` is a working, approved-direction hero. Serve the project folder (`npx serve .`) and open `/design/hero.html` before writing any code.

Port both into the app as typed components, matching the look exactly. Do not reinterpret them. Do not use any `robot.glb`. The robot faces front, so never rotate it more than the shader already does and never pretend it has a back view.

Robot states through the shader values:

| State | Effect |
|---|---|
| idle | Orange lamps, slow breathing |
| encrypting | Core pulses once per real cipher step, lines and eyes brighten |
| decrypting | Lamps change to blue |
| unlocked | One bright, calm pulse, then back to orange |
| denied | Lamps change to red, at most two slow pulses |

### 1.1 The chest opening stays (decided by the user on 2026-12-27)

This overrides "delete its body code" for this one part. Only the old body, head and arms are removed. The chest opening, the 4 rings, the 6 nodes, their movement and their code stay.

- It now sits on the new robot picture. The hexagon core is centred at about 50% from the left and 58.5% from the top of `robot.webp`, and is about 12% of the picture's width.
- Sequence: the camera moves slowly toward the hexagon, the hexagon plates slide open, the 3D core appears inside with real depth, the rings turn and energy visits the nodes in the real path order. Then it closes and the camera returns to the robot.
- The 3D core stays aligned with the hexagon at every screen size, also while the robot moves with the pointer.
- Only its materials change, to match the new robot: dark metal, thin orange light, soft shadows. The choreography stays.
- It is used in the Home page scroll and in the encrypt and decrypt scenes. Decrypt plays it in reverse in blue. On a wrong password the hexagon shuts and turns red.
- Show it closed, half open and fully open together with the full Home page (section 6, step 2).

## 2. Theme

Use the tokens in `design/hero.html`: grey `#565b62`, `#34383d`, `#1b1d20`, text `#f2f0ec`, secondary `#c3c7cc`, orange `#ff7a1a`. Fonts: Chakra Petch for headings, IBM Plex Sans for text, IBM Plex Mono for ciphertext and keys.

- Mostly grey and white. Orange only marks actions, active states and the robot's energy. Blue only for decrypting, red only for denied.
- Headings: an orange line draws from left to right on hover, and once on entry on touch screens. Header links do the same, and the active page keeps its line.
- Buttons and important panels have two cut corners. Inputs get an orange border on focus. Cipher cards lift slightly and show an orange edge on hover.
- A thin orange scroll progress line at the top. Header is transparent over the hero and solid grey after scrolling. Full-screen menu on phones.
- No neon everywhere, no purple, no glass cards, no cartoon shapes, no bouncing. Movement is slow, heavy and precise.
- `theme/` images set the mood only. Never copy their layouts, robots, names or logos, and never publish them.

## 3. Home page: full, but not crowded

1. **Hero:** as in `design/hero.html`. Connect the sample password to the real `lib/graphlock` path. Intro plays once per visit, with Skip and Replay.
2. **Before and after:** a real message turns into real ciphertext, letter by letter.
3. **How it works:** Password, Graph path, Four rounds, Seal. Each step has its own drawn animation, not an icon.
4. **The graph:** six large nodes, allowed links, two forbidden pairs, and the path for all four rounds.
5. **The 12 ciphers:** interactive cards. Each shows one short moving example of what that cipher does, and links to the Lab.
6. **Four layers:** PBKDF2, GraphLock, AES-256-GCM, HMAC, with one plain sentence each. Close-up crop of the robot's chest core beside it.
7. **What it is not:** the honest limits from `build.md` 3.8, and a short FAQ.
8. **Team and footer:** Zaheer Ali, Pawan, Karan, with the meaning of Z, P and K.

Vary the section layouts. Use only true information: no invented statistics, reviews, partners or awards. No empty screens and no filler decoration.

## 4. Other pages

- **`/app`:** large robot on one side, tool on the other. Encrypt, about 6 seconds: letters fly into the chest hexagon, the camera moves in, the plates open, the 4 rings turn one by one while energy visits the nodes in the real order, the AES shell closes, the plates shut with a small impact, the eyes flash, the camera returns, and the ciphertext appears letter by letter. Decrypt is the reverse, in blue. A wrong password shuts the plates and turns the lights red, with at most two slow pulses. **The result appears at the end of the animation** (decided by the user on 2026-12-27). Skip is always visible and shows the result immediately. Reduced motion or no WebGL shows the result directly.
- **`/visualize`:** real 3D graph in React Three Fiber: six machined hexagonal nodes in dark metal with thin orange light, and energy following the real path. Simple shapes are right here, with good materials and lighting.
- **`/lab`:** 12 modules with working tools. Use the same hexagon language. A searchable list is always available.
- **`/about`:** detailed crops of the robot introduce each part: eyes = password, core = graph, armour = AES and HMAC.

Each page needs enough real content to feel complete.

## 5. Quality checks

- Compare your hero with `design/hero.html` side by side at 1440 x 860, 1366 x 700 and 390 x 844. It must look as good or better.
- Text never sits unreadably over the robot. Contrast meets WCAG AA. No sideways scroll at 360 px.
- Without WebGL, or with reduced motion, show the still robot with everything usable.
- Load `robot.webp` with high priority. The page text must appear before it.
- All cipher tests, lint, type check and build pass.
- Credit in the README: robot concept image created by the team with AI.

## 6. Order

1. Port the theme, header, robot component and hero. **Stop. Show screenshots at the three sizes, plus the intro at 1.0, 2.0 and 2.7 seconds, and wait for approval.**
2. Finish the Home page. **Stop and show it.**
3. After approval, do the other four pages and the animations, then Phase 7 of `build.md`.
4. Ask before pushing to GitHub or deploying.
