# ZYPKRON progress

Spec: `build.md`. Resume from the first unchecked phase.

- [x] Phase 1: setup
- [x] Phase 2: GraphLock
- [x] Phase 3: twelve ciphers
- [x] Phase 4: website without 3D
- [x] Phase 5: robot and scenes. Robot approved by the user
- [x] Phase 6: signature animations
- [x] Phase 7: finish

## Known issues / decisions
- `three` is pinned to 0.187.0 because `postprocessing` 6.39 needs `< 0.188`.
- TypeScript stays on 5.x because the ESLint tooling needs `< 6.1`.
- Browser tests use the installed Google Chrome (`channel: "chrome"`), so no Playwright browser download is needed.
- `npm run gate` runs lint, build and unit tests in parallel, then the browser tests.
- Core and lab geometry is generated in code (`components/three/core-geometry.ts`, `graph-geometry.ts`, `lab-geometry.ts`) inside a worker. Frame rate: `node scripts/fps.mjs` (production server on 3127).

## Redesign (REDESIGN.md, replaces the robot and visual design of build.md)
- [x] Step 1: theme, fonts, header, robot picture, hero. Approved by the user.
- [x] Step 2: the full Home page with the chest opening on scroll. Approved by the user.
- [x] Step 2b: the encrypt, decrypt and denied animation on `/app`. Approved by the user.
- [x] Step 3: `/visualize`, `/lab` and `/about` in the new design, new social image and README pictures. Approved by the user.
- The three pages share `components/pages/pages.module.css`. `/visualize` and `/lab` use the shared 3D stage (`components/three/`), with flat drawings until it is ready and without WebGL. `/about` moves one camera over the robot picture (`app/about/robot-tour.tsx`). Phones, reduced motion and no WebGL get a still picture for every step.
- `robot-side.webp` and `robot-back.webp` were not supplied, so `/about` uses only the front picture.
- First visit: `light-shaders.ts` and `warm-up.ts` build the 3D shaders beside the page, and the robot starts after the text is painted. Measure with `node scripts/freeze.mjs` (production server on 3129). On the charger, the longest block after the text went from about 0.37 s to 0.15 s.
- Page pictures: `node scripts/pages-full.mjs 1440 http://localhost:3129` (or `1366`, `390`, `360`, with `--reduced` or `--flat`).
- [x] Step 3b: final checks. `node scripts/two-browsers.mjs` encrypts in Chrome, decrypts in Edge and the other way round, and looks for leaks and console errors on every page.
- [x] Step 4: public repository on GitHub, and live at <https://zypkron.vercel.app>. Vercel deploys every push to `main`. Still open: a test on a real phone.
- The core's shaders are compiled in the background (`compileAsync` in `chest-core.tsx`). Before that, the first visit froze for about 3 seconds.
- On battery, or with other heavy programs open, this laptop is slow. Browser tests then need `npx playwright test --workers=1`, with the same time limits.
- The chest: `components/robot/renderer.ts` cuts the hexagon of the picture into six plates in the shader. `chest-core.tsx` draws the kept 3D core behind the opening, in a small canvas that follows the hexagon. `components/home/chest-section.tsx` holds the scroll timing. Both are drawn in the same frame, robot first.
- The demo salt (Home and Graph) is `000102030405060708090a0b0c0d0e0f`, the same as `tests/vectors.json`. It was `ZYPKRON-DEMO-001`, which gave other paths. Real encryption always makes a random salt. `tests/unit/demo-salt.test.ts` checks both.
- Speed on this laptop (charger on): 59 to 60 fps at 1440x860, also at 1.5x display scaling, and at phone size. On a low battery Windows limits every page to about 30 fps.
- Home pictures: `node scripts/home-full.mjs` (production server on 3127). Speed: `node scripts/fps.mjs 1440x860`, `1.5x` or `phone`, with nothing else running.
- Compare with the design: dev server on 3128, then `node scripts/hero-shots.mjs site http://localhost:3128/`. Other pages: `node scripts/page-shots.mjs`.

