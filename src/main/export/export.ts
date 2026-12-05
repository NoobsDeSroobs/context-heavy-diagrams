import { dialog, ipcMain } from 'electron'
import { readFile, stat, writeFile } from 'fs/promises'
import { containedPath } from '../containedPath'
import { log } from '../log/log'
import { dirname } from 'path'

// PNG export — same "renderer produces bytes, main
// picks a path and writes them" split as stylePalette.ts. The renderer
// hands over a data URL (from html-to-image's toPng) rather than a raw
// buffer since that's what the browser-side capture API already produces;
// stripping the data: prefix here keeps that detail out of the renderer's
// own IPC surface. SVG export (ADR 0124) and draw.io export hand over the document text.
const FILTERS = [{ name: 'PNG image', extensions: ['png'] }]
const SVG_FILTERS = [{ name: 'SVG image', extensions: ['svg'] }]
const DRAWIO_FILTERS = [{ name: 'draw.io diagram', extensions: ['drawio'] }]
const HTML_FILTERS = [{ name: 'HTML page', extensions: ['html'] }]

// A note larger than this is left out of an HTML export, not read.
const MAX_EXPORT_NOTE_BYTES = 1_000_000

export function registerExportHandlers(): void {
  ipcMain.handle('export:pngToFile', async (_event, dataUrl: string, suggestedFilename: string) => {
    const result = await dialog.showSaveDialog({
      title: 'Export as PNG',
      defaultPath: suggestedFilename,
      filters: FILTERS
    })
    if (result.canceled || !result.filePath) return false
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    await writeFile(result.filePath, Buffer.from(base64, 'base64'))
    return true
  })

  ipcMain.handle('export:svgToFile', async (_event, svg: string, suggestedFilename: string) => {
    const result = await dialog.showSaveDialog({
      title: 'Export as SVG',
      defaultPath: suggestedFilename,
      filters: SVG_FILTERS
    })
    if (result.canceled || !result.filePath) return false
    await writeFile(result.filePath, svg, 'utf-8')
    return true
  })

  ipcMain.handle('export:drawioToFile', async (_event, xml: string, suggestedFilename: string) => {
    const result = await dialog.showSaveDialog({
      title: 'Export as draw.io',
      defaultPath: suggestedFilename,
      filters: DRAWIO_FILTERS
    })
    if (result.canceled || !result.filePath) return false
    await writeFile(result.filePath, xml, 'utf-8')
    return true
  })

  ipcMain.handle('export:htmlToFile', async (_event, html: string, suggestedFilename: string) => {
    const result = await dialog.showSaveDialog({
      title: 'Export as HTML',
      defaultPath: suggestedFilename,
      filters: HTML_FILTERS
    })
    if (result.canceled || !result.filePath) return false
    await writeFile(result.filePath, html, 'utf-8')
    return true
  })

  // The notes an HTML export puts in the page. A path stored in a diagram is untrusted (ADR 0115) and
  // the page is a file that gets shared, so only a note inside the diagram's own folder is read: the
  // app's own display of a note still follows other paths, an export must not carry them away.
  ipcMain.handle(
    'export:readNotes',
    async (
      _event,
      diagramPath: string,
      relativePaths: string[]
    ): Promise<Record<string, string>> => {
      const found: Record<string, string> = {}
      for (const relative of relativePaths) {
        const full = containedPath(dirname(diagramPath), relative)
        if (!full) continue
        try {
          if ((await stat(full)).size > MAX_EXPORT_NOTE_BYTES) {
            log.warn(
              `A note was left out of the export because it is too large: ${relative}`,
              'Shorten the note, or split it into two, then export again.'
            )
            continue
          }
          found[relative] = await readFile(full, 'utf-8')
        } catch {
          // Missing or unreadable: the element has no note in the page.
          log.warn(
            `A note was left out of the export because it could not be read: ${relative}`,
            'Check that the file is still next to the diagram. Diagnostics lists the files a diagram refers to that are missing.'
          )
        }
      }
      return found
    }
  )
}
