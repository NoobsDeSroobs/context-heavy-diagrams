// What may leave a log message. The debug log is pasted into issues, so a message keeps the name of
// a file and the reason, never the folder it was in (a user name is often part of it), the query of
// a URL, or more than a few lines of a stack. Best effort on purpose: the log window says to look
// it over before pasting.

const MAX_LINES = 4
const MAX_CHARS = 600

// A path is cut back to its last separator, so a folder with spaces in its name goes too.
// (A leading slash is the one a file: URL leaves in front of the drive letter.)
const WINDOWS_PATH = /(?<![A-Za-z0-9])\/?[A-Za-z]:[\\/][^\r\n"'<>|*?]*[\\/]/g
const UNC_PATH = /\\\\[^\r\n"'<>|*?]*\\/g
const POSIX_PATH = /(?<![\w.:/\\-])\/[^\r\n"'<>|*?]*\//g
const FILE_URL = /file:\/\/(?:localhost)?/gi
// Scheme and host stay, the rest of a URL goes.
const URL_TAIL = /\b([a-z][a-z0-9+.-]*:\/\/[^\s/?#"'<>]*)[^\s"'<>]*/gi

export function scrubText(text: string): string {
  const lines = text
    .replace(FILE_URL, '')
    .replace(URL_TAIL, '$1')
    .replace(UNC_PATH, '')
    .replace(WINDOWS_PATH, '')
    .replace(POSIX_PATH, '')
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0)
  const kept = lines.slice(0, MAX_LINES).join('\n')
  return kept.length > MAX_CHARS ? `${kept.slice(0, MAX_CHARS)}…` : kept
}
