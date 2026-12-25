#!/usr/bin/env node
// `chd` — the app's command-line companion (ADR 0106). Plain Node, no
// dependencies: the launchers next to the app (build/launchers) run this file
// with the app's own executable in ELECTRON_RUN_AS_NODE mode, so an end user
// needs no separate Node install. It can also be run directly: `node chd.mjs`.
//
// Exit codes: 0 ok, 1 validation errors found, 2 usage error.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  main as validateMain,
  validateFile
} from '../ai/skills/chd-diagrams/scripts/validate_chd.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const skillDir = join(here, '..', 'ai', 'skills', 'chd-diagrams')

// --verbose (CHD_LOG=debug) says what a command is doing, on standard error only: standard output
// stays what a pipeline reads. The same line format as src/shared/log/stderrLog.ts, which the bundled
// commands use; this file has no build step to share it through.
const debug = (message) => {
  if (process.env.CHD_LOG === 'debug') process.stderr.write(`chd: [debug] ${message}\n`)
}

// What each `chd spec <topic>` prints. The default topic is only the skill
// itself (the core rules) — the references are tens of KB, too much to pour
// into an AI's context unasked, so they are opt-in. `about` is the line
// `chd spec --help` shows; every other list of topics is made from this table.
const SPEC_TOPICS = {
  build: {
    title: 'Building with edit_diagram',
    file: 'references/build-guide.md',
    about: 'The short page for building a diagram with chd edit.'
  },
  fields: {
    title: 'Field reference',
    file: 'references/field-reference.md',
    about: 'The exact field-by-field reference.'
  },
  authoring: {
    title: 'Authoring guide',
    file: 'references/authoring-guide.md',
    about: 'Linking diagrams, tags, git.'
  },
  layout: {
    title: 'Layout guide',
    file: 'references/layout-guide.md',
    about: 'Spacing and archetypes for laying a diagram out.'
  },
  conformance: {
    title: 'Architecture checks',
    file: 'references/conformance.md',
    about: 'Checking a diagram against a metamodel (chd check).'
  }
}
const SPEC_TOPIC_NAMES = Object.keys(SPEC_TOPICS)

// What each command can change, said in its help and in the overview (the MCP server's tools say the
// same in extension/lib/toolLevels.mjs). A `read` command changes nothing; a `write` command creates
// files or changes a diagram it was given the fingerprint of, and deletes no file.
export const COMMAND_LEVELS = {
  spec: ['read', 'changes nothing.'],
  validate: ['read', 'changes nothing.'],
  hash: ['read', 'changes nothing.'],
  check: ['read', 'changes nothing.'],
  diff: [
    'write',
    'changes no diagram and no git history; with --format html, svg or png it creates or replaces the file it writes; deletes no file.'
  ],
  ask: ['read', 'changes nothing.'],
  export: ['write', 'creates or replaces the file it writes, never a diagram; deletes no file.'],
  edit: [
    'write',
    'creates a diagram, or changes one only with the fingerprint of the version it was based on; creates new note files, never replaces one; deletes no file.'
  ],
  mcp: [
    'write',
    'offers every tool; without --allow-write the ones that write refuse (create and replace files, change a diagram, save an export), without --allow-delete delete_file refuses (destructive).'
  ]
}
const levelOverview = () =>
  ['read', 'write']
    .map(
      (level) =>
        `  ${level.padEnd(6)} ${Object.keys(COMMAND_LEVELS)
          .filter((name) => COMMAND_LEVELS[name][0] === level)
          .join(', ')}`
    )
    .join('\n')

// A command's help with its level on the second line.
function helpWithLevel(command, text) {
  const [level, what] = COMMAND_LEVELS[command]
  const end = text.indexOf('\n')
  return `${text.slice(0, end)}\nLevel: ${level}, ${what}${text.slice(end)}`
}
const printHelp = (command, text) => console.log(helpWithLevel(command, text))

