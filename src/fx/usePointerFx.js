import { useEffect } from 'react'

/**
 * Pointer-driven micro-interactions, all through ONE set of delegated listeners
 * (so no component needs to know about them):
 *
 *  • Spotlight cards — a soft light follows the cursor inside a card
 *  • Magnet buttons  — primary buttons lean slightly towards the cursor
 *  • Click sparks    — a tiny burst of lines where you press a button
 */
const SPOT = [
  '.ins-card', '.ins-kpi', '.stat', '.ec-card', '.ow-picker', '.ow-option',
  '.courses-snapshot', '.daily-goal-section', '.cal-wrap', '.deadline-callout', '.ai-highlights-card',
].join(',')
const MAGNET = '.add-btn'
const SPARK = 'button:not(:disabled), .nav-link, [role="button"]'

function spark(x, y, color) {
  const root = document.body
  if (root.querySelectorAll('.fx-spark').length > 24) return
  const count = 8
  for (let i = 0; i < count; i += 1) {
    const el = document.createElement('i')
    el.className = 'fx-spark'
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4
    el.style.cssText = `left:${x}px;top:${y}px;background:${color};rotate:${angle}rad`
    root.appendChild(el)
    const dist = 16 + Math.random() * 12
    const anim = el.animate(
      [
        { transform: 'translateY(-4px) scaleY(1)', opacity: 1 },
        { transform: `translateY(-${dist}px) scaleY(.2)`, opacity: 0 },
      ],
      { duration: 460, easing: 'cubic-bezier(.2,.7,.2,1)' }
    )
    anim.onfinish = () => el.remove()
  }
}

export function usePointerFx(enabled) {
  useEffect(() => {
    if (!enabled) return undefined
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    let magnetEl = null

    const onMove = (e) => {
      const card = e.target.closest?.(SPOT)
      if (card) {
        const r = card.getBoundingClientRect()
        card.style.setProperty('--mx', `${e.clientX - r.left}px`)
        card.style.setProperty('--my', `${e.clientY - r.top}px`)
      }
      if (!fine) return
      const btn = e.target.closest?.(MAGNET)
      if (btn !== magnetEl && magnetEl) {
        magnetEl.style.removeProperty('--mgx')
        magnetEl.style.removeProperty('--mgy')
      }
      magnetEl = btn || null
      if (btn) {
        const r = btn.getBoundingClientRect()
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2)
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
        btn.style.setProperty('--mgx', `${(dx * 4).toFixed(2)}px`)
        btn.style.setProperty('--mgy', `${(dy * 3).toFixed(2)}px`)
      }
    }

    const onLeave = () => {
      if (magnetEl) {
        magnetEl.style.removeProperty('--mgx')
        magnetEl.style.removeProperty('--mgy')
        magnetEl = null
      }
    }

    const onDown = (e) => {
      if (e.button !== 0 || !e.target.closest?.(SPARK)) return
      const shell = document.querySelector('.app-shell')
      const color = (shell && getComputedStyle(shell).getPropertyValue('--moss').trim()) || '#2f6f55'
      spark(e.clientX, e.clientY, color)
    }

    document.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    document.addEventListener('pointerdown', onDown, { passive: true })
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [enabled])
}
