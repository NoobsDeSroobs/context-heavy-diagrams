// Sizes the drawing shares. Where the screen's CSS states the same value, styleAgreement.test.mjs
// holds the two together.

export const ELEMENT_RADIUS = 6 // an entity and a container
export const BEHAVIOUR_RADIUS = 4
export const ELEMENT_PADDING_X = 8

export const ICON_SIZE = 18
export const ICON_INSET = 2 // from the inside of the border

export const EDGE_LABEL = { radius: 4, paddingX: 6, paddingY: 1, border: 1, minTextWidth: 8 }

// What the chip around an edge label's text adds to it, across and down.
export const EDGE_LABEL_ACROSS = 2 * (EDGE_LABEL.paddingX + EDGE_LABEL.border)
export const EDGE_LABEL_DOWN = 2 * (EDGE_LABEL.paddingY + EDGE_LABEL.border)

// The legend box of an exported picture.
export const LEGEND_BOX = {
  radius: 6,
  padX: 10,
  padY: 8,
  rowHeight: 18,
  rowGap: 4,
  swatchWidth: 28,
  swatchGap: 6,
  margin: 16,
  fontSize: 12
}
