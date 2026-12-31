# 0250: An adversarial review of the application

## Status

Not Started

## Goal

Problems are found by something that sets out to break the application, working from what it promises: the mission, the known capabilities and the design decisions.

## Tasks

- [ ] Agree the scope, what may be run on the maintainer's machine, and what counts as a finding
- [ ] Run an adversarial assistant, apart from the one that writes the code, against the [mission and design principles](../../architecture/overview.md), the [capability map](../../architecture/capabilities.chd) and the [decisions](../../decisions/)
- [ ] Penetration test the app, the command line, the MCP server and the browser extension against what they claim
- [ ] One ranked list of findings, each confirmed or marked as not; the maintainer picks what to fix

## Notes

- Claims to attack first: the app stays offline ([ADR 0113](../../decisions/0113-enforced-offline-behaviour.md)), paths stored in a diagram are untrusted ([ADR 0115](../../decisions/0115-paths-stored-in-diagrams-are-untrusted.md)), the renderer is sandboxed ([ADR 0112](../../decisions/0112-electron-hardening-sandbox-and-navigation.md)) and an assistant cannot write over unseen changes ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)).
- [0249](0249-review-the-architecture-and-the-code.md) reviews how the code is built; this one looks for ways it fails.
- Follows [0249](0249-review-the-architecture-and-the-code.md), and both come before 1.0.0 (agreed 2026-12-31).
