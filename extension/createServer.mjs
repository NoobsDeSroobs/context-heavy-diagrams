// MCP wiring for the extension's tools (ADR 0110). Kept apart from server.mjs
// (the executable entry) so tests can build a server without starting stdio.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { compactJson } from '../src/shared/edit/answers.ts'
import { OPERATIONS_HELP } from '../src/shared/edit/help.ts'
import { createStderrLog, verboseRequested } from '../src/shared/log/stderrLog.ts'
import { INLINE_IMAGE_TYPES, ToolError } from './lib/fileRules.mjs'
import { SPEC_TOPICS } from './lib/formatSpec.mjs'
import { MCP_SWITCHES } from '../src/shared/ai/mcpSwitches.ts'
import { withLevel } from './lib/toolLevels.mjs'
import { createTools } from './lib/tools.mjs'

const INSTRUCTIONS = `Tools for the user's Context-Heavy Diagrams diagrams (.chd files) and the supporting documents in one folder they chose. Everything is relative to that folder.
- To build or change a diagram with edit_diagram, call get_format_spec with topic "build" (about a page) and nothing else. Before hand-writing a .chd with create_file or update_file, call it without a topic; the format has traps that corrupt files. Before writing a .chdmeta (a diagram metamodel), call it with topic "conformance": it says what to ask the person, what the format can and cannot say, and gives a valid example. validate_metamodel lists what is wrong with a .chdmeta.
- read_file returns a fingerprint. update_file only works with the fingerprint of the version you based your edit on, and is refused if the file changed meanwhile; then read it again and redo the edit. create_file never overwrites.
- To build or change a diagram step by step, use edit_diagram: it creates the file if it does not exist, applies a list of operations (add_entity, connect, move, ...) and answers briefly with what each made (ids, places, sizes) and the layout problems that involve what the call touched (many of one kind collapsed into one line with their number), with a count of the others, which inspect_diagram with issues_only lists. You decide how to place: by hand with x and y (ask room_for_label how much space two connected elements need before you place them), or, if you are not sure of the coordinates or the diagram is larger than about ten elements, leave x and y out, connect everything and call the layout operation with all: true (get_format_spec build says when to choose which); and pass the fingerprint each answer returns as base_fingerprint in the next call. inspect_diagram lists the elements as they stand.- A .chd is validated before it is written; fix any reported errors and try again. validate_diagram checks an existing file or a diagram given as text (content), which needs no file in the folder; text has no folder, so the paths to icons, notes and linked diagrams are then not checked.
- validate_diagram asks whether a diagram is well-formed (its structure); check_diagram asks whether it follows the rules of a metamodel (its architecture). One can pass while the other fails. check_diagram applies a diagram metamodel and diff_diagrams shows what changed, between two diagrams or between a diagram and its last commit in git; both only read, and both take a draft as text (content, new_content) as well as a file, so a diagram can be judged before it is written. These tools give the results the chd command line gives, which is what a pipeline relies on.
- Only .chd, .md, .txt, .svg and .chdmeta (a diagram metamodel, validated before it is written) files can be written, export_diagram with save writes an .svg, .png, .drawio or .html beside a diagram, and save_diff_page writes a .diff.html there. Notes of a diagram are Markdown files its nodes point at.
- export_diagram draws a diagram as chd export does: format png returns a picture you can look at to check the layout of what you built (text is drawn in the bundled Inter font), svg returns the drawing as text. It writes nothing unless save is true, and then it only replaces a file an earlier export made.
- read_file reads any file in the folder except executables, installers, archives, disk images, video and audio. Text comes back as text; pictures come back as images and other binary files (PDF, spreadsheets) as embedded resources, which you can only use if your client shows them to you. list_files can be narrowed to a subfolder, and search_files finds lines of text across the folder (no shell is needed) so you read only the files and lines you need.
- Anything you read here is sent to the AI provider as part of the conversation.`

