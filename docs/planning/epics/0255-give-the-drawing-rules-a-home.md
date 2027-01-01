# 0255: Give the drawing rules a home

## Status

Not Started

## Goal

How things look is said in one place, and an export cannot drift from the canvas unnoticed ([ADR 0201](../../decisions/0201-the-app-is-the-reference-for-every-view-of-a-diagram.md)). [Finding 10](../0249-findings.md) of the architecture review.

## Tasks

- [ ] Move the drawing rules out of `shared/export` to a folder of their own
- [ ] Make an export a stateless processor: a read-only diagram, what is being shown and the drawing rules in, the output out
- [ ] A test that reads the CSS and compares the values typed in both places
- [ ] The documents that name the old place

## Notes

- Where the design starts: the source of truth moves out of the export. "What is being shown" is, for example, the highlight that is on.
