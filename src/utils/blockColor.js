/**
 * Custom block colours.
 *
 * A block can carry its own `color` (a #rrggbb hex chosen in the block dialog).
 * It overrides the colour that would normally come from the course / block type.
 */
export const BLOCK_SWATCHES = [
  { hex: '#4fa77c', label: 'Sage' },
  { hex: '#2f9e9a', label: 'Teal' },
  { hex: '#4f8fc7', label: 'Blue' },
  { hex: '#7b6fc4', label: 'Violet' },
  { hex: '#c2547a', label: 'Rose' },
  { hex: '#d9694f', label: 'Coral' },
  { hex: '#d4a017', label: 'Gold' },
  { hex: '#c98a4b', label: 'Leather' },
  { hex: '#8d9553', label: 'Olive' },
  { hex: '#5b6472', label: 'Slate' },
]

const HEX = /^#([0-9a-f]{6})$/i

export const isHexColor = (value) => typeof value === 'string' && HEX.test(value.trim())

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toHex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t) // t = share of b

/**
 * { bg, fg, dot } for a custom colour (same shape the calendar already uses).
 * bg is a soft tint, fg a darkened version for text, dot the pure colour.
 * In dark mode the stylesheet re-derives bg from `dot`, so only `dot` has to be exact.
 */
export function customBlockColor(hex) {
  if (!isHexColor(hex)) return null
  const base = rgb(hex.trim())
  return {
    bg: toHex(mix(base, [255, 255, 255], 0.82)),
    fg: toHex(mix(base, [0, 0, 0], 0.55)),
    dot: hex.trim().toLowerCase(),
  }
}
