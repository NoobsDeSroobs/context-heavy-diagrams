A save or write is checked against the version it was based on (ADR 0040, ADR 0109).

- App: warns and offers a review when the file changed on disk.
- Command line: `chd edit --base`, `chd hash`.
- MCP: fingerprints on every write.
