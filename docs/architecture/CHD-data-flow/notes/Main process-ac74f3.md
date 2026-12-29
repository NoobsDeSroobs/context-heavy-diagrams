The only part of the app that reads and writes files, and handles non-interactive operations of the editing experience.

## What it does for the windows

- Opens and saves [diagrams](#entity-40e2de6a-0ca9-437c-835e-c508a760e4dd) and [notes](#entity-fc5c5445-5d7f-4d54-9561-0e436f6094b1); copies supporting files beside a diagram
- Keeps [preferences](#entity-bc59114f-564a-459f-8668-7f7d1e363600), [recovery copies](#entity-af746a40-4889-468e-8c1f-b3b880118c6d), [icon packs](#entity-65fa886b-c630-4557-a4ef-4f71014869d6) and [metamodels](#entity-a522091d-5ee1-4b97-a37b-1bce40f3e7e0) in the [app data folder](#container-27862bd1-335c-49dd-97a9-a8c4fe99d01a)
- Writes [exports](#entity-c3827db1-9883-462c-877b-08e66390d100) where the person chooses
- Reads old versions from [git](#entity-c29b79d6-5837-44e1-b8cb-130412a87818) for the [compare window](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3)
- On first start on Linux and macOS, asks what the Windows installer asks: whether to show the AI menu and, with the deb, whether to link `chd` into `~/.local/bin`
- Sets up AI assistants: installs the [Claude Desktop extension](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3), gives the settings for another MCP app, or adds AI instructions and the skill to a chosen folder, never over a file it did not write

## Safeguards

- Saving checks whether the diagram or a note changed on disk since it was read, and asks before writing over it.
- It cancels every request from the [windows](#container-643f73fc-0698-4829-8fb0-948806f021f7) that is not local (ADR 0113).
