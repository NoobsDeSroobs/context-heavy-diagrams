import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { buildPacks, iconStem, packageDate, safeName } from './build.mjs'

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="M0 0h8v8z"/></svg>'

// A made-up download in the vendor's layout, with no real icon in it.
function download() {
  const root = mkdtempSync(join(tmpdir(), 'aws-download-'))
  const put = (path) => {
    const file = join(root, ...path.split('/'))
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, SVG)
  }
  for (const size of ['16', '64']) {
    put(`Architecture-Service-Icons_07312026/Arch_Compute/${size}/Arch_Amazon-EC2_${size}.svg`)
    put(`Architecture-Service-Icons_07312026/Arch_Compute/${size}/Arch_Amazon-EC2_${size}.png`)
  }
  put('Architecture-Service-Icons_07312026/Arch_Storage/64/Arch_Amazon-S3_64.svg')
  put('Architecture-Group-Icons_07312026/AWS-Cloud_32.svg')
  put('Architecture-Group-Icons_07312026/AWS-Cloud_32_Dark.svg')
  put('Category-Icons_07312026/Arch-Category_64/Arch-Category_Compute_64.svg')
  put('Resource-Icons_07312026/Res_Compute/Res_Amazon-EC2_Instance_48.svg')
  put('Resource-Icons_07312026/Res_General-Icons/Res_48_Light/Res_Alert_48_Light.svg')
  put('Resource-Icons_07312026/Res_General-Icons/Res_48_Dark/Res_Alert_48_Dark.svg')
  put('__MACOSX/Architecture-Service-Icons_07312026/Arch_Compute/64/Arch_Junk_64.svg')
  return root
}

test('the names are the vendor names without the prefix and the size', () => {
  assert.equal(iconStem('Arch_Amazon-EC2_64.svg'), 'Amazon-EC2')
  assert.equal(iconStem('Res_Amazon-EC2_Instance_48.svg'), 'Amazon-EC2_Instance')
  assert.equal(iconStem('AWS-Cloud_32_Dark.svg'), 'AWS-Cloud_Dark')
  assert.equal(iconStem('Res_Alert_48_Light.svg'), 'Alert_Light')
  assert.equal(iconStem('Arch-Category_Analytics_64.svg'), 'Analytics')
  assert.equal(packageDate('07312026'), '2026-07-31')
  assert.equal(safeName('a:b*c'), 'a-b-c')
  assert.equal(safeName('CON'), '_CON')
  assert.equal(safeName('name. '), 'name')
})

test('builds the two packs from the 64 px service icons, the groups, the categories and the resources', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'aws-out-')), 'packs')
  const done = buildPacks(download(), out)
  assert.deepEqual(readdirSync(out).sort(), ['AWS Architecture', 'AWS Resources'])
  assert.equal(done.architecture, 5)
  assert.equal(done.resources, 3)
  const arch = join(out, 'AWS Architecture')
  assert.deepEqual(readdirSync(join(arch, 'Compute')).sort(), ['Amazon-EC2.svg', 'subset.json'])
  assert.deepEqual(readdirSync(join(arch, 'Groups')).sort(), [
    'AWS-Cloud.svg',
    'AWS-Cloud_Dark.svg',
    'subset.json'
  ])
  assert.deepEqual(readdirSync(join(arch, 'Categories')).sort(), ['Compute.svg', 'subset.json'])
  assert.deepEqual(readdirSync(join(out, 'AWS Resources', 'General-Icons')).sort(), [
    'Alert_Dark.svg',
    'Alert_Light.svg',
    'subset.json'
  ])
  const pack = JSON.parse(readFileSync(join(arch, 'pack.json'), 'utf8'))
  assert.equal(pack.name, 'AWS Architecture')
  assert.equal(pack.version, '2026-07-31')
  assert.match(pack.ifMissing, /aws\.amazon\.com\/architecture\/icons/)
  assert.equal(
    JSON.parse(readFileSync(join(arch, 'Compute', 'subset.json'), 'utf8')).name,
    'Compute'
  )
})

test('gives each icon a name with spaces, and terms to those that terms.json knows', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'aws-names-')), 'packs')
  buildPacks(download(), out)
  const read = (...path) => JSON.parse(readFileSync(join(out, ...path, 'subset.json'), 'utf8'))
  const compute = read('AWS Architecture', 'Compute').icons
  assert.equal(compute['Amazon-EC2'].name, 'Amazon EC2')
  assert.ok(compute['Amazon-EC2'].terms.includes('virtual machine'))
  const storage = read('AWS Architecture', 'Storage').icons
  assert.deepEqual(
    storage['Amazon-S3'],
    { name: 'Amazon S3' },
    'no terms for a name it does not know'
  )
  assert.equal(read('AWS Architecture', 'Groups').icons['AWS-Cloud_Dark'].name, 'AWS Cloud Dark')
  assert.equal(
    read('AWS Resources', 'Compute').icons['Amazon-EC2_Instance'].name,
    'Amazon EC2 Instance'
  )
  // A name without a - or _ has nothing to change and nothing to say.
  assert.equal('Alert_Light' in read('AWS Resources', 'General-Icons').icons, true)
  assert.equal('Compute' in read('AWS Architecture', 'Categories').icons, false)
})

test('refuses a folder that is not the download, and an output folder that is not empty', () => {
  const empty = mkdtempSync(join(tmpdir(), 'aws-empty-'))
  assert.throws(() => buildPacks(empty, join(empty, 'out')), /Architecture-Service-Icons/)
  const out = mkdtempSync(join(tmpdir(), 'aws-full-'))
  writeFileSync(join(out, 'x'), '')
  assert.throws(() => buildPacks(download(), out), /not empty/)
})
