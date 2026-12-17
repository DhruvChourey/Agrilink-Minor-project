import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { Sun, Moon, LogOut } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { cx } from '../lib/format.js'
import Modal from './Modal.jsx'

/* Sun/moon button used on every page header */
export function ThemeToggle({ onDark = false, className = '' }) {
  const { state, toggleTheme } = useStore()
  const icon = useRef(null)
  const dark = state.theme === 'dark'
  const click = (e) => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.fromTo(icon.current, { rotate: -90, scale: 0.6 }, { rotate: 0, scale: 1, duration: 0.5, ease: 'back.out(2)' })
    toggleTheme(e)
  }
  return (
    <button type="button" onClick={click} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}
      className={cx('h-9 w-9 grid place-items-center rounded-full border transition', onDark ? 'border-white/15 text-white/85 hover:bg-white/10' : 'bg-surface border-line text-ink hover:border-ink/25', className)}>
      <span ref={icon} className="grid place-items-center">{dark ? <Sun size={16} /> : <Moon size={16} />}</span>
    </button>
  )
}

/* Logout button: opens the shared confirmation */
export function LogoutButton({ className = '', children, onDark = false }) {
  const { setAskLogout, t } = useStore()
  return (
    <button type="button" onClick={() => setAskLogout(true)} className={cx('inline-flex items-center gap-2', onDark ? 'text-white/70 hover:text-white' : 'text-ink-2 hover:text-ink', className)}>
      <LogOut size={16} />{children ?? t('Log out')}
    </button>
  )
}

export function LogoutDialog() {
  const { askLogout, setAskLogout, logout, state } = useStore()
  const hi = state.lang === 'hi'
  return (
    <Modal open={askLogout} onClose={() => setAskLogout(false)} title={hi ? 'लॉग आउट करें?' : 'Log out of AgriLink?'} width={420}>
      <p className="text-ink-2">{hi ? 'आपकी लिस्टिंग और बोलियाँ सुरक्षित रहेंगी। दोबारा पासवर्ड से साइन इन करें।' : 'Your listings, bids and alerts stay saved. You can sign back in any time with your phone or work email.'}</p>
      <div className="mt-6 flex gap-2 justify-end">
        <button className="btn btn-ghost" onClick={() => setAskLogout(false)}>{hi ? 'रद्द करें' : 'Stay signed in'}</button>
        <button className="btn bg-down text-white hover:opacity-90" onClick={logout}><LogOut size={16} />{hi ? 'लॉग आउट' : 'Log out'}</button>
      </div>
    </Modal>
  )
}

/* Slow-drifting colour fields behind glass panels */
const BLOBS = [
  { c: 'var(--blob-1)', s: 520, x: '-8%', y: '-10%' },
  { c: 'var(--blob-2)', s: 460, x: '62%', y: '-14%' },
  { c: 'var(--blob-3)', s: 540, x: '70%', y: '48%' },
  { c: 'var(--blob-4)', s: 420, x: '8%', y: '58%' },
]
export function Aurora({ className = 'fixed inset-0', strength = 1 }) {
  const root = useRef(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const tws = [...root.current.children].filter((n) => n.dataset.blob).map((el, i) =>
      gsap.to(el, { xPercent: gsap.utils.random(-22, 22), yPercent: gsap.utils.random(-18, 18), scale: gsap.utils.random(0.85, 1.2), duration: gsap.utils.random(14, 22), ease: 'sine.inOut', repeat: -1, yoyo: true, delay: i * -3 }))
    return () => tws.forEach((t) => t.kill())
  }, [])
  return (
    <div ref={root} data-aurora className={cx('pointer-events-none overflow-hidden', className)} aria-hidden="true" style={{ opacity: strength }}>
      {BLOBS.map((b, i) => (
        <span key={i} data-blob className="absolute rounded-full" style={{ left: b.x, top: b.y, width: b.s, height: b.s, background: `radial-gradient(circle at 50% 50%, rgb(${b.c} / var(--blob-a)), transparent 68%)`, filter: 'blur(40px)' }} />
      ))}
      <span className="absolute inset-0 bg-[radial-gradient(rgb(var(--ink)/.05)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
    </div>
  )
}

/* Three lines that morph into an X */
export function Burger({ open, onClick, className = '' }) {
  return (
    <button type="button" onClick={onClick} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}
      className={cx('relative h-10 w-10 grid place-items-center rounded-xl border transition-colors', open ? 'bg-field text-white border-field' : 'glass text-ink hover:border-ink/20', className)}>
      <span className="relative block h-3.5 w-[18px]">
        <span className={cx('absolute left-0 h-[2px] w-full rounded bg-current transition-all duration-300', open ? 'top-1/2 -translate-y-1/2 rotate-45' : 'top-0')} />
        <span className={cx('absolute left-0 top-1/2 -translate-y-1/2 h-[2px] rounded bg-current transition-all duration-300', open ? 'w-0 opacity-0' : 'w-3/4 opacity-100')} />
        <span className={cx('absolute left-0 h-[2px] w-full rounded bg-current transition-all duration-300', open ? 'top-1/2 -translate-y-1/2 -rotate-45' : 'bottom-0')} />
      </span>
    </button>
  )
}
