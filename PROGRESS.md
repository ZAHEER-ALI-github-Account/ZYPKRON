# ZYPKRON progress

Spec: `build.md`. Resume from the first unchecked phase.

- [x] Phase 1: setup
- [x] Phase 2: GraphLock
- [x] Phase 3: twelve ciphers
- [x] Phase 4: website without 3D
- [x] Phase 5: robot and scenes. Robot approved by the user
- [x] Phase 6: signature animations
- [ ] Phase 7: finish

## Known issues / decisions
- `three` is pinned to 0.187.0 because `postprocessing` 6.39 needs `< 0.188`.
- TypeScript stays on 5.x because the ESLint tooling needs `< 6.1`.
- Browser tests use the installed Google Chrome (`channel: "chrome"`), so no Playwright browser download is needed.
- `npm run gate` runs lint, build, unit and browser tests in parallel.
- Robot geometry is generated in code (`components/three/robot-geometry.ts`) inside a worker. Studio shots: `npx next dev -p 3128`, then `bash scripts/shoot.sh out.png`. Page shots: `node scripts/stage-shots.mjs`. Frame rate: `node scripts/fps.mjs` (production server on 3127).
- After robot changes, re-render the no-WebGL picture with `scripts/render-still.mjs` and save it as `public/zpk-12.webp`.

## Phase 6 notes
- `lib/sequence.ts` holds the animation timing. It reads the real trace, and the robot and the tests both use it.
- `playSequence` in `components/three/stage-store.ts` starts an animation. It does nothing with instant mode, reduced motion or no 3D.
- `public/models/robot.glb` is optional and checked in `next.config.ts` at build time (`components/three/shell-model.ts`).
- Pictures: `node scripts/sequence-shots.mjs 1440 app` (or `graph`, `lab`, `about`; `360` for phone), with the dev server on 3128.
