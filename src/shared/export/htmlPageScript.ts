// The one script of the HTML export's page. It acts on the drawing and the templates that are already
// in the page, by classes and attributes: it never turns a string into markup (no innerHTML, no
// eval) and makes no request, and the page's content security policy allows only this script, by its
// hash. Written with String.raw so a regular expression in it is not an escape; it must hold no
// backtick and no dollar-brace.
export const PAGE_SCRIPT = String.raw`
;(function () {
  'use strict'
  var $ = function (id) { return document.getElementById(id) }
  var stage = $('stage')
  var svg = stage.querySelector('svg')
  var panel = $('panel')
  var tip = $('tip')
  var NS = 'http://www.w3.org/2000/svg'
  var selected = null
  var on = {} // highlight number -> colour, while it is switched on
  var query = ''
  if (!svg) return

  // Everything by id once, so no selector is ever built from an id in the file.
  var byId = {}
  Array.prototype.forEach.call(stage.querySelectorAll('[data-id]'), function (el) {
    var id = el.getAttribute('data-id')
    ;(byId[id] = byId[id] || []).push(el)
  })
  var marked = Array.prototype.filter.call(stage.querySelectorAll('[data-q]'), function () { return true })
  function template(id) { return document.getElementById('t-' + id) }

  svg.removeAttribute('width')
  svg.removeAttribute('height')
  var box = svg.getAttribute('viewBox').split(/\s+/).map(Number)
  var vb = { x: box[0], y: box[1], w: box[2], h: box[3] }
  function applyView() { svg.setAttribute('viewBox', [vb.x, vb.y, vb.w, vb.h].join(' ')) }
  function fit() { vb = { x: box[0], y: box[1], w: box[2], h: box[3] }; applyView() }

  // A thin line is hard to hit: every connection gets a wider invisible copy of its line.
  Array.prototype.forEach.call(stage.querySelectorAll('.chd-edge > path:not(.chd-pulse)'), function (p) {
    var c = p.cloneNode(false)
    ;['marker-end', 'marker-start', 'stroke-dasharray', 'style', 'class'].forEach(function (a) { c.removeAttribute(a) })
    c.setAttribute('class', 'chd-hit')
    c.setAttribute('stroke', 'transparent')
    c.setAttribute('stroke-width', '16')
    c.setAttribute('fill', 'none')
    p.parentNode.insertBefore(c, p.nextSibling)
  })

  function itemIdAt(target) {
    var t = target && target.closest ? target.closest('[data-id]') : null
    while (t) {
      var id = t.getAttribute('data-id')
      if (template(id)) return id
      t = t.parentElement && t.parentElement.closest ? t.parentElement.closest('[data-id]') : null
    }
    return null
  }

  function showPanel() {
    panel.replaceChildren(template(selected || 'root').content.cloneNode(true))
    Object.keys(byId).forEach(function (id) {
      byId[id].forEach(function (el) { el.classList.toggle('selected', id === selected) })
    })
  }

  // Highlights as the app draws them: one match recolours the border (or the line); two or more
  // put a dot for each above the element (above the label, for a connection).
  function applyHighlights() {
    marked.forEach(function (g) {
      var list = (g.getAttribute('data-hl') || '').split(' ').filter(Boolean).filter(function (i) { return on[i] })
      var body = g.querySelector(':scope > .chd-body')
      var isEdge = g.classList.contains('chd-edge')
      var old = g.querySelector(':scope > .chd-dots')
      if (old) old.remove()
      g.classList.remove('hl-one')
      if (body) body.classList.remove('hl-on')
      if (list.length === 1) {
        g.style.setProperty('--hl', on[list[0]])
        if (isEdge) g.classList.add('hl-one')
        else if (body) body.classList.add('hl-on')
      } else if (list.length >= 2) {
        var at = null
        if (isEdge) {
          var label = (byId[g.getAttribute('data-id')] || []).filter(function (e) { return e.classList.contains('chd-edge-label') })[0]
          if (label) { var lb = label.getBBox(); at = { x: lb.x + lb.width / 2, y: lb.y + lb.height / 2 - 14 } }
        } else {
          var bb = g.getBBox()
          at = { x: bb.x + bb.width / 2, y: bb.y - 3 }
        }
        if (!at) return
        var dots = document.createElementNS(NS, 'g')
        dots.setAttribute('class', 'chd-dots')
        var width = list.length * 8 + (list.length - 1) * 3
        list.forEach(function (i, n) {
          var c = document.createElementNS(NS, 'circle')
          c.setAttribute('cx', String(at.x - width / 2 + 4 + n * 11))
          c.setAttribute('cy', String(at.y))
          c.setAttribute('r', '4')
          c.setAttribute('fill', on[i])
          c.setAttribute('stroke', 'var(--bg)')
          dots.appendChild(c)
        })
        g.appendChild(dots)
      }
    })
  }

  function applySearch() {
    var q = query.trim().toLowerCase()
    marked.forEach(function (g) {
      g.classList.toggle('dim', q !== '' && (g.getAttribute('data-q') || '').indexOf(q) === -1)
    })
    // a connection's label follows its line
    Object.keys(byId).forEach(function (id) {
      var els = byId[id]
      var line = els.filter(function (e) { return e.classList.contains('chd-edge') })[0]
      if (!line) return
      els.forEach(function (e) {
        if (e.classList.contains('chd-edge-label')) e.classList.toggle('dim', line.classList.contains('dim'))
      })
    })
  }

  // Pan, zoom and select. The pointer is captured only once a drag starts, so a click still reaches the
  // element under it.
  var drag = null
  stage.addEventListener('pointerdown', function (e) {
    if (e.button > 0) return
    drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y, moved: false, id: itemIdAt(e.target), pid: e.pointerId }
    tip.hidden = true
  })
  stage.addEventListener('pointermove', function (e) {
    if (!drag) { showTip(e); return }
    var dx = e.clientX - drag.x
    var dy = e.clientY - drag.y
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) {
      drag.moved = true
      try { stage.setPointerCapture(drag.pid) } catch (err) { /* dragging still works over the stage */ }
      stage.classList.add('panning')
    }
    if (!drag.moved) return
    var r = svg.getBoundingClientRect()
    var k = Math.max(vb.w / r.width, vb.h / r.height)
    vb.x = drag.vx - dx * k
    vb.y = drag.vy - dy * k
    applyView()
  })
  function end() { stage.classList.remove('panning'); var d = drag; drag = null; return d }
  stage.addEventListener('pointerup', function () {
    var d = end()
    if (!d || d.moved) return
    selected = d.id
    showPanel()
  })
  stage.addEventListener('pointercancel', end)
  stage.addEventListener('pointerleave', function () { tip.hidden = true })
  stage.addEventListener('wheel', function (e) {
    e.preventDefault()
    var r = svg.getBoundingClientRect()
    var k = Math.max(vb.w / r.width, vb.h / r.height)
    var f = e.deltaY < 0 ? 0.88 : 1 / 0.88
    var px = vb.x + (e.clientX - r.left) * k
    var py = vb.y + (e.clientY - r.top) * k
    vb.w *= f
    vb.h *= f
    vb.x = px - (e.clientX - r.left) * k * f
    vb.y = py - (e.clientY - r.top) * k * f
    applyView()
  }, { passive: false })

  // Hover: the name, the kind and the tags; the note waits for a click.
  function showTip(e) {
    var id = itemIdAt(e.target)
    if (!id) { tip.hidden = true; return }
    var frag = template(id).content.cloneNode(true)
    var note = frag.querySelector('.note')
    if (note) {
      var hint = document.createElement('div')
      hint.className = 'muted'
      hint.textContent = 'Click to read the note'
      note.replaceWith(hint)
    }
    var link = frag.querySelector('p.muted')
    if (link) link.remove()
    tip.replaceChildren(frag)
    tip.hidden = false
    var x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8)
    var y = e.clientY + 16 + tip.offsetHeight > window.innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 16
    tip.style.left = Math.max(4, x) + 'px'
    tip.style.top = Math.max(4, y) + 'px'
  }

  // The switches. What they start as is what the page was made with (the checked boxes).
  $('fit').onclick = fit
  $('search').oninput = function () { query = this.value; applySearch() }
  var gates = $('gates')
  var anim = $('anim')
  stage.classList.toggle('gates', gates.checked)
  stage.classList.toggle('anim', anim.checked)
  gates.onchange = function () { stage.classList.toggle('gates', this.checked) }
  anim.onchange = function () { stage.classList.toggle('anim', this.checked) }
  Array.prototype.forEach.call(document.querySelectorAll('details'), function (det) {
    var all = det.querySelector('input.all')
    var boxes = Array.prototype.slice.call(det.querySelectorAll('label.hl input'))
    function set(b) {
      if (b.checked) on[b.getAttribute('data-hl')] = b.getAttribute('data-color')
      else delete on[b.getAttribute('data-hl')]
    }
    function sync() {
      var n = boxes.filter(function (b) { return b.checked }).length
      all.checked = n === boxes.length
      all.indeterminate = n > 0 && n < boxes.length
    }
    boxes.forEach(function (b) {
      set(b)
      b.onchange = function () { set(b); sync(); applyHighlights() }
    })
    all.onclick = function (e) { e.stopPropagation() }
    all.onchange = function () {
      boxes.forEach(function (b) { b.checked = all.checked; set(b) })
      all.indeterminate = false
      applyHighlights()
    }
    sync()
  })
  applyHighlights()
  showPanel()
})()
`
