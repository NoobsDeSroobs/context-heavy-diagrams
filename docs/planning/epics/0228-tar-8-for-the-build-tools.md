# 0228: tar 8 for the build tools

## Status
In progress. Logged 2026-12-04, after Dependabot reopened the `tar` alerts the 0.17.0 fix had closed.

## Goal
Clear the open `tar` alerts (sixteen, #37 to #57), which every `tar` 7 release is exposed to; the fix is `tar` 8, and `electron-builder` still asks for `^7.5.7`.

## Why the first fix was not enough
`tar` 7.5.24 was the newest 7.x and cleared the six alerts open at the time. GitHub then published more advisories and widened the range of the old ones to `<8.0.0`, so no `tar` 7 is safe. The build tools do not follow: `app-builder-lib` (26.18) and `node-gyp` (13.1) both ask for `^7.5.7`.

## What was done
An `overrides` entry in `package.json`, `"tar": "^8.1.2"`. It is a development-only tool (`npm audit --omit=dev` is clean) that reads archives `electron-builder` downloads.

The risk: `tar` 8 changed `tar.extract()` without a `file`: it returns a promise and no longer a stream. `node-gyp` uses it as a stream, but only when it downloads Node headers to rebuild a native module, and `npmRebuild: false` in `electron-builder.yml` and the app has no native module, so it never runs here. The file forms that `app-builder-lib` uses (`tar.create` and `tar.extract({ file, strip })`) were run on `tar` 8 and work.

## Tasks
- [x] Override `tar` to `^8.1.2`; `npm audit` no longer lists `tar`.
- [x] `npm run notices`, typecheck, lint and tests pass; `npm run build:extension` and `npm run build:unpack` succeed.
- [ ] The maintainer checks Dependabot after the merge.
- [ ] Remove the override when `electron-builder` and `node-gyp` ask for `tar` 8 themselves; a native module in the app would need that first.

## Notes
Twelve other findings stay in `npm audit` (`minimatch`, `tmp`, `zod` and what depends on them), none of them in the production dependencies. They wait for newer `electron-builder`, `@anthropic-ai/mcpb` and `typescript-eslint` releases.
