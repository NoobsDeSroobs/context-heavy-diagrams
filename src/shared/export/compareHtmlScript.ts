// The one script of the diff page. Like the HTML export's (htmlPageScript.ts) it only acts on what is
// already in the page, never turns a string into markup and makes no request, and the page's content
// security policy allows only it, by its hash. It walks the changes list as the compare window does
// (useCompareReview): N and P or the arrows, Space to tick. It must hold no backtick and no
// dollar-brace.
import { PAN_ZOOM_SCRIPT } from './panZoomScript.ts'

export const COMPARE_SCRIPT =
  String.raw`
;(function () {
  'use strict'
` +
  PAN_ZOOM_SCRIPT +
  String.raw`
  var $ = function (id) { return document.getElementById(id) }
  var all = function (selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)) }
  var stage = $('stage')
  var svg = stage.querySelector('svg')
  var tip = $('tip')
  if (!svg) return

  // The drawing by review key, so no selector is ever built from an id in the file. A node and a
  // connection may share an id.
  var drawn = {}
  function keyOf(el) {
    var edge = el.classList.contains('chd-edge') || el.classList.contains('chd-edge-label')
    return (edge ? 'edge:' : 'node:') + el.getAttribute('data-id')
  }
  all('[data-id]', stage).forEach(function (el) {
    var key = keyOf(el)
    ;(drawn[key] = drawn[key] || []).push(el)
  })

  // A thin line is hard to hit: every connection gets a wider invisible copy of its line.
  all('.chd-edge > path:not(.chd-pulse):not(.chd-cmp-glow)', stage).forEach(function (p) {
    var c = p.cloneNode(false)
    ;['marker-end', 'marker-start', 'stroke-dasharray', 'style', 'class'].forEach(function (a) { c.removeAttribute(a) })
    c.setAttribute('class', 'chd-hit')
    c.setAttribute('stroke', 'transparent')
    c.setAttribute('stroke-width', '16')
    c.setAttribute('fill', 'none')
    p.parentNode.insertBefore(c, p.nextSibling)
  })

  function cardAt(target) {
    var el = target && target.closest ? target.closest('[data-id]') : null
    return el ? $('h-' + keyOf(el)) : null
  }
  function showTip(e) {
    var card = cardAt(e.target)
    if (!card) { tip.hidden = true; return }
    tip.replaceChildren(card.content.cloneNode(true))
    tip.hidden = false
    var x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8)
    var y = e.clientY + 16 + tip.offsetHeight > window.innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 16
    tip.style.left = Math.max(4, x) + 'px'
    tip.style.top = Math.max(4, y) + 'px'
  }
  var pressed = null
  var view = panZoom(stage, svg, {
    down: function () { tip.hidden = true },
    hover: showTip,
    // A touch screen has no hover, so a tap shows the card too.
    click: function () { if (pressed) showTip(pressed) }
  })
  stage.addEventListener('pointerup', function (e) { pressed = e }, true)
  stage.addEventListener('pointerleave', function () { tip.hidden = true })

  var rows = all('li.row')
  var current = null

  // Is the key this row's, or one of the connections listed under it?
  function owns(row, key) {
    return row.getAttribute('data-key') === key || all('li[data-key]', row).some(function (li) { return li.getAttribute('data-key') === key })
  }

  // Selects a change: marks it in the list and on the drawing, and brings it into view.
  function focus(key, frame) {
    current = key
    all('li[data-key]').forEach(function (li) {
      var mine = li.getAttribute('data-key') === key
      li.classList.toggle('current', mine)
      if (!mine) return
      var group = li.closest('details')
      if (group) group.open = true
      li.scrollIntoView({ block: 'nearest' })
    })
    Object.keys(drawn).forEach(function (other) {
      drawn[other].forEach(function (el) { el.classList.toggle('current', other === key) })
    })
    var left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    frame.forEach(function (k) {
      (drawn[k] || []).forEach(function (el) {
        var r = el.getBoundingClientRect()
        var a = view.at(r.left, r.top)
        var b = view.at(r.right, r.bottom)
        left = Math.min(left, a.x)
        top = Math.min(top, a.y)
        right = Math.max(right, b.x)
        bottom = Math.max(bottom, b.y)
      })
    })
    if (left < right) view.show(left, top, right - left, bottom - top, 1.5)
  }
  function focusButton(button) {
    var li = button.closest('li[data-key]')
    focus(li.getAttribute('data-key'), JSON.parse(button.getAttribute('data-frame')))
  }
  all('button.target').forEach(function (button) {
    button.onclick = function () { focusButton(button) }
  })

  // A connection inside a group counts as its element's step.
  function rowIndex() {
    for (var i = 0; i < rows.length; i += 1) if (owns(rows[i], current)) return i
    return -1
  }
  function step(direction) {
    if (rows.length === 0) return
    var index = rowIndex()
    var next = index === -1 ? (direction === 1 ? 0 : rows.length - 1) : (index + direction + rows.length) % rows.length
    focusButton(rows[next].querySelector('button.target'))
  }

  var boxes = all('li.row > .line > input')
  function tally() {
    var done = 0
    boxes.forEach(function (b) {
      b.closest('li').classList.toggle('reviewed', b.checked)
      if (b.checked) done += 1
    })
    if ($('done')) $('done').textContent = String(done)
    if ($('progress')) $('progress').value = done
  }
  boxes.forEach(function (b) { b.onchange = tally })

  $('previous').onclick = function () { step(-1) }
  $('next').onclick = function () { step(1) }
  $('fit').onclick = view.fit
  $('show-list').onchange = function () { document.body.classList.toggle('no-list', !this.checked) }
  $('show-brush').onchange = function () { stage.classList.toggle('no-brush', !this.checked) }
  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
    if (e.key === 'n' || e.key === 'ArrowDown') { e.preventDefault(); step(1) }
    else if (e.key === 'p' || e.key === 'ArrowUp') { e.preventDefault(); step(-1) }
    else if (e.key === ' ' && e.target === document.body && current !== null) {
      e.preventDefault()
      var index = rowIndex()
      if (index === -1) return
      var box = rows[index].querySelector('input')
      box.checked = !box.checked
      tally()
    }
  })
  tally()
})()
`