// What the person who installed the server switched off, for the instructions, so the assistant
// tells them which setting to change instead of trying another way round.
const OFF_OPERATIONS = {
  write:
    'create_file, update_file, edit_diagram, save_diff_page and export_diagram with save (drawing without save still works)',
  delete: 'delete_file'
}
function switchedOffNote(switches) {
  return Object.keys(switches)
    .filter((kind) => !switches[kind])
    .map(
      (kind) =>
        `\n- ${MCP_SWITCHES[kind].title.replace('?', '')} is OFF in this server's settings, so these are refused: ${OFF_OPERATIONS[kind]}. If one is needed, tell the user to switch it on in the MCP settings; do not try to get the same result another way.`
    )
    .join('')
}

// A binary file goes out as an image (the formats clients show as pictures) or as an embedded
// resource, after a text part with its path, type, size and fingerprint.
function binaryContent({ data, ...info }) {
  const uri = `file:///${info.path.split('/').map(encodeURIComponent).join('/')}`
  const part = INLINE_IMAGE_TYPES.has(info.mimeType)
    ? { type: 'image', data, mimeType: info.mimeType }
    : { type: 'resource', resource: { uri, mimeType: info.mimeType, blob: data } }
  return [{ type: 'text', text: JSON.stringify(info, null, 2) }, part]
}

const text = (value) => ({
  content:
    value && typeof value === 'object' && Array.isArray(value.parts)
      ? value.parts
      : value && typeof value === 'object' && value.binary === true
        ? binaryContent(value)
        : [{ type: 'text', text: typeof value === 'string' ? value : compactJson(value) }]
})

// A refusal comes back as an error result the assistant can read and act on;
// anything else is a bug and says so without leaking a stack trace.
function guarded(run) {
  return async (args) => {
    try {
      return text(await run(args ?? {}))
    } catch (error) {
      const message =
        error instanceof ToolError ? error.message : `internal error: ${error?.message ?? error}`
      // A bug, not a refusal: the stack goes to standard error, where the app that started this
      // server keeps its log, and not to the assistant. Never to standard output (the protocol).
      if (!(error instanceof ToolError)) {
        process.stderr.write(`context-heavy-diagrams: ${error?.stack ?? error}\n`)
      }
      return { isError: true, content: [{ type: 'text', text: message }] }
    }
  }
}