const HELP = `chd — command-line companion to Context-Heavy Diagrams

Usage:
  chd spec [topic]                         Print the .chd file format reference
  chd validate <file|->... [--recursive]   Is a diagram or metamodel well-formed? (- reads stdin)
  chd hash <file.chd>                      Print the file's fingerprint (SHA-256 of its bytes)
  chd export <file.chd> [options]          Draw the diagram as an SVG, PNG, draw.io or HTML file
  chd check <file.chd>... --metamodel <m>  Does a diagram follow a metamodel's rules?
  chd diff <old.chd> <new.chd>             What changed between two versions, as text, a page or a picture
  chd edit <file.chd> --base <hash>        Build or change a diagram with a list of operations
  chd ask inspect|room ...                 Ask about the layout of a diagram while you build it
  chd mcp <folder> [--allow-write] [--allow-delete]
                                           Run the MCP server for one folder (an app starts it)
  chd help <command>                       Details, options and exit codes of one command
  chd --version
  chd --help

What a command can change (chd <command> --help says how):
${levelOverview()}

Every command also takes --help, and --verbose (or CHD_LOG=debug in the environment), which writes
what the command is doing to standard error and leaves standard output as it is. A reference with
examples: docs/cli-reference.md in the repository.

If you are an AI assistant: run \`chd spec\` first to learn the .chd format. Build and change a
diagram with \`chd edit\` (operations in, what each made out) rather than writing the JSON; \`chd ask\`
answers questions about its layout. If you write the JSON yourself, run
\`chd validate <file>\` after every edit you make to a diagram. Before you write an
edited file back, run \`chd hash <file>\` again and compare it with the value from when
you read it: if it differs, someone changed the file meanwhile, so re-read it and redo
your edit on the fresh content. When you are done, run \`chd diff <file>\` (it compares with
git at HEAD) and use it to tell the person what you changed.
`

// The help of the commands implemented in this file. `export`, `check`, `diff`, `edit` and `ask` print their own, from
// their bundles (scripts/build-cli.mjs), next to the code that parses their options.
const COMMAND_HELP = {
  spec: `Usage: chd spec [${SPEC_TOPIC_NAMES.join('|')}|all]

Prints the .chd file format reference, so an assistant can read and write diagrams correctly.

  (no topic)   The core rules and traps. Start here.
${SPEC_TOPIC_NAMES.map((name) => `  ${name.padEnd(12)} ${SPEC_TOPICS[name].about}`).join('\n')}
  all          Everything above.

Exit codes: 0 ok, 2 unknown topic.
`,
  validate: `Usage: chd validate <file.chd|file.chdmeta|->... [--recursive]

Asks whether a file is well-formed (its structure), not whether a diagram follows an architecture:
chd check does that. For a diagram: reports duplicate ids, dangling edge endpoints, parent-before-child ordering, and
relative paths (icons, notes, linked diagrams) that don't resolve. It also warns where an edge
label does not fit in the gap between the two elements it joins, with the line showing either side of it.
Run it after every edit to a diagram. For a diagram metamodel (.chdmeta): reports every way the file breaks its format.

  -             Read one diagram from standard input instead of a file. It needs no file, but it has
                no folder either, so the relative paths are not checked (a NOTE line says so)
  --recursive   Also follow linked diagrams (diagrams only)

Exit codes: 0 ok (warnings alone don't fail), 1 if any ERROR was found, 2 usage error.
`,
  hash: `Usage: chd hash <file.chd>

Prints the lowercase-hex SHA-256 of the file's raw bytes: the fingerprint for the stale-edit
check, the same one the Claude Desktop extension uses (ADR 0109). Compare it with the value from
when you read the file before you write an edit back.

Exit codes: 0 ok, 1 if the file can't be read, 2 usage error.
`,
  mcp: `Usage: chd mcp <folder> [--allow-write] [--allow-delete]

Runs the MCP server, the one the Claude Desktop extension runs, over standard input and output, for
the one folder you give. An app that speaks MCP starts it from its settings; you do not run it by
hand. The assistant can read the files in the folder, search them, and check and diff diagrams;
that is all it can do until you switch on more: every other operation is refused with a message
that names the flag. Anything it reads is sent to its provider.

  --allow-write    Let the assistant create files, replace files, change diagrams and save an export
                   of a diagram (drawing one to look at always works). Off by default.
  --allow-delete   Let the assistant delete a note no diagram uses (can cause data loss). Off by
                   default.
  --allow-update   The old name of both switches together; still accepted.

The folder is the only place it can reach. The app's AI menu (Install the MCP server for, Other apps)
makes the settings to paste into the app, with the command and the folder filled in.

Exit codes: 0 when the app closes the connection, 1 if the folder does not exist or the server is not
built here, 2 usage error.
`
}
const COMMANDS = ['spec', 'validate', 'hash', 'export', 'check', 'diff', 'edit', 'ask', 'mcp']
const wantsHelp = (args) => args.includes('--help') || args.includes('-h')

