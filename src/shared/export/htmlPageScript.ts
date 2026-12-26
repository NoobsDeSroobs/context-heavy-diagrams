// The one script of the HTML export's page. It acts on the drawing and the templates that are already
// in the page, by classes and attributes: it never turns a string into markup (no innerHTML, no
// eval) and makes no request, and the page's content security policy allows only this script, by its
// hash. Written with String.raw so a regular expression in it is not an escape; it must hold no
// backtick and no dollar-brace.
import { PAN_ZOOM_SCRIPT } from './panZoomScript.ts'

export const PAGE_SCRIPT =
  String.raw`
;(function () {
  'use strict'
` +
  PAN_ZOOM_SCRIPT +
  String.raw`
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
      if (g.classList.contains('off')) return
      g.classList.remove('hl-one')
      if (body) body.classList.remove('hl-on')
      if (list.length === 1) {
        g.style.setProperty('--hl', on[list[0]])
        if (isEdge) g.classList.add('hl-one')
        else if (body) body.classList.add('hl-on')
      } else if (list.length >= 2) {
        var at = null
        if (isEdge) {
          var pos = (g.getAttribute('data-at') || '').split(' ')
          if (pos.length === 2) at = { x: Number(pos[0]), y: Number(pos[1]) }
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

  // Visibility sets, by the app's rule: an element in no set is always shown, one in sets is shown
  // while any of them is, and a connection also needs both its ends.
  var members = Array.prototype.slice.call(document.querySelectorAll('#members > i'))
  var setBoxes = Array.prototype.slice.call(document.querySelectorAll('input[data-set]'))
  function applySets() {
    var shown = {}
    setBoxes.forEach(function (b) { if (b.checked) shown[b.getAttribute('data-set')] = true })
    var hidden = Object.create(null)
    members.forEach(function (m) {
      var own = (m.getAttribute('data-vis') || '').split(' ').filter(Boolean)
      var off = own.length > 0 && !own.some(function (i) { return shown[i] })
      var from = m.getAttribute('data-from')
      if (from !== null) off = off || !!hidden[from] || !!hidden[m.getAttribute('data-to')]
      hidden[m.getAttribute('data-id')] = off
    })
    Object.keys(byId).forEach(function (id) {
      byId[id].forEach(function (el) { el.classList.toggle('off', !!hidden[id]) })
    })
    Array.prototype.forEach.call(stage.querySelectorAll('[data-gate-of]'), function (g) {
      g.classList.toggle('off', !!hidden[g.getAttribute('data-gate-of')])
    })
    tip.hidden = true
    if (selected && hidden[selected]) { selected = null; showPanel() }
    // the highlight dots are placed from what is drawn
    applyHighlights()
  }
  setBoxes.forEach(function (b) { b.onchange = applySets })

  // Pan, zoom and select.
  var view = panZoom(stage, svg, {
    down: function () { tip.hidden = true },
    hover: showTip,
    click: function (target) {
      selected = itemIdAt(target)
      showPanel()
    }
  })
  stage.addEventListener('pointerleave', function () { tip.hidden = true })

  // Links in a note lead into the drawing (htmlNotes.ts): hovering one marks what it points at, a
  // click moves there. A link to a note also selects the element, which shows it.
  function linkAt(target) {
    return target && target.closest ? target.closest('[data-go], [data-go-set]') : null
  }
  function targetsOf(link) {
    var set = link.getAttribute('data-go-set')
    var ids = [link.getAttribute('data-go')]
    if (set !== null) {
      ids = members.filter(function (m) {
        return (m.getAttribute('data-vis') || '').split(' ').indexOf(set) !== -1
      }).map(function (m) { return m.getAttribute('data-id') })
    }
    return ids.reduce(function (all, id) { return all.concat(byId[id] || []) }, [])
  }
  function mark(els, marking) {
    els.forEach(function (el) { el.classList.toggle('linked', marking) })
  }
  var noticeTimer = 0
  function notice(e, text) {
    tip.textContent = text
    tip.hidden = false
    tip.style.left = Math.max(4, Math.min(e.clientX, window.innerWidth - tip.offsetWidth - 8)) + 'px'
    tip.style.top = (e.clientY + 16) + 'px'
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(function () { tip.hidden = true }, 2500)
  }
  panel.addEventListener('mouseover', function (e) {
    var link = linkAt(e.target)
    if (link) mark(targetsOf(link), true)
  })
  panel.addEventListener('mouseout', function (e) {
    var link = linkAt(e.target)
    if (link) mark(targetsOf(link), false)
  })
  panel.addEventListener('click', function (e) {
    var link = linkAt(e.target)
    if (!link) return
    var els = targetsOf(link)
    var shown = els.filter(function (el) { return !el.classList.contains('off') })
    if (shown.length === 0) {
      notice(e, 'It is hidden by a visibility set.')
      return
    }
    var id = link.getAttribute('data-go')
    if (link.hasAttribute('data-note')) {
      if (template(id) && template(id).content.querySelector('.note')) {
        // the link leaves the panel with the old note, so it never sees the pointer leave
        mark(els, false)
        selected = id
        showPanel()
      } else {
        notice(e, 'It has no note.')
      }
    }
    view.reveal(shown, id === null || shown[0].classList.contains('chd-edge'))
    mark(shown, true)
    setTimeout(function () { mark(shown, false) }, 1500)
  })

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
  $('fit').onclick = view.fit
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
  applySets()
  showPanel()
})()
`
