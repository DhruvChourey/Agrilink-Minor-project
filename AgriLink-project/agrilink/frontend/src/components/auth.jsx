import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { Logo } from './ui.jsx'
import { ThemeToggle, Aurora } from './chrome.jsx'
import { cx } from '../lib/format.js'

/* Split layout shared by every sign-in page: art panel left, form right. */
export function AuthLayout({ aside, asideClass = 'bg-field-900 text-white', children, footer }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-surface">
      <aside className={cx('relative hidden lg:block overflow-hidden', asideClass)}>{aside}</aside>
      <main className="relative overflow-hidden flex flex-col px-5 sm:px-10 py-7 min-h-screen">
        <Aurora className="absolute inset-0" strength={0.8} />
        <div className="relative flex items-center justify-between gap-4">
          <a href="#login" className="inline-flex items-center gap-1.5 text-[14px] text-ink-2 hover:text-ink"><ArrowLeft size={16} />All sign-in options</a>
          <div className="lg:hidden"><Logo /></div>
          <div className="flex items-center gap-3"><a href="#" className="hidden lg:inline text-[14px] text-ink-2 hover:text-ink">Back to website</a><ThemeToggle /></div>
        </div>
        <div className="relative flex-1 grid place-items-center py-10">
          <div className="w-full max-w-[460px] card p-6 sm:p-8">{children}</div>
        </div>
        <p className="relative text-center text-[12px] text-ink-3">{footer || 'Prototype. No real SMS or email is sent.'}</p>
      </main>
    </div>
  )
}

/* Sign in / Create account switch */
export function ModeTabs({ mode, setMode, labels = ['Sign in', 'Create account'] }) {
  return (
    <div className="grid grid-cols-2 p-1 rounded-full bg-paper border border-line mb-8" role="tablist">
      {['signin', 'register'].map((m, i) => (
        <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
          className={cx('h-10 rounded-full text-[14px] font-medium transition', mode === m ? 'bg-surface shadow-card text-ink' : 'text-ink-2 hover:text-ink')}>{labels[i]}</button>
      ))}
    </div>
  )
}

export function Steps({ steps, at }) {
  return (
    <ol className="flex gap-2 mb-8" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s} className="flex-1">
          <div className={cx('h-1 rounded-full transition-colors duration-500', i <= at ? 'bg-field' : 'bg-line')} />
          <div className={cx('mt-2 text-[12px]', i === at ? 'text-ink' : 'text-ink-3')}>{s}</div>
        </li>
      ))}
    </ol>
  )
}

/* Slides each step in */
export function StepPanel({ k, children, className = '' }) {
  const el = useRef(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo(el.current, { x: 24, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: 'power3.out' })
  }, [k])
  return <div ref={el} className={className}>{children}</div>
}

export function PhoneInput({ value, onChange, error, label = 'Mobile number', autoFocus = true }) {
  return (
    <label className="block">
      <span className="block text-[14px] font-medium mb-1.5">{label}</span>
      <div className={cx('flex items-center rounded-xl border bg-surface transition focus-within:ring-4 focus-within:ring-field/10', error ? 'border-down' : 'border-line focus-within:border-field')}>
        <span className="pl-3.5 pr-2 text-ink-2 num">+91</span>
        <input id="phone" autoFocus={autoFocus} inputMode="numeric" autoComplete="tel-national" maxLength={10}
          className="flex-1 min-w-0 h-12 bg-transparent outline-none num text-[18px] tracking-wide" placeholder="98270 41234"
          value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))} />
        <span className="pr-3.5 text-[12px] text-ink-3 num">{value.length}/10</span>
      </div>
    </label>
  )
}

export const validPhone = (p) => /^[6-9]\d{9}$/.test(p)

export function OtpBoxes({ value, onChange, error, length = 6 }) {
  const boxes = useRef([])
  useEffect(() => { setTimeout(() => boxes.current[0]?.focus(), 250) }, [])
  const set = (i, v) => {
    const d = v.replace(/\D/g, '')
    if (d.length > 1) {
      const arr = d.slice(0, length).split('')
      onChange([...arr, ...Array(length - arr.length).fill('')])
      boxes.current[Math.min(arr.length, length - 1)]?.focus()
      return
    }
    const n = [...value]; n[i] = d; onChange(n)
    if (d && i < length - 1) boxes.current[i + 1]?.focus()
  }
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
      {value.map((d, i) => (
        <input key={i} ref={(el) => (boxes.current[i] = el)} inputMode="numeric" autoComplete="one-time-code" aria-label={`Digit ${i + 1}`} value={d}
          onChange={(e) => set(i, e.target.value)} onKeyDown={(e) => { if (e.key === 'Backspace' && !d && i) boxes.current[i - 1]?.focus() }}
          className={cx('h-14 rounded-xl border text-center num text-[22px] outline-none transition focus:border-field focus:ring-4 focus:ring-field/10', error ? 'border-down' : 'border-line', d && 'bg-paper')} />
      ))}
    </div>
  )
}

export function useCountdown(active, from = 30) {
  const [t, setT] = useState(from)
  useEffect(() => { if (active) setT(from) }, [active, from])
  useEffect(() => {
    if (!active || t <= 0) return
    const id = setTimeout(() => setT(t - 1), 1000)
    return () => clearTimeout(id)
  }, [active, t])
  return [t, () => setT(from)]
}

export function Resend({ t, onResend }) {
  return (
    <div className="mt-4 text-[14px] text-ink-2">
      {t > 0 ? <>Resend code in <span className="num">0:{String(t).padStart(2, '0')}</span></> : <button type="button" className="text-field font-medium" onClick={onResend}>Resend code</button>}
    </div>
  )
}

export function Choice({ on, onClick, icon: Icon, title, sub }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cx('flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition', on ? 'border-field ring-4 ring-field/10' : 'border-line hover:border-ink/25')}>
      {Icon && <span className={cx('h-10 w-10 rounded-xl grid place-items-center shrink-0', on ? 'bg-field text-haldi' : 'bg-paper text-ink-2')}><Icon size={19} /></span>}
      <span className="flex-1 min-w-0"><span className="block font-medium text-[15px]">{title}</span>{sub && <span className="block text-[13px] text-ink-2">{sub}</span>}</span>
      <span className={cx('h-5 w-5 rounded-full border-2 grid place-items-center shrink-0', on ? 'border-field bg-field' : 'border-line')}>{on && <Check size={12} className="text-white" strokeWidth={3} />}</span>
    </button>
  )
}

export function Actions({ onBack, label, busy }) {
  return (
    <div className="mt-8 flex gap-3">
      {onBack && <button type="button" className="btn btn-ghost h-12 w-12 px-0" onClick={onBack} aria-label="Back"><ArrowLeft size={18} /></button>}
      <button className="btn btn-primary h-12 flex-1" disabled={busy}>
        {busy ? <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" /> : <>{label} <ArrowRight size={17} /></>}
      </button>
    </div>
  )
}

export function ErrorLine({ children }) {
  return children ? <p className="mt-3 text-[14px] text-down" role="alert">{children}</p> : null
}

/* small fake network delay so buttons show a spinner */
export const wait = (ms = 650) => new Promise((r) => setTimeout(r, ms))
