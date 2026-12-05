# 0230: Push and pull required tags between a diagram and its linked diagrams

## Status
In Progress. Replaces 0059 (aggregate tags up) and 0112 (which tags apply at which layer), which asked the same question from two sides.

## Goal
A person can move the required tags of a diagram down to the diagrams its nodes link to (push) and gather the required tags of those diagrams into the diagram (pull), one level at a time, without a tag having to be re-declared by hand or applied where it means nothing.

## Rules
- Each diagram is self-contained: no link points back, so both actions run from the parent, on the parent's own direct links, and each diagram sees itself as the root of its own subtree. Neither recurses.
- Only required tags move, never a value on an element. The only values that change are those a push resets because they are no longer allowed.
- If a node has a tag, at least one entity in the diagram it links to has the same tag. Links and tags are in [ADR 0005](../../decisions/0005-diagram-identity-and-linking.md) and [ADR 0022](../../decisions/0022-unified-tag-and-metadata-system.md).
- **Push is authoritative.** For each linked node, the tags it has a value for (not None) are pushed to its diagram. The child's definition is replaced by the parent's (allowed values, default, lock), or created if missing. A tag the node holds None for is not pushed, so a sub-diagram of a node a tag does not apply to never gets it. A child's own other required tags stay. Every entity, container and edge of the child is then reconciled at once with the shared rules: a value still allowed stays, any other resets to the default, and a free tag that held the key moves aside as `key (demoted)`.
- **Pull is aggregative.** The parent's required tags become the set found across its linked diagrams: a missing tag is created (lock from the first diagram that has it, default None), and the allowed values of an existing one grow to the union. A diagram with no list of allowed values adds none. Pull never removes or narrows, and leaves the parent's default and lock alone. Nothing disagrees, so nothing is chosen.
- Both are manual, show a preview in the panel and ask before they write. A link outside the diagram's own folder, or a file that cannot be read, is left alone and listed ([ADR 0115](../../decisions/0115-paths-stored-in-diagrams-are-untrusted.md)).
- Later, not now: check whether a pushed value exists below, and pre-select the highest or lowest value on a pull.

## Tasks
- [x] Pure push and pull in `src/shared/tagging`, with tests
- [x] Main process: read the linked diagrams, plan a push, write it
- [x] The Required Tags panel: Push and Pull, in-panel preview and confirm (not a native dialog)
- [x] Docs, changelog, example (`examples/tag-push-pull`)
- [x] Take 0059 and 0112 into the completed index; delete their files
- [ ] Try both in the app on a copy of the example (the main-process read and write is not covered by a test)

## Notes
- Copy to children, which this replaces, walked the whole subtree with the whole template, parent winning on a collision, and left the values to reset when a child was next opened. A native `confirm()` followed by the panel's drop-downs is the known-issues quirk, so the preview is inline.
- The MCP and CLI `set_required_tag` already reconcile every element on a change, so the app's push was the one path that did not.
