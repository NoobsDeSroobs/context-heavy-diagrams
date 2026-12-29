Electron's `userData` folder, per user and per machine: under `%APPDATA%` on Windows, `~/Library/Application Support` on macOS and `~/.config` on Linux. It holds [preferences](#entity-bc59114f-564a-459f-8668-7f7d1e363600), [recovery copies](#entity-af746a40-4889-468e-8c1f-b3b880118c6d), [metamodels](#entity-a522091d-5ee1-4b97-a37b-1bce40f3e7e0) and [icon packs](#entity-65fa886b-c630-4557-a4ef-4f71014869d6).

**Help, Remove all app data** deletes the whole folder once the app has closed. So does the Windows uninstaller, if **Also delete all app data** is ticked.

Only the [app](#entity-505060d3-56fd-4127-988f-acc7a5ac74f3) writes here. The [command line](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb) and the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3) do not use it.
