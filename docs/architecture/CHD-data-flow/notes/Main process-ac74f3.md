The only part of the app that reads and writes files, and handles non-interactive operations of the editing experience.

## What it does for the windows

- Opens and saves diagrams and notes; copies supporting files beside a diagram
- Keeps preferences, recovery copies, icon packs and metamodels in the app data folder
- Writes exports where the person chooses
- Reads old versions from git for the compare window
- Sets up AI assistants: installs the Claude Desktop extension, gives the settings for another MCP app, or adds AI instructions and the skill to a chosen folder, never over a file it did not write

## Safeguards

- Saving checks whether the diagram or a note changed on disk since it was read, and asks before writing over it.
- It cancels every request from the windows that is not local (ADR 0113).
