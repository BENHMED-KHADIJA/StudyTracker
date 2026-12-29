/**
 * Syllabus helpers.
 *
 * A course syllabus is a list of entries. Each entry is one of:
 *   • a topic      → "Verb tenses"  or  { text: "Verb tenses", done: false }
 *   • a sub-title  → { text: "Unit 2 — Grammar", heading: true }
 *
 * Sub-titles group topics. They are shown (in bold) when tracking progress,
 * but they are never counted as topics and never offered when adding a block.
 */

/** Raw array, or a legacy '·'-delimited string, as an array. */
export const syllabusItems = (syllabus) =>
  Array.isArray(syllabus)
    ? syllabus
    : (syllabus || '')
        .split('·')
        .map((item) => item.trim())
        .filter(Boolean)

/** Every entry as { text, done, heading } — strings are upgraded to topics. */
export const normalizeSyllabus = (syllabus) =>
  syllabusItems(syllabus).map((item) =>
    item && typeof item === 'object'
      ? { text: String(item.text ?? ''), done: !!item.done, heading: !!item.heading }
      : { text: String(item ?? ''), done: false, heading: false }
  )

/** Only the real topics (no sub-titles). */
export const topicsOf = (items) => items.filter((i) => !i.heading)

/** Topic counts — sub-titles are left out. */
export const syllabusStats = (syllabus) => {
  const topics = topicsOf(normalizeSyllabus(syllabus))
  const done = topics.filter((t) => t.done).length
  return { total: topics.length, done, pct: topics.length ? Math.round((done / topics.length) * 100) : 0 }
}

/**
 * Entries grouped under their sub-title: [{ heading: item|null, headingIndex, topics: [{...item, index}] }].
 * Topics before the first sub-title form a group with heading null. `index` is the
 * position in the full array, so edits and selections still point at the right entry.
 */
export const groupSyllabus = (items) => {
  const groups = []
  let current = { heading: null, headingIndex: -1, topics: [] }
  items.forEach((item, index) => {
    if (item.heading) {
      if (current.heading || current.topics.length) groups.push(current)
      current = { heading: item, headingIndex: index, topics: [] }
    } else {
      current.topics.push({ ...item, index })
    }
  })
  if (current.heading || current.topics.length) groups.push(current)
  return groups
}

/** Bullet-separated single line (topics only). */
export const syllabusText = (syllabus) =>
  topicsOf(normalizeSyllabus(syllabus))
    .map((t) => t.text)
    .filter(Boolean)
    .join(' · ')

/* ─────────────────────────── Import ─────────────────────────── */

const MAX_IMPORT = 500
const TEXT_KEYS = ['text', 'title', 'topic', 'name', 'label']
const GROUP_KEYS = ['topics', 'items', 'children', 'lessons', 'points']
const HEADING_WORDS = ['heading', 'section', 'title', 'unit', 'chapter', 'group', 'subtitle', 'sub-title', 'header']

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim()
const truthy = (v) => ['1', 'true', 'yes', 'y', 'done', 'x', '✓'].includes(clean(v).toLowerCase())

const pickText = (obj) => {
  for (const k of TEXT_KEYS) if (obj[k] != null && clean(obj[k])) return clean(obj[k])
  return ''
}

function fromJsonEntry(entry, out) {
  if (entry == null) return
  if (typeof entry === 'string' || typeof entry === 'number') {
    if (clean(entry)) out.push({ text: clean(entry), done: false, heading: false })
    return
  }
  if (typeof entry !== 'object') return
  const text = pickText(entry)
  const children = GROUP_KEYS.map((k) => entry[k]).find(Array.isArray)
  const kind = clean(entry.type ?? entry.kind).toLowerCase()
  const isHeading = !!entry.heading || entry.isHeading === true || HEADING_WORDS.includes(kind) || (!!children && !!text)
  if (isHeading && text) out.push({ text, done: false, heading: true })
  else if (text) out.push({ text, done: !!(entry.done ?? entry.completed), heading: false })
  if (children) children.forEach((c) => fromJsonEntry(c, out))
}

