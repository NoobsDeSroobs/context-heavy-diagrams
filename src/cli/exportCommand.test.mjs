// Run with `npm test`. Builds the real `chd export` bundle (ADR 0124) and runs it the way the
// launchers do, as a child process.
import { test, before, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bundleExport } from '../../scripts/build-cli.mjs'

const root = join(import.meta.dirname, '..', '..')
const cli = join(root, 'resources', 'cli', 'chd.mjs')
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf-8' })

const diagram = (extra = {}) =>
  JSON.stringify({
    version: 1,
    nodes: [
      {
        id: 'a',
        type: 'entity',
        position: { x: 0, y: 0 },
        size: { width: 120, height: 60 },
        metadata: { risk: { value: 'high' } },
        data: { label: 'Alpha' }
      },
      {
        id: 'b',
        type: 'entity',
        position: { x: 300, y: 0 },
        size: { width: 120, height: 60 },
        data: { label: 'Beta' }
      }
    ],
    edges: [{ id: 'e', source: 'a', target: 'b', sourceHandle: 'right', targetHandle: 'left' }],
    ...extra
  })

let dir
before(async () => {
  await bundleExport()
})
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'chd-export-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

test('--help lists the export command and its options', () => {
  assert.match(run('--help').stdout, /chd export <file\.chd>/)
  const r = run('export', '--help')
  assert.equal(r.status, 0)
  assert.match(r.stdout, /--background/)
})

test('writes an .svg next to the diagram by default and prints its path', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  const r = run('export', file)
  assert.equal(r.status, 0)
  assert.equal(r.stdout.trim(), join(dir, 'arch.svg'))
  const svg = await readFile(join(dir, 'arch.svg'), 'utf-8')
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.ok(svg.includes('Alpha') && svg.includes('Beta'))
  assert.ok(svg.includes('<title>arch</title>'))
})

test('the same diagram gives the same bytes twice, so a CI diff stays quiet', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  const first = run('export', file, '-o', '-').stdout
  const second = run('export', file, '-o', '-').stdout
  assert.equal(first, second)
  assert.ok(first.length > 100)
})

test('--theme, --background and --padding change the drawing', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  const width = (svg) => svg.match(/ width="(\d+)"/)[1]
  const plain = run('export', file, '-o', '-').stdout
  // Dark unless told otherwise.
  const darkPage = 'height="100%" fill="#1b1b1f"'
  assert.ok(plain.includes(darkPage))
  assert.equal(run('export', file, '-o', '-', '--theme', 'dark').stdout, plain)
  assert.ok(!run('export', file, '-o', '-', '--theme', 'light').stdout.includes(darkPage))
  assert.ok(
    !run('export', file, '-o', '-', '--background', 'transparent').stdout.includes('width="100%"')
  )
  assert.ok(
    run('export', file, '-o', '-', '--background', '#123456').stdout.includes('fill="#123456"')
  )
  assert.notEqual(width(run('export', file, '-o', '-', '--padding', '100').stdout), width(plain))
})

test('--highlight switches a highlight on, by key=value or by key', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram({ highlights: [{ key: 'risk', value: 'high', color: '#ff0000' }] }))
  assert.ok(!run('export', file, '-o', '-').stdout.includes('#ff0000'))
  assert.ok(run('export', file, '-o', '-', '--highlight', 'risk=high').stdout.includes('#ff0000'))
  assert.ok(run('export', file, '-o', '-', '--highlight', 'risk').stdout.includes('#ff0000'))
  assert.ok(!run('export', file, '-o', '-', '--highlight', 'risk=low').stdout.includes('#ff0000'))
})

test('the legend can be left out', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(
    file,
    diagram({ legend: [{ id: 'l', kind: 'entity', label: 'Systems', color: '#336699' }] })
  )
  assert.ok(run('export', file, '-o', '-').stdout.includes('Systems'))
  assert.ok(!run('export', file, '-o', '-', '--no-legend').stdout.includes('Systems'))
})

test('it refuses to write anything but an .svg, so a diagram cannot be overwritten', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  const r = run('export', file, '-o', file)
  assert.equal(r.status, 2)
  assert.match(r.stderr, /must be an \.svg/)
  assert.equal(await readFile(file, 'utf-8'), diagram())
})

