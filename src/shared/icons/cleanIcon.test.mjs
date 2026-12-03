import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import createDOMPurify from 'dompurify'
import { JSDOM } from 'jsdom'
import { cleanIcon } from './cleanIcon.ts'
import { iconIdPrefix, isolateIcon } from './isolate.ts'
import { MAX_ICON_SOURCE_LENGTH } from './pack.ts'
import { SVG_ATTRIBUTES, SVG_TAGS } from './svgAllowlist.ts'

const window = new JSDOM('').window
const purify = createDOMPurify(window)

const svg = (inner, attrs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24" ${attrs}>${inner}</svg>`

// What a browser would make of the markup that is drawn, to look at what ends up in the page.
function drawn(markup) {
  const host = window.document.createElement('div')
  host.innerHTML = markup
  return host.firstElementChild
}

function clean(source) {
  const out = cleanIcon(source)
  assert.notEqual(out, null)
  return out
}

describe('cleanIcon: what is removed', () => {
  it('removes scripts, event attributes and javascript links', () => {
    const out = clean(
      svg(
        '<script>alert(1)</script><path d="M0 0h1" onclick="alert(2)"/><circle r="2" onload="alert(3)"/>',
        'onload="alert(4)"'
      )
    )
    assert.doesNotMatch(out, /script|alert|onclick|onload/i)
    assert.match(out, /<path/)
  })

  it('removes foreignObject and anything HTML inside it', () => {
    const out = clean(
      svg(
        '<foreignObject width="10" height="10"><div onmouseover="x()">hi</div></foreignObject><path d="M0 0"/>'
      )
    )
    assert.doesNotMatch(out, /foreignObject|<div|hi/)
  })

  it('removes animation, which can set an href or an event later', () => {
    const out = clean(
      svg(
        '<path d="M0 0"><animate attributeName="href" to="javascript:alert(1)"/><set attributeName="onclick" to="x()"/></path><animateTransform attributeName="transform"/>'
      )
    )
    assert.doesNotMatch(out, /animate|<set/i)
  })

  it('removes links and any reference that leaves the file', () => {
    const out = clean(
      svg(
        '<a href="https://example.com"><path d="M0 0"/></a>' +
          '<use href="https://example.com/x.svg#a"/><use xlink:href="other.svg#a"/>' +
          '<image href="https://example.com/p.png" width="4" height="4"/>'
      )
    )
    assert.doesNotMatch(out, /example\.com|other\.svg|<a[ >]/)
  })

  it('keeps a raster picture carried in the file and refuses one that is not', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo='
    const out = clean(
      svg(
        `<image href="${png}" width="4" height="4"/><image href="data:image/svg+xml;base64,PHN2Zz4=" width="4" height="4"/>`
      )
    )
    assert.ok(out.includes(png))
    assert.ok(!out.includes('svg+xml'))
  })

  it('removes a url() that points outside the file, in an attribute or in a style', () => {
    const out = clean(
      svg(
        '<path d="M0 0" fill="url(https://example.com/a.svg#g)" style="stroke:url(http://example.com/x);fill:red"/>' +
          '<rect width="2" height="2" style="fill:url(data:image/svg+xml;base64,AAAA)"/>' +
          '<rect width="3" height="3" fill="url(data:image/svg+xml;base64,AAAA)" stroke="url(#ok"/>'
      )
    )
    assert.doesNotMatch(out, /example\.com|data:image|url\(#ok/)
    assert.ok(out.includes('fill:red'))
  })

  it('drops style properties that could move or cover other things', () => {
    const out = clean(
      svg(
        '<path d="M0 0" style="position:fixed;top:0;left:0;width:100vw;z-index:9;fill:blue;behavior:url(x.htc)"/>'
      )
    )
    assert.ok(out.includes('fill:blue'))
    assert.doesNotMatch(out, /position|z-index|width:100vw|behavior/)
  })

  it('removes overflow, so nothing is drawn outside the icon', () => {
    const out = clean(svg('<path d="M0 0"/>', 'overflow="visible" style="overflow:visible"'))
    assert.doesNotMatch(out, /overflow/)
  })

  it('returns null for a file that holds no SVG, and for one that is too large', () => {
    assert.equal(cleanIcon('<div>not an icon</div>'), null)
    assert.equal(cleanIcon(''), null)
    assert.equal(cleanIcon(svg('<path d="M0 0"/>' + ' '.repeat(MAX_ICON_SOURCE_LENGTH))), null)
  })

  it('returns null, not markup, for a file nested deeper than any icon', () => {
    assert.equal(cleanIcon(svg('<g>'.repeat(5000) + '</g>'.repeat(5000))), null)
  })

  it('finds the icon inside what is wrapped around it, as a browser would draw it', () => {
    const out = clean(`<div><p>text</p>${svg('<path d="M0 0"/>')}</div>`)
    assert.match(out, /^<svg /)
    assert.doesNotMatch(out, /text|<div|<p>/)
  })
})

// Markup that works on a browser by being parsed twice: what the first parse reads as text the second
// reads as an element. Whatever the cleaner returns, the tree the browser makes of it must be the
// one that was checked.
const attacks = {
  style: '<svg><style><img src=x onerror=alert(1)></style><path d="M0 0"/></svg>',
  styleInAttribute: '<svg><p><style><a id="</style><img src=1 onerror=alert(1)>"></style></svg>',
  title: '<svg><title><img src=x onerror=alert(1)></title><path d="M0 0"/></svg>',
  desc: '<svg><desc><img src=x onerror=alert(1)></desc><path d="M0 0"/></svg>',
  noscript: '<svg><noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript></svg>',
  math: '<svg><math><mi><img src=x onerror=alert(1)></mi></math><path d="M0 0"/></svg>',
  comment: '<svg><!--><img src=x onerror=alert(1)>--><path d="M0 0"/></svg>',
  cdata: '<svg><![CDATA[<img src=x onerror=alert(1)>]]><path d="M0 0"/></svg>',
  foreign: '<svg><foreignObject><img src=x onerror=alert(1)></foreignObject><path d="M0 0"/></svg>',
  template: '<svg><template><img src=x onerror=alert(1)></template><path d="M0 0"/></svg>',
  xmp: '<svg><xmp><img src=x onerror=alert(1)></xmp><path d="M0 0"/></svg>',
  textarea: '<svg><textarea><img src=x onerror=alert(1)></textarea><path d="M0 0"/></svg>',
  breakout: '<svg><path d="M0 0" aria-label="--!><img src=x onerror=alert(1)>"/></svg>',
  brokenQuote: '<svg><path d="M0 0" id=\'"><img src=x onerror=alert(1)>\'/></svg>',
  entity:
    '<svg><path d="M0 0" fill="jav&#x61;script:alert(1)" href="jav&#x09;ascript:alert(1)"/></svg>',
  upperCase: '<SVG><PATH D="M0 0" ONCLICK="alert(1)"/><SCRIPT>alert(1)</SCRIPT></SVG>',
  nested: '<svg><svg><script>alert(1)</script><path d="M0 0" onload="alert(1)"/></svg></svg>'
}

describe('cleanIcon: markup that changes in the second parse', () => {
  for (const [name, source] of Object.entries(attacks)) {
    it(`is safe: ${name}`, () => {
      const out = cleanIcon(source)
      if (out === null) return
      assertSafe(out)
    })
  }
})

describe('cleanIcon: styles', () => {
  it('turns a <style> element into style attributes and takes the element away', () => {
    const out = clean(
      svg(
        '<defs><style>.cls-1{fill:#f90}.cls-2{stroke:#232f3e;stroke-width:2}</style></defs>' +
          '<path class="cls-1" d="M0 0"/><path class="cls-2" d="M1 1"/>'
      )
    )
    assert.doesNotMatch(out, /<style|class=/)
    const [first, second] = Array.from(drawn(out).querySelectorAll('path'))
    assert.equal(first.getAttribute('style'), 'fill:#f90')
    assert.equal(second.getAttribute('style'), 'stroke:#232f3e;stroke-width:2')
  })

  it('does not let a rule reach the page or other icons', () => {
    const out = clean(
      svg(
        '<style>body{display:none}div,button{fill:red}.x{fill:green}</style><path class="x" d="M0 0"/>'
      )
    )
    assert.doesNotMatch(out, /body|<style|display/)
    assert.equal(drawn(out).querySelector('path').getAttribute('style'), 'fill:green')
  })

  it('skips at-rules whole: @import, @media, @font-face, @keyframes', () => {
    const out = clean(
      svg(
        '<style>@import url(https://example.com/a.css);@media print{.x{fill:red}}@font-face{font-family:f;src:url(https://example.com/f.woff)}.x{fill:green}@keyframes k{from{fill:red}to{fill:blue}}</style><path class="x" d="M0 0"/>'
      )
    )
    assert.doesNotMatch(out, /example\.com|keyframes|red|blue/)
    assert.equal(drawn(out).querySelector('path').getAttribute('style'), 'fill:green')
  })

  it('lets the element own style win over a rule, and a rule win over an attribute', () => {
    const out = clean(
      svg(
        '<style>.x{fill:red;stroke:red}</style><path class="x" fill="black" style="stroke:blue" d="M0 0"/>'
      )
    )
    assert.equal(drawn(out).querySelector('path').getAttribute('style'), 'fill:red;stroke:blue')
  })

  it('ignores a selector that is not valid, and one with a state', () => {
    const out = clean(
      svg('<style>.x:hover{fill:red}[[{fill:red}.y{fill:green}</style><path class="y" d="M0 0"/>')
    )
    assert.equal(drawn(out).querySelector('path').getAttribute('style'), 'fill:green')
  })

  it('matches by tag, id, list, descendant and child', () => {
    const out = clean(
      svg(
        '<style>path{stroke:red}#a{fill:blue}.p,.q{opacity:.5}g path{stroke-width:2}g>rect{fill:green}</style>' +
          '<g><path id="a" d="M0 0"/><rect class="q" width="1" height="1"/></g><g class="p"><g><rect width="2" height="2"/></g></g>'
      )
    )
    const el = drawn(out)
    assert.equal(
      el.querySelector('path').getAttribute('style'),
      'stroke:red;fill:blue;stroke-width:2'
    )
    const [rect, nested] = Array.from(el.querySelectorAll('rect'))
    assert.equal(rect.getAttribute('style'), 'opacity:.5;fill:green')
    assert.equal(nested.getAttribute('style'), 'fill:green')
  })
})

describe('cleanIcon: colour', () => {
  it('leaves currentColor and fixed colours as the author wrote them', () => {
    const tabler = clean(svg('<path d="M0 0" stroke="currentColor" fill="none"/>'))
    assert.ok(tabler.includes('stroke="currentColor"'))
    const vendor = clean(svg('<path d="M0 0" fill="#ff9900"/>'))
    assert.ok(vendor.includes('fill="#ff9900"'))
  })

  it('keeps gradients, clip paths, masks and strokes, which vendor icons use', () => {
    const out = clean(
      svg(
        '<defs><linearGradient id="a" x1="0" x2="1"><stop offset="0" stop-color="#f90"/><stop offset="1" stop-color="#c60"/></linearGradient>' +
          '<clipPath id="c"><rect width="10" height="10"/></clipPath><mask id="m"><rect width="5" height="5" fill="#fff"/></mask></defs>' +
          '<path d="M0 0h9v9z" fill="url(#a)" clip-path="url(#c)" mask="url(#m)" stroke="#000" stroke-linecap="round"/>'
      )
    )
    assert.match(out, /<linearGradient/)
    assert.match(out, /<clipPath/)
    assert.match(out, /<mask/)
    assert.ok(out.includes('stroke-linecap="round"'))
  })
})

describe('isolateIcon', () => {
  const vendor = clean(
    svg(
      '<defs><linearGradient id="a"><stop offset="0" stop-color="#f90"/></linearGradient>' +
        '<clipPath id="clip"><rect width="9" height="9"/></clipPath></defs>' +
        '<g clip-path="url(#clip)"><path d="M0 0" fill="url(#a)"/></g>' +
        '<use href="#a"/><use xlink:href="#clip"/>'
    )
  )

  const idsOf = (markup) => Array.from(drawn(markup).querySelectorAll('[id]')).map((e) => e.id)

  it('gives two icons with the same ids different ones', () => {
    const one = idsOf(isolateIcon(vendor, 'AWS/Compute/EC2.svg', 1))
    const two = idsOf(isolateIcon(vendor, 'AWS/Compute/S3.svg', 2))
    assert.equal(one.length, 2)
    assert.deepEqual(
      two.filter((id) => one.includes(id)),
      []
    )
  })

  it('gives the same icon drawn twice different ids', () => {
    const first = idsOf(isolateIcon(vendor, 'AWS/Compute/EC2.svg', 1))
    const second = idsOf(isolateIcon(vendor, 'AWS/Compute/EC2.svg', 2))
    assert.deepEqual(
      second.filter((id) => first.includes(id)),
      []
    )
  })

  it('tells places apart that read alike once the unusable characters are replaced', () => {
    assert.notEqual(iconIdPrefix('P/S/EC2.svg', 1), iconIdPrefix('P/S/ec2.svg', 1))
    assert.notEqual(iconIdPrefix('P/S/a b.svg', 1), iconIdPrefix('P/S/a_b.svg', 1))
  })

  it('moves every reference with its id', () => {
    const el = drawn(isolateIcon(vendor, 'AWS/Compute/EC2.svg', 7))
    const gradient = el.querySelector('linearGradient')
    const clip = el.querySelector('clipPath')
    assert.equal(el.querySelector('path').getAttribute('fill'), `url(#${gradient.id})`)
    assert.equal(el.querySelector('g').getAttribute('clip-path'), `url(#${clip.id})`)
    const uses = Array.from(el.querySelectorAll('use'))
    assert.equal(uses[0].getAttribute('href'), `#${gradient.id}`)
    assert.equal(uses[1].getAttribute('xlink:href'), `#${clip.id}`)
  })

  it('moves a reference made in a <style> rule', () => {
    const out = isolateIcon(
      clean(
        svg(
          '<defs><linearGradient id="g"><stop offset="0" stop-color="#f90"/></linearGradient></defs><style>.x{fill:url(#g)}</style><path class="x" d="M0 0"/>'
        )
      ),
      'P/S/i.svg',
      1
    )
    const el = drawn(out)
    assert.equal(
      el.querySelector('path').getAttribute('style'),
      `fill:url(#${el.querySelector('linearGradient').id})`
    )
  })

  it('makes ids that are safe, and keeps one for the first of two that share a name', () => {
    const out = clean(
      svg('<path id="a b" d="M0 0"/><path id="a b" d="M1 1"/><path id="a_b" d="M2 2"/>')
    )
    const ids = idsOf(isolateIcon(out, 'P/S/i.svg', 1))
    assert.equal(ids.length, 2)
    assert.equal(new Set(ids).size, 2)
    for (const id of ids) assert.match(id, /^[A-Za-z0-9_-]+$/)
  })

  it('leaves no mark behind, and a reference to nothing stays as it was', () => {
    const out = isolateIcon(clean(svg('<path d="M0 0" fill="url(#nothing)"/>')), 'P/S/i.svg', 1)
    assert.ok(!out.includes('\u0001'))
    assert.ok(out.includes('url(#nothing)'))
  })
})

describe('cleanIcon: real icons', () => {
  const dir = join(process.cwd(), 'node_modules/@tabler/icons/icons/outline')
  const names = readdirSync(dir).filter((f) => f.endsWith('.svg'))

  it('keeps Tabler icons as they are drawn: the same shapes, still in currentColor', () => {
    assert.ok(names.length > 1000)
    // Every 25th of the set keeps the run short; they are all made the same way.
    for (const name of names.filter((_, i) => i % 25 === 0)) {
      const source = readFileSync(join(dir, name), 'utf-8')
      const out = clean(source)
      const shapes = (s) =>
        (s.match(/<(path|circle|rect|line|polyline|polygon|ellipse)/g) ?? []).length
      assert.equal(shapes(out), shapes(source), name)
      assert.ok(out.includes('currentColor'), name)
    }
  })

  it('cleans an exported vendor icon: classes, a gradient and a clip path made by a design tool', () => {
    const source = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<!-- Generator: Adobe Illustrator -->
<svg version="1.1" id="Layer_1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px" viewBox="0 0 80 80" style="enable-background:new 0 0 80 80;" xml:space="preserve">
<style type="text/css">
	.st0{fill:url(#SVGID_1_);}
	.st1{fill:#FFFFFF;}
</style>
<linearGradient id="SVGID_1_" gradientUnits="userSpaceOnUse" x1="0" y1="80" x2="80" y2="0">
	<stop offset="0" style="stop-color:#C8511B"/>
	<stop offset="1" style="stop-color:#FF9900"/>
</linearGradient>
<rect class="st0" width="80" height="80"/>
<defs><path id="SVGID_2_" d="M10 10h60v60H10z"/></defs>
<clipPath id="SVGID_3_"><use xlink:href="#SVGID_2_" style="overflow:visible;"/></clipPath>
<path class="st1" d="M20 20h40v40H20z" style="clip-path:url(#SVGID_3_);"/>
</svg>`
    const out = isolateIcon(clean(source), 'AWS/Compute/EC2.svg', 1)
    const el = drawn(out)
    assert.doesNotMatch(out, /<style|class=|DOCTYPE|Illustrator|enable-background|overflow/)
    const gradient = el.querySelector('linearGradient')
    assert.equal(el.querySelector('rect').getAttribute('style'), `fill:url(#${gradient.id})`)
    const clip = el.querySelector('clipPath')
    assert.equal(
      el.querySelector('path:not(defs path)').getAttribute('style'),
      `fill:#FFFFFF;clip-path:url(#${clip.id})`
    )
    assert.equal(
      clip.querySelector('use').getAttribute('xlink:href'),
      `#${el.querySelector('defs path').id}`
    )
  })
})

// ---- against DOMPurify, which this cleaner replaces --------------------------------------------------
// DOMPurify, on jsdom, is the reference for what a sanitiser lets through. These tests do not ask for
// the same output: the cleaner also writes styles into attributes and renames ids. They ask that it
// never lets through an element or an attribute DOMPurify removes, and that what it may keep is a
// name DOMPurify keeps too.

function sanitizedByDompurify(source) {
  return purify.sanitize(source, {
    USE_PROFILES: { svg: true, svgFilters: true },
    ADD_TAGS: ['style', 'use'],
    FORBID_TAGS: [
      'script',
      'foreignObject',
      'a',
      'animate',
      'animateMotion',
      'animateTransform',
      'set'
    ],
    RETURN_DOM: true
  })
}

// The element and attribute names in a piece of markup or a DOM node, with each element's namespace.
function namesIn(root) {
  const tags = new Set()
  const attributes = new Set()
  for (const element of [root, ...root.querySelectorAll('*')]) {
    if (element === root && element.tagName === 'BODY') continue
    tags.add(`${element.namespaceURI}|${element.tagName.toLowerCase()}`)
    for (const attribute of element.attributes) attributes.add(attribute.name.toLowerCase())
  }
  return { tags, attributes }
}

const SVG_NS = 'http://www.w3.org/2000/svg'
const ALLOWED_TAG_NAMES = new Set([...SVG_TAGS.map((tag) => tag.toLowerCase()), 'style', 'use'])
const URL_ATTRIBUTES = ['href', 'xlink:href']

// What no cleaned icon may hold, whatever DOMPurify does: judged on how a browser reads the markup.
function assertSafe(markup) {
  const host = window.document.createElement('div')
  host.innerHTML = markup
  assert.equal(host.children.length, 1, 'one element')
  for (const element of [host.firstElementChild, ...host.firstElementChild.querySelectorAll('*')]) {
    assert.equal(element.namespaceURI, SVG_NS, `${element.tagName} is not an SVG element`)
    const tag = element.tagName.toLowerCase()
    assert.ok(ALLOWED_TAG_NAMES.has(tag), `${tag} is not allowed`)
    assert.ok(!['script', 'foreignobject', 'a', 'animate', 'set'].includes(tag), tag)
    for (const attribute of element.attributes) {
      const name = attribute.name.toLowerCase()
      assert.ok(!name.startsWith('on'), `${name} is an event attribute`)
      assert.ok(!/javascript:/i.test(attribute.value), `${name} holds a script`)
      if (URL_ATTRIBUTES.includes(name)) {
        assert.ok(
          attribute.value.startsWith('#') ||
            /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(attribute.value),
          `${name}="${attribute.value}" leaves the file`
        )
      }
      for (const call of attribute.value.matchAll(/url\(\s*['"]?([^)'"]*)/gi)) {
        assert.ok(call[1].startsWith('#'), `${name} has a url() that leaves the file`)
      }
    }
  }
}

describe('cleanIcon against DOMPurify', () => {
  it('every element and attribute it may keep is one DOMPurify keeps', () => {
    const forbidden = [
      'script',
      'foreignobject',
      'a',
      'animate',
      'animatemotion',
      'animatetransform',
      'set'
    ]
    for (const tag of SVG_TAGS.filter((t) => !forbidden.includes(t.toLowerCase()) && t !== 'svg')) {
      const kept = namesIn(sanitizedByDompurify(svg(`<${tag}/>`))).tags
      assert.ok(kept.has(`${SVG_NS}|${tag.toLowerCase()}`), `DOMPurify drops <${tag}>`)
    }
    // A value each attribute may hold in what is kept, so that only the name decides.
    const ours = new Set(SVG_ATTRIBUTES)
    for (const name of ours) {
      const value = name === 'href' || name === 'xlink:href' ? '#a' : 'x'
      const kept = namesIn(sanitizedByDompurify(svg(`<path ${name}="${value}"/>`))).attributes
      assert.ok(kept.has(name), `DOMPurify drops ${name}`)
    }
  })

  it('keeps on each hostile file only names DOMPurify keeps', () => {
    for (const [name, source] of Object.entries({ ...hostileFiles(), ...attacks })) {
      const out = cleanIcon(source)
      if (out === null) continue
      const reference = namesIn(sanitizedByDompurify(source))
      const mine = namesIn(drawn(out))
      for (const tag of mine.tags) assert.ok(reference.tags.has(tag), `${tag} in ${name}`)
      for (const attribute of mine.attributes) {
        assert.ok(reference.attributes.has(attribute), `${attribute} in ${name}`)
      }
    }
  })

  // DOMPurify also removes an element whose content looks like markup to a second parse, a few cases
  // this cleaner turns into text instead; the checks that count for these are assertSafe, which holds
  // for every file, and that no name is kept that DOMPurify never keeps in the whole run.
  it('is safe on a thousand made up files, and keeps no name DOMPurify never keeps', () => {
    const keptByMe = { tags: new Set(), attributes: new Set() }
    const keptByThem = { tags: new Set(), attributes: new Set() }
    let cleaned = 0
    for (const source of randomFiles(1000)) {
      const out = cleanIcon(source)
      const reference = namesIn(sanitizedByDompurify(source))
      for (const tag of reference.tags) keptByThem.tags.add(tag)
      for (const attribute of reference.attributes) keptByThem.attributes.add(attribute)
      if (out === null) continue
      assertSafe(out)
      const mine = namesIn(drawn(out))
      for (const tag of mine.tags) keptByMe.tags.add(tag)
      for (const attribute of mine.attributes) keptByMe.attributes.add(attribute)
      cleaned += 1
    }
    assert.ok(cleaned > 200, `only ${cleaned} files cleaned`)
    assert.deepEqual(
      [...keptByMe.tags].filter((tag) => !keptByThem.tags.has(tag)),
      []
    )
    assert.deepEqual(
      [...keptByMe.attributes].filter((a) => !keptByThem.attributes.has(a)),
      []
    )
  })
})

function hostileFiles() {
  return {
    script: svg('<script>alert(1)</script><path d="M0 0" onclick="alert(2)"/>'),
    style: '<svg><style><img src=x onerror=alert(1)></style><path d="M0 0"/></svg>',
    foreign: svg('<foreignObject><div onmouseover="x()">hi</div></foreignObject>'),
    links: svg('<a href="javascript:alert(1)"><path d="M0 0"/></a><use href="http://x/y.svg#a"/>'),
    animate: svg('<path d="M0 0"><animate attributeName="href" to="javascript:alert(1)"/></path>'),
    math: '<svg><math><mi><img src=x onerror=alert(1)></mi></math></svg>',
    upperCase: '<SVG><PATH D="M0 0" ONCLICK="alert(1)"/></SVG>',
    uppercaseEnd: svg('<path d="M0 0" xlink:HREF="javascript:1" HREF="javascript:1"/>'),
    mixed: svg(
      '<g><image href="data:text/html,<script>1</script>"/><path style="fill:url(http://a/b)"/></g>'
    )
  }
}

// Made up from a fixed seed, so a failure is the same every time: nested elements with names, attributes
// and values chosen from lists of what goes wrong.
function randomFiles(count) {
  let seed = 12345
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  const pick = (list) => list[Math.floor(random() * list.length)]
  const tags = [
    'svg',
    'g',
    'path',
    'rect',
    'circle',
    'a',
    'script',
    'style',
    'foreignObject',
    'div',
    'img',
    'title',
    'desc',
    'use',
    'image',
    'text',
    'tspan',
    'defs',
    'linearGradient',
    'stop',
    'clipPath',
    'mask',
    'filter',
    'feGaussianBlur',
    'feImage',
    'animate',
    'set',
    'animateTransform',
    'math',
    'mi',
    'noscript',
    'textarea',
    'iframe',
    'table',
    'form',
    'select',
    'option',
    'p',
    'b',
    'template',
    'symbol',
    'marker',
    'pattern',
    'switch',
    'metadata',
    'xmp',
    'plaintext',
    'noembed',
    'svg:svg',
    'SVG',
    'sVg',
    'pAtH'
  ]
  const attributes = [
    'onclick',
    'onload',
    'onerror',
    'href',
    'xlink:href',
    'style',
    'class',
    'id',
    'fill',
    'd',
    'transform',
    'data-x',
    'aria-label',
    'src',
    'srcset',
    'formaction',
    'name',
    'is',
    'xmlns',
    'xmlns:xlink',
    'xml:space',
    'clip-path',
    'mask',
    'filter',
    'stroke',
    'viewBox',
    'width',
    'overflow',
    'requiredFeatures',
    'to',
    'values',
    'attributeName',
    'ONCLICK',
    'oNload',
    'xlink:HREF'
  ]
  const values = [
    'javascript:alert(1)',
    '#a',
    'url(#a)',
    'url(http://x/y)',
    'x',
    '<img src=x onerror=alert(1)>',
    '</style>',
    'red',
    'fill:red;position:fixed',
    '.x{fill:red}',
    'data:text/html,<script>1</script>',
    'data:image/png;base64,AAAA',
    '',
    '1 2 3',
    'a b',
    '"><script>1</script>',
    "'",
    '&lt;',
    '&#106;avascript:1',
    'jav&#x09;ascript:alert(1)',
    'https://example.com/a.svg#b',
    'url("#a")',
    'url(#a',
    '#a b'
  ]
  const texts = [
    '',
    'hi',
    '<',
    '>',
    '&amp;',
    '.x{fill:red}',
    '.a .b>.c,#i{stroke:blue}',
    '*{fill:red}',
    'p{fill:red}',
    '</style><img src=x onerror=1>',
    '<![CDATA[<img src=x onerror=1>]]>',
    '<!-- c -->',
    '--!>',
    ']>',
    '@media x{.y{fill:red}}'
  ]
  const node = (depth) => {
    const tag = pick(tags)
    const attrs = Array.from({ length: Math.floor(random() * 4) }, () => {
      const quote = random() < 0.8 ? '"' : "'"
      return ` ${pick(attributes)}=${quote}${pick(values).replace(/"/g, '&quot;')}${quote}`
    }).join('')
    const children =
      depth > 3
        ? ''
        : Array.from({ length: Math.floor(random() * 3) }, () =>
            random() < 0.3 ? pick(texts) : node(depth + 1)
          ).join('')
    return random() < 0.08
      ? `<${tag}${attrs}/>`
      : `<${tag}${attrs}>${children}${random() < 0.9 ? `</${tag}>` : ''}`
  }
  return Array.from(
    { length: count },
    () => `<svg xmlns="http://www.w3.org/2000/svg">${node(0)}${node(0)}</svg>`
  )
}
