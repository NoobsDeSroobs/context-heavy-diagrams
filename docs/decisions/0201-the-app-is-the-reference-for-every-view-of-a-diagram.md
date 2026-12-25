# 0201: The app is the reference for every view of a diagram

## Status
Accepted (2026-12-25)
Supersedes: none
Superseded by: none

## Context
A diagram is seen in more places than the app: a picture in a README, a page sent to someone, a file opened in another tool, and what an assistant draws to check its work. Each has its own limits and invites a design of its own. Someone reading one of them often has no app and nobody to ask.

## Decision
**What a person sees in the app is what a diagram looks like.** Every other way of showing it, whether made by the app, the command line or an assistant, shows the same thing in the same way, as far as its format practically allows.

- What a format cannot carry is left out and documented. It is not replaced by a design of its own.
- Where there is no setting of the person's to follow, the app's default applies.
- A feature that changes what a person sees covers the other views too, or says which cannot hold it.

## Alternatives considered
- **Design each export for its medium.** Each could make more of what its format offers, but they would drift apart, and each would have to be learned and kept up.

## Consequences
- A reader of an export sees what the author saw, and learns one way of reading a diagram.
- A feature costs more: it is not finished while it shows in the app alone. Sharing the drawing and the rules between the app and the exports ([ADR 0124](0124-svg-export-from-a-shared-pure-renderer.md)) keeps that cost down, and what is mirrored instead has to be kept in step.
- A view cannot run ahead of the app: something new for a page or a picture is made in the app first.
