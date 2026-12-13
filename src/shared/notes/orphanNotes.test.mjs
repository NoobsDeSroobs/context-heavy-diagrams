// Run with `npm test`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  comparablePath,
  isNoteFileName,
  isOutside,
  notePathsOf,
  notesOfRemovedElements,
  referencedDocuments
} from './orphanNotes.ts'

const node = (id, data = {}) => ({ id, data })

test('the notes of the elements, by id', () => {
  assert.deepEqual(
    notePathsOf([node('a', { notes: 'd/notes/a-1.md' }), node('b'), node('c', { notes: '' })]),
    { a: 'd/notes/a-1.md' }
  )
})

test('an element that is gone leaves its note to be deleted; one that is still there keeps it', () => {
  const before = { a: 'd/notes/a-1.md', b: 'd/notes/b-2.md' }
  assert.deepEqual(notesOfRemovedElements(before, [node('b', { notes: 'd/notes/b-2.md' })]), [
    'd/notes/a-1.md'
  ])
  assert.deepEqual(notesOfRemovedElements(before, []), ['d/notes/a-1.md', 'd/notes/b-2.md'])
})

test('a note another remaining element points at is kept, however the path is written', () => {
  const before = { a: 'd/notes/A-1.md' }
  for (const other of ['d/notes/a-1.md', './d/notes/A-1.md', 'd\\notes\\A-1.md']) {
    assert.deepEqual(notesOfRemovedElements(before, [node('copy', { notes: other })]), [])
  }
  // A reference file of another element counts as pointing at it too.
  assert.deepEqual(
    notesOfRemovedElements(before, [node('x', { references: ['d/notes/A-1.md'] })]),
    []
  )
})

test('a path that leaves the diagram folder is never offered for deletion', () => {
  const before = { a: '../shared/a.md', b: '/etc/b.md', c: 'C:/x/c.md', d: 'ok/d.md' }
  assert.deepEqual(notesOfRemovedElements(before, []), ['ok/d.md'])
  assert.equal(isOutside('notes/../../x.md'), true)
  assert.equal(isOutside('notes/x.md'), false)
})

test('two removed elements that shared one note give it once', () => {
  assert.deepEqual(notesOfRemovedElements({ a: 'n/s.md', b: 'n/s.md' }, []), ['n/s.md'])
})

test('only note files are ever deleted as notes', () => {
  assert.equal(isNoteFileName('d/notes/a-1.md'), true)
  assert.equal(isNoteFileName('d/notes/a.TXT'), true)
  assert.equal(isNoteFileName('d/other.chd'), false)
  assert.equal(isNoteFileName('d/logo.svg'), false)
})

test('the documents a diagram refers to are compared the same way everywhere', () => {
  assert.deepEqual(
    [...referencedDocuments([node('a', { notes: './D/Notes/A.md', references: ['r\\X.pdf'] })])],
    ['d/notes/a.md', 'r/x.pdf']
  )
  assert.equal(comparablePath('.\\A\\b.MD'), 'a/b.md')
})
