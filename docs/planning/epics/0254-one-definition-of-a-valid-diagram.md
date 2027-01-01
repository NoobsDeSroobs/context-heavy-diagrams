# 0254: One definition of a valid diagram

## Status

Not Started. Tentative: only if it does not cause major problems.

## Goal

"Valid" means the same for the app, an assistant and a pipeline. The validator in the skill restates by hand rules that live in `src/shared`, and has drifted. [Finding 7](../0249-findings.md) of the architecture review.

## Tasks

- [ ] Find out what it takes to generate the rest of the validator from the shared code, and decide with the maintainer whether to go on
- [ ] Generate it, as two of its checks already are ([ADR 0147](../../decisions/0147-the-desktop-extension-validates-with-the-skills-validator.md))

## Notes

- The drift already found, behaviours missing from the elements with connection points, is a [fix](../fixes.md) of its own and does not wait.
- The validator contains NUL characters, so search tools take it for a binary file and skip it.
