import { useEffect, useState } from 'react'
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowUpRight, Menu, X, LogOut } from 'lucide-react'
import { ThemeToggle } from './chrome.jsx'
import { useStore } from '../lib/store.jsx'
import { Logo } from './ui.jsx'
import { cx } from '../lib/format.js'
import { go } from '../lib/router.js'

export function useLenis() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true })
    lenis.on('scroll', ScrollTrigger.update)
    const raf = (time) => lenis.raf(time * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(raf)
      lenis.destroy()
    }
  }, [])
}

const LINKS = [
  { href: '#how', label: 'How it works' },
  { href: '#compare', label: 'Why AgriLink' },
  { href: '#roles', label: 'For you' },
  { href: '#platform', label: 'Platform' },
]

export function SiteNav({ tone = 'dark' }) {
  const { state, setAskLogout } = useStore()
  const authed = state.authed
  const home = { farmer: '#dashboard', buyer: '#market', admin: '#admin' }[state.role]
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(scrollY > 40)
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])
  const dark = tone === 'dark' && !scrolled
  const onLink = (e, href) => {
    setOpen(false)
    if (href === '#platform') return
    e.preventDefault()
    const jump = () => document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' })
    if (location.hash.replace('#', '') === '') jump()
    else { go('home'); setTimeout(jump, 450) }
  }
  return (
    <header className={cx('fixed inset-x-0 top-0 z-50 transition-[background,box-shadow,color] duration-300', dark ? 'text-white' : 'bg-surface/85 backdrop-blur-xl text-ink shadow-[0_1px_0_rgb(var(--line))]')}>
      <div className="wrap flex h-16 items-center justify-between">
        <Logo dark={dark} />
        <nav className="hidden md:flex items-center gap-1 text-[14px]">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={(e) => onLink(e, l.href)} className={cx('px-3.5 py-2 rounded-full transition', dark ? 'text-white/75 hover:text-white hover:bg-white/5' : 'text-ink-2 hover:text-ink hover:bg-paper')}>{l.label}</a>
          ))}
        </nav>
        <div className="hidden md:flex items-center gap-2">
          <ThemeToggle onDark={dark} />
          {authed
            ? <button onClick={() => setAskLogout(true)} className={cx('btn btn-sm', dark ? 'text-white/85 hover:text-white' : 'text-ink-2 hover:text-ink')}><LogOut size={15} />Log out</button>
            : <a href="#login" className={cx('btn btn-sm', dark ? 'text-white/85 hover:text-white' : 'text-ink-2 hover:text-ink')}>Sign in</a>}
          <a href={authed ? home : '#dashboard'} className={cx('btn btn-sm shine', dark ? 'btn-haldi' : 'btn-primary')}>{authed ? 'My dashboard' : 'Open the app'} <ArrowUpRight size={15} /></a>
        </div>
        <div className="md:hidden flex items-center gap-1">
          <ThemeToggle onDark={dark} />
          <button className="h-10 w-10 grid place-items-center -mr-2" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'}>{open ? <X /> : <Menu />}</button>
        </div>
      </div>
      {open && (
        <div className="md:hidden bg-surface text-ink border-t border-line animate-[pop_.2s_ease-out]">
          <div className="wrap py-4 flex flex-col gap-1">
            {LINKS.map((l) => <a key={l.href} href={l.href} onClick={(e) => onLink(e, l.href)} className="py-3 text-[16px] border-b border-line">{l.label}</a>)}
            <div className="flex gap-2 pt-3">
              {authed
                ? <button onClick={() => { setOpen(false); setAskLogout(true) }} className="btn btn-ghost flex-1"><LogOut size={16} />Log out</button>
                : <a href="#login" className="btn btn-ghost flex-1">Sign in</a>}
              <a href={authed ? home : '#dashboard'} className="btn btn-primary flex-1">{authed ? 'My dashboard' : 'Open the app'}</a>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}

export function SiteFooter() {
  const cols = [
    { h: 'Product', l: [['Farmer dashboard', '#dashboard'], ['Mandi prices', '#prices'], ['Best mandi', '#best-mandi'], ['Marketplace', '#market'], ['Admin console', '#admin']] },
    { h: 'Project', l: [['Platform & architecture', '#platform'], ['Farmer sign in', '#login-farmer'], ['Buyer sign in', '#login-buyer'], ['Admin sign in', '#login-admin'], ['Order tracking', '#orders'], ['Price alerts', '#alerts']] },
  ]
  return (
    <footer className="bg-field-900 text-white/70">
      <div className="wrap py-16 grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo dark />
          <p className="mt-4 max-w-[34ch] text-[15px] leading-relaxed">Smart farmer market linkage and price discovery for Madhya Pradesh. Minor project, Department of CSE.</p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <div className="text-white text-[14px] font-medium mb-4">{c.h}</div>
            <ul className="space-y-2.5 text-[14px]">
              {c.l.map(([t, h]) => <li key={t}><a href={h} className="hover:text-white transition">{t}</a></li>)}
            </ul>
          </div>
        ))}
        <div>
          <div className="text-white text-[14px] font-medium mb-4">Team</div>
          <ul className="space-y-2 text-[14px]">
            <li>Harsh Yadav</li><li>Dhruv Chourey</li><li>Devanshu Shukla</li>
            <li className="pt-2 text-white/50">Guide: Dr Leeladhar Chourasiya</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap py-6 flex flex-wrap gap-3 justify-between text-[13px] text-white/45">
          <span>Acropolis Institute of Technology & Research, Indore</span>
          <span>Prototype · forecasts are a placeholder and price history is mostly sample data</span>
        </div>
      </div>
    </footer>
  )
}
