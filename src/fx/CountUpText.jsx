import { useEffect, useRef, useState } from 'react'

/**
 * Counts every whole number inside a string up to its value ("12h 30m", "73%",
 * "4/30" all work), like React Bits' "Count Up". Re-animates when the text changes.
 * With effects off — or reduced motion — it simply renders the text.
 */
const NUM = /\d+/g
const easeOut = (t) => 1 - (1 - t) ** 3

export default function CountUpText({ text, duration = 750 }) {
  const str = String(text ?? '')
  const [shown, setShown] = useState(str)
  const fromRef = useRef(null)

  useEffect(() => {
    const on = document.documentElement.dataset.fx === 'on'
    const targets = str.match(NUM)
    if (!on || !targets) { setShown(str); fromRef.current = str; return undefined }

    const starts = (fromRef.current ?? '').match(NUM) || []
    const t0 = performance.now()
    let raf = 0
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration)
      const e = easeOut(p)
      let i = 0
      setShown(str.replace(NUM, (m) => {
        const to = Number(m)
        const from = Number(starts[i] ?? 0)
        i += 1
        return String(Math.round(from + (to - from) * e))
      }))
      if (p < 1) raf = requestAnimationFrame(tick)
      else fromRef.current = str
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [str, duration])

  return <span>{shown}</span>
}
