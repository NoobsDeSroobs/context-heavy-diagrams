// A container carries no icons and no link to another diagram: the reader drops them and the writer
// never writes them; the validator says so. An entity keeps both.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { validateFile } from '../../../resources/ai/skills/chd-diagrams/scripts/validate_chd.mjs'
import { parseDiagram, serializeDiagram } from '../diagram/index.ts'
import { carriesIconsAndLink, withoutUncarriedFields } from './containerFields.ts'

const icons = { top: { source: 'custom', path: 'icons/a.svg' } }
const file = () => ({
  version: 1,
  edges: [],
  nodes: [
    {
      id: 'box',
      type: 'container',
      position: { x: 0, y: 0 },
      size: { width: 300, height: 200 },
      data: {
        label: 'Box',
        notes: 'box.md',
        icons,
        linkedDiagram: 'box/Box.chd',
        references: ['r.png']
      }
    },
    {
      id: 'thing',
      type: 'entity',
      position: { x: 20, y: 40 },
      data: { label: 'Thing', icons, linkedDiagram: 'thing/Thing.chd' }
    }
  ]
})

test('only a container is without icons and a link', () => {
  assert.equal(carriesIconsAndLink('container'), false)
  for (const type of ['entity', 'stencil', 'text', 'line', undefined]) {
    assert.equal(carriesIconsAndLink(type), true, String(type))
  }
  const [box, thing] = file().nodes
  assert.deepEqual(withoutUncarriedFields(box).data, {
    label: 'Box',
    notes: 'box.md',
    references: ['r.png']
  })
  assert.equal(withoutUncarriedFields(thing), thing, 'the same node when nothing is dropped')
})

test("the reader drops a container's icons and link and keeps the rest; an entity keeps both", () => {
  const back = parseDiagram(JSON.stringify(file()))
  const [box, thing] = back.nodes
  assert.equal(box.data.icons, undefined)
  assert.equal(box.data.linkedDiagram, undefined)
  assert.equal(box.data.notes, 'box.md')
  assert.deepEqual(box.data.references, ['r.png'])
  assert.deepEqual(thing.data.icons, icons)
  assert.equal(thing.data.linkedDiagram, 'thing/Thing.chd')
})

test('the writer never writes them, even when the diagram in memory holds them', () => {
  const out = JSON.parse(serializeDiagram(file()))
  assert.deepEqual(out.nodes[0].data, { label: 'Box', notes: 'box.md', references: ['r.png'] })
  assert.equal(out.nodes[1].data.linkedDiagram, 'thing/Thing.chd')
})

test('the validator reports them as dropped, and does not follow the link', () => {
  const dir = mkdtempSync(join(tmpdir(), 'chd-container-'))
  try {
    const path = join(dir, 'd.chd')
    writeFileSync(path, JSON.stringify(file()))
    const { errors, warnings } = validateFile(path)
    assert.deepEqual(errors, [])
    const mine = warnings.filter((w) => w.includes('is a container'))
    assert.equal(mine.length, 1, mine.join('\n'))
    assert.match(mine[0], /container.*no icons and no link/)
    assert.ok(!warnings.some((w) => w.includes('box/Box.chd')), 'the link is not checked')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
