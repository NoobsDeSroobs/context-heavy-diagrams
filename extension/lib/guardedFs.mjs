// The only place the extension's tools change the disk. Each function checks the install's switch
// (src/shared/ai/mcpSwitches.ts) before it does anything, so a tool that forgot its own check, or a
// tool with the wrong level, still cannot write or delete when the person installed the server with
// the switch off. The tools also check at their start, to fail before doing the work; a test holds
// tools.mjs to these functions and keeps it from importing the raw ones.
import { mkdirSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { MCP_SWITCHES } from '../../src/shared/ai/mcpSwitches.ts'
import { ToolError } from './fileRules.mjs'

export function createGuardedFs({ allowWrite = false, allowDelete = false } = {}) {
  // Only the exact value true switches anything on.
  const switches = { write: allowWrite === true, delete: allowDelete === true }

  const require = (kind, what) => {
    if (switches[kind]) return
    throw new ToolError(
      `${what} was not done: ${kind} operations are turned off for this MCP server. Tell the user to enable them in the MCP settings ("${MCP_SWITCHES[kind].title}").`
    )
  }

  return {
    require,
    // Create or replace a file's content.
    writeFile(path, data, options) {
      require('write', 'Writing a file')
      writeFileSync(path, data, options)
    },
    // Make a folder; answers the first one made, as mkdirSync does with recursive.
    makeFolder(path, options) {
      require('write', 'Making a folder')
      return mkdirSync(path, options)
    },
    // Put a file written beside its target over the target.
    replaceWith(from, to) {
      require('write', 'Replacing a file')
      renameSync(from, to)
    },
    // Take away what a write made itself (a temporary file, a note or folder of a refused call).
    // That is undoing a write, so it is a write, not a delete: it must work with deleting off.
    undoWrite(path, options) {
      require('write', 'Undoing a write')
      rmSync(path, options)
    },
    // Delete a file that was there before the call, and the empty folders it leaves.
    deleteFile(path) {
      require('delete', 'Deleting a file')
      rmSync(path)
    },
    deleteEmptyFolder(path) {
      require('delete', 'Deleting a folder')
      rmdirSync(path)
    }
  }
}
