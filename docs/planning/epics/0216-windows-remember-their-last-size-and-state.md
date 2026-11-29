# 0216: Windows remember their last size and state

## Status
Not Started. Logged 2026-11-29.

## Goal
A window opens the way the person left it: its size, and whether it was maximized. Today every window opens maximized (a first, simple step), so a person who prefers a smaller window resizes each new one.

## Decided
- The state is stored in the preferences file (the user profile), beside `lastOpenedDirectory`, and has no setting in the Preferences panel.
- The last window to close decides what is remembered.
- Size and whether it was maximized only, not the position: that avoids a saved place on a screen that is gone, and Wayland, where an app cannot place a window. The system places new windows.
- With nothing saved (the first run) the window opens maximized.

## Tasks
- [ ] Add `windowState` (width, height, maximized) to the preferences, absent by default, merged over defaults wherever preferences are received.
- [ ] A small pure function that picks the size to open with: the saved one, never larger than the screen it opens on, or maximized when nothing is saved. With tests.
- [ ] Load the state once before the first window opens (`createWindow` is synchronous, preferences are read asynchronously), and open maximized or at the saved size before the window shows.
- [ ] On an approved close, when the window is the last one, save its normal (unmaximized) size and whether it was maximized.
- [ ] Check by hand on Windows and Linux (some window managers ignore a maximize request); the changelog.

## Notes
Estimated at about 60 to 80 lines of code and 40 of tests. Cancelling a close prompt can save the state too, which is harmless because the real close saves again. A new window opens centred at the saved size, so two windows with the same size stack exactly, as they do now.
