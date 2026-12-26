# Can a language model tell that a diagram is out of date?

Tried once, on 2026-12-26, on this project's own two diagrams ([data flow](../architecture/CHD-data-flow.chd) and [capability map](../architecture/capabilities.chd)). Written down for anyone who wants to build this into their own release or pull request.

**Short answer:** yes, as a second reader. It found real gaps that the person, or assistant, who made the change had missed. It was better at the text in notes than at the drawing.

This project does not run it in its pipeline: it is developed for free, with no budget for tokens. Diagrams are updated in the pull request that changes the code, and CI draws them and what changed, with no model.

## The setup

The model was Claude Sonnet 5.6, started fresh, with one folder and nothing else:

- the code changes since the previous release as one patch, without tests and Markdown (37 files, about 160,000 characters),
- the two `.chd` files and the note files of their elements (about 110,000 characters).

It was not allowed to read the repository, the git history or the changelog, and had not seen the work being done.

## What it found

| Run | Diagrams given | Result |
|---|---|---|
| Check | As they were, already updated by the pull requests | 4 real gaps, all in notes, all small |
| Control | As they were at the previous release, so never updated | 9 findings, covering every change to the notes that the patch could show, and 3 of the 4 gaps above |

No finding was wrong; each was checked against the code.

The four gaps were: a note that left out a new feature of the HTML export; one that named one command taking an option where two now did; a command still listed as writing nothing when it could now write a file; and a missing permission requirement.

The control run **missed** the one new connection in the drawing, arguing that an existing arrow covered it, and did not report a renamed label. It also could not see an error that was older than the release: a wrong default in a note, with no line in the patch to contradict it.

## What it costs

Each run used 160,000 to 190,000 tokens and took about a minute. That is several times the size of the input, because an agent reads it in parts and carries what it has read along.

## What to expect

- **It reviews; it did not draw.** It was asked to report, not to edit, so nothing here says it can keep a diagram up to date on its own.
- **Run it before the release is tagged,** so what it finds can still go into the release.
- **A person checks each finding** before anything changes.
- **It only judges what the patch touches.** Older errors stay.
- **One run of each, with one model,** the same model that had written some of the diagram updates. A smaller or local model was not tried.

## The prompt

Give the model the folder and this, with your own file names:

```text
You are a release check. Judge whether these architecture diagrams of an application are still
true after a release's code changes.

Your whole input is the folder <folder>: changes.patch (the code changes since the previous
release), the diagrams (.chd, JSON) and a note file per element. Read all of the patch.
Read nothing outside that folder, and do not write or change any file.

Report what is now wrong or missing in the diagrams or their notes because of these code
changes: a new or removed part, flow, capability, command, tool, option or limit that they
should show and don't, or a statement the changes made false. Follow what the diagrams already
choose to include; do not ask for a level of detail they never had. Do not report style,
wording or layout.

For each finding give: the diagram and element, what it says now (quote it, or "nothing"), what
the patch shows (file and lines), and your confidence (high, medium or low). At most 12
findings, most important first. If nothing is wrong or missing, say so plainly; that is a good
answer. Then one line on what you could not judge from this input.
```

To make the input, with the previous release tagged `v1.2.0` (put your own code folders for `src`):

```sh
git diff v1.2.0..HEAD -- src ':!*.test.*' ':!*.md' > <folder>/changes.patch
```

Copy the diagrams and their note folders in beside it. A control run, with the diagrams taken from the old tag instead (`git archive v1.2.0 <paths>`), shows what your model misses.
