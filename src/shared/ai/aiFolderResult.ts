// Result of AI -> "Install Claude Desktop extension…" (ADR 0110). Main shows
// every dialog itself; this only tells the renderer whether to say anything.
export type ClaudeExtensionOutcome =
  | 'opened' // the OS was asked to open the .mcpb (Claude Desktop takes over)
  | 'revealed' // nothing could open it; shown in the file manager instead
  | 'cancelled'
  | 'unsupported' // Claude Desktop does not exist on this OS
  | 'missing' // the .mcpb was not built into this copy of the app

// AI -> Install the MCP server for -> Other apps (ADR 0110). The renderer's dialog asks for the folder
// (picked by main, in the OS picker) and the two switches (write, delete); main makes the settings and
// the renderer puts them on the clipboard and says so.
//
// Whether the dialog can open at all, asked first.
export type McpServerAvailability =
  | 'available'
  | 'unsupported' // an AppImage: its files move on every start, so no path would hold
  | 'missing' // the server was not built into this copy of the app

export interface McpSettingsChoice {
  folder: string
  allowWrite: boolean
  allowDelete: boolean
}

export interface McpSettingsResult extends McpSettingsChoice {
  settings: string
}

// Result of "Set up a folder for AI agents": main does the file
// work, the renderer turns this into the message the user reads.
export interface AiFolderResult {
  folder: string
  // Paths relative to `folder`, always '/'-separated for display.
  added: string[]
  updated: string[]
  // Existing files/folders the app did not create — never overwritten.
  skipped: string[]
}

export function summarizeAiFolderResult(r: AiFolderResult): string {
  const lines = [`AI assistance set up in:\n${r.folder}`]
  if (r.added.length > 0) lines.push(`Added: ${r.added.join(', ')}`)
  if (r.updated.length > 0) lines.push(`Updated: ${r.updated.join(', ')}`)
  if (r.skipped.length > 0) {
    lines.push(
      `Left alone (already there, and not created by this app): ${r.skipped.join(', ')}. ` +
        `Rename or remove them and run this again if you want them replaced.`
    )
  }
  lines.push(
    'Next: open an AI coding assistant (such as Claude Code) in that folder and ask it about your diagrams.'
  )
  return lines.join('\n\n')
}