function readSkillFile(rel) {
  return readFileSync(join(skillDir, ...rel.split('/')), 'utf-8')
}

// The skill file starts with YAML frontmatter meant for skill loaders, not readers.
function stripFrontmatter(text) {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trimStart()
}

const SPEC_PREAMBLE = `(Output of \`chd spec\`. File links below such as references/field-reference.md are the
topics of the same command (${SPEC_TOPIC_NAMES.map((name, i) => (i === 0 ? `\`chd spec ${name}\`` : `\`${name}\``)).join(', ')}); wherever it says to
run \`node scripts/validate_chd.mjs <file>\`, run \`chd validate <file>\` instead.)

`

function spec(topic) {
  if (topic !== undefined && topic !== 'all' && !(topic in SPEC_TOPICS)) {
    console.error(
      `chd: unknown spec topic '${topic}' (expected ${SPEC_TOPIC_NAMES.join(', ')} or all)`
    )
    return 2
  }
  const parts = []
  if (topic === undefined || topic === 'all') {
    parts.push(SPEC_PREAMBLE + stripFrontmatter(readSkillFile('SKILL.md')))
  }
  for (const [name, { title, file }] of Object.entries(SPEC_TOPICS)) {
    if (topic === 'all' || topic === name) parts.push(`# ${title}\n\n${readSkillFile(file)}`)
  }
  if (topic === undefined) {
    parts.push(
      `More detail: ${[...SPEC_TOPIC_NAMES, 'all'].map((name) => `\`chd spec ${name}\``).join(', ')}.`
    )
  }
  console.log(parts.join('\n\n---\n\n').trimEnd())
  return 0
}

// package.json sits two levels up in a source checkout. Packaged, this file
// lives under app.asar.unpacked while package.json stays inside app.asar
// (readable because Electron's node mode patches fs for asar).
function appVersion() {
  const root = join(here, '..', '..')
  const candidates = [
    join(root, 'package.json'),
    join(root.replace('app.asar.unpacked', 'app.asar'), 'package.json')
  ]
  for (const path of candidates) {
    try {
      if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf-8')).version
    } catch {
      // try the next candidate
    }
  }
  return 'unknown'
}

// The stale-edit fingerprint (ADR 0109): SHA-256 of the raw bytes, lowercase hex.
function hash(file) {
  try {
    console.log(createHash('sha256').update(readFileSync(file)).digest('hex'))
    return 0
  } catch (error) {
    console.error(`chd: can't read '${file}': ${error instanceof Error ? error.message : error}`)
    return 1
  }
}

