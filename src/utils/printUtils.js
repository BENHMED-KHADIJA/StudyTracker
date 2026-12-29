/** Escapes text so it is safe inside generated print HTML. */
export const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const PRINT_CSS = `
  @page { margin: 16mm; }
  * { box-sizing: border-box; }
  body { font: 13px/1.5 'Helvetica Neue', Arial, sans-serif; color: #1c1d1f; margin: 0; }
  h1 { font-size: 22px; margin: 0 0 2px; }
  h2 { font-size: 15px; margin: 22px 0 6px; padding-bottom: 4px; border-bottom: 1.5px solid #1c1d1f; }
  h3 { font-size: 13px; margin: 12px 0 4px; font-weight: 700; }
  .sub { color: #666; margin: 0 0 14px; font-size: 12px; }
  .goal { color: #444; margin: 0 0 6px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; gap: 8px; padding: 3px 0; break-inside: avoid; }
  li .box { flex: 0 0 13px; height: 13px; margin-top: 2px; border: 1.4px solid #1c1d1f; border-radius: 3px; font-size: 10px; line-height: 10px; text-align: center; }
  li.done { color: #777; }
  li.done .txt { text-decoration: line-through; }
  .group h3 { text-transform: none; padding-left: 0; }
  .group ul { padding-left: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid #ddd; vertical-align: top; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #666; }
  td.time { white-space: nowrap; }
  .chip { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; }
  .muted { color: #777; }
  .foot { margin-top: 24px; color: #888; font-size: 11px; }
`

/**
 * Prints a standalone document through a hidden iframe, so the app's own
 * layout (header, nav, dark theme) never leaks into the paper copy.
 */
export function printDocument(title, bodyHtml) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' })
  document.body.appendChild(frame)

  const doc = frame.contentWindow.document
  doc.open()
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body>${bodyHtml}</body></html>`)
  doc.close()

  const finish = () => setTimeout(() => frame.remove(), 1000)
  frame.contentWindow.addEventListener('afterprint', finish)
  // Give the iframe a tick to lay out before opening the dialog
  setTimeout(() => {
    frame.contentWindow.focus()
    frame.contentWindow.print()
    setTimeout(finish, 60000) // safety net if afterprint never fires
  }, 150)
}

/** Saves text as a file download. */
export function downloadTextFile(filename, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/* ── Schedule plan ── */
export function schedulePlanHtml(sessions, completed, courses, heading = 'Study plan') {
  const byDate = new Map()
  sessions.forEach((s) => {
    if (!byDate.has(s.date)) byDate.set(s.date, [])
    byDate.get(s.date).push(s)
  })
  const days = [...byDate.keys()].sort()
  const courseName = (id) => courses.find((c) => id !== '' && id != null && String(c.id) === String(id))?.name || ''
  const rows = (list) => list
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
    .map((s) => {
      const end = (() => {
        const [h, m] = (s.time || '00:00').split(':').map(Number)
        const t = h * 60 + m + (Number(s.length) || 0)
        return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
      })()
      const done = completed.includes(s.id)
      const color = s.color || '#9aa39c'
      return `<tr>
        <td class="time">${esc(s.time)} – ${esc(end)}</td>
        <td><span class="chip" style="background:${esc(color)}"></span><b>${esc(s.title)}</b>${s.kind === 'break' ? ' <span class="muted">(break)</span>' : ''}
          ${courseName(s.courseId) ? `<div class="muted">${esc(courseName(s.courseId))}</div>` : ''}
          ${s.notes ? `<div class="muted">${esc(s.notes)}</div>` : ''}</td>
        <td class="time">${Number(s.length) || 0} min</td>
        <td>${done ? '✓ Done' : '☐'}</td>
      </tr>`
    }).join('')

  const label = (key) => new Date(`${key}T00:00:00`).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })
  return `<h1>${esc(heading)}</h1><p class="sub">${sessions.length} block${sessions.length === 1 ? '' : 's'} · printed ${esc(new Date().toLocaleDateString('en', { dateStyle: 'long' }))}</p>` +
    (days.length ? days.map((d) => `<h2>${esc(label(d))}</h2><table><thead><tr><th>Time</th><th>Block</th><th>Length</th><th></th></tr></thead><tbody>${rows(byDate.get(d))}</tbody></table>`).join('') : '<p class="muted">Nothing planned.</p>') +
    '<p class="foot">Rhythm</p>'
}
