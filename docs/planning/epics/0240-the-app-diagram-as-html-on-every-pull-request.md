# 0240: The app diagram as HTML on every pull request

## Status
In Progress

## Goal
A pull request run offers the app diagram ([0239](../completed-epics.md#0239-a-diagram-of-the-app)) as an HTML page, to show that the tool works in a pipeline.

## Tasks
- [x] A job in `.github/workflows/ci.yml`, for pull requests only, on Linux, with `contents: read` and no secrets: build the CLI from the checkout and run `chd export docs/architecture/CHD-data-flow.chd` to one `.html` file (and `capabilities.chd` to a second)
- [x] Upload it with `actions/upload-artifact` v7 and `archive: false`, so it is not zipped. The file name becomes the artefact name
- [x] A failed export fails the job
- [ ] On the pull request that adds the job: check that the page opens in the browser from the run, and that search, highlights and notes work there
- [x] Say where to find it, next to the link to the diagram in `docs/architecture/overview.md`

## Notes
- 0239 made both diagrams, so nothing blocks this.
- Downloading an artefact needs a signed-in GitHub user, and artefacts expire.
- The release pipeline is not touched.
- Tried locally (Windows): search and notes work on both pages, highlights on the data flow one. The capability map has no highlights, and an HTML page has no visibility sets.
