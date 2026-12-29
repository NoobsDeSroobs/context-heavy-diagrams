// Chromium's colour picker opens from the left edge of its <input type="color"> towards the right. It
// takes no direction, and on Linux it does not always turn back at the screen's edge. So for a swatch
// in the right half of the window the input is stretched leftwards to the picker's width, only while
// the picker reads where to open, which makes the picker end where the swatch ends.

// The picker's own width in Chromium: 232px and a 1px border on each side.
export const COLOR_PICKER_WIDTH = 234

function openTowardsCentre(event: MouseEvent): void {
  const input = event.target
  if (!(input instanceof HTMLInputElement) || input.type !== 'color') return
  const box = input.getBoundingClientRect()
  if (box.left + box.width / 2 <= window.innerWidth / 2) return
  const extra = COLOR_PICKER_WIDTH - box.width
  if (extra <= 0) return

  const before = input.getAttribute('style')
  const margin = parseFloat(getComputedStyle(input).marginLeft) || 0
  input.style.boxSizing = 'border-box'
  input.style.width = `${COLOR_PICKER_WIDTH}px`
  input.style.maxWidth = 'none'
  input.style.flexShrink = '0'
  input.style.marginLeft = `${margin - extra}px`
  // A task later: the picker is opened by the click's own default action, after this handler.
  setTimeout(() => {
    if (before === null) input.removeAttribute('style')
    else input.setAttribute('style', before)
  })
}

// One listener for every swatch, the ones drawn later included. Returns how to remove it.
export function openColorPickersTowardsCentre(): () => void {
  document.addEventListener('click', openTowardsCentre, true)
  return () => document.removeEventListener('click', openTowardsCentre, true)
}
