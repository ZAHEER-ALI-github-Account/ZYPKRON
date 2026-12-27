# ZYPKRON progress

Spec: `build.md`. Resume from the first unchecked phase.

- [x] Phase 1: setup
- [x] Phase 2: GraphLock
- [x] Phase 3: twelve ciphers
- [x] Phase 4: website without 3D
- [ ] Phase 5: robot and scenes. Built and all checks pass. WAITING FOR USER APPROVAL of the robot
- [ ] Phase 6: signature animations
- [ ] Phase 7: finish

## Known issues / decisions
- `three` is pinned to 0.187.0 because `postprocessing` 6.39 needs `< 0.188`.
- TypeScript stays on 5.x because the ESLint tooling needs `< 6.1`.
- Browser tests use the installed Google Chrome (`channel: "chrome"`), so no Playwright browser download is needed.
- `npm run gate` runs lint, build, unit and browser tests in parallel.
- Robot geometry is generated in code (`components/three/robot-geometry.ts`) inside a worker. Studio shots: `npx next dev -p 3128`, then `bash scripts/shoot.sh out.png`. Page shots: `node scripts/stage-shots.mjs`. Frame rate: `node scripts/fps.mjs` (production server on 3127).
- After robot changes, re-render the no-WebGL picture with `scripts/render-still.mjs` and save it as `public/zpk-12.webp`.

## Still to do from section 5.3
- Optional `public/models/robot.glb` shell, checked at build time.

## Phase 6 notes
- `/lab` has no 3D yet, and `/visualize` shows the open core next to the 2D graph.
- Encrypt and decrypt already switch the robot state, but the full 6-second sequence is not built.