test('usage errors exit 2, an unreadable or invalid diagram exits 1', async () => {
  assert.equal(run('export').status, 2)
  assert.equal(run('export', 'x.chd', '--theme', 'purple').status, 2)
  assert.equal(run('export', 'x.chd', '--bogus').status, 2)
  assert.equal(run('export', join(dir, 'missing.chd')).status, 1)
  const bad = join(dir, 'bad.chd')
  await writeFile(bad, '{"not":"a diagram"}')
  const r = run('export', bad)
  assert.equal(r.status, 1)
  assert.match(r.stderr, /Not a recognized/)
})

test('a built-in icon is drawn inline as vector', async () => {
  const file = join(dir, 'icons.chd')
  const d = JSON.parse(diagram())
  d.nodes[0].data.icons = { topLeft: { source: 'builtin', id: 'database' } }
  await writeFile(file, JSON.stringify(d))
  const svg = run('export', file, '-o', '-').stdout
  assert.match(svg, /<svg x="[\d.]+" y="[\d.]+" width="18" height="18" viewBox="0 0 24 24"/)
})

// A pack folder as the icon manager writes one: <packs>/<pack folder>/<subset>/<icon>.svg.
async function makePack(packs, name, icons) {
  await mkdir(join(packs, name, 'Compute'), { recursive: true })
  await writeFile(join(packs, name, 'pack.json'), JSON.stringify({ name }))
  for (const [file, svg] of Object.entries(icons)) {
    await writeFile(join(packs, name, 'Compute', file), svg)
  }
}

const vendorIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><script>alert(1)</script>' +
  '<defs><linearGradient id="g"><stop offset="0" stop-color="#f90"/></linearGradient></defs>' +
  '<style>.a{fill:url(#g)}</style><rect class="a" width="80" height="80" onclick="x()"/></svg>'

const installedIconDiagram = (slot = 'topLeft') => {
  const d = JSON.parse(diagram())
  d.nodes[0].data.icons = {
    [slot]: { source: 'installed', pack: 'Cloud', path: 'Compute/EC2.svg' }
  }
  d.nodes[1].data.icons = {
    [slot]: { source: 'installed', pack: 'Cloud', path: 'Compute/EC2.svg' }
  }
  return JSON.stringify(d)
}

test('--icon-packs draws an installed icon as the app does: cleaned, with ids of its own for each use', async () => {
  const packs = join(dir, 'icon-packs')
  await makePack(packs, 'Cloud', { 'EC2.svg': vendorIcon })
  const file = join(dir, 'cloud.chd')
  await writeFile(file, installedIconDiagram())
  const r = run('export', file, '--icon-packs', packs, '-o', '-')
  assert.equal(r.status, 0)
  assert.equal(r.stderr, '')
  // What is dangerous is gone, the rule is in the element, and the shape is drawn.
  assert.doesNotMatch(r.stdout, /alert|onclick|<style|class="a"/)
  assert.match(r.stdout, /<rect[^>]*style="fill:url\(#ic-Cloud_Compute_EC2_svg-[a-z0-9]+-\d+-g\)"/)
  // The icon is on two elements, and each drawing has an id of its own.
  const ids = [...r.stdout.matchAll(/<linearGradient id="([^"]+)"/g)].map((m) => m[1])
  assert.equal(ids.length, 2)
  assert.notEqual(ids[0], ids[1])
  assert.equal(r.stdout, run('export', file, '--icon-packs', packs, '-o', '-').stdout)
})

test('--icon-packs finds a pack by the name in its pack.json, not by its folder', async () => {
  const packs = join(dir, 'icon-packs')
  await makePack(packs, 'cloud-folder', { 'EC2.svg': vendorIcon })
  await writeFile(join(packs, 'cloud-folder', 'pack.json'), JSON.stringify({ name: 'Cloud' }))
  const file = join(dir, 'cloud.chd')
  await writeFile(file, installedIconDiagram())
  const r = run('export', file, '--icon-packs', packs, '-o', '-')
  assert.equal(r.stderr, '')
  assert.match(r.stdout, /<linearGradient/)
})

