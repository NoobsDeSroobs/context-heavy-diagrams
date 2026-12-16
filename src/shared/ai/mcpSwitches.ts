// The two switches whoever installs the MCP server sets (ADR 0110): what the assistant may change in
// the folder. Reading is always on. One definition, so the extension's manifest, `chd mcp`, the app's
// "Copy the settings" box and the server's refusals all say the same words. A test holds the manifest
// to this table.
//
// A tool's level is in extension/lib/toolLevels.mjs: `write` tools need the write switch, `delete`
// tools the delete switch. A tool above the chosen level is not registered at all.
export type McpSwitch = 'write' | 'delete'

export interface McpSwitchInfo {
  // The setting's name in the extension's manifest.
  userConfig: string
  // The environment variable the extension and `chd mcp` pass to the server.
  env: string
  // The flag of `chd mcp`.
  flag: string
  title: string
  description: string
  // The same switch as a short line for a checkbox in the app.
  checkbox: string
}

export const MCP_SWITCHES: Record<McpSwitch, McpSwitchInfo> = {
  write: {
    userConfig: 'allow_write',
    env: 'CHD_ALLOW_WRITE',
    flag: '--allow-write',
    title: 'Allow Claude to create and change diagrams',
    description:
      'Off by default. When on, Claude can create new .chd, .md, .txt, .svg and .chdmeta files, build and change diagrams (existing ones too: a change is refused if the diagram changed since Claude read it), and draw a diagram as an image, which can be saved beside it as an export. It deletes no file and replaces none but an earlier export. When off, Claude can only read, search and check, and cannot draw a diagram as an image either.',
    checkbox: 'Let the assistant create and change diagrams'
  },
  delete: {
    userConfig: 'allow_delete',
    env: 'CHD_ALLOW_DELETE',
    flag: '--allow-delete',
    title: 'Allow Claude to replace and delete existing files (can cause data loss)',
    description:
      'Off by default. When on, Claude can replace an existing .chd, .md, .txt, .svg or .chdmeta file with new content, and delete a note no diagram uses. There is no backup, so keep your files in version control.',
    checkbox: 'Let the assistant replace and delete existing files (can cause data loss)'
  }
}

export interface McpSwitches {
  allowWrite: boolean
  allowDelete: boolean
}

// What the server reads from its environment. Only the exact word `true` switches anything on.
export function switchesFromEnv(env: Record<string, string | undefined>): McpSwitches {
  return {
    allowWrite: env[MCP_SWITCHES.write.env] === 'true',
    allowDelete: env[MCP_SWITCHES.delete.env] === 'true'
  }
}

// What a pair of switches allows, in a few words, for the message that says what was copied.
export function describeSwitches({ allowWrite, allowDelete }: McpSwitches): string {
  const parts = ['reads']
  if (allowWrite) parts.push('creates and changes diagrams')
  if (allowDelete) parts.push('replaces and deletes existing files')
  return parts.length === 1 ? 'read only' : `${parts[0]}, ${parts.slice(1).join(', ')}`
}
