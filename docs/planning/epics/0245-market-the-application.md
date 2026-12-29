# 0245: Market the application

## Status

Not Started

## Goal

People who would use the tool find it and can install it without trouble.

## Pitch (draft)

Offline diagrams that live in git, which your AI assistant can edit and you can review.

## Tasks

The front door first:

- [ ] Settle the one-sentence pitch and use it in the README, the repository description and every listing
- [ ] A 60-second demo: an assistant edits a diagram, then the change is reviewed. In the README, on YouTube and on LinkedIn
- [ ] Decide whether 0.x releases stay marked as pre-release: GitHub's `/releases/latest` does not point at a pre-release (`.github/workflows/release.yml`)

Cheap channels:

- [ ] winget
- [ ] AlternativeTo, the AppImage catalog, awesome lists

Needs work:

- [ ] Claude plugin directory: a plugin with the skill and the local MCP server, from the public repository, with a privacy policy. Needs a paid account. It no longer accepts desktop extensions (MCPB)
- [ ] Signed installers: SignPath Foundation (free for open source), or an MSIX package in the Microsoft Store (free for individuals, signed by the Store)

Once installing is smooth, because each gets one first impression:

- [ ] Show HN and Reddit

Later, or only if asked for:

- [ ] Snap (a target is configured, the releases do not build it)
- [ ] Flathub
- [ ] Homebrew cask (needs notarisation, so a paid Apple developer account)
- [ ] AUR (restricted after malware attacks in mid-2026; check whether that has ended)

## Notes

Store rules as read on 2026-12-28. They change, so read them again before submitting.

- **[Flathub](https://docs.flathub.org/docs/for-app-authors/requirements):** AI-generated code must be disclosed, with its extent, and reviewers may reject on it. The manifest, the pull request and the replies must not be written by AI, so they are the maintainer's to write. An app ID may not end in `.app`: give the Flatpak its own ID and leave `appId` in `electron-builder.yml` alone, which the Windows upgrade is likely tied to.
- **[Claude directory](https://claude.com/docs/directory/publish):** how a plugin's local server runs for an app that is installed separately has not been looked into.
- **[SignPath](https://signpath.org/terms):** the publisher shown is SignPath Foundation, and the project must publish a code signing policy.
- **Not checked:** Flathub and Snap sandboxes against how the app works. Expected: opening a file grants only that file, not the notes and linked diagrams beside it, and compare has no system git to call. Also not checked: whether winget minds an unsigned installer, and the rules of the listing sites.
- Listings bring issues and requests. [CONTRIBUTING.md](../../../CONTRIBUTING.md) already says who decides.
