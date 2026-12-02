// Builds the two installable icon packs ("AWS Architecture" and "AWS Resources") from the vendor's
// own download of the AWS Architecture Icons, on the person's machine. The icons are AWS's and are not
// part of this project or the app: nothing here fetches or ships them, and the folder this writes is
// installed with the icon pack manager (View > Icon packs). The format is docs/icon-packs.md.
//
//   node scripts/aws-icon-pack/build.mjs <the unzipped download> <an empty or new output folder>
//
// The download holds, in folders that end in the package's date (MMDDYYYY): Architecture-Service-Icons
// (a folder per category, then a folder per size, with Arch_<Name>_<size>.svg), Architecture-Group-Icons,
// Category-Icons and Resource-Icons (Res_<Category>/Res_<Name>_48.svg). The service icons are taken at 64.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const MAX_ICON_BYTES = 1_000_000
const FORBIDDEN = /[\\:*?"<>|\p{Cc}]/gu
const DEVICE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
const DOWNLOAD_PAGE = 'https://aws.amazon.com/architecture/icons/'

const words = (name) => name.replace(/-/g, ' ')

// Search words for the best known services, written for this script (the vendor gives none): `terms.json`,
// by the icon's name without prefix and size. A name the download does not have is simply not used.
const TERMS = JSON.parse(readFileSync(new URL('./terms.json', import.meta.url), 'utf8'))

// A name every system accepts: no forbidden characters, no trailing dot or space, no device name.
export function safeName(name) {
  let out = name.replace(FORBIDDEN, '-').replace(/[. ]+$/, '')
  if (DEVICE.test(out)) out = `_${out}`
  return out
}

// "Arch_Amazon-EC2_64" -> "Amazon-EC2", "Res_Amazon-EC2_Instance_48" -> "Amazon-EC2_Instance",
// "AWS-Cloud_32_Dark" -> "AWS-Cloud_Dark", "Res_Alert_48_Light" -> "Alert_Light",
// "Arch-Category_Analytics_64" -> "Analytics".
export function iconStem(file) {
  return file
    .replace(/\.svg$/i, '')
    .replace(/^(Arch-Category|Arch|Res)_/, '')
    .replace(/_(16|32|48|64)(?=_Dark$|_Light$|$)/, '')
}

// MMDDYYYY, as the vendor dates a package, to 2026-07-31; anything else is kept as it is.
export function packageDate(suffix) {
  const m = /^(\d\d)(\d\d)(\d{4})$/.exec(suffix)
  return m ? `${m[3]}-${m[1]}-${m[2]}` : suffix
}

const dirs = (path) =>
  readdirSync(path, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== '__MACOSX')
    .map((e) => e.name)
    .sort()
const svgs = (path) =>
  readdirSync(path, { withFileTypes: true })
    .filter((e) => e.isFile() && /\.svg$/i.test(e.name) && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort()

function findPart(source, prefix) {
  const found = dirs(source).find((d) => d.startsWith(prefix))
  return found
    ? { path: join(source, found), date: packageDate(found.split('_').pop()) }
    : undefined
}

// Writes one subset: each file under its short name; a name two files would share is left out and told.
function writeSubset(packDir, subset, title, files, report) {
  const folder = join(packDir, safeName(subset))
  mkdirSync(folder, { recursive: true })
  const taken = new Set()
  const icons = {}
  let count = 0
  for (const { from, stem } of files) {
    const name = `${safeName(stem)}.svg`
    if (taken.has(name.toLowerCase())) {
      report.push(
        `${subset}/${name}: two files give this name, the second (${basename(from)}) is left out`
      )
      continue
    }
    if (statSync(from).size > MAX_ICON_BYTES) {
      report.push(`${subset}/${name}: more than 1 MB, left out`)
      continue
    }
    taken.add(name.toLowerCase())
    writeFileSync(join(folder, name), readFileSync(from))
    count += 1
    // What the picker calls the icon, and the words besides its name that find it (subset.json, "icons").
    const file = name.slice(0, -'.svg'.length)
    const entry = {}
    const shown = file.replace(/[-_]+/g, ' ')
    if (shown !== file) entry.name = shown
    if (Object.hasOwn(TERMS, stem)) entry.terms = TERMS[stem]
    if (Object.keys(entry).length > 0) icons[file] = entry
  }
  writeFileSync(join(folder, 'subset.json'), `${JSON.stringify({ name: title, icons }, null, 2)}\n`)
  return count
}

function writePackFile(packDir, name, description, date) {
  writeFileSync(
    join(packDir, 'pack.json'),
    `${JSON.stringify(
      {
        name,
        description,
        ifMissing: `The icons are AWS's. Download the Architecture Icons package from ${DOWNLOAD_PAGE}, build the pack with scripts/aws-icon-pack/build.mjs (see its header), and install the folder with View > Icon packs.`,
        version: date
      },
      null,
      2
    )}\n`
  )
}

// Returns what was written and what was left out, and writes `AWS Architecture` and `AWS Resources`
// inside `out`. Throws if the download is not the vendor's layout or `out` is not empty.
export function buildPacks(source, out) {
  const service = findPart(source, 'Architecture-Service-Icons')
  if (!service) throw new Error('no Architecture-Service-Icons folder in the download')
  const group = findPart(source, 'Architecture-Group-Icons')
  const category = findPart(source, 'Category-Icons')
  const resource = findPart(source, 'Resource-Icons')
  mkdirSync(out, { recursive: true })
  if (readdirSync(out).length > 0) throw new Error(`${out} is not empty`)

  const report = []
  const result = { architecture: 0, resources: 0, report }

  const arch = join(out, 'AWS Architecture')
  mkdirSync(arch)
  for (const folder of dirs(service.path)) {
    const sized = join(service.path, folder, '64')
    let files
    try {
      files = svgs(sized).map((f) => ({ from: join(sized, f), stem: iconStem(f) }))
    } catch {
      continue
    }
    const name = folder.replace(/^Arch_/, '')
    result.architecture += writeSubset(arch, name, words(name), files, report)
  }
  if (category) {
    const sized = join(category.path, 'Arch-Category_64')
    const files = svgs(sized).map((f) => ({ from: join(sized, f), stem: iconStem(f) }))
    result.architecture += writeSubset(arch, 'Categories', 'Service categories', files, report)
  }
  if (group) {
    const files = svgs(group.path).map((f) => ({ from: join(group.path, f), stem: iconStem(f) }))
    result.architecture += writeSubset(
      arch,
      'Groups',
      'Groups: cloud, region, VPC and more',
      files,
      report
    )
  }
  writePackFile(
    arch,
    'AWS Architecture',
    "Service, category and group icons of AWS's architecture icon set, built from the vendor's download.",
    service.date
  )

  if (resource) {
    const res = join(out, 'AWS Resources')
    mkdirSync(res)
    for (const folder of dirs(resource.path)) {
      const here = join(resource.path, folder)
      // A category may keep its light and dark versions in a folder each (Res_General-Icons does).
      const files = [here, ...dirs(here).map((d) => join(here, d))].flatMap((at) =>
        svgs(at).map((f) => ({ from: join(at, f), stem: iconStem(f) }))
      )
      const name = folder.replace(/^Res_/, '')
      result.resources += writeSubset(res, name, words(name), files, report)
    }
    writePackFile(
      res,
      'AWS Resources',
      "Resource icons of AWS's architecture icon set (a volume, a bucket, an instance), built from the vendor's download.",
      resource.date
    )
  }
  return result
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [source, out] = process.argv.slice(2)
  if (!source || !out) {
    console.error(
      'usage: node scripts/aws-icon-pack/build.mjs <the unzipped download> <a new or empty folder>'
    )
    process.exit(2)
  }
  try {
    const done = buildPacks(resolve(source), resolve(out))
    console.log(
      `AWS Architecture: ${done.architecture} icons; AWS Resources: ${done.resources} icons`
    )
    for (const line of done.report) console.log(`  ${line}`)
    console.log(`Install each folder in ${resolve(out)} with View > Icon packs.`)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
