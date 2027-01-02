# 0251: One set of rules for a change

## Status

Not Started

## Goal

The same action gives the same result, whether a person or an assistant does it. [Finding 2](../0249-findings.md) of the architecture review.

## Tasks

- [ ] Review the differences between the editor and the assistant's operations with the maintainer: there can be good reasons for some
- [ ] A test that makes the same change both ways and compares the results, listing the differences that are accepted
- [ ] Move one rule at a time to `shared/`, called by both, starting with connection points and a behaviour's kind
- [ ] Put [ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)'s "second path" more clearly: two ways in, one set of rules. The maintainer checks the wording first
- [ ] Rename the diagram store to the diagram state manager: code, documents and the documentation diagrams (name agreed 2027-01-02)

## Notes

- Discussed, not settled: each edit names its action, and the diagram state manager holds the rule for each (undo step, unsaved mark, how repeats join). A write with no name stays an ordinary edit.

- Where the design starts: one shared library of actions (create, connect, move, ...), called by the editor and by the assistant's tools, each with only its own way in.
- Each step can change what an assistant produces, so each belongs in the changelog.
- The editor works on React Flow's nodes and the operations on the file's, so a shared rule needs a small form both can use.
