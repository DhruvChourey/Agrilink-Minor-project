import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { X } from 'lucide-react'

export default function Modal({ open, onClose, title, children, width = 480 }) {
  const box = useRef(null), bg = useRef(null)
  // Callers pass a new function on every render; re-running the effect for that would steal focus while typing
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    if (!open) return
    gsap.fromTo(bg.current, { opacity: 0 }, { opacity: 1, duration: 0.25 })
    gsap.fromTo(box.current, { y: 30, opacity: 0, scale: 0.98 }, { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' })
    const k = (e) => e.key === 'Escape' && close.current()
    addEventListener('keydown', k)
    ;(box.current?.querySelector('input') ?? box.current?.querySelector('button'))?.focus()
    return () => removeEventListener('keydown', k)
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[80] grid place-items-end sm:place-items-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div ref={bg} className="absolute inset-0 bg-field-900/55 backdrop-blur-sm" onClick={onClose} />
      <div ref={box} className="relative w-full bg-surface rounded-t-3xl sm:rounded-3xl shadow-pop p-6 md:p-7 max-h-[92vh] overflow-y-auto" style={{ maxWidth: width }}>
        <div className="flex items-start justify-between gap-4 mb-5">
          <h2 className="text-[20px] font-semibold tracking-tight">{title}</h2>
          <button onClick={onClose} className="h-9 w-9 -mr-2 -mt-1 rounded-full grid place-items-center hover:bg-paper" aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}