test('an installed icon is left out with a warning that says what to do, a missing one with its place', async () => {
  const packs = join(dir, 'icon-packs')
  await makePack(packs, 'Cloud', { 'S3.svg': vendorIcon })
  const file = join(dir, 'cloud.chd')
  await writeFile(file, installedIconDiagram())
  const without = run('export', file, '-o', '-')
  assert.equal(without.status, 0)
  assert.match(without.stderr, /Cloud\/Compute\/EC2\.svg' skipped: give --icon-packs <folder>/)
  assert.doesNotMatch(without.stdout, /linearGradient/)
  const noIcon = run('export', file, '--icon-packs', packs, '-o', '-')
  assert.match(noIcon.stderr, /Cloud\/Compute\/EC2\.svg' skipped: no such icon/)
  const noPack = run(
    'export',
    file,
    '--icon-packs',
    join(dir, 'empty-folder-is-not-made'),
    '-o',
    '-'
  )
  assert.equal(noPack.status, 2)
  assert.match(noPack.stderr, /is not a folder/)
  await mkdir(join(dir, 'empty'))
  assert.match(
    run('export', file, '--icon-packs', join(dir, 'empty'), '-o', '-').stderr,
    /no pack named 'Cloud'/
  )
})

test('an installed icon cannot leave its pack, and a file that is no SVG is left out', async () => {
  const packs = join(dir, 'icon-packs')
  await makePack(packs, 'Cloud', { 'EC2.svg': '<div>not an icon</div>' })
  await writeFile(join(dir, 'secret.svg'), vendorIcon)
  const d = JSON.parse(installedIconDiagram())
  d.nodes[1].data.icons.topLeft.path = 'Compute/../../secret.svg'
  const file = join(dir, 'cloud.chd')
  await writeFile(file, JSON.stringify(d))
  const r = run('export', file, '--icon-packs', packs, '-o', '-')
  assert.equal(r.status, 0)
  assert.match(r.stderr, /Cloud\/Compute\/EC2\.svg' skipped: not a drawable SVG/)
  assert.match(r.stderr, /secret\.svg' skipped/)
  assert.doesNotMatch(r.stdout, /linearGradient|<rect[^>]*80/)
})

test('--icon-packs works for a draw.io export too', async () => {
  const packs = join(dir, 'icon-packs')
  await makePack(packs, 'Cloud', { 'EC2.svg': vendorIcon })
  const file = join(dir, 'cloud.chd')
  await writeFile(file, installedIconDiagram())
  const r = run('export', file, '--format', 'drawio', '--icon-packs', packs, '-o', '-')
  assert.equal(r.status, 0)
  assert.doesNotMatch(r.stderr, /skipped/)
  assert.match(r.stdout, /image=data:image\/svg\+xml/)
})

test('a custom icon outside the diagram folder is left out with a warning', async () => {
  await mkdir(join(dir, 'sub'))
  await writeFile(join(dir, 'secret.png'), 'not really a png')
  await writeFile(join(dir, 'sub', 'inside.png'), 'png bytes')
  const file = join(dir, 'sub', 'icons.chd')
  const d = JSON.parse(diagram())
  d.nodes[0].data.icons = {
    topLeft: { source: 'custom', path: '../secret.png' },
    topRight: { source: 'custom', path: 'inside.png' }
  }
  await writeFile(file, JSON.stringify(d))
  const r = run('export', file, '-o', '-')
  assert.ok(!r.stdout.includes(Buffer.from('not really a png').toString('base64')))
  assert.ok(r.stdout.includes(Buffer.from('png bytes').toString('base64')))
  assert.match(r.stderr, /icon '\.\.\/secret\.png' skipped/)
})

test('the bundle exists after the build step', async () => {
  assert.ok((await stat(join(root, 'resources', 'cli', 'export.mjs'))).size > 1000)
})

test('help export is the same as export --help', () => {
  const r = run('help', 'export')
  assert.equal(r.status, 0)
  assert.equal(r.stdout, run('export', '--help').stdout)
  assert.match(r.stdout, /Exit codes:/)
})

test('--format drawio writes a .drawio next to the diagram and lists what it could not carry', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(
    file,
    diagram({ legend: [{ id: 'l', label: 'x', kind: 'color', color: '#fff' }] })
  )
  const r = run('export', file, '--format', 'drawio')
  assert.equal(r.status, 0)
  assert.equal(r.stdout.trim(), join(dir, 'arch.drawio'))
  assert.match(r.stderr, /chd: note: the legend is not exported/)
  const xml = await readFile(join(dir, 'arch.drawio'), 'utf-8')
  assert.match(xml, /^<mxfile /)
  assert.match(xml, /label="Alpha"/)
  assert.match(xml, /source="a" target="b"/)
})

test('an output ending in .drawio chooses the draw.io format, and the output stays on stdout for -', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  assert.equal(run('export', file, '-o', join(dir, 'x.drawio')).status, 0)
  assert.match(await readFile(join(dir, 'x.drawio'), 'utf-8'), /<mxGraphModel/)
  const r = run('export', file, '--format', 'drawio', '-o', '-')
  assert.match(r.stdout, /^<mxfile /)
})

test('draw.io export is deterministic and honours --theme and --highlight', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram({ highlights: [{ key: 'risk', value: 'high', color: '#ff0000' }] }))
  const once = run('export', file, '-o', '-', '--format', 'drawio').stdout
  assert.equal(once, run('export', file, '-o', '-', '--format', 'drawio').stdout)
  assert.match(
    run('export', file, '-o', '-', '--format', 'drawio', '--theme', 'dark').stdout,
    /background="#1b1b1f"/
  )
  assert.match(
    run('export', file, '-o', '-', '--format', 'drawio', '--highlight', 'risk').stdout,
    /strokeColor=#ff0000/
  )
})

