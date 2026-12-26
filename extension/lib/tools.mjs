// The extension's tools as plain functions (ADR 0110), independent of the MCP
// transport so they can be tested directly. Each returns a JSON-able object (or
// a string) and throws ToolError for a refusal the assistant should read.
import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { basename, dirname, extname, join, posix, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  createEmptyDiagram,
  parseDiagram,
  serializeDiagram
} from '../../src/shared/diagram/index.ts'
import { roomForLabel } from '../../src/shared/edit/inspect.ts'
import { betaAnswer } from '../../src/shared/features/features.ts'
import {
  editAnswerIssues,
  foldersFor,
  inspectAnswer,
  MAX_OPERATIONS
} from '../../src/shared/edit/answers.ts'
import { applyOperations, OperationError } from '../../src/shared/edit/operations.ts'
import {
  comparablePath,
  isNoteFileName,
  referencedDocuments
} from '../../src/shared/notes/orphanNotes.ts'
import { createGuardedFs } from './guardedFs.mjs'
import { metamodelFileBase } from '../../src/shared/conformance/metamodel.ts'
import {
  checkDiagramText,
  metamodelProblems,
  parseMetamodelText
} from '../../src/shared/conformance/report.ts'
import { compareDiagrams, diffToJson, notesBetween } from '../../src/shared/compare/report.ts'
// The same render as `chd export` (ADR 0138), and the mark that tells an export from a file a person wrote.
import { EXPORT_EXTENSION, renderExport } from '../../src/cli/exportCommand.ts'
import { DIFF_DRAWINGS, renderDiffDrawing } from '../../src/cli/diffOutput.ts'
import { hasExportMark } from '../../src/shared/export/exportMark.ts'
import { DEFAULT_SVG_EXPORT_OPTIONS } from '../../src/shared/export/renderDiagram.ts'
// The same containment rule the command line applies to a stored note path (ADR 0115).
import { containedPath } from '../../src/main/containedPath.ts'
// The one place the extension starts another program: `git show <revision>:<file>`, read-only
// (ADR 0142).
import { buildGitSession } from '../../src/main/compare/gitCompare.ts'
import {
  validateFile,
  validateText
} from '../../resources/ai/skills/chd-diagrams/scripts/validate_chd.mjs'
import {
  MAX_FILE_BYTES,
  METAMODEL_SUFFIX,
  ToolError,
  isDotOrIgnoredEntry,
  isMetamodelName,
  isReadBlockedName,
  isWritableName,
  mimeTypeOf,
  resolveInFolder
} from './fileRules.mjs'
import { FINGERPRINT_PATTERN, fingerprint } from './fingerprint.mjs'
import { formatSpec } from './formatSpec.mjs'
import { groupMessages } from './issues.mjs'
import { loadBuiltinMetamodels } from './metamodelsText.mjs'
import { createIgnoreRules } from './gitignore.mjs'
import { globTest, searchFiles } from './search.mjs'

const NEWLINE = String.fromCharCode(10)
const LIST_LIMIT = 300
const LIST_DEFAULT = 100
const LIST_COLLECT_LIMIT = 50000
const LIST_MAX_DEPTH = 12

// Tabler's outline icons, the built-in icon set, as they sit beside this server in a source checkout
// and in the app's resources (both are two folders below the root), or where CHD_ICON_DIR says. The
// standalone extension has none, and an icon it cannot find is left out of an export with a warning.
function builtinIconDir() {
  const here = dirname(fileURLToPath(import.meta.url))
  const tail = ['node_modules', '@tabler', 'icons', 'icons', 'outline']
  const candidates = [
    process.env.CHD_ICON_DIR,
    join(here, '..', '..', ...tail),
    join(here, '..', '..', ...tail).replace('app.asar.unpacked', 'app.asar')
  ]
  return candidates.find((path) => path && existsSync(path))
}

const EXPORT_FORMATS = ['svg', 'png', 'drawio', 'html']
const LEGEND_CORNERS = ['bottom-left', 'bottom-right', 'top-left', 'top-right']

function staleError(rel, what = 'overwritten') {
  return new ToolError(
    what === 'overwritten'
      ? `"${rel}" has changed since you read it, so it was not overwritten. Call read_file again and redo your edit on the new content.`
      : `"${rel}" has changed since you read it, so it was not ${what}. Call read_file again and look at it before you decide.`
  )
}

function checkSize(content) {
  if (typeof content !== 'string') throw new ToolError('content must be text')
  if (Buffer.byteLength(content, 'utf-8') > MAX_FILE_BYTES) {
    throw new ToolError(`content is larger than the ${MAX_FILE_BYTES / (1024 * 1024)} MB limit`)
  }
}

function assertFile(absolute, rel) {
  if (!statSync(absolute).isFile()) throw new ToolError(`"${rel}" is not a file`)
}

// Validates a candidate .chd without a text-taking validator: it goes into a
// hidden temporary file beside the target (so relative paths resolve exactly as
// they will for the real file), which is removed whatever happens.
function validateCandidate(root, targetAbsolute, rel, content, disk) {
  const temp = join(dirname(targetAbsolute), `.chd-validate-${randomUUID()}`)
  disk.writeFile(temp, content, 'utf-8')
  try {
    return tidyValidation(root, validateFile(temp, false), temp, rel)
  } finally {
    disk.undoWrite(temp, { force: true })
  }
}

