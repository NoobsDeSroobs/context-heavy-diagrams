// Run with `npm test` (Node's built-in runner; TypeScript is type-stripped).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasAllWords, searchText, searchWords } from './iconSearch.ts'

test('a query is split into lower-case words, with - and _ read as spaces', () => {
  assert.deepEqual(searchWords('  One   TWO '), ['one', 'two'])
  assert.deepEqual(searchWords('amazon-EC2_inst'), ['amazon', 'ec2', 'inst'])
  assert.deepEqual(searchWords('   '), [])
  assert.equal(searchText('Amazon-EC2_Instance', 'Compute'), 'amazon ec2 instance compute')
})

test('every word must be part of the text, in any order, and no words match everything', () => {
  const text = searchText('AWS Architecture', 'Compute', 'Amazon-EC2_Instance')
  assert.equal(hasAllWords(text, searchWords('ec2 inst')), true)
  assert.equal(hasAllWords(text, searchWords('inst ec2 compute')), true)
  assert.equal(hasAllWords(text, searchWords('ec2 lambda')), false)
  assert.equal(hasAllWords(text, []), true)
})
