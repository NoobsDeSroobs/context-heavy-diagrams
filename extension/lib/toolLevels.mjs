// What each tool of the MCP server can change, in one place. The server takes its protocol hints
// (annotations) and the first words of each description from here, so a client or gateway that reads
// either sees the same thing, and a tool with no level here cannot be registered.
//
//   read    changes nothing.
//   write   creates files that did not exist, or changes a diagram it has read the fingerprint of
//           (ADR 0109), or replaces an earlier export of its own, which it knows by the mark every
//           export carries. Deletes no file and overwrites no other file.
//   delete  can overwrite or delete what exists: the protocol's "destructive".
//
// A removal inside a diagram (the `remove` operation of edit_diagram) is a change to the diagram, so
// edit_diagram is `write`; a note file an element pointed at stays on disk, and the answer says so.
// Deleting it is delete_file, a step of its own.
export const TOOL_LEVELS = {
  list_files: 'read',
  search_files: 'read',
  get_format_spec: 'read',
  validate_diagram: 'read',
  validate_metamodel: 'read',
  check_diagram: 'read',
  diff_diagrams: 'read',
  inspect_diagram: 'read',
  room_for_label: 'read',
  export_diagram: 'write',
  read_file: 'read',
  edit_diagram: 'write',
  create_file: 'write',
  update_file: 'delete',
  delete_file: 'delete'
}

// The words a description starts with, and the name of the field in `_meta`, for a gateway that wants
// the three levels rather than the protocol's two hints.
export const LEVEL_WORDS = {
  read: 'Read-only.',
  write: 'Writes; deletes no file.',
  delete: 'Destructive: replaces or deletes existing files.'
}
export const LEVEL_META_KEY = 'chd/level'

export function levelOf(name) {
  const level = TOOL_LEVELS[name]
  if (!level) throw new Error(`tool '${name}' has no level in extension/lib/toolLevels.mjs`)
  return level
}

// The switch of the person who installed the server that a tool needs (src/shared/ai/mcpSwitches.ts),
// or undefined for a tool that only reads. A level is a switch, one to one.
export function switchNeeded(name) {
  const level = levelOf(name)
  return level === 'read' ? undefined : level
}

// The protocol's hints. None of the tools reaches outside the folder (openWorldHint false).
export function annotationsFor(level) {
  return level === 'read'
    ? { readOnlyHint: true, openWorldHint: false }
    : { readOnlyHint: false, destructiveHint: level === 'delete', openWorldHint: false }
}

// A tool's registration with the hints, the level words and the level in `_meta` added.
export function withLevel(name, config) {
  const level = levelOf(name)
  return {
    ...config,
    description: `${LEVEL_WORDS[level]} ${config.description}`,
    annotations: annotationsFor(level),
    _meta: { ...config._meta, [LEVEL_META_KEY]: level }
  }
}
