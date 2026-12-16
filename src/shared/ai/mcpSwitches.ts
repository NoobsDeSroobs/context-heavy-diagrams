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
}

export const MCP_SWITCHES: Record<McpSwitch, McpSwitchInfo> = {
  write: {
    userConfig: 'allow_write',
    env: 'CHD_ALLOW_WRITE',
    flag: '--allow-write',
    title: 'Enable write and update operations?',
    description:
      'Off by default. When on, Claude can create new files, replace existing .chd, .md, .txt, .svg and .chdmeta files and change diagrams (a change is refused if the file changed since Claude read it), and save a drawing of a diagram beside it as an export. It deletes no file. When off, Claude can read, search and check, and still look at a diagram as an image, but anything that writes is refused and Claude is told to ask you to enable this.'
  },
  delete: {
    userConfig: 'allow_delete',
    env: 'CHD_ALLOW_DELETE',
    flag: '--allow-delete',
    title: 'Enable delete operations?',
    description:
      'Can cause data loss. Off by default. When on, Claude can delete a note no diagram uses. There is no backup, so keep your files in version control.'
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
