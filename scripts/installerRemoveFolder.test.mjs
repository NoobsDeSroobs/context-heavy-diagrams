// The uninstaller's folder removal (build/removeFolder.nsh), compiled and run against temporary
// folders only, never the real app data.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { makensis, skip } from './findMakensis.mjs'

const here = import.meta.dirname

test('removes the folder, and only the link of a junction inside it', { skip }, (t) => {
  const work = mkdtempSync(join(tmpdir(), 'chd-nsis-'))
  t.after(() => rmSync(work, { recursive: true, force: true }))
  const exe = join(work, 'run.exe')
  // A space and an ampersand, which cmd.exe would split on if the path were not quoted.
  const name = 'app data & more'
  const script = [
    'Unicode true',
    'Name "ChdRemoveFolderTest"',
    `OutFile "${exe}"`,
    'RequestExecutionLevel user',
    'SilentInstall silent',
    '!include LogicLib.nsh',
    `!include "${join(here, '..', 'build', 'removeFolder.nsh')}"`,
    'Section',
    `  !insertmacro ChdRemoveFolder "$EXEDIR\\${name}"`,
    'SectionEnd',
    ''
  ].join('\r\n')
  writeFileSync(join(work, 'run.nsi'), script)
  execFileSync(makensis, ['-V2', '-WX', join(work, 'run.nsi')], { stdio: 'pipe' })

  const data = join(work, name)
  const outside = join(work, 'outside')
  mkdirSync(join(data, 'icon-packs', 'mine'), { recursive: true })
  mkdirSync(outside)
  writeFileSync(join(data, 'settings.json'), '{}')
  writeFileSync(join(data, 'icon-packs', 'mine', 'a.svg'), '<svg/>')
  writeFileSync(join(outside, 'keep.txt'), 'mine')
  symlinkSync(outside, join(data, 'metamodels'), 'junction')

  execFileSync(exe, [], { stdio: 'pipe' })

  assert.equal(existsSync(data), false)
  assert.equal(existsSync(join(outside, 'keep.txt')), true)
})