/** Splits CSV text into rows (quotes, escaped quotes and embedded newlines). */
function parseCsvRows(text) {
  const firstLine = text.split(/\r?\n/, 1)[0] || ''
  const counts = { ',': 0, ';': 0, '\t': 0 }
  let q = false
  for (const ch of firstLine) {
    if (ch === '"') q = !q
    else if (!q && ch in counts) counts[ch] += 1
  }
  const delim = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0
    ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]
    : ','
  const rows = []
  let row = []
  let cell = ''
  let inQ = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1 }
      else if (ch === '"') inQ = false
      else cell += ch
    } else if (ch === '"') inQ = true
    else if (ch === delim) { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      row.push(cell); cell = ''
      if (row.some((c) => c.trim() !== '')) rows.push(row)
      row = []
    } else cell += ch
  }
  row.push(cell)
  if (row.some((c) => c.trim() !== '')) rows.push(row)
  return rows
}

function fromCsv(text) {
  const rows = parseCsvRows(text)
  if (!rows.length) return []
  const header = rows[0].map((h) => clean(h).toLowerCase())
  const col = (names) => header.findIndex((h) => names.includes(h))
  const topicCol = col(['topic', 'topics', 'text', 'title', 'name', 'lesson', 'point'])
  const sectionCol = col(['section', 'group', 'heading', 'unit', 'chapter', 'subtitle', 'sub-title', 'sub title'])
  const typeCol = col(['type', 'kind'])
  const doneCol = col(['done', 'completed', 'complete', 'status'])
  const hasHeader = topicCol !== -1 || sectionCol !== -1
  const body = hasHeader ? rows.slice(1) : rows

  const out = []
  let lastSection = ''
  body.forEach((r) => {
    const cells = r.map(clean)
    if (!hasHeader) {
      // Single column: "# Unit 1" (or a row ending in ":") is a sub-title
      const first = cells[0] || ''
      if (!first) return
      if (first.startsWith('#')) out.push({ text: first.replace(/^#+\s*/, ''), done: false, heading: true })
      else out.push({ text: first, done: false, heading: false })
      return
    }
    const topic = topicCol !== -1 ? cells[topicCol] : ''
    const section = sectionCol !== -1 ? cells[sectionCol] : ''
    const type = typeCol !== -1 ? cells[typeCol].toLowerCase() : ''
    if (section && section !== lastSection) {
      out.push({ text: section, done: false, heading: true })
      lastSection = section
    }
    if (!topic) return
    const asHeading = HEADING_WORDS.includes(type)
    out.push({ text: topic, done: !asHeading && doneCol !== -1 && truthy(cells[doneCol]), heading: asHeading })
  })
  return out
}

/**
 * Reads the text of an imported .json / .csv / .txt file.
 * Returns { items, error }. Never throws.
 */
export function parseSyllabusImport(raw, filename = '') {
  const text = String(raw || '').replace(/^\uFEFF/, '').trim()
  if (!text) return { items: [], error: 'The file is empty.' }
  const name = filename.toLowerCase()
  const looksJson = name.endsWith('.json') || text.startsWith('[') || text.startsWith('{')

  try {
    let out = []
    if (looksJson) {
      let data = JSON.parse(text)
      if (!Array.isArray(data) && data && typeof data === 'object') {
        data = ['syllabus', 'topics', 'items', 'sections', 'units', 'chapters'].map((k) => data[k]).find(Array.isArray) || [data]
      }
      if (!Array.isArray(data)) return { items: [], error: 'Could not find a list of topics in this JSON.' }
      data.forEach((entry) => fromJsonEntry(entry, out))
    } else if (name.endsWith('.csv') || name.endsWith('.tsv') || text.includes('\n') || text.includes(',')) {
      out = fromCsv(text)
    } else {
      out = fromCsv(text)
    }
    // Drop sub-titles that ended up with nothing under them at the very end
    while (out.length && out[out.length - 1].heading) out.pop()
    if (!out.length) return { items: [], error: 'No topics were found in this file.' }
    return { items: out.slice(0, MAX_IMPORT), error: '' }
  } catch (err) {
    return { items: [], error: looksJson ? 'This is not valid JSON.' : 'This file could not be read.' }
  }
}

/** A small example people can edit and re-import. */
export const SYLLABUS_CSV_TEMPLATE =
  'section,topic,done\n' +
  'Unit 1 — Foundations,Alphabet and sounds,no\n' +
  'Unit 1 — Foundations,Core grammar,no\n' +
  'Unit 2 — Practice,Vocabulary practice,no\n' +
  'Unit 2 — Practice,Final project,no\n'
