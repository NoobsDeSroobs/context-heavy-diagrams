import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { parseDiagram, type DiagramFile } from '../shared/diagram/index.ts'
import type { NotesContent } from '../shared/compare/classify.ts'
import {
  compareDiagrams,
  diffToJson,
  formatDiffText,
  hasChanges,
  notesBetween,
  type Compared
} from '../shared/compare/report.ts'
import { containedPath } from '../main/containedPath.ts'
import { buildGitSession } from '../main/compare/gitCompare.ts'
import { readStdin, STDIN, STDIN_LABEL } from './stdin.ts'
import { cliLog } from './verbose.ts'
import {
  DIFF_DRAWINGS,
  renderDiffDrawing,
  type DiffDrawing,
  type DiffDrawingResult
} from './diffOutput.ts'
import type { ExportEnv } from './loadIcons.ts'

// `chd diff`: what changed in a diagram between two versions, the same review the app's compare
// window gives, for a terminal, CI and an assistant that wants to tell a person what it changed.
// Bundled into resources/cli/diff.mjs by scripts/build-cli.mjs; chd.mjs loads it only for this
// command. Read-only, so the stale-edit rule (ADR 0109) does not apply.

export const DIFF_USAGE = `Usage: chd diff <old.chd> <new.chd> [options]
       chd diff <file.chd> [--rev <revision>] [options]

Shows what changed in a diagram between two versions, in the order a reviewer should look:
security assessments, links and notes, modified elements, removed, added. Moving or resizing an
element is not a change; a changed note, link, label, tag or connection is.

  <old.chd> <new.chd>   Two files; the first is the earlier version. A single - stands for one of
                        them read from standard input, to review a draft before it is written
                        (notes are not compared for it).
  <file.chd>            One file: the file on disk against the same file in git at --rev.
  --rev <revision>      A branch, a tag, a commit or HEAD~2 (default HEAD). Needs git.
  --match               The ids were replaced (an assistant rewrote the diagram): pair removed and
                        added elements with the same type and similar name and place, so they show
                        as edited, not replaced. A guess; it says how many it paired.
  --format <format>     text (default), json, html, svg or png. The last three draw the changes on
                        the diagram as the app's compare window does, for someone without the app:
                        html one self-contained page that makes no network request, svg and png a
                        still picture with the list of changes beside it.
  --json                The same as --format json.
  -o, --output <file>   Where to write the html, svg or png (default: next to the diagram, as
                        <name>.diff.html, .diff.svg or .diff.png). '-' is stdout. An output ending
                        in .html, .svg or .png means that format.
  --theme light|dark    Which look the drawing has (default: dark)
  --icon-packs <folder> The icon-packs folder, to draw the icons of installed packs
  --exit-code           Exit 1 when anything changed (like git diff --exit-code).

It never changes a diagram. A changed note (a note file) is found by comparing the note files
beside the two diagrams, or the note at the revision.

Exit codes: 0 ok, 1 something changed (only with --exit-code), 2 usage error, 3 a version could
not be read.
`

class UsageError extends Error {}
class ReadError extends Error {}

interface Parsed {
  files: string[]
  rev?: string
  match: boolean
  format: 'text' | 'json' | DiffDrawing
  exitCode: boolean
  // For a drawing: html, svg or png.
  output?: string
  theme?: 'light' | 'dark'
  iconPacks?: string
}

const FORMATS: readonly string[] = ['text', 'json', ...DIFF_DRAWINGS]

const isDrawing = (format: string | undefined): format is DiffDrawing =>
  (DIFF_DRAWINGS as readonly string[]).includes(format ?? '')

