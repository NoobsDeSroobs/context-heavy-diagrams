# 0253: A person is told of the same layout problems as an assistant

## Status

Not Started

## Goal

Diagnostics shows the layout problems an assistant is told of. An assistant knows eleven kinds, the panel one. [Finding 6](../0249-findings.md) of the architecture review.

## Tasks

- [ ] Move the checks out of `shared/edit`, and let Diagnostics read the same list
- [ ] Check that it is quick enough on a large diagram
- [ ] Changelog and an example

## Notes

- Where the design starts: the same issues show up in the panel, even if an assistant needs the help more often than a person.
- A person places things on purpose, so watch for nagging.
- Diagnostics also does not check the file the way `chd validate` does; see [0254](0254-one-definition-of-a-valid-diagram.md).