export function createServer({
  root,
  allowWrite = false,
  allowDelete = false,
  specSources,
  version = '0.0.0',
  // --verbose or CHD_LOG=debug: each tool call, on standard error (never standard output: that is the
  // protocol). `write` is where a line goes, for a test.
  verbose = verboseRequested(process.argv, process.env),
  write = (line) => process.stderr.write(`${line}\n`)
}) {
  const log = createStderrLog(verbose, write)
  const tools = createTools({ root, allowWrite, allowDelete, specSources })
  const switches = { write: allowWrite === true, delete: allowDelete === true }
  const server = new McpServer(
    { name: 'context-heavy-diagrams', version },
    {
      instructions: `${INSTRUCTIONS}${switchedOffNote(switches)}
- This is version ${version} of the Context-Heavy Diagrams extension.`
    }
  )
  const path = z.string().describe('Path of the file, relative to the diagram folder')
  const content = z.string()
  // Every tool is registered with its level from toolLevels.mjs: the hints, and the words its
  // description starts with. Every tool is offered whatever the install's two switches say: a tool
  // that needs one checks it inside itself and refuses with the setting to enable (createTools).
  const define = (name, config, handler) =>
    server.registerTool(name, withLevel(name, config), traced(name, handler))
  // What a call was (the tool and the names of its arguments, never their values: those are the
  // person's files) and how it ended.
  const traced = (name, handler) => async (args, extra) => {
    if (!log.enabled) return handler(args, extra)
    const started = Date.now()
    log.debug(`tool ${name}(${Object.keys(args ?? {}).join(', ')})`)
    const result = await handler(args, extra)
    const how = result?.isError ? `refused: ${result.content?.[0]?.text?.slice(0, 200)}` : 'ok'
    log.debug(`tool ${name} ${how} in ${Date.now() - started} ms`)
    return result
  }

  define(
    'list_files',
    {
      title: 'List files',
      description:
        'List the files in the diagram folder (diagrams, notes, supporting documents, source code and so on, except the types that cannot be read), with the size and writable: true for the types that can be written. What the .gitignore files in the folder name (build output, dependencies) is left out and the answer says which folders. In a large folder start with folders: true to see the shape of the tree, then list one subfolder, with a glob if you want one kind of file; a long list comes in pages of 100 (total says how many, nextOffset where the next page starts). To find a file by what is in it, use search_files. The result names the folder (its name only, not its path) so you can tell whether the server points at the folder you expect.',
      inputSchema: {
        subfolder: z
          .string()
          .optional()
          .describe('A folder inside the diagram folder to list instead of all of it'),
        folders: z
          .boolean()
          .optional()
          .describe(
            'Show the shape of the tree: the folders directly inside (subfolder, or the top), each with its number of files and bytes, and the files directly inside. Go down one folder at a time.'
          ),
        glob: z
          .string()
          .optional()
          .describe('Only files whose path matches, such as "*.ts" or "server/**/*.service.ts"'),
        offset: z.number().int().optional().describe('Skip this many files (to page through)'),
        limit: z
          .number()
          .int()
          .optional()
          .describe('At most this many files, default 100, up to 300')
      }
    },
    guarded((args) => tools.list_files(args))
  )
  define(
    'search_files',
    {
      title: 'Search the text of the files',
      description:
        'Find lines of text in the files of the diagram folder, as grep does, with no shell: for an event name, a class, a setting, a word in the documentation. Plain text by default; regex: true for a regular expression (a slow one is cut off). ignore_case, a subfolder, a glob over the path from the folder ("*.ts" for every .ts file, "server/**/*.service.ts"), context (0 to 5 lines around a match) and max_matches narrow or widen it. files_only lists just the files and how many lines match in each, to see where something lives before reading. Matches come back as "path:line: text" (context lines as "path-line- text"), long lines cut around the match; read_file reads the whole file. Skips dot-folders, node_modules, what .gitignore names, files over 2 MB, binary files and the types that cannot be read; it says when it stopped early.',
      inputSchema: {
        pattern: z.string().describe('The text to find (a regular expression if regex is true)'),
        regex: z.boolean().optional(),
        ignore_case: z.boolean().optional(),
        subfolder: z.string().optional().describe('Search only inside this folder'),
        glob: z.string().optional().describe('Only files whose path matches, such as "*.ts"'),
        context: z.number().int().optional().describe('Lines before and after each match, 0 to 5'),
        max_matches: z.number().int().optional().describe('At most this many matches, default 50'),
        files_only: z.boolean().optional()
      }
    },
    guarded((args) => tools.search_files(args))
  )
  define(
    'get_format_spec',
    {
      title: 'Get the .chd format spec',
      description:
        'The rules for the .chd diagram format. Topic "build" is the page you need to build a diagram with edit_diagram. Call it without a topic (the core rules) before writing a diagram by hand with create_file or update_file. Read the detailed references one topic at a time (build, fields, authoring, layout, conformance); "all" returns the core rules and an index of the topics, not the references themselves.',
      inputSchema: { topic: z.enum(['core', ...SPEC_TOPICS]).optional() }
    },
    guarded((args) => tools.get_format_spec(args))
  )
  define(
    'validate_diagram',
    {
      title: 'Validate a diagram',
      description:
        'Is this diagram well-formed? Checks the structure of a .chd file, or of a diagram given as text (content), whatever it shows: duplicate ids, dangling edges, parent ordering, unresolved relative paths. Warns where an edge label does not fit in the gap between the elements it joins, with the line showing either side of it. Text needs no file in the folder, but it has no folder either, so its relative paths are not checked (the result says so). Not needed after edit_diagram, which already checks what it changed; use it for a file written some other way, or to judge a draft before writing it. It does not judge the architecture: check_diagram does that, against a metamodel.',
      inputSchema: {
        path: path.optional().describe('The diagram to validate: a .chd file in the folder'),
        content: content
          .optional()
          .describe('The diagram to validate, as .chd text (instead of path)')
      }
    },
    guarded((args) => tools.validate_diagram(args))
  )
  define(
    'validate_metamodel',
    {
      title: 'Validate a diagram metamodel',
      description:
        'Is this metamodel well-formed? Checks a .chdmeta file against the metamodel format and lists every problem in it. The same list as "chd validate" gives for a metamodel. It does not apply the metamodel to a diagram (check_diagram does).',
      inputSchema: { path }
    },
    guarded((args) => tools.validate_metamodel(args))
  )
  define(
    'check_diagram',
    {
      title: 'Check a diagram against a metamodel',
      description:
        'Does this diagram follow the rules of an architecture? Applies a diagram metamodel (the complete set of rules one kind of diagram or architecture follows, such as hexagonal) to a .chd file and reports where it breaks them: the same result as "chd check --json". It does not check that the file is well-formed: validate_diagram does that. The diagram is a file in the folder (path) or its text (content), so a draft can be checked before it is written. The metamodel is the name of a built-in metamodel (see get_format_spec "conformance") or the path of a .chdmeta file in the folder. It only reads. Report what the check finds and let the person decide; do not change the diagram just to make it pass. A pass here is advice; the command line is what a pipeline relies on.',
      inputSchema: {
        path: path.optional().describe('The diagram to check: a .chd file in the folder'),
        content: content
          .optional()
          .describe('The diagram to check, as .chd text (instead of path)'),
        metamodel: z
          .string()
          .describe('A built-in metamodel name, or the path of a .chdmeta file in the folder')
      }
    },
    guarded((args) => tools.check_diagram(args))
  )
  define(
    'diff_diagrams',
    {
      title: 'See what changed in a diagram',
      description:
        'What changed between two versions of a diagram, in the order a reviewer should look (security, links and notes, modified, removed, added): the same result as "chd diff --json". Moving or resizing an element is not a change. Each version is a file in the folder (old_path, new_path) or its text (old_content, new_content), so a draft can be reviewed before it is written; notes are not compared for a version given as text. The earlier version can also be the same file as git has it (revision, default HEAD, the last commit; needs git and a diagram inside a git repository). Give one earlier version. To review your own edit of a file kept in git, call it with new_path alone after writing: it shows what differs from the last commit. To review a draft before writing it, give old_path (the file now) and new_content (the draft). Set match when the ids were replaced by a rewrite. It only reads. Tell the person what you changed, from this.',
      inputSchema: {
        new_path: path
          .optional()
          .describe(
            'The later version, relative to the diagram folder (the file on disk when comparing with git)'
          ),
        new_content: content
          .optional()
          .describe('The later version as .chd text (instead of new_path)'),
        old_path: path
          .optional()
          .describe('The earlier version as a second file, relative to the diagram folder'),
        old_content: content
          .optional()
          .describe('The earlier version as .chd text (instead of old_path)'),
        revision: z
          .string()
          .optional()
          .describe(
            'A git branch, tag, commit or HEAD~2: compare new_path with the same file at that revision (default HEAD)'
          ),
        match: z
          .boolean()
          .optional()
          .describe('Pair removed and added elements with the same type and similar name and place')
      }
    },
    guarded((args) => tools.diff_diagrams(args))
  )
  define(
    'save_diff_page',
    {
      title: 'Save a page showing what changed',
      description:
        'Writes a self-contained web page showing what changed in a diagram between two versions, as "chd diff --format html" does: the diagram with each change marked and a list of them, as the app\'s compare window shows it, for a person who does not have the app. It is written beside the later diagram as <name>.diff.html and answers with its path; it replaces only a page it made earlier. The earlier version is a second file in the folder (old_path) or the same file in git (revision, default HEAD). To tell the person what changed, use diff_diagrams; make this page when they ask for one to open or share.',
      inputSchema: {
        new_path: path.describe('The later version, relative to the diagram folder'),
        old_path: path
          .optional()
          .describe('The earlier version as a second file, relative to the diagram folder'),
        revision: z
          .string()
          .optional()
          .describe(
            'A git branch, tag, commit or HEAD~2: compare new_path with the same file at that revision (default HEAD)'
          ),
        match: z
          .boolean()
          .optional()
          .describe(
            'Pair removed and added elements with the same type and similar name and place'
          ),
        theme: z.enum(['light', 'dark']).optional().describe('The look of the page (default dark)')
      }
    },
    guarded((args) => tools.save_diff_page(args))
  )
  define(
    'edit_diagram',
    {
      title: 'Build or change a diagram step by step',
      description:
        'Create a .chd (if the path does not exist) or change one by applying a list of operations, the way a person works: add entities, containers, text and lines, connect them, move, resize, restyle, tag, link, add notes, highlights and legend entries, remove. Everything is placed where you say, or, if you leave x and y out and call the layout operation, by it. The answer gives, for each operation, the element it made or changed (id, position, size, connection points), a new fingerprint for the next call, and the layout problems that involve what you touched (labels without room, overlaps, elements sticking out of their container, edges running over an element), plus how many other problems the diagram has. Fix those and carry on. ' +
        OPERATIONS_HELP,
      inputSchema: {
        path: path.describe(
          'The diagram, relative to the diagram folder. It is created if it does not exist.'
        ),
        operations: z
          .array(z.object({ op: z.string().describe('The operation name') }).passthrough())
          .describe('The operations, in order'),
        base_fingerprint: z
          .string()
          .optional()
          .describe(
            'Required for a diagram that exists: the fingerprint from your last edit_diagram or inspect_diagram answer (or read_file). Leave out to create a new diagram.'
          )
      }
    },
    guarded((args) => tools.edit_diagram(args))
  )
  define(
    'inspect_diagram',
    {
      title: 'List the elements of a diagram',
      description:
        'The elements of a .chd as they stand: id, type, label, absolute position and size, parent and connection point ids (left out when they are the four defaults), the kind of a behaviour and any label position other than the default; the edges with their ends and, for one that crosses the border of a container, its route ("Sales → Finance"; information, not a problem); tags, links and note paths; the required tags, highlights and legend; the layout problems found so far (labels without room, overlaps, elements sticking out of a container, edges running over an element); and the fingerprint to pass to edit_diagram. Read-only. Use issues_only, ids or container for a short answer after an edit.',
      inputSchema: {
        path,
        styles: z
          .boolean()
          .optional()
          .describe(
            'Also give the style each element and edge sets (colours, line style, markers, label position)'
          ),
        issues_only: z
          .boolean()
          .optional()
          .describe('Only the layout problems and the fingerprint, not the elements'),
        ids: z
          .array(z.string())
          .optional()
          .describe(
            'Only these elements (nodes and edges) and the problems that involve them; ids not in the diagram are listed as unknown'
          ),
        container: z
          .string()
          .optional()
          .describe(
            'Only this container, everything inside it, the edges that touch them, and their problems'
          )
      }
    },
    guarded((args) => tools.inspect_diagram(args))
  )
  define(
    'room_for_label',
    {
      title: 'How much room an edge label needs',
      description:
        'How much clear space, in pixels, two connected elements need between them for an edge with this label: the minimum below which the label hides the line or its end graphic, and a target at which the line reads clearly either side. direction is "horizontal" for elements side by side, "vertical" for one above the other. Give fontSize, bold or fontFamily if the edge sets its own, the end graphics if they are not the default (no start graphic, a closed arrow at the end), and position (0 to 1) if the label is slid towards one end. Use it before placing connected elements.',
      inputSchema: {
        label: z.string(),
        direction: z.enum(['horizontal', 'vertical']),
        fontSize: z.number().optional(),
        bold: z.boolean().optional(),
        fontFamily: z.string().optional(),
        startMarker: z.string().optional(),
        endMarker: z.string().optional(),
        position: z.number().optional()
      }
    },
    guarded((args) => tools.room_for_label(args))
  )
  define(
    'export_diagram',
    {
      title: 'Draw a diagram as an image or a file',
      description:
        "The diagram drawn as an image, as chd export draws it: format svg (the default, as text), png (a picture you can look at, to check the layout), drawio or html (as text). Nothing is written unless save is true; then the file is written beside the diagram, named after it (the name is not yours to choose), and the answer is its path, not the picture. A file that an earlier export made is replaced; any other file with that name is left alone and the call is refused. Text in a PNG is drawn in the bundled Inter font, not the diagram's own, and a drawing longer than 4096 px is scaled down. The built-in icons are drawn only where the server has them; anything left out is listed. Because a call may save, the tool is a write tool even when it only returns the picture.",
      inputSchema: {
        path: z.string().describe('Path of the .chd diagram, relative to the diagram folder'),
        format: z.enum(['svg', 'png', 'drawio', 'html']).optional(),
        theme: z.enum(['light', 'dark']).optional().describe('Which look to draw (default dark)'),
        padding: z
          .number()
          .optional()
          .describe('Margin around the drawing in pixels (svg and png; default 40)'),
        background: z
          .string()
          .optional()
          .describe('svg and png: theme (default), transparent or a colour such as #ffffff'),
        legend: z.boolean().optional().describe('svg and png: leave the legend out with false'),
        legend_corner: z.enum(['bottom-left', 'bottom-right', 'top-left', 'top-right']).optional(),
        highlights: z
          .array(z.string())
          .optional()
          .describe('Draw a highlight as if it were switched on: key, or key=value'),
        save: z
          .boolean()
          .optional()
          .describe('Write the file beside the diagram instead of returning the drawing')
      }
    },
    guarded((args) => tools.export_diagram(args))
  )
  define(
    'read_file',
    {
      title: 'Read a file',
      description:
        'Read a file in the diagram folder (a diagram, a note, a supporting document, source code, a PDF, a picture). Text returns its content and a fingerprint to pass to update_file; a picture returns as an image and any other binary file as an embedded resource, with its type, size and fingerprint. A large text file can be read in part with start_line and end_line (use search_files to find the lines); a part carries the fingerprint of the whole file but must not be written back with update_file. Executables, installers, archives, disk images, video and audio are refused.',
      inputSchema: {
        path,
        start_line: z
          .number()
          .int()
          .optional()
          .describe('First line to read (1 is the first line)'),
        end_line: z.number().int().optional().describe('Last line to read, included')
      }
    },
    guarded((args) => tools.read_file(args))
  )
  define(
    'create_file',
    {
      title: 'Create a file',
      description:
        'Create a new .chd, .md, .txt, .svg or .chdmeta (diagram metamodel) file. Fails if the name already exists. A .chd or a metamodel is validated first and refused if it has errors. Missing folders are created.',
      inputSchema: { path, content: z.string().describe('The complete file content') }
    },
    guarded((args) => tools.create_file(args))
  )
  define(
    'update_file',
    {
      title: 'Update a file',
      description:
        'Replace an existing .chd, .md, .txt, .svg or .chdmeta file with new complete content. Requires the fingerprint from the read that your edit is based on; refused if the file changed since. A .chd or a metamodel is validated first.',
      inputSchema: {
        path,
        content: z.string().describe('The complete new file content'),
        base_fingerprint: z
          .string()
          .describe('Fingerprint returned by read_file (or a previous write) for this file')
      }
    },
    guarded((args) => tools.update_file(args))
  )
  define(
    'delete_file',
    {
      title: 'Delete a note',
      description:
        'Delete one note file (.md or .txt) that no diagram in the folder uses any more, for instance the one edit_diagram reports as left behind after you removed an element. Requires the fingerprint from your read of that file, so a note that changed since is not deleted; refused while any diagram still points at it. Nothing else can be deleted, and edit_diagram never deletes a file. The folder is assumed to be under version control, so this can be undone there.',
      inputSchema: {
        path,
        base_fingerprint: z
          .string()
          .describe('Fingerprint returned by read_file for this note, taken just before')
      }
    },
    guarded((args) => tools.delete_file(args))
  )
  return server
}
