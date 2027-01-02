# 0255: Give the drawing rules a home

## Status

Built, awaiting merge.

## Goal

How things look is said in one place, and an export cannot drift from the canvas unnoticed ([ADR 0201](../../decisions/0201-the-app-is-the-reference-for-every-view-of-a-diagram.md)). [Finding 10](../0249-findings.md) of the architecture review.

## Tasks

- [x] Move the drawing rules out of `shared/export` to a folder of their own
- [x] Make an export a stateless processor: a read-only diagram, what is being shown and the drawing rules in, the output out
- [x] A test that reads the CSS and compares the values typed in both places
- [x] The documents that name the old place

## Notes

- Where the design starts: the source of truth moves out of the export. "What is being shown" is, for example, the highlight that is on.
- The PNG export stays a picture of the screen; the SVG, HTML and draw.io exports take the diagram as shown and what is shown. They import the drawing rules and do not get them passed in.
- "Read-only" is held by a test that renders a frozen diagram, not by read-only types.
