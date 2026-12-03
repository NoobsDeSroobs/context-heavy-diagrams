// Makes an installed icon safe to draw inline and keeps icons from touching each other (ADR 0188).
// An icon file is third-party input, and an inline SVG shares the page: it can run a script, load a
// resource, restyle the page with a <style> rule and share ids and classes with every other icon.
// Two steps, so the slow one runs once per icon and the cheap one once per drawing:
//   cleanIcon    sanitises the markup and returns it with a mark where an id prefix goes;
//   isolateIcon  puts the prefix of one drawing of one icon at the marks (./isolate.ts).
//
// It works on parse5's tree, the HTML5 parse a browser makes of innerHTML, and needs no DOM, so the
// app and the command line clean an icon with the same code and draw the same thing. What a
// sanitiser must get right is that the markup it returns is parsed by the browser into the tree it
// checked, so the result is parsed and checked once more and refused unless it comes out unchanged.
// cleanIcon.test.mjs holds the code against DOMPurify, which it replaces.

import { parseFragment, serializeOuter, type DefaultTreeAdapterMap } from 'parse5'
import { ID_MARK } from './isolate.ts'
import { MAX_ICON_SOURCE_LENGTH } from './pack.ts'
import { SVG_ATTRIBUTES, SVG_TAGS } from './svgAllowlist.ts'

type Element = DefaultTreeAdapterMap['element']
type ParentNode = DefaultTreeAdapterMap['parentNode']
type ChildNode = DefaultTreeAdapterMap['childNode']

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

// More levels than this is no icon. A browser stops at 512; the walks below recurse.
const MAX_DEPTH = 200

// Taken out of the allowed set again: scripts and anything that can reach out or move things later.
const FORBIDDEN_TAGS = [
  'script',
  'foreignobject',
  'a',
  'animate',
  'animatemotion',
  'animatetransform',
  'set'
]

// <style> is read and removed below; <use> is how many exported icons repeat a shape, and is safe
// once its href may only name an id inside the file (removeOutsideReferences).
const ALLOWED_TAGS = new Set([...SVG_TAGS.map((tag) => tag.toLowerCase()), 'style', 'use'])
for (const tag of FORBIDDEN_TAGS) ALLOWED_TAGS.delete(tag)
const ALLOWED_ATTRIBUTES = new Set(SVG_ATTRIBUTES.map((name) => name.toLowerCase()))

// An element that is not allowed is replaced by what is in it, except these: what they hold is not
// markup to keep (DOMPurify's list).
const DROPPED_WITH_CONTENT = new Set([
  'annotation-xml',
  'audio',
  'colgroup',
  'desc',
  'foreignobject',
  'head',
  'iframe',
  'math',
  'mi',
  'mn',
  'mo',
  'ms',
  'mtext',
  'noembed',
  'noframes',
  'noscript',
  'plaintext',
  'script',
  'selectedcontent',
  'style',
  'svg',
  'template',
  'thead',
  'title',
  'video',
  'xmp'
])

