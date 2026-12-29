/**
 * Font choices for the Aa menu.
 *
 *  • Classic  — the original look (DM Sans + Playfair Display + DM Mono). Default.
 *  • Segoe UI — the system UI font on Windows (falls back to the platform font elsewhere).
 *  • Any font file placed in src/assets/fonts/ is picked up automatically.
 *
 * Three CSS variables carry the choice: --font-ui (text), --font-display
 * (headings, big numbers) and --font-mono (timer digits).
 */

// Vite turns every matching file into a URL at build time (an empty folder is fine).
const files = import.meta.glob('../assets/fonts/*.{woff2,woff,ttf,otf}', { eager: true, query: '?url', import: 'default' })

const FORMAT = { woff2: 'woff2', woff: 'woff', ttf: 'truetype', otf: 'opentype' }

const prettify = (file) =>
  file
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b(regular|normal)\b/i, '')
    .trim()

export const CUSTOM_FONTS = Object.entries(files).map(([path, url]) => {
  const file = path.split('/').pop()
  const label = prettify(file) || file
  const family = `Rhythm ${label}`
  return { id: `custom:${file}`, label, family, url, format: FORMAT[file.split('.').pop().toLowerCase()] }
})

const CLASSIC = { ui: "'DM Sans', sans-serif", display: "'Playfair Display', serif", mono: "'DM Mono', monospace" }
const SEGOE_STACK = "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Roboto, 'Noto Sans', Arial, sans-serif"

export const FONT_OPTIONS = [
  { id: 'classic', label: 'Classic', hint: 'Original look', custom: false, ...CLASSIC },
  { id: 'segoe', label: 'Segoe UI', hint: 'Clean system font', custom: false, ui: SEGOE_STACK, display: SEGOE_STACK, mono: SEGOE_STACK },
  ...CUSTOM_FONTS.map((f) => ({
    id: f.id,
    label: f.label,
    hint: 'Custom font',
    custom: true,
    family: f.family,
    // Headings and numbers by default; "all text" also swaps the body font.
    ui: CLASSIC.ui,
    display: `'${f.family}', ${CLASSIC.display}`,
    mono: `'${f.family}', ${CLASSIC.mono}`,
    uiAll: `'${f.family}', ${CLASSIC.ui}`,
  })),
]

/** Registers the custom files with @font-face in a <style> tag (so the floating window can copy it too). */
function ensureFontFaces() {
  if (!CUSTOM_FONTS.length || document.getElementById('rhythm-custom-fonts')) return
  const style = document.createElement('style')
  style.id = 'rhythm-custom-fonts'
  style.textContent = CUSTOM_FONTS.map(
    (f) => `@font-face{font-family:'${f.family}';src:url('${f.url}') format('${f.format}');font-display:swap;}`
  ).join('\n')
  document.head.appendChild(style)
}

/** Applies a choice to the page. `all` = use a custom font for body text too. */
export function applyFont(id, all = false) {
  ensureFontFaces()
  const opt = FONT_OPTIONS.find((o) => o.id === id) || FONT_OPTIONS[0]
  const root = document.documentElement.style
  root.setProperty('--font-ui', opt.custom && all ? opt.uiAll : opt.ui)
  root.setProperty('--font-display', opt.display)
  root.setProperty('--font-mono', opt.mono)
}