// Messages carry absolute paths: show diagram-relative ones instead.
function tidyValidation(root, { errors, warnings, notes = [] }, validatedPath, rel) {
  const tidy = (message) =>
    message
      .replaceAll(validatedPath, rel)
      .replaceAll(root + sep, '')
      .replaceAll(root, '.')
      // A path inside the folder reads the same on every system: with "/".
      .replace(/(?<=[\w.)-])\\(?=[\w.(-])/g, '/')
  return {
    ok: errors.length === 0,
    errors: errors.map(tidy),
    warnings: groupMessages(warnings.map(tidy)),
    ...(notes.length > 0 ? { notes } : {})
  }
}

function refuseInvalid(rel, validation) {
  return new ToolError(
    `"${rel}" was not written because it has structural errors:\n${validation.errors.join('\n')}`
  )
}

// A metamodel is checked from its text, with the same reader `chd check` uses; it holds no relative
// paths, so unlike a diagram it needs no temporary file (ADR 0131).
function refuseInvalidMetamodel(rel, content) {
  const loaded = parseMetamodelText(content, basename(rel))
  if ('message' in loaded) {
    throw new ToolError(`"${rel}" was not written. ${loaded.message}`)
  }
}

// `allowWrite` and `allowDelete` are the two switches of whoever installed the server
// (src/shared/ai/mcpSwitches.ts). They are not the tool levels (toolLevels.mjs): every tool is
// offered whatever they say, and the check is inside the tool, on the one operation that needs the
// switch. So export_diagram, a `write` tool, still draws without the write switch and only
// refuses to save.
export function createTools({ root, allowWrite = false, allowDelete = false, specSources }) {
  const builtinMetamodels = loadBuiltinMetamodels()
  // Two gates, both on the same switches. Each tool checks at its start (requireSwitch), so a refusal
  // comes before any work; every change to the disk goes through `disk`, which checks again, so no
  // tool can change the disk with a switch off even if its own check is missing or wrong.
  const disk = createGuardedFs({ allowWrite, allowDelete })
  const requireSwitch = disk.require

  // The text of a file the assistant named, refused if it is too large or not UTF-8 text.
  function textOf(absolute, rel) {
    assertFile(absolute, rel)
    if (statSync(absolute).size > MAX_FILE_BYTES) {
      throw new ToolError(`"${rel}" is larger than the ${MAX_FILE_BYTES / (1024 * 1024)} MB limit`)
    }
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(absolute))
    } catch {
      throw new ToolError(`"${rel}" is not valid UTF-8 text`)
    }
  }

  // A .chd the assistant named, as { absolute, rel, text }.
  function diagramFile(path, tool) {
    const { absolute, relative: rel } = resolveInFolder(root, path, 'read', { mustExist: true })
    if (extname(absolute).toLowerCase() !== '.chd') {
      throw new ToolError(`${tool} only works on .chd diagram files`)
    }
    return { absolute, rel, text: textOf(absolute, rel) }
  }

  // A diagram given as a path in the folder, or as its text: the inline form judges a candidate
  // before it is written. Exactly one of the two. `names` are the argument names for the messages
  // and `label` is what an inline diagram is called in a result.
  function diagramInput({ path, content }, names, tool, label = '(inline)') {
    const hasPath = typeof path === 'string' && path.trim() !== ''
    const hasContent = content !== undefined
    if (hasPath && hasContent) {
      throw new ToolError(
        `give ${names.path} (a file in the folder) or ${names.content} (the diagram's text), not both`
      )
    }
    if (!hasPath && !hasContent) {
      throw new ToolError(`${names.path} or ${names.content} is required`)
    }
    if (!hasContent) return diagramFile(path, tool)
    if (typeof content !== 'string') throw new ToolError(`${names.content} must be text`)
    if (Buffer.byteLength(content, 'utf-8') > MAX_FILE_BYTES) {
      throw new ToolError(
        `${names.content} is larger than the ${MAX_FILE_BYTES / (1024 * 1024)} MB limit`
      )
    }
    return { absolute: null, rel: label, text: content, inline: true }
  }

  function parsed(file) {
    try {
      return parseDiagram(file.text)
    } catch (error) {
      throw new ToolError(`can't read '${file.rel}': ${error?.message ?? error}`)
    }
  }

  // Every file the assistant may read under `start`, as { full, path, name }, in the order of the
  // paths. The walk never follows a symlink and skips dot-files, dependency folders, what a .gitignore
  // names and the types that cannot be read; `matches` narrows it further (a glob).
  function visibleFiles(start, matches) {
    const found = []
    let capped = false
    let tooDeep = false
    const rules = createIgnoreRules(root, start)
    const walk = (dir, depth, scope) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (capped) return
        if (isDotOrIgnoredEntry(entry.name) || entry.isSymbolicLink()) continue
        const full = join(dir, entry.name)
        const path = full
          .slice(root.length + 1)
          .split(sep)
          .join('/')
        if (entry.isDirectory()) {
          if (rules.skips(scope, path, true)) continue
          if (depth < LIST_MAX_DEPTH) walk(full, depth + 1, rules.into(scope, full))
          else tooDeep = true
          continue
        }
        if (!entry.isFile() || isReadBlockedName(entry.name)) continue
        if (matches && !matches(entry.name, path)) continue
        if (rules.skips(scope, path, false)) continue
        if (found.length >= LIST_COLLECT_LIMIT) {
          capped = true
          return
        }
        found.push({ full, path, name: entry.name })
      }
    }
    walk(start, 0, rules.scope)
    found.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    return { found, capped, tooDeep, ignored: rules.note() }
  }

  const fileEntry = ({ full, path, name }) => {
    const stats = statSync(full)
    return { path, bytes: stats.size, ...(isWritableName(name) ? { writable: true } : {}) }
  }

  // Files the assistant may read, in the whole folder or under `subfolder`, a page at a time. With
  // `folders` the answer is the shape of the tree instead: the folders directly inside, with how many
  // files and bytes each holds, and the files directly inside; go down one level at a time.
  function listFiles({ subfolder, glob, folders = false, offset = 0, limit = LIST_DEFAULT } = {}) {
    if (!Number.isInteger(offset) || offset < 0) {
      throw new ToolError('offset must be a whole number, 0 or more')
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > LIST_LIMIT) {
      throw new ToolError(`limit must be a whole number from 1 to ${LIST_LIMIT}`)
    }
    let start = root
    if (typeof subfolder === 'string' && subfolder.trim() !== '') {
      const found = resolveInFolder(root, subfolder, 'read', { mustExist: true })
      if (!statSync(found.absolute).isDirectory()) {
        throw new ToolError(`"${found.relative}" is not a folder`)
      }
      start = found.absolute
    }
    const { found, capped, tooDeep, ignored } = visibleFiles(start, globTest(glob))
    // The folder's name only, never its full path (which would go to the provider): enough for an
    // assistant to notice that the server points at the wrong folder.
    const common = {
      folder: basename(root),
      writeEnabled: allowWrite,
      deleteEnabled: allowDelete,
      ...(ignored ? { ignored } : {}),
      ...(tooDeep
        ? {
            note: `folders more than ${LIST_MAX_DEPTH} levels below ${start === root ? 'the folder' : 'this subfolder'} are not listed; list from a deeper subfolder to see them`
          }
        : {})
    }
    if (folders) {
      const base =
        start === root
          ? ''
          : `${start
              .slice(root.length + 1)
              .split(sep)
              .join('/')}/`
      const subfolders = new Map()
      const here = []
      for (const file of found) {
        const below = file.path.slice(base.length).split('/')
        if (below.length === 1) {
          here.push(file)
          continue
        }
        const counted = subfolders.get(below[0]) ?? { name: below[0], files: 0, bytes: 0 }
        counted.files += 1
        counted.bytes += statSync(file.full).size
        subfolders.set(below[0], counted)
      }
      return {
        ...common,
        path: base.slice(0, -1),
        folders: [...subfolders.values()],
        files: here.slice(0, LIST_LIMIT).map(fileEntry),
        truncated: capped || here.length > LIST_LIMIT
      }
    }
    const page = found.slice(offset, offset + limit)
    const more = offset + limit < found.length
    return {
      ...common,
      files: page.map(fileEntry),
      total: found.length,
      truncated: capped || more,
      ...(more ? { nextOffset: offset + limit } : {})
    }
  }

  function getFormatSpec({ topic } = {}) {
    try {
      return formatSpec(specSources, topic)
    } catch (error) {
      throw new ToolError(error.message)
    }
  }

  // A file in the folder, or the diagram's text (ADR 0131, ADR 0138): text has no folder, so the checks
  // for files its paths point at are skipped and the result says so.
  function validateDiagram({ path, content }) {
    if (content !== undefined) {
      // Refuses path and content together, content that is not text, and one over the size limit.
      const file = diagramInput(
        { path, content },
        { path: 'path', content: 'content' },
        'validate_diagram'
      )
      return tidyValidation(root, validateText(file.text, file.rel), file.rel, file.rel)
    }
    const { absolute, relative: rel } = resolveInFolder(root, path, 'read', { mustExist: true })
    if (extname(absolute).toLowerCase() !== '.chd') {
      throw new ToolError('validate_diagram only validates .chd diagram files')
    }
    assertFile(absolute, rel)
    return tidyValidation(root, validateFile(absolute, false), absolute, rel)
  }

  // `chd validate` on a metamodel file: the same list of problems, from the shared reader. A
  // metamodel under its old name (.chdprofile.json) is read too.
  function validateMetamodel({ path }) {
    const { absolute, relative: rel } = resolveInFolder(root, path, 'read', { mustExist: true })
    if (metamodelFileBase(rel) === null) {
      throw new ToolError('validate_metamodel only validates .chdmeta metamodel files')
    }
    const errors = metamodelProblems(textOf(absolute, rel))
    return { ok: errors.length === 0, errors, warnings: [] }
  }

  // `chd check` (ADR 0131): the same shared code, so the same result as `chd check --json` for one
  // file. A metamodel is a built-in one by name, or a .chdmeta file in the folder.
  function checkDiagram({ path, content, metamodel }) {
    const file = diagramInput(
      { path, content },
      { path: 'path', content: 'content' },
      'check_diagram'
    )
    const builtIn = Object.keys(builtinMetamodels)
    if (typeof metamodel !== 'string' || metamodel.trim() === '') {
      throw new ToolError(
        `metamodel is required: the name of a built-in metamodel (${builtIn.join(', ')}) or the path of a ${METAMODEL_SUFFIX} file in the folder`
      )
    }
    let metamodelText
    let metamodelName
    if (Object.hasOwn(builtinMetamodels, metamodel)) {
      metamodelText = builtinMetamodels[metamodel]
      metamodelName = metamodel + METAMODEL_SUFFIX
    } else {
      const unknown = new ToolError(
        `no metamodel called '${metamodel}': use a built-in metamodel (${builtIn.join(', ')}) or the path of a ${METAMODEL_SUFFIX} file in the folder`
      )
      let found
      try {
        found = resolveInFolder(root, metamodel, 'read', { mustExist: false })
      } catch {
        throw unknown
      }
      if (metamodelFileBase(found.relative) === null || !existsSync(found.absolute)) throw unknown
      metamodelText = textOf(found.absolute, found.relative)
      metamodelName = basename(found.relative)
    }
    const loaded = parseMetamodelText(metamodelText, metamodelName)
    if ('message' in loaded) throw new ToolError(loaded.message)
    parsed(file)
    return { file: file.rel, result: checkDiagramText(file.text, loaded.metamodel) }
  }

  // The text of a note beside a diagram, or null if it is not there or may not be read: a stored
  // path leaving the diagram's folder is never read (ADR 0115), and the folder rules still apply.
  function noteBeside(diagramAbsolute, stored) {
    const full = containedPath(dirname(diagramAbsolute), stored)
    return full === null ? null : noteOnDisk(full)
  }

  // The two versions diff_diagrams was asked for, compared by the shared code `chd diff` uses (ADR
  // 0132). The earlier version is a second file in the folder, its text, or the same file in git at
  // a revision (`chd diff <file> --rev`, ADR 0142). `newer` is the later side as given.
  async function compareVersions(
    {
      old_path: oldPath,
      old_content: oldContent,
      new_path: newPath,
      new_content: newContent,
      revision,
      match
    },
    tool
  ) {
    const hasOldPath = typeof oldPath === 'string' && oldPath.trim() !== ''
    const earlier = [hasOldPath, oldContent !== undefined, revision !== undefined]
    if (earlier.filter(Boolean).length > 1) {
      throw new ToolError(
        'give only one of old_path (a second file), old_content (its text) and revision (the file in git)'
      )
    }
    const newer = diagramInput(
      { path: newPath, content: newContent },
      { path: 'new_path', content: 'new_content' },
      tool,
      'new content'
    )
    if (!earlier[0] && !earlier[1]) {
      if (newer.inline) {
        throw new ToolError(
          'new_content needs an earlier version to compare with: give old_path or old_content (a revision compares a file on disk with git)'
        )
      }
      const at = revision ?? 'HEAD'
      const compared = await compareWithGit(newer, at, match === true)
      return {
        compared,
        newer,
        heading: `${basename(newer.rel)} against ${at}`,
        diagramDir: dirname(newer.absolute)
      }
    }
    const older = diagramInput(
      { path: oldPath, content: oldContent },
      { path: 'old_path', content: 'old_content' },
      tool,
      'old content'
    )
    const olderDiagram = parsed(older)
    const newerDiagram = parsed(newer)
    // Notes sit beside a file: a side given as text has none, and comparing one side's notes with
    // none would report every note as added or removed.
    const notes =
      older.inline || newer.inline
        ? {}
        : notesBetween(olderDiagram, newerDiagram, {
            before: (stored) => noteBeside(older.absolute, stored),
            after: (stored) => noteBeside(newer.absolute, stored)
          })
    const compared = compareDiagrams(olderDiagram, newerDiagram, {
      olderName: older.rel,
      newerName: newer.rel,
      match: match === true,
      notes
    })
    const [from, to] = [basename(older.rel), basename(newer.rel)]
    return {
      compared,
      newer,
      heading: older.inline || from === to ? `${to}: what changed` : `${to} against ${from}`,
      // Where icons are read from: beside the later diagram, or the earlier one for a draft.
      diagramDir: dirname((newer.inline ? older.absolute : newer.absolute) ?? join(root, 'draft'))
    }
  }

  // The file on disk against the same file at a git revision. Git is asked for that one file only,
  // and the note files on disk are read under the folder rules (ADR 0142).
  async function compareWithGit(newer, revision, match) {
    if (typeof revision !== 'string') throw new ToolError('revision must be text')
    const result = await buildGitSession(newer.absolute, revision, {
      allowed: noteMayBeRead,
      read: noteOnDisk
    })
    if (!result.ok) throw new ToolError(result.message)
    const { base, next, notesContent } = result.session
    const name = basename(newer.rel)
    return compareDiagrams(base, next, {
      olderName: `${name} at ${revision}`,
      newerName: `${name} on disk`,
      match,
      notes: notesContent ?? {}
    })
  }

  // `chd diff --json`, and with another format `chd diff --format html|svg|png`: the changes drawn.
  // Without save it writes nothing and answers with them, a PNG as an image the assistant can look
  // at; with save it writes the file beside the later diagram as <name>.diff.<format> (html unless
  // another is asked for). Comparing and drawing need no switch; saving needs the write one. It
  // replaces only a file an export made (ADR 0109).
  async function diffDiagrams({ save = false, theme = 'dark', format: asked, ...versions }) {
    if (save === true) requireSwitch('write', 'Saving the diff')
    const format = asked ?? (save === true ? 'html' : 'json')
    if (format !== 'json' && !DIFF_DRAWINGS.includes(format)) {
      throw new ToolError(`format must be one of json, ${DIFF_DRAWINGS.join(', ')}`)
    }
    if (save === true && format === 'json') {
      throw new ToolError(`with save, format must be one of ${DIFF_DRAWINGS.join(', ')}`)
    }
    if (theme !== 'light' && theme !== 'dark') throw new ToolError('theme must be light or dark')
    if (save === true && versions.new_content !== undefined) {
      throw new ToolError(
        'the file is written beside the later diagram, so with save give new_path, not new_content'
      )
    }
    const { compared, newer, heading, diagramDir } = await compareVersions(
      versions,
      'diff_diagrams'
    )
    if (format === 'json') return diffToJson(compared)
    const drawing = await renderDiffDrawing(
      { format, compared, diagramDir, heading, theme, source: 'diff_diagrams' },
      { iconDir: builtinIconDir() }
    )
    const bytes = drawing.png ? Buffer.from(drawing.png.png) : Buffer.from(drawing.text, 'utf-8')
    const name = newer.inline ? undefined : `${basename(newer.rel, '.chd')}.diff.${format}`
    const warnings = drawing.warnings.length > 0 ? { warnings: drawing.warnings } : {}

    if (save !== true) {
      if (drawing.png) {
        return {
          binary: true,
          ...(name
            ? { path: posix.join(posix.dirname(newer.rel.replaceAll(sep, '/')), name) }
            : {}),
          mimeType: 'image/png',
          width: drawing.png.width,
          height: drawing.png.height,
          bytes: bytes.length,
          ...warnings,
          data: bytes.toString('base64')
        }
      }
      const parts = [{ type: 'text', text: drawing.text }]
      if (drawing.warnings.length > 0) {
        parts.push({ type: 'text', text: `Left out or changed: ${drawing.warnings.join('; ')}` })
      }
      return { parts }
    }

    const saved = writeExportBeside(newer.absolute, name, format, bytes)
    return {
      ...diffToJson(compared),
      saved: { path: saved.path, bytes: bytes.length, replaced: saved.replaced },
      ...warnings
    }
  }

  // Whether the folder rules allow reading a note at all, whether or not it exists now (git may
  // still have it).
  function noteMayBeRead(absolute) {
    try {
      resolveInFolder(root, absolute, 'read', { mustExist: false })
      return true
    } catch {
      return false
    }
  }

  // A note on disk under the folder rules, or null.
  function noteOnDisk(absolute) {
    try {
      const found = resolveInFolder(root, absolute, 'read', { mustExist: true })
      return textOf(found.absolute, found.relative)
    } catch {
      return null
    }
  }

  // Part of a text file, by line number (1 is the first line, both ends included). The fingerprint is
  // still the whole file's (ADR 0109), and update_file needs the whole file, so a part says so.
  function linesOf(rel, content, bytes, startLine = 1, endLine) {
    const lines = content.split(NEWLINE)
    if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
    const from = startLine
    const to = endLine ?? Math.max(lines.length, from)
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) {
      throw new ToolError('start_line and end_line must be whole numbers, 1 or more, start first')
    }
    if (from > lines.length) {
      throw new ToolError(
        `"${rel}" has only ${lines.length} lines, so there is nothing from line ${from}`
      )
    }
    const last = Math.min(to, lines.length)
    return {
      path: rel,
      content: lines.slice(from - 1, last).join(NEWLINE),
      lines: { from, to: last, of: lines.length },
      partial: 'only these lines; read the whole file before replacing it with update_file',
      fingerprint: fingerprint(bytes),
      bytes: bytes.length
    }
  }

  function readFile({ path, start_line: startLine, end_line: endLine }) {
    const { absolute, relative: rel } = resolveInFolder(root, path, 'read', { mustExist: true })
    assertFile(absolute, rel)
    if (statSync(absolute).size > MAX_FILE_BYTES) {
      throw new ToolError(`"${rel}" is larger than the ${MAX_FILE_BYTES / (1024 * 1024)} MB limit`)
    }
    const bytes = readFileSync(absolute)
    // Text is returned as text; anything else (a PDF, a picture, a spreadsheet, text in another
    // encoding) as base64 for the server layer to hand on in the form MCP allows. What the
    // assistant can make of it is up to the client and the model.
    let content = null
    if (!bytes.includes(0)) {
      try {
        content = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      } catch {
        content = null
      }
    }
    const ranged = startLine !== undefined || endLine !== undefined
    if (content !== null && ranged) {
      return linesOf(rel, content, bytes, startLine, endLine)
    }
    if (content !== null) {
      return { path: rel, content, fingerprint: fingerprint(bytes), bytes: bytes.length }
    }
    if (ranged) throw new ToolError(`"${rel}" is not text, so a line range does not apply`)
    return {
      path: rel,
      binary: true,
      mimeType: mimeTypeOf(rel),
      fingerprint: fingerprint(bytes),
      bytes: bytes.length,
      data: bytes.toString('base64')
    }
  }

  function createFile({ path, content }) {
    requireSwitch('write', 'create_file')
    const { absolute, relative: rel } = resolveInFolder(root, path, 'write', { mustExist: false })
    checkSize(content)
    if (existsSync(absolute)) {
      throw new ToolError(
        `"${rel}" already exists, so it was not overwritten. Choose another name, or read it and use update_file.`
      )
    }
    // First folder this call creates, so a refused create leaves no empty folders behind.
    const createdDir = disk.makeFolder(dirname(absolute), { recursive: true })
    try {
      let warnings = []
      if (extname(absolute).toLowerCase() === '.chd') {
        const validation = validateCandidate(root, absolute, rel, content, disk)
        if (!validation.ok) throw refuseInvalid(rel, validation)
        warnings = validation.warnings
      } else if (isMetamodelName(absolute)) {
        refuseInvalidMetamodel(rel, content)
      }
      try {
        // 'wx' is an exclusive create: it fails if the file appeared meanwhile.
        disk.writeFile(absolute, content, { encoding: 'utf-8', flag: 'wx' })
      } catch (error) {
        if (error.code === 'EEXIST') {
          throw new ToolError(`"${rel}" already exists, so it was not overwritten.`)
        }
        throw error
      }
      return {
        path: rel,
        fingerprint: fingerprint(readFileSync(absolute)),
        warnings
      }
    } catch (error) {
      if (createdDir) disk.undoWrite(createdDir, { recursive: true, force: true })
      throw error
    }
  }

  function updateFile(args) {
    requireSwitch('write', 'update_file')
    return replaceFile(args)
  }

  function replaceFile({ path, content, base_fingerprint: baseFingerprint }) {
    requireSwitch('write', 'Replacing a file')
    const { absolute, relative: rel } = resolveInFolder(root, path, 'write', { mustExist: true })
    assertFile(absolute, rel)
    checkSize(content)
    if (typeof baseFingerprint !== 'string' || !FINGERPRINT_PATTERN.test(baseFingerprint)) {
      throw new ToolError(
        'base_fingerprint is required: pass the fingerprint that read_file (or your last create_file/update_file) returned for this file.'
      )
    }
    if (fingerprint(readFileSync(absolute)) !== baseFingerprint) throw staleError(rel)

    // Written beside the target, then renamed over it: a crash can never leave
    // a half-written diagram.
    const temp = join(dirname(absolute), `.chd-write-${randomUUID()}`)
    disk.writeFile(temp, content, 'utf-8')
    try {
      let warnings = []
      if (extname(absolute).toLowerCase() === '.chd') {
        const validation = tidyValidation(root, validateFile(temp, false), temp, rel)
        if (!validation.ok) throw refuseInvalid(rel, validation)
        warnings = validation.warnings
      } else if (isMetamodelName(absolute)) {
        refuseInvalidMetamodel(rel, content)
      }
      // Checked again right before replacing; the instant between this and the
      // rename is the one race left (ADR 0110).
      if (fingerprint(readFileSync(absolute)) !== baseFingerprint) throw staleError(rel)
      disk.replaceWith(temp, absolute)
      return { path: rel, fingerprint: fingerprint(readFileSync(absolute)), warnings }
    } finally {
      disk.undoWrite(temp, { force: true })
    }
  }

  // The diagrams in the folder that still point at a note, by path. A diagram that cannot be read is
  // searched as text, so a broken file never makes a note look unused.
  function diagramsUsingDocument(rel) {
    const { found, capped, tooDeep } = visibleFiles(root, (name) =>
      name.toLowerCase().endsWith('.chd')
    )
    if (capped || tooDeep) {
      throw new ToolError(
        'the folder is too large to check which diagrams still use this file, so it was not deleted'
      )
    }
    const wanted = comparablePath(rel)
    const users = []
    for (const diagram of found) {
      let text
      try {
        text = readFileSync(diagram.full, 'utf-8')
      } catch {
        users.push(diagram.path)
        continue
      }
      const here = posix.dirname(diagram.path)
      let refs
      try {
        refs = [...referencedDocuments(parseDiagram(text).nodes)]
      } catch {
        const fromHere = posix.relative(here, rel)
        if (text.includes(fromHere) || text.includes(rel)) users.push(diagram.path)
        continue
      }
      if (refs.some((ref) => comparablePath(posix.join(here, ref)) === wanted)) {
        users.push(diagram.path)
      }
    }
    return users
  }

  // Deletes one note file nothing refers to. A step of its own: no edit deletes a file.
  // Like update_file it needs the fingerprint of the version the assistant read, and it refuses
  // unless the delete switch is on. The folder is assumed to be under version control, so what it deletes
  // can be got back; there is no trash.
  function deleteFile({ path, base_fingerprint: baseFingerprint }) {
    requireSwitch('delete', 'delete_file')
    const { absolute, relative: rel } = resolveInFolder(root, path, 'write', { mustExist: true })
    assertFile(absolute, rel)
    if (!isNoteFileName(rel)) {
      throw new ToolError(
        `"${rel}" is not a note: only .md and .txt files can be deleted here, and only when no diagram uses them.`
      )
    }
    if (typeof baseFingerprint !== 'string' || !FINGERPRINT_PATTERN.test(baseFingerprint)) {
      throw new ToolError(
        'base_fingerprint is required: pass the fingerprint that read_file returned for this file, so a note that changed since you read it is not deleted.'
      )
    }
    if (fingerprint(readFileSync(absolute)) !== baseFingerprint) throw staleError(rel, 'deleted')
    const users = diagramsUsingDocument(rel)
    if (users.length > 0) {
      throw new ToolError(
        `"${rel}" is still used by ${users.join(', ')}, so it was not deleted. Remove that reference first (remove_note), or leave the file.`
      )
    }
    disk.deleteFile(absolute)
    // The folder it leaves empty goes too, never the diagram folder itself.
    for (let dir = dirname(absolute); dir.startsWith(root + sep); dir = dirname(dir)) {
      if (readdirSync(dir).length > 0) break
      disk.deleteEmptyFolder(dir)
    }
    return { path: rel, deleted: true }
  }

  // --- building a diagram step by step (epic 0165): operations that answer with what they made,
  // and questions about room and layout. The shared core is src/shared/edit.

  function loadDiagram(absolute, rel) {
    try {
      return parseDiagram(textOf(absolute, rel))
    } catch (error) {
      if (error instanceof ToolError) throw error
      throw new ToolError(`"${rel}" is not a valid .chd diagram: ${error.message}`)
    }
  }

  function editDiagram({ path, operations, base_fingerprint: baseFingerprint }) {
    requireSwitch('write', 'edit_diagram')
    if (!Array.isArray(operations) || operations.length === 0) {
      throw new ToolError('operations must be a list with at least one operation')
    }
    if (operations.length > MAX_OPERATIONS) {
      throw new ToolError(`at most ${MAX_OPERATIONS} operations in one call`)
    }
    const { absolute, relative: rel } = resolveInFolder(root, path, 'write', { mustExist: false })
    if (extname(absolute).toLowerCase() !== '.chd')
      throw new ToolError('edit_diagram works on .chd files')
    const exists = existsSync(absolute)
    let diagram
    if (exists) {
      assertFile(absolute, rel)
      if (typeof baseFingerprint !== 'string' || !FINGERPRINT_PATTERN.test(baseFingerprint)) {
        throw new ToolError(
          'base_fingerprint is required for a diagram that exists: pass the fingerprint from your last edit_diagram or inspect_diagram answer (or read_file) for it.'
        )
      }
      if (fingerprint(readFileSync(absolute)) !== baseFingerprint) throw staleError(rel)
      diagram = loadDiagram(absolute, rel)
    } else {
      if (baseFingerprint !== undefined) {
        throw new ToolError(
          `"${rel}" does not exist yet, so there is no fingerprint to pass: leave base_fingerprint out and the diagram is created.`
        )
      }
      diagram = createEmptyDiagram()
    }
    // Paths the operations store in the diagram (a link, a note) are relative to it; they may only
    // lead to places this extension may use (ADR 0115).
    const here = posix.dirname(rel)
    const inFolder = (stored) => posix.join(here, stored)
    let applied
    try {
      applied = applyOperations(diagram, operations, {
        newId: (prefix) => `${prefix}-${randomUUID()}`,
        ...foldersFor(posix.basename(rel, extname(rel))),
        fileExists: (stored) =>
          existsSync(
            resolveInFolder(root, inFolder(stored), 'read', { mustExist: false }).absolute
          ),
        checkReference: (stored) => {
          try {
            resolveInFolder(root, inFolder(stored), 'read', { mustExist: false })
            return undefined
          } catch (error) {
            if (error instanceof ToolError) return `"${stored}": ${error.message}`
            throw error
          }
        }
      })
    } catch (error) {
      if (error instanceof OperationError) {
        throw new ToolError(
          `${error.message}. Nothing was changed; fix it and send the whole list again.`
        )
      }
      throw error
    }
    const content = serializeDiagram(applied.diagram)
    // New notes first, each created and never overwritten; if the diagram is then refused (a stale
    // fingerprint, an invalid result) the notes made for it are removed again.
    const madeNotes = []
    const madeDirs = []
    let written
    try {
      for (const note of applied.files) {
        const target = inFolder(note.path)
        const { absolute } = resolveInFolder(root, target, 'write', { mustExist: false })
        const firstNew = disk.makeFolder(dirname(absolute), { recursive: true })
        if (firstNew) madeDirs.push(firstNew)
        createFile({ path: target, content: note.content })
        madeNotes.push(absolute)
      }
      written = exists
        ? replaceFile({ path: rel, content, base_fingerprint: baseFingerprint })
        : createFile({ path: rel, content })
    } catch (error) {
      for (const file of madeNotes) disk.undoWrite(file, { force: true })
      for (const dir of madeDirs) disk.undoWrite(dir, { recursive: true, force: true })
      throw error
    }
    return {
      path: rel,
      fingerprint: written.fingerprint,
      results: applied.results,
      issues: editAnswerIssues(applied.diagram, applied.results),
      ...betaAnswer(applied.diagram),
      warnings: written.warnings
    }
  }

  function inspectDiagram({ path, styles = false, issues_only = false, ids, container }) {
    if (ids !== undefined && !(Array.isArray(ids) && ids.every((id) => typeof id === 'string'))) {
      throw new ToolError('ids must be a list of element ids')
    }
    if (container !== undefined && typeof container !== 'string') {
      throw new ToolError('container must be the id of a container')
    }
    const { absolute, relative: rel } = resolveInFolder(root, path, 'read', { mustExist: true })
    const diagram = loadDiagram(absolute, rel)
    return {
      path: rel,
      fingerprint: fingerprint(readFileSync(absolute)),
      ...inspectAnswer(diagram, {
        styles: styles === true,
        issuesOnly: issues_only === true,
        ids,
        container
      })
    }
  }

  // Writes a file an export made beside its diagram. It replaces only one an earlier export made,
  // which it knows by its mark, never a file a person wrote (ADR 0109).
  function writeExportBeside(diagramAbsolute, name, format, bytes) {
    if (bytes.length > MAX_FILE_BYTES) {
      throw new ToolError(
        `the export is larger than the ${MAX_FILE_BYTES / (1024 * 1024)} MB limit`
      )
    }
    const target = join(dirname(diagramAbsolute), name)
    const { absolute: targetAbsolute, relative: targetRel } = resolveInFolder(
      root,
      relative(root, target),
      'read',
      { mustExist: false }
    )
    let replaced = false
    if (existsSync(targetAbsolute)) {
      if (lstatSync(targetAbsolute).isSymbolicLink() || !statSync(targetAbsolute).isFile()) {
        throw new ToolError(`"${targetRel}" is not a plain file, so it was not overwritten.`)
      }
      if (!hasExportMark(format, readFileSync(targetAbsolute))) {
        throw new ToolError(
          `"${targetRel}" already exists and was not made by an export, so it was not overwritten. Rename or delete it first.`
        )
      }
      replaced = true
    }
    try {
      disk.writeFile(targetAbsolute, bytes, replaced ? undefined : { flag: 'wx' })
    } catch (error) {
      if (error.code === 'EEXIST') {
        throw new ToolError(`"${targetRel}" appeared meanwhile, so it was not overwritten.`)
      }
      throw error
    }
    return { path: targetRel, replaced }
  }

  // The diagram as an image or a file, drawn as `chd export` draws it (ADR 0124, 0138). Without save
  // it writes nothing and answers with the render; with save it writes the file beside the diagram,
  // named after it, and answers with its path. It replaces only an earlier export of its own, which
  // it knows by its mark, never a file a person wrote (ADR 0109).
  async function exportDiagram({
    path,
    format = 'svg',
    theme = 'dark',
    padding,
    background = 'theme',
    legend = true,
    legend_corner: legendCorner = 'bottom-left',
    highlights = [],
    save = false
  }) {
    if (save === true) requireSwitch('write', 'Saving the export')
    if (!EXPORT_FORMATS.includes(format)) {
      throw new ToolError(`format must be one of ${EXPORT_FORMATS.join(', ')}`)
    }
    if (theme !== 'light' && theme !== 'dark') throw new ToolError('theme must be light or dark')
    if (padding !== undefined && !(Number.isFinite(padding) && padding >= 0)) {
      throw new ToolError('padding must be a number of 0 or more')
    }
    let backgroundOption
    if (background === 'theme' || background === 'transparent') backgroundOption = background
    else if (typeof background === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(background)) {
      backgroundOption = { color: background }
    } else throw new ToolError('background must be theme, transparent or a #hex colour')
    if (!LEGEND_CORNERS.includes(legendCorner)) {
      throw new ToolError(`legend_corner must be one of ${LEGEND_CORNERS.join(', ')}`)
    }
    if (!(Array.isArray(highlights) && highlights.every((h) => typeof h === 'string'))) {
      throw new ToolError('highlights must be a list of key or key=value')
    }
    const { absolute, relative: rel } = resolveInFolder(root, path, 'read', { mustExist: true })
    if (extname(absolute).toLowerCase() !== '.chd')
      throw new ToolError('path must be a .chd diagram')
    const diagram = loadDiagram(absolute, rel)

    const result = await renderExport(
      {
        diagram,
        diagramDir: dirname(absolute),
        title: basename(absolute, '.chd'),
        format,
        theme,
        paddingPx: padding ?? DEFAULT_SVG_EXPORT_OPTIONS.paddingPx,
        background: backgroundOption,
        legend: legend !== false,
        corner: legendCorner,
        highlights
      },
      { iconDir: builtinIconDir() }
    )
    const bytes = result.png ? Buffer.from(result.png.png) : Buffer.from(result.text ?? '', 'utf-8')
    const name = `${basename(rel, '.chd')}${EXPORT_EXTENSION[format]}`
    const warnings = result.warnings.length > 0 ? { warnings: result.warnings } : {}

    if (save !== true) {
      if (result.png) {
        return {
          binary: true,
          path: posix.join(posix.dirname(rel.replaceAll(sep, '/')), name),
          mimeType: 'image/png',
          width: result.png.width,
          height: result.png.height,
          bytes: bytes.length,
          ...warnings,
          data: bytes.toString('base64')
        }
      }
      const parts = [{ type: 'text', text: result.text }]
      if (result.warnings.length > 0) {
        parts.push({ type: 'text', text: `Left out or changed: ${result.warnings.join('; ')}` })
      }
      return { parts }
    }

    const saved = writeExportBeside(absolute, name, format, bytes)
    return { path: saved.path, bytes: bytes.length, replaced: saved.replaced, ...warnings }
  }

  function roomForLabelTool(question) {
    if (typeof question.label !== 'string') throw new ToolError('label must be text')
    if (question.direction !== 'horizontal' && question.direction !== 'vertical') {
      throw new ToolError(
        'direction must be "horizontal" (side by side) or "vertical" (one above the other)'
      )
    }
    return roomForLabel(question)
  }

  return {
    edit_diagram: editDiagram,
    inspect_diagram: inspectDiagram,
    room_for_label: roomForLabelTool,
    export_diagram: exportDiagram,
    list_files: listFiles,
    search_files: (args) => searchFiles(root, args),
    get_format_spec: getFormatSpec,
    validate_diagram: validateDiagram,
    validate_metamodel: validateMetamodel,
    check_diagram: checkDiagram,
    diff_diagrams: diffDiagrams,
    read_file: readFile,
    create_file: createFile,
    update_file: updateFile,
    delete_file: deleteFile
  }
}
