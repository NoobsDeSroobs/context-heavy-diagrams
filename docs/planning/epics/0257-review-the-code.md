# 0257: Review the code

## Status

Not Started. Runs when the changes from the architecture review are done (0251 to 0256 and the entries in [fixes](../fixes.md)), so that it does not review code that is about to move.

## Goal

The code is easier to understand and to change, one area at a time: the second pass of the review, after the architecture.

## What to look for

It gets an overview of its own first, to be agreed with the maintainer before any findings, as the [subdomain overview](../0249-subdomains.md) was. It is judged against the [purpose and design principles](../../architecture/overview.md), the [decisions](../../decisions/) and the other documents that say what the tool is and promises.

Design comes first and local readability second. Inside a sound structure, a small piece with a clear purpose, a clear boundary and its own tests may be written densely, robustness first.

- Readability, duplication and oversized files.
- Rules that rest on memory: what a function or file expects of its callers that nothing checks.
- Paths that can lose work, things that outlive their owner (timers, listeners, windows), and test gaps around what is to be changed.

**Left out:** ownership (one maintainer, one application). Security is the [adversarial review](0250-adversarial-review-of-the-application.md).

## How it runs

- It starts in a fresh session, which reads this file. It changes no code.
- One ranked list, `docs/planning/0257-findings.md`, at most fifteen findings, each with a concrete cost (a change it makes hard, or a way it can fail) and what it gains.
- Missing and outdated documents go in their own list in the same file, outside the fifteen. Where one leaves it unclear which way is right, the reviewer notes it and brings it to the maintainer.
- The maintainer marks each finding do, later or drop. Findings to do become epics or entries in [fixes](../fixes.md), as after the architecture review; bugs go to fixes.
- A change that is picked is a small pull request that leaves behaviour as it is.

## Done

Every feature folder has been looked at, the findings are marked, those to do exist as epics or fixes, and what was marked later is logged.

## Tasks

- [ ] Agree the overview of the code
- [ ] The findings, and the maintainer's marks
- [ ] Turn them into epics and fixes
- [ ] Go through, together with the maintainer, what was not gone through during the architecture review: the [documents that are missing or out of date](../0249-findings.md#documents-that-are-missing-or-out-of-date) and the other small fixes

## Notes

- A starting point, counted on 2026-12-29 without tests: `renderer/src/canvas/Canvas.tsx` is about 5,000 lines. The next largest are `renderDiagram.ts` (1,200), `operations.ts` (1,100) and `LabeledEdge.tsx` (950).
- The layout to review against: [ADR 0125](../../decisions/0125-code-packaged-by-feature-inside-the-process-folders.md) and [ADR 0126](../../decisions/0126-code-is-organised-by-feature-and-what-features-share-is-explicit.md).
