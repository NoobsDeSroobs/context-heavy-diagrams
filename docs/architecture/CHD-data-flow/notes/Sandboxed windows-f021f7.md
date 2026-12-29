Every window runs in Chromium's sandbox (ADR 0112): the page has no Node and no access to files or the system. Whatever it needs, it asks the [main process](#entity-505060d3-56fd-4127-988f-acc7a5ac74f3) for, through the [sandbox bridge](#entity-26b3d0fe-3129-49ff-a734-6e6fe0828f94).

- The exception is the Linux AppImage on a system that blocks unprivileged user namespaces (Ubuntu 24.04 and later by default): it starts without Chromium's sandbox.
- A Content Security Policy allows only the app's own scripts.
- A window cannot navigate away or open another. A link with `http`, `https` or `mailto` is handed to the person's browser.
