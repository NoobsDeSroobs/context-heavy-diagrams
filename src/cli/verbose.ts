import { createStderrLog, verboseRequested, type StderrLog } from '../shared/log/stderrLog.ts'

// The command line's verbose output: standard error, and only when `chd` was started with --verbose
// (which sets CHD_LOG) or with CHD_LOG=debug. Read at each call so a test can switch it per run.
export const cliLog = (): StderrLog =>
  createStderrLog(verboseRequested([], process.env), (line) => process.stderr.write(`${line}\n`))
