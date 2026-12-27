# ZYPKRON progress

Spec: `build.md`. Resume from the first unchecked phase.

- [x] Phase 1: setup
- [x] Phase 2: GraphLock
- [x] Phase 3: twelve ciphers
- [x] Phase 4: website without 3D
- [ ] Phase 5: robot and scenes (STOP for user approval)
- [ ] Phase 6: signature animations
- [ ] Phase 7: finish

## Known issues / decisions
- `three` is pinned to 0.187.0 because `postprocessing` 6.39 needs `< 0.188`.
- TypeScript stays on 5.x because the ESLint tooling needs `< 6.1`.
- Browser tests use the installed Google Chrome (`channel: "chrome"`), so no Playwright browser download is needed.
- `npm run gate` runs lint, build, unit and browser tests in parallel.