// data-* and aria-* attributes are kept, as DOMPurify does.
const DATA_ATTRIBUTE = /^data-[-\w.·-￿]+$/
const ARIA_ATTRIBUTE = /^aria-[-\w]+$/
// An attribute value that closes a comment or a raw-text element: how markup is made to break out.
const VALUE_BREAKOUT =
  /((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i

// What a <style> rule or a style attribute may say. Anything else (positioning, sizing, behaviours,
// URLs to other places) is dropped, so an icon cannot cover the interface or load a thing.
const ALLOWED_PROPERTIES = new Set([
  'clip-path',
  'clip-rule',
  'color',
  'color-interpolation-filters',
  'display',
  'dominant-baseline',
  'fill',
  'fill-opacity',
  'fill-rule',
  'filter',
  'flood-color',
  'flood-opacity',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'isolation',
  'letter-spacing',
  'lighting-color',
  'marker-end',
  'marker-mid',
  'marker-start',
  'mask',
  'mix-blend-mode',
  'opacity',
  'paint-order',
  'shape-rendering',
  'stop-color',
  'stop-opacity',
  'stroke',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'stroke-width',
  'text-anchor',
  'transform',
  'transform-origin',
  'vector-effect',
  'visibility'
])

// An image inside an icon may only be a raster picture carried in the file itself.
const INLINE_IMAGE = /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=\s]*$/i
// url(#id) is a reference inside the file, the only url() an icon may use.
const FRAGMENT_REFERENCE = /url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g

// Every `url(` must be a complete reference to an id in the file: a broken or cut one counts as
// one that leaves it.
function onlyFragmentUrls(value: string): boolean {
  const calls = value.match(/url\(/gi)?.length ?? 0
  return calls === Array.from(value.matchAll(FRAGMENT_REFERENCE)).length
}

// ---- the tree -----------------------------------------------------------------------------------

const isElement = (node: ChildNode | ParentNode): node is Element => 'tagName' in node

// How an attribute is named in markup: `xlink:href`, where parse5 holds a prefix and a name.
const attributeName = (attribute: { name: string; prefix?: string }): string =>
  attribute.prefix ? `${attribute.prefix}:${attribute.name}` : attribute.name

function getAttribute(element: Element, name: string): string | null {
  return element.attrs.find((a) => attributeName(a) === name)?.value ?? null
}

function setAttribute(element: Element, name: string, value: string): void {
  const found = element.attrs.find((a) => attributeName(a) === name)
  if (found) found.value = value
  else element.attrs.push({ name, value })
}

function removeAttribute(element: Element, name: string): void {
  element.attrs = element.attrs.filter((a) => attributeName(a) !== name)
}

// The element and every element below it, in document order. Not recursive, so a deep file cannot
// overflow the stack here.
function elementsOf(root: Element): Element[] {
  const found: Element[] = []
  const pending: ChildNode[] = [root]
  while (pending.length > 0) {
    const node = pending.pop() as ChildNode
    if (!isElement(node)) continue
    found.push(node)
    for (let i = node.childNodes.length - 1; i >= 0; i -= 1) pending.push(node.childNodes[i])
  }
  return found
}

function textOf(element: Element): string {
  return element.childNodes
    .map((n) => ('value' in n && n.nodeName === '#text' ? n.value : ''))
    .join('')
}

function attach(parent: ParentNode, children: ChildNode[]): void {
  parent.childNodes = children
  for (const child of children) child.parentNode = parent
}

// ---- sanitising, as DOMPurify does it with the svg and svgFilters profiles -------------------

// Keeps what is allowed, replaces an element that is not by what is in it (unless that is dropped
// with it) and drops comments, doctypes and processing instructions. Only an element in the SVG
// namespace is allowed, so an HTML or MathML element is never kept, whatever its name.
function sanitizeChildren(parent: ParentNode, depth = 0): void {
  if (depth > MAX_DEPTH) throw new RangeError('nested too deep')
  const kept: ChildNode[] = []
  for (const child of parent.childNodes) {
    if (child.nodeName === '#text') {
      kept.push(child)
    } else if (isElement(child)) {
      const tag = child.tagName.toLowerCase()
      if (child.namespaceURI === SVG_NAMESPACE && ALLOWED_TAGS.has(tag)) {
        child.attrs = child.attrs.filter((attribute) => {
          const name = attributeName(attribute).toLowerCase()
          return (
            (ALLOWED_ATTRIBUTES.has(name) ||
              DATA_ATTRIBUTE.test(name) ||
              ARIA_ATTRIBUTE.test(name)) &&
            !VALUE_BREAKOUT.test(attribute.value)
          )
        })
        sanitizeChildren(child, depth + 1)
        kept.push(child)
      } else if (!DROPPED_WITH_CONTENT.has(tag)) {
        sanitizeChildren(child, depth + 1)
        kept.push(...child.childNodes)
      }
    }
  }
  attach(parent, kept)
}

// ---- the selectors a <style> in an icon may use ---------------------------------------------------

// Tag, class and id, `*`, lists with a comma, and the descendant and child combinators: what
// design tools write. A selector with a state, an attribute or a sibling is not supported, and its
// rule is left out.
interface Compound {
  tag: string | null
  ids: string[]
  classes: string[]
  combinator: ' ' | '>'
}

function parseSelector(text: string): Compound[] | null {
  const parts: Compound[] = []
  let rest = text.trim()
  let combinator: ' ' | '>' = ' '
  while (rest) {
    const match = /^((?:\*|[A-Za-z][\w-]*)?(?:[.#][\w-]+)*)/.exec(rest)
    if (!match || match[1] === '') return null
    const compound: Compound = { tag: null, ids: [], classes: [], combinator }
    for (const piece of match[1].match(/[*]|[A-Za-z][\w-]*|[.#][\w-]+/g) ?? []) {
      if (piece[0] === '.') compound.classes.push(piece.slice(1))
      else if (piece[0] === '#') compound.ids.push(piece.slice(1))
      else if (piece !== '*') compound.tag = piece.toLowerCase()
    }
    parts.push(compound)
    rest = rest.slice(match[1].length)
    const separator = /^(\s*>\s*|\s+)/.exec(rest)
    if (separator) {
      combinator = separator[1].includes('>') ? '>' : ' '
      rest = rest.slice(separator[1].length)
    } else if (rest) {
      return null
    }
  }
  return parts.length > 0 ? parts : null
}

function matchesCompound(element: Element, compound: Compound): boolean {
  if (compound.tag && element.tagName.toLowerCase() !== compound.tag) return false
  const classes = (getAttribute(element, 'class') ?? '').split(/\s+/)
  if (!compound.classes.every((name) => classes.includes(name))) return false
  return compound.ids.every((id) => getAttribute(element, 'id') === id)
}

// Does `element` match parts[0..index], where parts[index] is its own compound? Ancestors are only
// looked at as far up as the icon's root.
function matchesFrom(element: Element, parts: Compound[], index: number, root: Element): boolean {
  if (!matchesCompound(element, parts[index])) return false
  if (index === 0) return true
  let up: ParentNode | null = element.parentNode
  while (up && isElement(up)) {
    if (matchesFrom(up, parts, index - 1, root)) return true
    if (parts[index].combinator === '>' || up === root) return false
    up = up.parentNode
  }
  return false
}

function matching(all: Element[], root: Element, selectorList: string): Element[] {
  const found = new Set<Element>()
  for (const text of selectorList.split(',')) {
    const parts = parseSelector(text)
    if (!parts) continue
    for (const element of all) {
      if (matchesFrom(element, parts, parts.length - 1, root)) found.add(element)
    }
  }
  return [...found]
}

// ---- the steps of the clean ---------------------------------------------------------------------------

function parseDeclarations(text: string | null): Map<string, string> {
  const found = new Map<string, string>()
  for (const part of (text ?? '').split(';')) {
    const colon = part.indexOf(':')
    if (colon < 0) continue
    const property = part.slice(0, colon).trim().toLowerCase()
    const value = part
      .slice(colon + 1)
      .replace(/!important/gi, '')
      .trim()
    if (!ALLOWED_PROPERTIES.has(property) || !value) continue
    if (/[\\<>@]|expression|javascript|binding|behaviou?r/i.test(value)) continue
    if (!onlyFragmentUrls(value)) continue
    found.set(property, value)
  }
  return found
}

// The plain rules of a stylesheet, in order. At-rules (@import, @media, @font-face, @keyframes) are
// skipped whole, with what is inside them.
function parseRules(css: string): { selector: string; body: string }[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: { selector: string; body: string }[] = []
  let depth = 0
  let start = 0
  let prelude = ''
  let bodyStart = 0
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (char === '{') {
      if (depth === 0) {
        prelude = text.slice(start, i).trim()
        bodyStart = i + 1
      }
      depth += 1
    } else if (char === '}' && depth > 0) {
      depth -= 1
      if (depth === 0) {
        if (!prelude.startsWith('@'))
          rules.push({ selector: prelude, body: text.slice(bodyStart, i) })
        start = i + 1
      }
    } else if (char === ';' && depth === 0) {
      start = i + 1
    }
  }
  return rules
}

// A <style> element would restyle the whole page, and a class would be shared with other icons, so
// both go: what the rules say is written into each element's own style attribute, which the
// allowed properties limit, and the classes are dropped.
function inlineStyles(root: Element): void {
  const all = elementsOf(root)
  const styles = all.filter((element) => element.tagName === 'style')
  const fromRules = new Map<Element, Map<string, string>>()
  for (const style of styles) {
    for (const rule of parseRules(textOf(style))) {
      const declarations = parseDeclarations(rule.body)
      if (declarations.size === 0) continue
      for (const element of matching(all, root, rule.selector)) {
        const merged = fromRules.get(element) ?? new Map<string, string>()
        for (const [property, value] of declarations) merged.set(property, value)
        fromRules.set(element, merged)
      }
    }
  }
  for (const element of all) {
    const merged = new Map([
      ...(fromRules.get(element) ?? []),
      ...parseDeclarations(getAttribute(element, 'style'))
    ])
    if (merged.size > 0) {
      setAttribute(element, 'style', [...merged].map(([k, v]) => `${k}:${v}`).join(';'))
    } else {
      removeAttribute(element, 'style')
    }
    removeAttribute(element, 'class')
  }
  for (const style of styles) {
    const parent = style.parentNode
    if (parent)
      attach(
        parent,
        parent.childNodes.filter((child) => child !== style)
      )
  }
}

// Nothing may point outside the file, and nothing may be drawn outside the icon's own box.
function removeOutsideReferences(root: Element): void {
  for (const element of elementsOf(root)) {
    const tag = element.tagName.toLowerCase()
    for (const attribute of [...element.attrs]) {
      const name = attributeName(attribute).toLowerCase()
      const value = attribute.value
      let keep = true
      if (name.startsWith('on') || name === 'overflow') keep = false
      else if (name === 'href' || name === 'xlink:href') {
        const target = value.trim()
        keep =
          target.startsWith('#') ||
          ((tag === 'image' || tag === 'feimage') && INLINE_IMAGE.test(target))
      } else if (/url\(|javascript:/i.test(value)) {
        keep = onlyFragmentUrls(value) && !/javascript:/i.test(value)
      }
      if (!keep) removeAttribute(element, attributeName(attribute))
    }
  }
}

// Gives every id a form that is safe in a selector and unique within the file, and rewrites what
// refers to it: href, url(#id) in an attribute or a style, and the aria id lists. The mark goes in
// front of each, to be replaced by a prefix at the time of drawing.
function markIds(root: Element): void {
  const all = elementsOf(root)
  const renamed = new Map<string, string>()
  const taken = new Set<string>()
  for (const element of all) {
    const original = getAttribute(element, 'id')
    if (original === null) continue
    if (renamed.has(original)) {
      // A second element with an id a first one has: browsers use the first, so it keeps the name.
      removeAttribute(element, 'id')
      continue
    }
    let safe = original.replace(/[^A-Za-z0-9_-]/g, '_') || 'id'
    while (taken.has(safe)) safe += '_'
    taken.add(safe)
    renamed.set(original, safe)
    setAttribute(element, 'id', ID_MARK + safe)
  }
  const rewriteUrls = (value: string): string =>
    value.replace(FRAGMENT_REFERENCE, (whole, _quote: string, id: string) => {
      const safe = renamed.get(id)
      return safe === undefined ? whole : `url(#${ID_MARK}${safe})`
    })
  for (const element of all) {
    for (const attribute of element.attrs) {
      const name = attributeName(attribute).toLowerCase()
      if (name === 'id') continue
      if (name === 'href' || name === 'xlink:href') {
        const safe = renamed.get(attribute.value.trim().slice(1))
        if (safe !== undefined) attribute.value = `#${ID_MARK}${safe}`
      } else if (name === 'aria-labelledby' || name === 'aria-describedby') {
        attribute.value = attribute.value
          .split(/\s+/)
          .map((id) => (renamed.has(id) ? ID_MARK + renamed.get(id) : id))
          .join(' ')
      } else if (attribute.value.includes('url(')) {
        attribute.value = rewriteUrls(attribute.value)
      }
    }
  }
}

// The first <svg> below a node, in document order.
function firstSvg(parent: ParentNode): Element | undefined {
  const pending: ChildNode[] = [...parent.childNodes].reverse()
  while (pending.length > 0) {
    const node = pending.pop() as ChildNode
    if (!isElement(node)) continue
    if (node.tagName === 'svg') return node
    for (let i = node.childNodes.length - 1; i >= 0; i -= 1) pending.push(node.childNodes[i])
  }
  return undefined
}

// The markup is drawn by parsing it again, and a parse of markup is not always the tree it was
// written from. It is trusted only when a second parse gives exactly the one <svg> that was written,
// which the same sanitising leaves as it is.
function survivesParsingAgain(markup: string): boolean {
  const again = parseFragment(markup)
  if (again.childNodes.length !== 1) return false
  sanitizeChildren(again)
  const root = firstSvg(again)
  if (!root || again.childNodes.length !== 1 || again.childNodes[0] !== root) return false
  removeOutsideReferences(root)
  return serializeOuter(root) === markup
}

// The markup of an icon that is safe to draw inline, with the id prefix still to be set (see
// isolateIcon), or null when the file holds no drawable SVG. Colours are left as the author wrote
// them: an icon in currentColor takes the text colour, one with fixed colours keeps them. Anything
// that goes wrong while cleaning, a file too deeply nested included, gives null and never markup.
export function cleanIcon(source: string): string | null {
  if (source.length > MAX_ICON_SOURCE_LENGTH) return null
  try {
    const fragment = parseFragment(source)
    sanitizeChildren(fragment)
    const root = firstSvg(fragment)
    if (!root) return null
    inlineStyles(root)
    removeOutsideReferences(root)
    markIds(root)
    const markup = serializeOuter(root)
    return survivesParsingAgain(markup) ? markup : null
  } catch {
    return null
  }
}