function parseArgs(args: string[]): Parsed {
  const parsed: Parsed = { files: [], match: false, format: 'text', exitCode: false }
  let format: string | undefined
  let json = false
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    const value = (): string => {
      if (i + 1 >= args.length) throw new UsageError(`${arg} needs a value`)
      i += 1
      return args[i]
    }
    if (arg === '--rev') parsed.rev = value()
    else if (arg === '--match') parsed.match = true
    else if (arg === '--json') json = true
    else if (arg === '--exit-code') parsed.exitCode = true
    else if (arg === '--format') format = value()
    else if (arg === '-o' || arg === '--output') parsed.output = value()
    else if (arg === '--icon-packs') parsed.iconPacks = value()
    else if (arg === '--theme') {
      const theme = value()
      if (theme !== 'light' && theme !== 'dark') {
        throw new UsageError('--theme must be light or dark')
      }
      parsed.theme = theme
    } else if (arg.startsWith('-') && arg !== STDIN) throw new UsageError(`unknown option '${arg}'`)
    else parsed.files.push(arg)
  }
  if (format !== undefined && !FORMATS.includes(format)) {
    throw new UsageError('--format must be text, json, html, svg or png')
  }
  if (json && format !== undefined && format !== 'json') {
    throw new UsageError(`--json and --format ${format} ask for different things`)
  }
  const ending = extname(parsed.output ?? '')
    .slice(1)
    .toLowerCase()
  parsed.format = json
    ? 'json'
    : ((format as Parsed['format'] | undefined) ?? (isDrawing(ending) ? ending : 'text'))
  if (!isDrawing(parsed.format)) {
    const extra = [
      parsed.output !== undefined && '-o',
      parsed.theme !== undefined && '--theme',
      parsed.iconPacks !== undefined && '--icon-packs'
    ].filter(Boolean)
    if (extra.length > 0) {
      throw new UsageError(`${extra.join(', ')} only apply to --format html, svg or png`)
    }
  }
  if (parsed.files.length === 0) throw new UsageError('no diagram file given')
  if (parsed.files.length > 2) throw new UsageError(`unexpected argument '${parsed.files[2]}'`)
  if (parsed.files.length === 2 && parsed.rev !== undefined) {
    throw new UsageError('--rev compares one file with git; give one file, or two without --rev')
  }
  if (parsed.files.filter((f) => f === STDIN).length > 1) {
    throw new UsageError('standard input (-) can be read once')
  }
  if (parsed.files.length === 1 && parsed.files[0] === STDIN) {
    throw new UsageError('a draft from standard input needs a file to compare with: give two files')
  }
  return parsed
}

function readDiagram(path: string): DiagramFile {
  try {
    return parseDiagram(path === STDIN ? readStdin() : readFileSync(path, 'utf-8'))
  } catch (error) {
    const shown = path === STDIN ? STDIN_LABEL : path
    throw new ReadError(`can't read '${shown}': ${error instanceof Error ? error.message : error}`)
  }
}

function readNote(path: string | null): string | null {
  if (path === null || !existsSync(path)) return null
  try {
    return readFileSync(path, 'utf-8')
  } catch {
    return null
  }
}

// Notes whose text differs between two diagrams on disk, for the elements that
// have the same note path in both. A path leaving the diagram's folder is never read (ADR 0115).
function notesBetweenFiles(
  olderPath: string,
  newerPath: string,
  older: DiagramFile,
  newer: DiagramFile
): Record<string, NotesContent> {
  return notesBetween(older, newer, {
    before: (stored) => readNote(containedPath(dirname(olderPath), stored)),
    after: (stored) => readNote(containedPath(dirname(newerPath), stored))
  })
}

interface Loaded {
  compared: Compared
  // The diagram file the page belongs to: its folder holds the icons, and the page goes beside it.
  file: string
  // What is compared, without the folders: the page gets shared.
  heading: string
}