test('draw.io refuses the SVG-only options and a mismatched output', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  const padded = run('export', file, '--format', 'drawio', '--padding', '8')
  assert.equal(padded.status, 2)
  assert.match(padded.stderr, /--padding only apply to an SVG/)
  const wrong = run('export', file, '--format', 'drawio', '-o', join(dir, 'x.svg'))
  assert.equal(wrong.status, 2)
  assert.match(wrong.stderr, /must be a \.drawio/)
  assert.equal(run('export', file, '--format', 'pdf').status, 2)
})

test('--format png writes a .png next to the diagram, a real picture that carries the mark', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  const r = run('export', file, '--format', 'png')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout.trim(), join(dir, 'arch.png'))
  assert.match(r.stderr, /text is drawn in the bundled font/)
  const png = await readFile(join(dir, 'arch.png'))
  assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG')
  assert.ok(png.includes(Buffer.from('Software\0Context-Heavy Diagrams')))
  // The width is in the header chunk; the picture is not blank.
  assert.ok(png.readUInt32BE(16) > 100 && png.length > 1000)
})

test('an output ending in .png chooses PNG, the options apply, and - writes the bytes to stdout', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  const small = join(dir, 'small.png')
  const wide = join(dir, 'wide.png')
  assert.equal(run('export', file, '-o', small, '--padding', '0').status, 0)
  assert.equal(run('export', file, '-o', wide, '--padding', '200').status, 0)
  const width = async (path) => (await readFile(path)).readUInt32BE(16)
  assert.ok((await width(wide)) > (await width(small)) + 300)
  const piped = spawnSync(process.execPath, [cli, 'export', file, '--format', 'png', '-o', '-'])
  assert.equal(piped.status, 0)
  assert.equal(piped.stdout.subarray(1, 4).toString('latin1'), 'PNG')
})

test('a PNG is not written over a diagram, and --format png refuses an output that is not a .png', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  const r = run('export', file, '--format', 'png', '-o', file)
  assert.equal(r.status, 2)
  assert.match(r.stderr, /must be a \.png/)
  assert.equal(await readFile(file, 'utf-8'), diagram())
})

test('the same diagram gives the same PNG bytes twice', async () => {
  const file = join(dir, 'arch.chd')
  await writeFile(file, diagram())
  const bytes = () =>
    spawnSync(process.execPath, [cli, 'export', file, '--format', 'png', '-o', '-']).stdout
  assert.ok(bytes().equals(bytes()))
})
