// Verbose output of the command line and the MCP server. It goes to standard error only: standard
// output carries the result a pipeline parses (and, for the MCP server, the protocol itself), so a
// line there would break both. Off unless asked for with --verbose or CHD_LOG=debug. What is said is
// what the program does (which file, how many operations, what was refused), never the content of a
// diagram or a note.

export interface StderrLog {
  enabled: boolean
  debug(message: string): void
}

export const VERBOSE_FLAG = '--verbose'

export function verboseRequested(
  argv: readonly string[],
  env: Record<string, string | undefined>
): boolean {
  return argv.includes(VERBOSE_FLAG) || env.CHD_LOG === 'debug'
}

// `write` is given the whole line; the caller decides where standard error is.
export function createStderrLog(enabled: boolean, write: (line: string) => void): StderrLog {
  return {
    enabled,
    debug(message) {
      if (enabled) write(`chd: [debug] ${message}`)
    }
  }
}
