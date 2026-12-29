import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Pop the timer out into a small always-on-top window that stays visible when
 * the browser is minimised or another app is in front.
 *
 *  1. Document Picture-in-Picture (Chrome / Edge 116+): a real mini window that
 *     hosts the live timer card — React renders into it through a portal.
 *  2. Video Picture-in-Picture (Safari and others): a canvas drawn with the
 *     countdown is streamed into a <video> that can float; play/pause work from
 *     the window's media controls.
 *
 * Returns { supported, kind, pipWindow, active, open, close }.
 *   kind 'document' → render the card with createPortal(…, pipWindow.document.body)
 *   kind 'video'    → nothing to render; keep calling drawVideo() as time changes
 */
const hasDocPip = () => typeof window !== 'undefined' && 'documentPictureInPicture' in window
const hasVideoPip = () =>
  typeof document !== 'undefined' && !!document.pictureInPictureEnabled && typeof HTMLCanvasElement !== 'undefined' &&
  typeof HTMLCanvasElement.prototype.captureStream === 'function'

export function useFloatingTimer({ label, timeText, progress, isRunning, accent, onPlay, onPause }) {
  const [pipWindow, setPipWindow] = useState(null)
  const [videoActive, setVideoActive] = useState(false)
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const onPlayRef = useRef(onPlay)
  const onPauseRef = useRef(onPause)
  onPlayRef.current = onPlay
  onPauseRef.current = onPause

  const supported = hasDocPip() || hasVideoPip()
  const kind = hasDocPip() ? 'document' : hasVideoPip() ? 'video' : null

  /* ── 1. Document Picture-in-Picture ── */
  const openDocument = useCallback(async () => {
    const win = await window.documentPictureInPicture.requestWindow({ width: 250, height: 270 })

    // Copy the app's styles so the card looks identical in the new window.
    ;[...document.styleSheets].forEach((sheet) => {
      try {
        const style = win.document.createElement('style')
        style.textContent = [...sheet.cssRules].map((r) => r.cssText).join('\n')
        win.document.head.appendChild(style)
      } catch (_) {
        if (sheet.href) {
          const link = win.document.createElement('link')
          link.rel = 'stylesheet'
          link.href = sheet.href
          win.document.head.appendChild(link)
        }
      }
    })
    // Text size and font choice live as custom properties on <html>
    win.document.documentElement.style.cssText = document.documentElement.style.cssText
    win.document.body.className = 'pip-body'
    win.document.title = timeText

    win.addEventListener('pagehide', () => setPipWindow(null))
    setPipWindow(win)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ── 2. Video Picture-in-Picture (canvas) ── */
  const drawVideo = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const { width: w, height: h } = canvas
    const css = getComputedStyle(document.querySelector('.app-shell') || document.body)
    const paper = css.getPropertyValue('--panel').trim() || '#fff'
    const ink = css.getPropertyValue('--ink').trim() || '#111'
    const line = css.getPropertyValue('--line').trim() || '#ddd'
    const ui = css.getPropertyValue('--font-ui').trim() || 'sans-serif'
    const mono = css.getPropertyValue('--font-mono').trim() || 'monospace'
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, w, h)
    // ring
    const cx = 70, cy = h / 2, r = 46
    ctx.lineWidth = 9
    ctx.strokeStyle = line
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = accent
    ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress); ctx.stroke()
    // text
    ctx.fillStyle = ink
    ctx.textBaseline = 'middle'
    ctx.font = `600 52px ${mono}`
    ctx.fillText(timeText, 140, cy - 8)
    ctx.fillStyle = accent
    ctx.font = `600 22px ${ui}`
    ctx.fillText(`${label}${isRunning ? '' : ' · paused'}`, 142, cy + 36)
  }, [accent, isRunning, label, progress, timeText])

  const openVideo = useCallback(async () => {
    if (!canvasRef.current) {
      const canvas = document.createElement('canvas')
      canvas.width = 420
      canvas.height = 180
      canvasRef.current = canvas
    }
    if (!videoRef.current) {
      const video = document.createElement('video')
      video.muted = true
      video.playsInline = true
      video.srcObject = canvasRef.current.captureStream(10)
      video.addEventListener('leavepictureinpicture', () => setVideoActive(false))
      videoRef.current = video
    }
    drawVideo()
    await videoRef.current.play()
    await videoRef.current.requestPictureInPicture()
    setVideoActive(true)
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: 'Focus timer' })
      navigator.mediaSession.setActionHandler('play', () => onPlayRef.current?.())
      navigator.mediaSession.setActionHandler('pause', () => onPauseRef.current?.())
    } catch (_) { /* media session unsupported */ }
  }, [drawVideo])

  // The window's title follows the countdown
  useEffect(() => {
    if (pipWindow) pipWindow.document.title = timeText
  }, [pipWindow, timeText])

  // Keep the video frame in step with the timer
  useEffect(() => {
    if (videoActive) drawVideo()
  }, [videoActive, drawVideo])

  const open = useCallback(async () => {
    try {
      if (kind === 'document') await openDocument()
      else if (kind === 'video') await openVideo()
    } catch (err) {
      console.warn('Could not open the floating timer:', err)
    }
  }, [kind, openDocument, openVideo])

  const close = useCallback(() => {
    if (pipWindow) pipWindow.close()
    if (videoActive && document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {})
  }, [pipWindow, videoActive])

  // Close the floating window when the app itself goes away
  useEffect(() => () => { pipWindow?.close() }, [pipWindow])

  return { supported, kind, pipWindow, active: !!pipWindow || videoActive, open, close }
}
