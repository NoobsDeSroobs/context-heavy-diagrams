Every window runs in Chromium's sandbox (ADR 0112): the page has no Node and no access to files or the system. Whatever it needs, it asks the main process for, through the sandbox bridge.

- A Content Security Policy allows only the app's own scripts.
- A window cannot navigate away or open another. A link with `http`, `https` or `mailto` is handed to the person's browser.
