# 0246: Let the Windows installer ask where to install

## Status
Not Started

## Goal
A person can put the app on another drive or in another folder. Today the setup wizard does not ask: the app goes under `%LOCALAPPDATA%\Programs`.

## Tasks
- [ ] Turn on `nsis.allowToChangeInstallationDirectory`
- [ ] Refuse a folder that holds anything but an earlier install of the app
- [ ] Remove the old `chd` entry from the PATH when a new version is installed somewhere else
- [ ] Keep shortcuts and taskbar pins over a new version
- [ ] Smoke test: install into a chosen folder, uninstall, and files beside the app remain
- [ ] README and `docs/architecture/packaging.md`

## Notes
- Uninstalling and updating remove the whole install folder. electron-builder adds the app's own subfolder only if the chosen path does not already contain the app's name, so a folder of the person's own with that name would be emptied.
- The old version's uninstaller runs with `--updated`, which skips our uninstall steps, so a moved install leaves its PATH entry behind.
- With a choice of folder, electron-builder recreates the shortcuts when a new installer is run by hand.
