# 0253: A person is told of the same layout problems as an assistant

## Status

Built, awaiting merge.

## Goal

Diagnostics shows the layout problems an assistant is told of. An assistant knows eleven kinds, the panel one. [Finding 6](../0249-findings.md) of the architecture review.

## Tasks

- [x] Move the checks out of `shared/edit`, and let Diagnostics read the same list
- [x] Check that it is quick enough on a large diagram
- [x] Changelog and an example

## Notes

- Where the design starts: the same issues show up in the panel, even if an assistant needs the help more often than a person.
- A person places things on purpose, so watch for nagging. All eleven kinds are shown; which to drop is decided after using them. The example diagrams have from none to thirteen.
- Speed, on Windows: 300 elements take about 60 ms and 1000 about 250 ms, so the check waits until the diagram is still and runs only while the panel is open. A 1000-element diagram with edges across all of it takes 2 s.
- Diagnostics also does not check the file the way `chd validate` does; see [0254](0254-one-definition-of-a-valid-diagram.md).