## Phase 6 notes
- `lib/sequence.ts` holds the animation timing. It reads the real trace, and the robot and the tests both use it.
- `startSequence` in `components/three/stage-store.ts` starts the animation at the press, and `continueSequence` goes on with the real trace and resolves at the end or at Skip. The page shows the result only then (user decision, 2026-12-27). Instant mode, reduced motion or no 3D shows it directly.
- `components/robot/chest-robot.tsx` is the robot with the 3D core, shared by Home and `/app` (`cipher-robot.tsx`). `flying-letters.tsx` draws the letters.
- Encrypt page pictures: `node scripts/cipher-shots.mjs 1440` (or `1366`, `390`, `360`), dev server on 3128. Speed: `node scripts/fps.mjs 1440x860 --app`.
- Pictures: `node scripts/sequence-shots.mjs 1440 graph` (or `lab`, `about`; `360` for phone), with the dev server on 3128.

## Phase 7 notes
- Quality levels (`components/three/scene.tsx`): 3 has the full glow effect and is only for separate graphics cards. 2 is the normal start, with a light glow (`halo.tsx`) and half-rate shadows. 1 has no shadows. 0 has lower resolution.
- The full glow effect halves the frame rate on Intel Iris Xe. Measure with `node scripts/fps.mjs` before changing it, with nothing else running.
- Animation tests run after the other browser tests, because they need a quiet computer.
- Social image: `node scripts/social-image.mjs` (production server on 3129). It also makes the pictures in `docs/images`.

## Waiting for the user
- Push to GitHub and deploy to Vercel. Both need the user's yes.
- After deployment: test encrypt, decrypt and wrong password on the live link, on a laptop and a real phone.
- Fixed after the final checks: the 3D of `/lab` and `/visualize` could disappear in `npm run dev`. `warmUp` hides meshes for a moment, and React's Strict Mode started it twice, so one run stored "hidden" as the normal state. Runs on the same scene can no longer overlap (`components/three/warm-up.ts`).
- A lost WebGL context now shows the still version and then starts the 3D again (`use-recovery.ts`, 3 tries). The 3D of a page is freed when the page is left (`use-free.ts`).
- Browser tests fail on every console error (`tests/e2e/test.ts`). `tests/e2e/stage.spec.ts` checks the 3D by its pixels. `E2E_DEV=1 npx playwright test --workers=1` runs the tests against `npm run dev`.

## Break page notes (approved, merged into `main`)
- `/break` runs real attacks. `lib/attacks/classical.ts` and `graphlock.ts` hold them, `cases.ts` prepares the texts on the page, and `worker.ts` gets only the loot. `cases.ts` compares the answer with the message afterwards.
- `lib/attacks/english-data.ts` is made by `scripts/english-table.py` from eight public-domain books (counts only, no text).
- Tests: `tests/unit/attacks.test.ts`, `tests/unit/attacks-graphlock.test.ts` and `tests/e2e/break.spec.ts`. Pictures: `node scripts/break-shots.mjs` (four sizes) with the production server on 3127.
- A hexagon or its button attacks only that cipher. `start` in `app/break/journey.tsx` always ends the running job first, and every step checks its signal, so nothing old can appear later. Only "Break all" goes through all stops.
- The attack runs first and is timed alone. After that the page shows its steps for 0.9 seconds each (`STEP_MS` in `journey.tsx`), without this for reduced motion. The texts are in `cases.ts` and `trial.ts`, and the result line in `result-line.ts` uses values of that run only.
- Twice in about 30 tries, the encryption for the GraphLock test got no answer from its worker. It did not come back in 61 more runs with fast clicks, with and without Playwright, so the cause is not known. Every run has its own fresh worker. `answerWithin` and `attack` in `lib/attacks/client.ts` start a second one after 8 seconds, and later show an error.
