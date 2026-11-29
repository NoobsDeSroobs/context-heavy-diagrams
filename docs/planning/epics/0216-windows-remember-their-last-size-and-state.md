# 0216: Windows remember their last size and state

## Status
Built 2026-11-30, waiting for the maintainer to try it on Windows and Linux.

## Goal
A window opens the way the person left it: its size, and whether it was maximized. Today every window opens maximized (a first, simple step), so a person who prefers a smaller window resizes each new one.

## Decided
- The state is stored in the preferences file (the user profile), beside `lastOpenedDirectory`, and has no setting in the Preferences panel.
- The last window to close decides what is remembered.
- Size and whether it was maximized only, not the position: that avoids a saved place on a screen that is gone, and Wayland, where an app cannot place a window. The system places new windows.
- With nothing saved (the first run) the window opens maximized.

## Tasks
- [x] `windowState` (width, height, maximized) in the preferences (`src/shared/preferences/windowState.ts`), absent by default; a bad stored value counts as nothing saved, wherever preferences are normalized.
- [x] A pure function that picks the size to open with: the saved one, never larger than the screen it opens on nor smaller than 480 by 320, or the default size maximized when nothing is saved. With tests.
- [x] The state is loaded once before the first window opens (`loadWindowState`), and a window opens maximized or at the saved size, shown on its first paint.
- [x] On an approved close, when the window is the last diagram window, its normal (unmaximized) size and whether it was maximized are saved, with a synchronous write so the quit cannot cut it off.
- [x] The changelog.
- [ ] Check by hand on Windows and Linux (some window managers ignore a maximize request): resize and close, maximize and close, open two windows and close them one after the other, cancel a close prompt.

## Notes
Estimated at about 60 to 80 lines of code and 40 of tests. Cancelling a close prompt can save the state too, which is harmless because the real close saves again. A new window opens centred at the saved size, so two windows with the same size stack exactly, as they do now.
