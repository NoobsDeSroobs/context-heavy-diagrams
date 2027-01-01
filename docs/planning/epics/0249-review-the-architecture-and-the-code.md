# 0249: Review the architecture and the code

## Status

In Progress. What to look for and what counts as done agreed 2026-12-31. The architecture pass has written the [subdomain overview](../0249-subdomains.md), agreed 2027-01-01, and the [findings](../0249-findings.md). All twelve are marked: eleven to do, one later (finding 8, how links are followed). The three points to discuss are settled.

What happens next, agreed 2027-01-01:

1. The code pass becomes an epic of its own, and this one is only the architecture review.
2. Each finding to do becomes an epic or an entry in [fixes](../fixes.md). Once they exist, this epic is closed.
3. When those are done, the code review runs, and its findings become epics and fixes in the same way.
4. The [adversarial review](0250-adversarial-review-of-the-application.md) comes last.

## Goal

The code is easier to understand and to change: a design that makes sense, with components that each do one thing and nothing reinvented in several places.

## What it is judged against

The [purpose and design principles](../../architecture/overview.md), the [decisions](../../decisions/) and the other documents that say what the tool is and promises. Any good design grounded in them passes; it need not be one particular design.

- Something built that no document grounds is a mistake in the code, or a document that is missing or out of date. The finding says which; an ADR is written only with the maintainer's yes.
- The other way round counts too: a decision or promise the code does not keep.

## What to look for

Design comes first and local readability second. Inside a sound structure, a small piece with a clear purpose, a clear boundary and its own tests may be written densely, robustness first.

**Architecture pass, first.** It delivers an overview of the application's architectural subdomains, a logical breakdown of the whole. It is the common model to discuss against, each subdomain is later checked off against it, and a problem with the model may itself show a weak architecture. It is built from the purpose and the decisions first, and the code is then placed into it. A domain that does not fit is noted: it may mean a document is missing, or that the code should not be as it is. **The pass stops once the overview is written**, for the maintainer to agree it, before any findings. It then looks for:

- What each component is responsible for.
- How the domain is broken into subdomains, and how the components build up into logical structures.
- Which later features and changes the structure makes easy, and which it blocks.
- The same thing done in more than one place, and whether that is defensible.
- Rules that hold only because whoever writes the next change remembers them, with nothing to catch the miss (both passes).

**Code pass, second, one area at a time.** It gets an overview of its own, to be agreed when we get there. It looks for:

- Readability, duplication and oversized files.
- Rules that rest on memory, in the small: what a function or file expects of its callers that nothing checks.
- Paths that can lose work, things that outlive their owner (timers, listeners, windows), and test gaps around what is to be changed. The architecture pass notes these too when it meets them.

**Left out:** ownership (one maintainer, one application). Security is the [adversarial review](0250-adversarial-review-of-the-application.md).

## How it runs

- Each pass starts in a fresh session, which reads this file. It changes no code.
- Findings go in one ranked list, `docs/planning/0249-findings.md`, at most fifteen for each pass, each with what it costs and what it gains.
- The architecture changes the maintainer picks are made before the code pass, so that it does not review code that is about to move.
- A finding names a concrete cost: a change it makes hard, or a way it can fail.
- Missing and outdated documents are a matter of tidiness: they go in their own list in the same file, outside the fifteen. Where one leaves it unclear which way is right, the reviewer does not choose: it notes it and brings it to the maintainer to discuss.
- The maintainer picks. Each chosen change is a small pull request that leaves behaviour as it is; bugs go to [fixes](../fixes.md).

## Done

- **Architecture pass:** the subdomain overview is written and each subdomain has a conclusion (a finding, a decision or nothing to change); everything under "What to look for" has been looked at; findings and document gaps are written down and the unclear points brought to the maintainer, who has marked each finding do, later or drop. No code changes.
- **Code pass:** the same, for every feature folder.
- **The epic:** both passes are done, every picked change is merged with behaviour unchanged and checks passing, what was marked later is logged and the unclear documents are settled.

## Tasks

- [x] Agree what the review looks for and what counts as done
- [x] Architecture pass: the subdomain overview, then the findings
- [ ] Make the chosen architecture changes
- [ ] Code pass
- [ ] Make the chosen code changes

## Notes

- A starting point, counted on 2026-12-29 without tests: `renderer/src/canvas/Canvas.tsx` is about 5,000 lines. The next largest are `renderDiagram.ts` (1,200), `operations.ts` (1,100) and `LabeledEdge.tsx` (950).
- The layout to review against: [ADR 0125](../../decisions/0125-code-packaged-by-feature-inside-the-process-folders.md) and [ADR 0126](../../decisions/0126-code-is-organised-by-feature-and-what-features-share-is-explicit.md).
- Follows [0247](0247-rethink-undo-and-redo.md). The adversarial review follows this one, and both come before 1.0.0 (agreed 2026-12-31).
