import { useEffect, useRef } from 'react'

/**
 * Animated page background, inspired by React Bits' "Aurora" and "Dot Grid":
 *  • three slow, soft colour blobs drifting (pure CSS, GPU-friendly)
 *  • a dot grid whose dots swell and take the accent colour near the cursor
 * The canvas only repaints while the glow is moving, so it costs nothing at rest.
 */
const GAP = 30
const BASE_R = 1.15
const MAX_R = 3.6
const REACH = 150

export default function FxBackground() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let w = 0
    let h = 0
    let dpr = 1
    let raf = 0
    let colors = { dot: '#dfcdb9', glow: '#666d4f' }
    const target = { x: -9999, y: -9999 }
    const cur = { x: -9999, y: -9999 }

    const readColors = () => {
      const cs = getComputedStyle(canvas.parentElement)
      colors = {
        dot: cs.getPropertyValue('--line').trim() || '#dfcdb9',
        glow: cs.getPropertyValue('--moss').trim() || '#666d4f',
      }
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (let y = GAP / 2; y < h; y += GAP) {
        for (let x = GAP / 2; x < w; x += GAP) {
          const d = Math.hypot(x - cur.x, y - cur.y)
          const t = d < REACH ? 1 - d / REACH : 0
          const e = t * t
          ctx.beginPath()
          ctx.arc(x, y, BASE_R + (MAX_R - BASE_R) * e, 0, Math.PI * 2)
          ctx.fillStyle = e > 0.02 ? colors.glow : colors.dot
          ctx.globalAlpha = e > 0.02 ? 0.25 + 0.65 * e : 0.55
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1
    }

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      readColors()
      draw()
    }

    // Ease the glow towards the cursor; stop the loop once it has settled.
    const loop = () => {
      cur.x += (target.x - cur.x) * 0.18
      cur.y += (target.y - cur.y) * 0.18
      draw()
      const settled = Math.abs(target.x - cur.x) < 0.5 && Math.abs(target.y - cur.y) < 0.5
      raf = settled ? 0 : requestAnimationFrame(loop)
    }
    const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(loop) }

    const onMove = (e) => {
      if (cur.x < -999) { cur.x = e.clientX; cur.y = e.clientY }
      target.x = e.clientX
      target.y = e.clientY
      kick()
    }
    const onLeave = () => { target.x = -9999; target.y = -9999; cur.x = -9999; cur.y = -9999; draw() }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <div className="fx-bg" aria-hidden="true">
      <div className="fx-aurora"><i /><i /><i /></div>
      <canvas ref={canvasRef} />
    </div>
  )
}
