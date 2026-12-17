import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { TrendingUp, TrendingDown } from 'lucide-react'
import { cx, pct } from '../lib/format.js'

export function Logo({ dark = false, compact = false, className = '', href = '#' }) {
  return (
    <a href={href} className={cx('flex items-center gap-2.5 font-semibold tracking-tight text-[17px]', dark ? 'text-white' : 'text-ink', className)} aria-label="AgriLink home">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
        <rect width="32" height="32" rx="8" fill={dark ? 'rgb(var(--accent))' : 'rgb(var(--field))'} />
        <path d="M8.5 22.5 16 9l7.5 13.5" stroke={dark ? 'rgb(var(--brand-800))' : 'rgb(var(--accent))'} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11.5 18h9" stroke={dark ? 'rgb(var(--brand-800))' : 'rgb(var(--accent))'} strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className={cx('transition-[opacity,width] duration-300 overflow-hidden whitespace-nowrap', compact ? 'opacity-0 w-0' : 'opacity-100')}>AgriLink</span>
    </a>
  )
}

/* Animated number that counts to its value on mount and on change */
export function CountUp({ value, format = (n) => n, duration = 1.1, className = '' }) {
  const el = useRef(null)
  const prev = useRef(0)
  useEffect(() => {
    const o = { v: prev.current }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.current.textContent = format(value); prev.current = value; return }
    const tw = gsap.to(o, { v: value, duration, ease: 'power3.out', onUpdate: () => { if (el.current) el.current.textContent = format(Math.round(o.v)) } })
    prev.current = value
    return () => tw.kill()
  }, [value]) // eslint-disable-line
  return <span ref={el} className={className}>{format(value)}</span>
}

/* Coloured icon chip — one hue per meaning */
const HUES = { green: 'bg-leaf-soft text-leaf', haldi: 'bg-haldi-100 text-haldi-ink', sky: 'bg-sky-soft text-sky', clay: 'bg-clay-soft text-clay', field: 'bg-field text-haldi' }
export function Ico({ icon: Icon, hue = 'green', size = 16, className = '' }) {
  return <span className={cx('ico', HUES[hue], className)}><Icon size={size} /></span>
}

export function Delta({ v, className = '', suffix = '' }) {
  if (v == null) return <span className={cx('num text-[13px] text-ink-3', className)}>—</span>
  const up = v >= 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span className={cx('inline-flex items-center gap-1 num text-[13px] font-medium', up ? 'text-up' : 'text-down', className)}>
      <Icon size={14} strokeWidth={2} />
      {pct(v)}{suffix}
    </span>
  )
}

export function Badge({ tone = 'neutral', children, className = '' }) {
  const tones = {
    neutral: 'bg-paper text-ink-2 border border-line',
    green: 'bg-up/10 text-up',
    red: 'bg-down/10 text-down',
    haldi: 'bg-haldi-100 text-haldi-ink',
    sky: 'bg-sky-soft text-sky',
    clay: 'bg-clay-soft text-clay',
    dark: 'bg-field text-white',
  }
  return <span className={cx('chip', tones[tone], className)}>{children}</span>
}

export function Spark({ data, color = 'rgb(var(--chart-ink))', w = 96, h = 32, fill = true }) {
  const min = Math.min(...data), max = Math.max(...data)
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 2 - ((v - min) / (max - min || 1)) * (h - 4)])
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible" aria-hidden="true">
      {fill && <path d={`${d} L${w} ${h} L0 ${h}Z`} fill={color} opacity=".08" />}
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts.at(-1)[0]} cy={pts.at(-1)[1]} r="2.4" fill={color} />
    </svg>
  )
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-7" data-anim>
      <div>
        <h1 className="text-[28px] md:text-[34px] font-semibold tracking-[-0.035em] leading-[1.05]">{title}</h1>
        {sub && <p className="mt-2 text-ink-2 max-w-[62ch]">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function Segmented({ value, onChange, options, className = '' }) {
  return (
    <div className={cx('inline-flex p-1 rounded-full bg-paper border border-line', className)} role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cx('h-8 px-3.5 rounded-full text-[13px] font-medium transition', value === o.value ? 'bg-surface text-ink shadow-card' : 'text-ink-2 hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Stat({ label, value, foot, icon, hue, className = '' }) {
  return (
    <div className={cx('card lift p-5', className)} data-anim>
      <div className="flex items-center justify-between gap-2"><div className="label">{label}</div>{icon && <Ico icon={icon} hue={hue} size={15} className="!h-8 !w-8 !rounded-lg" />}</div>
      <div className="mt-2 text-[28px] font-semibold tracking-[-0.03em] num">{value}</div>
      {foot && <div className="mt-1.5 text-[13px] text-ink-2">{foot}</div>}
    </div>
  )
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="block">
      <span className="block text-[14px] font-medium mb-1.5">{label}</span>
      {children}
      {error ? <span className="block mt-1.5 text-[13px] text-down">{error}</span> : hint && <span className="block mt-1.5 text-[13px] text-ink-3">{hint}</span>}
    </label>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="card p-10 text-center">
      <div className="font-medium">{title}</div>
      <div className="mt-1 text-ink-2 text-[14px]">{children}</div>
    </div>
  )
}
