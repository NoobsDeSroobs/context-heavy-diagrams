# 0226: Dependabot alerts on the build tools

## Status
In progress. Logged 2026-12-03 from the repository's Dependabot page; the nine alerts are fixed in the lock file the same day, and the maintainer confirms them on GitHub after the merge.

## Goal
Clear the open alerts on `tar` and `node-forge`, or settle each one with a reason, and decide how alerts on tools that only build the app are handled from now on.

## Alerts
Both packages are development-only and transitive: `tar@7.5.22` comes through `electron-builder` (`app-builder-lib`, and `node-gyp` by way of `@electron/rebuild`); `node-forge@1.4.2` comes through `@anthropic-ai/mcpb`. Neither is in `npm ls --omit=dev` and `npm audit --omit=dev` finds nothing, so neither ships in the app or the extension's runtime. They run on the maintainer's machine and in CI, on archives and packages those tools fetch.

- `tar` (high): #37 sync extraction never completes after a failing entry; #38 async extraction deadlocks on a hierarchical linkpath; #39 nested symlink target escapes the extraction root; #41 symlink chain escapes it; #42 chained symlinks create links outside it (a regression since 7.5.5); #43 a linkpath ending in `/.` bypasses containment.
- `node-forge`: #32 and #34 (moderate), TLS client crashes; #35, Ed25519 signature verification accepts small-order public keys. That is the whole list: nine open alerts.

## Tasks
- [x] For each package, find the first fixed version, and whether the tool that asks for it allows that version: `tar` 7.5.24 and `node-forge` 1.4.4 fix the nine and are inside the ranges of `app-builder-lib` (`^7.5.7`) and `@anthropic-ai/mcpb` (`^1.3.2`).
- [x] Update: `npm update tar node-forge` moved only the lock file, with no `overrides` entry.
- [ ] `npm audit --omit=dev` is clean (it is). `npm audit` on all dependencies still reports 20, none of them one of the nine: `tar` has one more (a PAX-size smuggling advisory) that only `tar` 8 fixes, and `app-builder-lib` asks for `^7.5.7`, so it needs an `overrides` entry; `cross-spawn` (critical), `minimatch`, `tmp` and `zod` are in lint, `electron-builder` and `@anthropic-ai/mcpb`, and `zod` has no fix yet. Each is the maintainer's call: fix with `npm audit fix` (in range), override, or wait.
- [x] `npm run notices` (no change), `npm run typecheck`, `npm run lint` and `npm test` pass.
- [x] The tools that use them still work: `npm run build:extension` (mcpb) and `npm run build:unpack` (electron-builder) both succeed on Windows. CI builds the Windows installer from a tag; the Linux build is untried.
- [ ] Decide what to do with an alert on a build tool that cannot be updated yet: wait, override, or dismiss it on GitHub as not used, with the reason written there.

## Notes
The maintainer merges and dismisses on GitHub. Nothing here changes the app's own code, so no ADR is expected.