// Tabler's outline icons, the built-in icon set, as they sit in a source checkout or inside the
// packaged app (same two layouts as appVersion above). Null if this install has none.
function builtinIconDir() {
  const root = join(here, '..', '..')
  const tail = ['node_modules', '@tabler', 'icons', 'icons', 'outline']
  const candidates = [
    join(root, ...tail),
    join(root.replace('app.asar.unpacked', 'app.asar'), ...tail)
  ]
  return candidates.find((path) => existsSync(path))
}

// `export` lives in its own bundle (scripts/build-cli.mjs), loaded only when asked for, so the
// other commands stay plain Node with nothing to build.
async function exportCommand(args) {
  let bundle
  try {
    bundle = await import('./export.mjs')
  } catch (error) {
    console.error(
      `chd: the export command is not built here (run 'npm run build:cli'): ${error instanceof Error ? error.message : error}`
    )
    return 1
  }
  if (wantsHelp(args)) {
    printHelp('export', bundle.EXPORT_USAGE)
    return 0
  }
  return bundle.runExport(args, { iconDir: builtinIconDir() })
}

// `check` is bundled the same way as `export`. The built-in metamodels sit in resources/metamodels,
// next to this folder, in a source checkout and in the packaged app alike.
async function loadCheckBundle() {
  try {
    return await import('./check.mjs')
  } catch (error) {
    console.error(
      `chd: the check command is not built here (run 'npm run build:cli'): ${error instanceof Error ? error.message : error}`
    )
    return null
  }
}

// `validate` checks diagrams with the skill's script and metamodel files with the check bundle's
// validator; a file is told apart by its name (.chdmeta, or the older .chdprofile.json).
const isMetamodelFile = (file) => /\.(chdmeta|chdprofile\.json)$/i.test(file)

async function validateCommand(args) {
  const metamodels = args.filter((a) => !a.startsWith('--') && isMetamodelFile(a))
  const rest = args.filter((a) => !metamodels.includes(a))
  let status = rest.some((a) => !a.startsWith('--')) ? validateMain(rest) : 0
  if (metamodels.length > 0) {
    const bundle = await loadCheckBundle()
    if (!bundle) return 1
    status = Math.max(status, bundle.runValidateMetamodels(metamodels))
  }
  return status
}

async function checkCommand(args) {
  const bundle = await loadCheckBundle()
  if (!bundle) return 1
  const env = { metamodelsDir: join(here, '..', 'metamodels') }
  if (wantsHelp(args)) {
    printHelp('check', bundle.usage(env))
    return 0
  }
  return bundle.runCheck(args, env)
}

// `diff` is bundled the same way. It reads two versions of a diagram (two files, or a file and its
// git revision) and says what changed, so a person can review an edit instead of trusting it.
async function diffCommand(args) {
  let bundle
  try {
    bundle = await import('./diff.mjs')
  } catch (error) {
    console.error(
      `chd: the diff command is not built here (run 'npm run build:cli'): ${error instanceof Error ? error.message : error}`
    )
    return 1
  }
  if (wantsHelp(args)) {
    printHelp('diff', bundle.DIFF_USAGE)
    return 0
  }
  return bundle.runDiff(args, { iconDir: builtinIconDir() })
}

// `edit` and `ask` share one bundle. `edit` checks what it would write with the skill's validator,
// which is plain Node and so is passed in rather than bundled.
async function editBundle(command) {
  try {
    return await import('./edit.mjs')
  } catch (error) {
    console.error(
      `chd: the ${command} command is not built here (run 'npm run build:cli'): ${error instanceof Error ? error.message : error}`
    )
    return null
  }
}

async function editCommand(args) {
  const bundle = await editBundle('edit')
  if (!bundle) return 1
  if (wantsHelp(args)) {
    printHelp('edit', bundle.EDIT_HELP)
    return 0
  }
  return bundle.runEdit(args, { validateFile })
}

async function askCommand(args) {
  const bundle = await editBundle('ask')
  if (!bundle) return 1
  if (wantsHelp(args)) {
    printHelp('ask', bundle.ASK_USAGE)
    return 0
  }
  return bundle.runAsk(args)
}

