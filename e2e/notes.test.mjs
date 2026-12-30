import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { entity, launch } from './app.mjs'

const NOTE = 'Why billing exists.\n'

const diagram = () => ({
  version: 1,
  nodes: [
    entity('a', 'Billing', 0, { notes: 'test/notes/Billing-a.md' }),
    entity('b', 'Ticketing', 300)
  ],
  edges: []
})

async function rename(page, from, to) {
  const node = page.locator('.react-flow__node[data-id="a"]')
  await node.getByText(from, { exact: true }).dblclick()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type(to)
  await page.keyboard.press('Enter')
}

async function setTheme(page, theme) {
  const other = theme === 'dark' ? 'light' : 'dark'
  await page.getByRole('button', { name: /^Switch to (dark|light) mode$/ }).waitFor()
  const toTheme = page.getByRole('button', { name: `Switch to ${theme} mode` })
  if (await toTheme.isVisible()) await toTheme.click()
  await page.getByRole('button', { name: `Switch to ${other} mode` }).waitFor()
}

async function exportSvg(app, name) {
  const { page } = app
  const target = join(app.folder, name)
  await app.saveDialogAnswers(target)
  await page.getByRole('button', { name: 'File', exact: true }).click()
  await page.getByText('Export', { exact: true }).hover()
  await page.getByText('SVG…').click()
  await page.getByRole('button', { name: 'Export…' }).click()

  let svg = ''
  for (let tries = 0; tries < 100 && !svg.includes('</svg>'); tries += 1) {
    await page.waitForTimeout(100)
    svg = await readFile(target, 'utf-8').catch(() => '')
  }
  return svg
}

for (const theme of ['dark', 'light']) {
  test(`renaming an element with a note, ${theme} theme`, { timeout: 90000 }, async (t) => {
    const app = await launch(diagram(), { 'test/notes/Billing-a.md': NOTE })
    t.after(() => app.close())
    await setTheme(app.page, theme)

    // The note follows the label, also when only the capitals change.
    for (const [from, to] of [
      ['Billing', 'Invoicing'],
      ['Invoicing', 'INVOICING']
    ]) {
      await rename(app.page, from, to)
      const saved = await app.save()
      const data = saved.nodes.find((n) => n.id === 'a').data
      assert.equal(data.label, to)
      assert.equal(data.notes, `test/notes/${to}-a.md`)
      assert.deepEqual(await readdir(join(app.folder, 'test', 'notes')), [`${to}-a.md`])
      assert.equal(await readFile(join(app.folder, data.notes), 'utf-8'), NOTE)
    }

    await app.reopen()
    const node = app.page.locator('.react-flow__node[data-id="a"]')
    await node.getByText('INVOICING', { exact: true }).waitFor()
    await node.click({ button: 'right' })
    await app.page.getByRole('button', { name: 'Open note' }).click()
    await app.page.getByText(NOTE.trim()).waitFor()

    const svg = await exportSvg(app, 'out.svg')
    assert.ok(svg.includes('INVOICING') && svg.includes('Ticketing'), 'both elements are drawn')
  })
}