async function compare(parsed: Parsed): Promise<Loaded> {
  let older: DiagramFile
  let newer: DiagramFile
  let olderName: string
  let newerName: string
  let notes: Record<string, NotesContent>
  let file: string
  let heading: string
  if (parsed.files.length === 2) {
    const [olderPath, newerPath] = parsed.files.map((f) => (f === STDIN ? f : resolve(f)))
    older = readDiagram(olderPath)
    newer = readDiagram(newerPath)
    const [olderGiven, newerGiven] = parsed.files
    olderName = olderGiven === STDIN ? STDIN_LABEL : olderGiven
    newerName = newerGiven === STDIN ? STDIN_LABEL : newerGiven
    // A draft from standard input has no notes beside it; comparing the other side's notes with
    // none would report every note as added or removed.
    notes =
      olderGiven === STDIN || newerGiven === STDIN
        ? {}
        : notesBetweenFiles(olderPath, newerPath, older, newer)
    file = newerGiven === STDIN ? olderPath : newerPath
    const [from, to] = [basename(olderName), basename(newerName)]
    heading = from === to ? `${to}: what changed` : `${to} against ${from}`
  } else {
    const path = resolve(parsed.files[0])
    const revision = parsed.rev ?? 'HEAD'
    const result = await buildGitSession(path, revision)
    if (!result.ok) throw new ReadError(result.message)
    older = result.session.base
    newer = result.session.next
    olderName = `${basename(path)} at ${revision}`
    newerName = `${basename(path)} on disk`
    notes = result.session.notesContent ?? {}
    file = path
    heading = `${basename(path)} against ${revision}`
  }
  const compared = compareDiagrams(older, newer, {
    olderName,
    newerName,
    match: parsed.match,
    notes
  })
  return { compared, file, heading }
}

// Writes the drawing, and says where; it is never written over a file of another kind.
async function writeDrawing(
  parsed: Parsed,
  format: DiffDrawing,
  loaded: Loaded,
  env: ExportEnv
): Promise<number> {
  let iconPacks: string | undefined
  if (parsed.iconPacks !== undefined) {
    iconPacks = resolve(parsed.iconPacks)
    if (!existsSync(iconPacks) || !statSync(iconPacks).isDirectory()) {
      console.error(`chd: --icon-packs: '${parsed.iconPacks}' is not a folder\n\n${DIFF_USAGE}`)
      return 2
    }
  }
  const name = `${basename(loaded.file, extname(loaded.file))}.diff.${format}`
  const output =
    parsed.output === '-' ? '-' : resolve(parsed.output ?? join(dirname(loaded.file), name))
  if (output !== '-' && extname(output).toLowerCase() !== `.${format}`) {
    console.error(
      `chd: the output must be an .${format} file (it never overwrites a diagram): '${output}'`
    )
    return 2
  }
  let drawing: DiffDrawingResult
  try {
    drawing = await renderDiffDrawing(
      {
        format,
        compared: loaded.compared,
        diagramDir: dirname(loaded.file),
        heading: loaded.heading,
        theme: parsed.theme ?? 'dark',
        iconPacks,
        source: 'chd diff'
      },
      env
    )
  } catch (error) {
    console.error(`chd: can't draw the changes: ${error instanceof Error ? error.message : error}`)
    return 3
  }
  for (const message of drawing.warnings) console.error(`chd: ${message}`)
  const content = drawing.format === 'png' ? drawing.png.png : drawing.text
  if (output === '-') {
    process.stdout.write(content)
    return 0
  }
  try {
    writeFileSync(output, content, typeof content === 'string' ? 'utf-8' : undefined)
  } catch (error) {
    console.error(`chd: can't write '${output}': ${error instanceof Error ? error.message : error}`)
    return 3
  }
  console.log(output)
  return 0
}

export async function runDiff(args: string[], env: ExportEnv = {}): Promise<number> {
  let parsed: Parsed
  try {
    parsed = parseArgs(args)
  } catch (error) {
    if (!(error instanceof UsageError)) throw error
    console.error(`chd: ${error.message}\n\n${DIFF_USAGE}`)
    return 2
  }
  let loaded: Loaded
  try {
    loaded = await compare(parsed)
  } catch (error) {
    if (!(error instanceof ReadError)) throw error
    console.error(`chd: ${error.message}`)
    return 3
  }
  const result = loaded.compared
  cliLog().debug(`diff: ${hasChanges(result.classification) ? 'there are changes' : 'no changes'}`)
  if (isDrawing(parsed.format)) {
    const failed = await writeDrawing(parsed, parsed.format, loaded, env)
    if (failed !== 0) return failed
  } else {
    console.log(
      parsed.format === 'json'
        ? JSON.stringify(diffToJson(result), null, 2)
        : formatDiffText(result)
    )
  }
  return parsed.exitCode && hasChanges(result.classification) ? 1 : 0
}