// `mcp` runs the extension's server (ADR 0110, ADR 0138) in this process: the server is built beside
// the package by the extension build, and speaks to the app that started us over stdio, so nothing
// else may be written to standard output.
async function mcpCommand(args) {
  if (wantsHelp(args)) {
    printHelp('mcp', COMMAND_HELP.mcp)
    return 0
  }
  // The switches (src/shared/ai/mcpSwitches.ts; a test holds these words to it). --allow-update is
  // what both together were called before there were two.
  const flags = ['--allow-write', '--allow-delete', '--allow-update']
  const legacy = args.includes('--allow-update')
  const allowWrite = args.includes('--allow-write') || legacy
  const allowDelete = args.includes('--allow-delete') || legacy
  const rest = args.filter((a) => !flags.includes(a))
  if (rest.length !== 1 || rest[0].startsWith('--')) {
    console.error('Usage: chd mcp <folder> [--allow-write] [--allow-delete]')
    return 2
  }
  const server = join(here, '..', 'extension', 'server.mjs')
  if (!existsSync(server)) {
    console.error(`chd: the MCP server is not built here (run 'npm run build:extension')`)
    return 1
  }
  process.argv = [process.argv[0], server, rest[0]]
  process.env.CHD_ALLOW_WRITE = String(allowWrite)
  process.env.CHD_ALLOW_DELETE = String(allowDelete)
  await import(pathToFileURL(server).href)
  return 0
}

export async function run(argv) {
  // A global flag, taken out before the command sees its arguments; the environment carries it to
  // the bundled commands and to the MCP server.
  if (argv.includes('--verbose')) {
    process.env.CHD_LOG = 'debug'
    argv = argv.filter((arg) => arg !== '--verbose')
  }
  const [command, ...rest] = argv
  if (command !== undefined)
    debug(`chd ${appVersion()}, command '${command}', node ${process.version}`)
  switch (command) {
    case undefined:
    case '--help':
    case '-h':
      console.log(HELP)
      return command === undefined ? 2 : 0
    case 'help': {
      // `chd help` is the overview; `chd help <command>` is `chd <command> --help`.
      if (rest.length === 0) {
        console.log(HELP)
        return 0
      }
      if (!COMMANDS.includes(rest[0])) {
        console.error(`chd: no help for '${rest[0]}'. The commands are: ${COMMANDS.join(', ')}.`)
        return 2
      }
      return run([rest[0], '--help'])
    }
    case '--version':
    case '-v':
      console.log(appVersion())
      return 0
    case 'spec':
      if (wantsHelp(rest)) {
        printHelp('spec', COMMAND_HELP.spec)
        return 0
      }
      return spec(rest[0])
    case 'validate':
      if (wantsHelp(rest)) {
        printHelp('validate', COMMAND_HELP.validate)
        return 0
      }
      if (rest.filter((a) => !a.startsWith('--')).length === 0) {
        console.error('Usage: chd validate <file.chd|file.chdmeta|->... [--recursive]')
        return 2
      }
      return validateCommand(rest)
    case 'hash':
      if (wantsHelp(rest)) {
        printHelp('hash', COMMAND_HELP.hash)
        return 0
      }
      if (rest.length !== 1) {
        console.error('Usage: chd hash <file.chd>')
        return 2
      }
      return hash(rest[0])
    case 'export':
      return exportCommand(rest)
    case 'check':
      return checkCommand(rest)
    case 'diff':
      return diffCommand(rest)
    case 'edit':
      return editCommand(rest)
    case 'ask':
      return askCommand(rest)
    case 'mcp':
      return mcpCommand(rest)
    default:
      console.error(`chd: unknown command '${command}'. Run 'chd --help'.`)
      return 2
  }
}

// Only when executed directly, so tests can import `run`.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await run(process.argv.slice(2))
}
