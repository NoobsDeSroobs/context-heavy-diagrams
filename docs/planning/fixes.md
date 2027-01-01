# Fixes

Known issues and improvements that stand alone, a few lines each. Delete an entry when it is done (git keeps the history). One that needs a design talk, or more than one pull request, becomes an [epic](README.md). The story behind a hard problem goes in [known-issues](../known-issues.md).

- [ ] **Every side panel has to name all the others.** One value says what the dock holds: one panel or nothing, hidden when empty. A note undocked into a window of its own must be accounted for. [Finding 11](0249-findings.md).
- [ ] **A diagram with a textbox can open with the textbox outside the view.** Seen in the built app during test runs on Windows; Fit view brings it in. Cause not looked into. The compare window had a like fault: React Flow's `fitView` ran before every element was measured, which may be the cause here too.
