// What each tool of the MCP server can change, in one place. The server takes its protocol hints
// (annotations) and the first words of each description from here, so a client or gateway that reads
// either sees the same thing, and a tool with no level here cannot be registered.
//
//   read    changes nothing.
//   write   creates files that did not exist, or replaces a file or changes a diagram it has read the
//           fingerprint of (ADR 0109), or replaces an earlier export of its own, which it knows by the
//           mark every export carries. Deletes no file.
//   delete  deletes a file: the protocol's "destructive".
//
// Replacing a file or changing a diagram is a write, whatever it takes out of the old version. A
// removal inside a diagram (the `remove` operation of edit_diagram) is a change to the diagram, so
// edit_diagram is `write`; a note file an element pointed at stays on disk, and the answer says so.
// Deleting it is delete_file, a step of its own.
//
// A level is what a tool can do at most, for a client or gateway that decides by it. It is not the
// install's two switches (src/shared/ai/mcpSwitches.ts), which a tool checks inside itself on the one
// operation that needs it: export_diagram and diff_diagrams are `write` because they can save, and
// still draw and compare with the write switch off.
export const TOOL_LEVELS = {
  list_files: 'read',
  search_files: 'read',
  get_format_spec: 'read',
  validate_diagram: 'read',
  validate_metamodel: 'read',
  check_diagram: 'read',
  diff_diagrams: 'write',
  inspect_diagram: 'read',
  room_for_label: 'read',
  export_diagram: 'write',
  read_file: 'read',
  edit_diagram: 'write',
  create_file: 'write',
  update_file: 'write',
  delete_file: 'delete'
}

// The words a description starts with, and the name of the field in `_meta`, for a gateway that wants
// the three levels rather than the protocol's two hints.
export const LEVEL_WORDS = {
  read: 'Read-only.',
  write: 'Writes; deletes no file.',
  delete: 'Destructive: deletes a file.'
}
export const LEVEL_META_KEY = 'chd/level'

export function levelOf(name) {
  const level = TOOL_LEVELS[name]
  if (!level) throw new Error(`tool '${name}' has no level in extension/lib/toolLevels.mjs`)
  return level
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
