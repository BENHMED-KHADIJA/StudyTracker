/**
 * chapterUtils.js
 *
 * A course has chapters[]. Each chapter has { title, titles[] }.
 * Each title is { text, done }.
 */

/** Ensure chapters is always an array. */
export const normalizeChapters = (chapters) =>
  Array.isArray(chapters) ? chapters : []

/** All titles across all chapters, each decorated with chapterIndex + titleIndex. */
export const allTitles = (chapters) =>
  normalizeChapters(chapters).flatMap((ch, ci) =>
    (ch.titles || []).map((t, ti) => ({ ...t, chapterIndex: ci, titleIndex: ti }))
  )

/** Stats for a single course. */
export const chapterStats = (chapters) => {
  const titles = allTitles(chapters)
  const done = titles.filter((t) => t.done).length
  const total = titles.length
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 }
}

/** Stats per chapter: { chapter, total, done, pct }[] */
export const chapterBreakdown = (chapters) =>
  normalizeChapters(chapters).map((ch) => {
    const titles = ch.titles || []
    const done = titles.filter((t) => t.done).length
    return { chapter: ch, total: titles.length, done, pct: titles.length ? Math.round((done / titles.length) * 100) : 0 }
  })

/**
 * Atomically remove selected chapters and/or titles in a single pass
 * so indices never shift under subsequent deletions.
 *
 * @param {Array} chapters
 * @param {Iterable<number>} chapterIndices
 * @param {Array<{ chapterIndex: number, titleIndex: number }>} titleRefs
 */
export const removeChaptersAndTitles = (chapters, chapterIndices = [], titleRefs = []) => {
  const removedChapters = new Set(chapterIndices)
  const removedTitlesByChapter = new Map()

  for (const ref of titleRefs || []) {
    if (removedChapters.has(ref.chapterIndex)) continue
    let set = removedTitlesByChapter.get(ref.chapterIndex)
    if (!set) {
      set = new Set()
      removedTitlesByChapter.set(ref.chapterIndex, set)
    }
    set.add(ref.titleIndex)
  }

  return normalizeChapters(chapters).reduce((acc, ch, ci) => {
    if (removedChapters.has(ci)) return acc
    const removedTitles = removedTitlesByChapter.get(ci)
    if (!removedTitles) {
      acc.push(ch)
      return acc
    }
    acc.push({
      ...ch,
      titles: (ch.titles || []).filter((_, ti) => !removedTitles.has(ti)),
    })
    return acc
  }, [])
}
