// Pan by dragging and zoom with the wheel, on a drawing's viewBox: the part the scripts of the HTML
// pages share. Written with String.raw like them; it must hold no backtick and no dollar-brace.
// `handlers` are down(), hover(event) while nothing is dragged, and click(target) for a press that
// did not drag.
export const PAN_ZOOM_SCRIPT = String.raw`
  function panZoom(stage, svg, handlers) {
    svg.removeAttribute('width')
    svg.removeAttribute('height')
    var box = svg.getAttribute('viewBox').split(/\s+/).map(Number)
    var vb = { x: box[0], y: box[1], w: box[2], h: box[3] }
    function apply() { svg.setAttribute('viewBox', [vb.x, vb.y, vb.w, vb.h].join(' ')) }
    // A point of the window in the drawing's own coordinates.
    function at(x, y) {
      var p = svg.createSVGPoint()
      p.x = x
      p.y = y
      return p.matrixTransform(svg.getScreenCTM().inverse())
    }

    // The pointer is captured only once a drag starts, so a click still reaches the element under it.
    var drag = null
    stage.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return
      drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y, moved: false, target: e.target, pid: e.pointerId }
      handlers.down()
    })
    stage.addEventListener('pointermove', function (e) {
      if (!drag) { handlers.hover(e); return }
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
      apply()
    })
    function end() { stage.classList.remove('panning'); var d = drag; drag = null; return d }
    stage.addEventListener('pointerup', function () {
      var d = end()
      if (d && !d.moved) handlers.click(d.target)
    })
    stage.addEventListener('pointercancel', end)
    stage.addEventListener('wheel', function (e) {
      e.preventDefault()
      var f = e.deltaY < 0 ? 0.88 : 1 / 0.88
      var p = at(e.clientX, e.clientY)
      vb.x = p.x - (p.x - vb.x) * f
      vb.y = p.y - (p.y - vb.y) * f
      vb.w *= f
      vb.h *= f
      apply()
    }, { passive: false })

    return {
      at: at,
      fit: function () { vb = { x: box[0], y: box[1], w: box[2], h: box[3] }; apply() },
      // Brings what is drawn by these elements into view by moving only, and not at all if it is
      // there already; 'out' zooms out when it cannot fit.
      reveal: function (els, out) {
        var l = Infinity, t = Infinity, rt = -Infinity, b = -Infinity
        els.forEach(function (el) {
          var r = el.getBoundingClientRect()
          if (!r.width && !r.height) return
          var p = at(r.left, r.top)
          var q = at(r.right, r.bottom)
          l = Math.min(l, p.x)
          t = Math.min(t, p.y)
          rt = Math.max(rt, q.x)
          b = Math.max(b, q.y)
        })
        if (l === Infinity) return
        var s = svg.getBoundingClientRect()
        var from = at(s.left, s.top)
        var to = at(s.right, s.bottom)
        if (l >= from.x && t >= from.y && rt <= to.x && b <= to.y) return
        var k = out ? Math.max(1, (rt - l) * 1.1 / (to.x - from.x), (b - t) * 1.1 / (to.y - from.y)) : 1
        vb.w *= k
        vb.h *= k
        vb.x = (l + rt) / 2 - vb.w / 2
        vb.y = (t + b) / 2 - vb.h / 2
        apply()
      },
      // Frames a rectangle of the drawing with room around it, no closer than 'closest' screen
      // pixels to one of the drawing's.
      show: function (x, y, w, h, closest) {
        var r = svg.getBoundingClientRect()
        var vw = Math.max(w * 2.2, r.width / closest)
        var vh = Math.max(h * 2.2, r.height / closest)
        vb = { x: x + w / 2 - vw / 2, y: y + h / 2 - vh / 2, w: vw, h: vh }
        apply()
      }
    }
  }
`
