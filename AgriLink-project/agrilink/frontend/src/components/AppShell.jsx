import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { LayoutDashboard, LineChart, MapPin, PlusSquare, Package, Store, Truck, Bell, ShieldCheck, X, LogOut, ChevronDown, Sprout, ShoppingBasket, MessageSquare, Gavel, TrendingUp, Globe } from 'lucide-react'
import { Logo, Ico } from './ui.jsx'
import { ThemeToggle, Aurora, Burger } from './chrome.jsx'
import { useStore } from '../lib/store.jsx'
import { go } from '../lib/router.js'
import { isMine } from '../lib/live.js'
import { HISTORY, shortDate } from '../lib/data.js'
import { cx } from '../lib/format.js'

const NAV = {
  farmer: [
    { group: 'Prices', items: [['dashboard', 'Dashboard', LayoutDashboard], ['prices', 'Mandi prices', LineChart], ['best-mandi', 'Best mandi', MapPin]] },
    { group: 'Sell', items: [['new-listing', 'New listing', PlusSquare], ['listings', 'My listings', Package], ['orders', 'Orders', Truck]] },
    { group: 'Account', items: [['alerts', 'Alerts', Bell]] },
  ],
  buyer: [
    { group: 'Trade', items: [['market', 'Marketplace', Store], ['orders', 'Orders', Truck]] },
    { group: 'Prices', items: [['prices', 'Mandi prices', LineChart], ['best-mandi', 'Best mandi', MapPin]] },
    { group: 'Account', items: [['alerts', 'Alerts', Bell]] },
  ],
  admin: [
    { group: 'Admin', items: [['admin', 'Admin', ShieldCheck], ['prices', 'Mandi prices', LineChart]] },
    { group: 'Trade', items: [['market', 'Marketplace', Store], ['orders', 'Orders', Truck]] },
  ],
}
const HOME = { farmer: 'dashboard', buyer: 'market', admin: 'admin' }
const ROLES = [
  { id: 'farmer', label: 'Farmer', name: 'Ramesh Patel', sub: 'Bisalkhedi, Dewas', icon: Sprout },
  { id: 'buyer', label: 'Buyer', name: 'Shree Ganesh Traders', sub: 'Indore', icon: ShoppingBasket },
  { id: 'admin', label: 'Admin', name: 'AgriLink Admin', sub: 'Operations', icon: ShieldCheck },
]
export const NOTE = { bid: [Gavel, 'haldi'], price: [TrendingUp, 'green'], forecast: [LineChart, 'sky'], order: [Truck, 'clay'], listing: [Package, 'green'] }

function Sidebar({ route, onClose }) {
  const { state, t, setAskLogout } = useStore()
  const navRef = useRef(null)
  const pill = useRef(null)
  const compact = false
  const myPending = state.bids.filter((b) => b.status === 'PENDING' && state.listings.find((l) => l.id === b.lid && isMine(l, state.user))).length

  // slide the highlight to the active item
  useLayoutEffect(() => {
    const a = navRef.current?.querySelector(`[data-nav="${route}"]`)
    if (!a || !pill.current) return
    const top = a.offsetTop, h = a.offsetHeight
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    gsap.to(pill.current, { y: top, height: h, opacity: 1, duration: reduce ? 0 : 0.45, ease: 'power3.out' })
  }, [route, state.role, compact])

  return (
    <div className="flex h-full flex-col glass-dark text-white p-3">
      <div className={cx('flex items-center h-12 mb-5', compact ? 'justify-center' : 'justify-between pl-2')}>
        {!compact && <Logo dark />}
        <button onClick={onClose} className="h-9 w-9 grid place-items-center rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition"
          aria-label="Close menu" title="Close menu">
          <X size={18} />
        </button>
      </div>

      <nav ref={navRef} className={cx('relative flex flex-col gap-5 flex-1', compact ? 'overflow-visible' : 'overflow-y-auto')}>
        <span ref={pill} className="absolute left-0 right-0 top-0 rounded-xl bg-white/10 opacity-0 pointer-events-none" aria-hidden="true">
          <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r bg-haldi" />
        </span>
        {NAV[state.role].map((g) => (
          <div key={g.group}>
            {compact ? <div className="mx-auto mb-2 h-px w-6 bg-white/10" /> : <div className="px-3 mb-1.5 text-[12px] text-white/40">{t(g.group)}</div>}
            {g.items.map(([id, label, Icon]) => (
              <a key={id} href={'#' + id} data-nav={id} className={cx('group relative flex items-center gap-3 h-10 rounded-xl text-[14px] transition-colors', compact ? 'justify-center px-0' : 'px-3', route === id ? 'text-white' : 'text-white/65 hover:text-white hover:bg-white/5')}>
                <Icon size={18} strokeWidth={1.8} className={cx('shrink-0 transition-colors', route === id && 'text-haldi')} />
                {!compact && <span className="truncate">{t(label)}</span>}
                {id === 'listings' && myPending > 0 && (compact
                  ? <span className="absolute top-1.5 right-2.5 h-2 w-2 rounded-full bg-haldi" />
                  : <span className="ml-auto num text-[11px] bg-haldi text-field-800 rounded-full px-1.5 min-w-5 text-center">{myPending}</span>)}
                {compact && <span className="rail-tip z-50 rounded-lg bg-ink text-surface text-[12px] px-2.5 py-1.5 shadow-pop">{t(label)}</span>}
              </a>
            ))}
          </div>
        ))}
      </nav>

      {!compact && (
        <div className="rounded-2xl bg-white/[0.06] p-4 text-[13px] text-white/70 mb-3">
          <div className="text-white font-medium mb-1">{state.live ? 'Signed in' : 'Demo mode'}</div>
          {state.live ? 'Live data from your AgriLink server. Log out to use another account.' : 'Sample data. Switch role from the top bar to see each side of a trade.'}
        </div>
      )}
      <div className="border-t border-white/10 pt-3 grid gap-1">
        <a href="#" className={cx('group relative flex items-center gap-2.5 h-10 rounded-xl text-[14px] text-white/60 hover:text-white hover:bg-white/5', compact ? 'justify-center' : 'px-3')}>
          <Globe size={17} />{!compact && 'Back to website'}{compact && <span className="rail-tip z-50 rounded-lg bg-ink text-surface text-[12px] px-2.5 py-1.5">Website</span>}
        </a>
        <button onClick={() => setAskLogout(true)} className={cx('group relative flex items-center gap-2.5 h-10 rounded-xl text-[14px] text-[#FF9C85] hover:bg-white/5', compact ? 'justify-center' : 'px-3')}>
          <LogOut size={17} />{!compact && t('Log out')}{compact && <span className="rail-tip z-50 rounded-lg bg-ink text-surface text-[12px] px-2.5 py-1.5">{t('Log out')}</span>}
        </button>
      </div>
    </div>
  )
}

// Placeholder cards while the first load from the server is on its way
function Loading() {
  return (
    <div className="grid gap-5 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-64 rounded-xl bg-line" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="card p-5"><div className="h-3 w-24 rounded bg-line" /><div className="mt-3 h-7 w-32 rounded bg-line" /></div>)}
      </div>
      <div className="card p-6"><div className="h-64 rounded-xl bg-line" /></div>
    </div>
  )
}

export default function AppShell({ route, children }) {
  const { state, dispatch, t, setAskLogout, refresh, actions } = useStore()
  const loading = state.live && !state.ready
  const [menu, setMenu] = useState(null)
  const main = useRef(null)
  const open = !!state.side
  const role = ROLES.find((r) => r.id === state.role)
  const lastDate = loading ? null : HISTORY.onion?.indore?.at(-1)?.date
  const shown = state.notifications.slice(0, 6)
  const unread = shown.filter((n) => n.read === false).map((n) => n.id)

  // Pick up what others have done (bids, order updates) when a screen opens
  useEffect(() => {
    if (state.live && state.ready) refresh().catch(() => {})
  }, [route]) // eslint-disable-line

  const toggleNotes = () => {
    setMenu(menu === 'n' ? null : 'n')
    if (menu !== 'n') actions.markRead(unread)
  }

  useEffect(() => {
    if (!matchMedia('(min-width: 1024px)').matches) dispatch({ type: 'set', patch: { side: false } })
    setMenu(null)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const els = main.current?.querySelectorAll('[data-anim]')
    if (els?.length) gsap.fromTo(els, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out', stagger: 0.045, clearProps: 'transform' })
  }, [route, state.role, state.ready])

  const setOpen = (v) => dispatch({ type: 'set', patch: { side: v } })
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && setOpen(false)
    addEventListener('keydown', k)
    // stagger the menu items in each time the panel opens
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.fromTo('[data-nav]', { x: -14, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, ease: 'power3.out', stagger: 0.03, delay: 0.12 })
    return () => removeEventListener('keydown', k)
  }, [open]) // eslint-disable-line

  useEffect(() => {
    const close = (e) => { if (!e.target.closest('[data-menu]')) setMenu(null) }
    addEventListener('pointerdown', close)
    return () => removeEventListener('pointerdown', close)
  }, [])


  const switchRole = (id) => {
    setMenu(null)
    // A real account has one role: changing it means signing in as someone else
    if (state.live) return id === state.role ? go(HOME[id]) : go('login-' + id)
    dispatch({ type: 'set', patch: { role: id } })
    go(HOME[id])
  }

  return (
    <div className={cx('relative min-h-screen bg-paper', state.lang === 'hi' && 'hi')}>
      <Aurora />
      {/* sidebar: hidden until the menu button is pressed */}
      <div className={cx('lg:hidden fixed inset-0 z-40 bg-field-900/40 backdrop-blur-sm transition-opacity duration-300', open ? 'opacity-100' : 'opacity-0 pointer-events-none')} onClick={() => setOpen(false)} />
      <aside className={cx('fixed inset-y-0 left-0 z-50 w-[272px] transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] shadow-pop', open ? 'translate-x-0' : '-translate-x-full')} inert={!open}>
        <Sidebar route={route} onClose={() => setOpen(false)} />
      </aside>

      <div className={cx('relative z-10 transition-[padding] duration-500 ease-[cubic-bezier(.22,1,.36,1)]', open ? 'lg:pl-[272px]' : 'lg:pl-0')}>
        <header className="sticky top-0 z-20 glass !border-x-0 !border-t-0">
          <div className="flex h-16 items-center gap-3 px-4 md:px-8">
            <Burger open={open} onClick={() => setOpen(!open)} className="-ml-1" />
            {!open && <Logo className="hidden sm:flex" />}
            <div className="hidden sm:flex items-center gap-2 text-[13px] text-ink-3">
              <span className="relative flex h-2 w-2"><span className="absolute inset-0 rounded-full bg-up opacity-60 animate-ping" /><span className="relative h-2 w-2 rounded-full bg-up" /></span>
              {state.live ? (lastDate ? `Prices up to ${shortDate(lastDate)}` : 'Loading prices…') : 'Prices synced today 06:00 IST'}
            </div>

            <div className="ml-auto flex items-center gap-2">
              <div className="inline-flex p-1 rounded-full bg-surface border border-line text-[13px]" role="group" aria-label="Language">
                {[['en', 'EN'], ['hi', 'हिं']].map(([v, l]) => (
                  <button key={v} onClick={() => dispatch({ type: 'set', patch: { lang: v } })} aria-pressed={state.lang === v}
                    className={cx('h-7 px-3 rounded-full font-medium transition', state.lang === v ? 'bg-field text-white' : 'text-ink-2')}>{l}</button>
                ))}
              </div>
              <ThemeToggle />

              <div className="relative" data-menu>
                <button onClick={toggleNotes} className="relative h-9 w-9 grid place-items-center rounded-full bg-surface border border-line hover:border-ink/20" aria-label="Notifications">
                  <Bell size={16} />
                  {(!state.live || unread.length > 0) && <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-haldi ring-2 ring-surface" />}
                </button>
                {menu === 'n' && (
                  <div className="absolute right-0 mt-2 w-[min(360px,calc(100vw-32px))] card shadow-pop p-2 origin-top-right animate-[pop_.18s_ease-out]">
                    <div className="px-3 py-2 text-[13px] text-ink-3">Notifications · SMS and in-app</div>
                    {shown.length === 0 && <div className="px-3 pb-3 text-[13px] text-ink-2">Nothing yet.</div>}
                    {shown.map((n) => { const [I, hue] = NOTE[n.kind] || [MessageSquare, 'green']; return (
                      <div key={n.id} className="flex gap-3 px-3 py-2.5 rounded-xl hover:bg-paper">
                        <Ico icon={I} hue={hue} size={15} className="!h-8 !w-8 !rounded-lg" />
                        <div className="text-[13px] leading-snug"><div>{n.text}</div><div className="text-ink-3 mt-0.5">{n.ch} · {n.at}</div></div>
                      </div>
                    ) })}
                    <a href="#alerts" className="block text-center text-[13px] font-medium text-field py-2.5">{t('View all')}</a>
                  </div>
                )}
              </div>

              <div className="relative" data-menu>
                <button onClick={() => setMenu(menu === 'r' ? null : 'r')} className="flex items-center gap-2.5 h-9 pl-1 pr-3 rounded-full bg-surface border border-line hover:border-ink/20">
                  <span className="h-7 w-7 rounded-full bg-field text-haldi grid place-items-center"><role.icon size={14} /></span>
                  <span className="hidden sm:block text-[13px] font-medium">{t(role.label)}</span>
                  <ChevronDown size={14} className={cx('text-ink-3 transition-transform', menu === 'r' && 'rotate-180')} />
                </button>
                {menu === 'r' && (
                  <div className="absolute right-0 mt-2 w-[280px] card shadow-pop p-2 origin-top-right animate-[pop_.18s_ease-out]">
                    <div className="px-3 py-2 text-[13px] text-ink-3">{state.live ? 'Switch account' : 'View the prototype as'}</div>
                    {ROLES.map((r) => (
                      <button key={r.id} onClick={() => switchRole(r.id)} className={cx('w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left hover:bg-paper', r.id === state.role && 'bg-paper')}>
                        <span className={cx('h-9 w-9 rounded-xl grid place-items-center', r.id === state.role ? 'bg-field text-haldi' : 'bg-paper text-ink-2 border border-line')}><r.icon size={16} /></span>
                        <span className="text-[14px] leading-tight"><span className="block font-medium">{r.label}</span><span className="text-ink-3 text-[12px]">{!state.live ? `${r.name} · ${r.sub}` : r.id === state.role ? state.user.displayName : 'Sign in'}</span></span>
                      </button>
                    ))}
                    <button onClick={() => { setMenu(null); setAskLogout(true) }} className="mt-1 w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-[14px] text-down hover:bg-paper border-t border-line"><LogOut size={15} />{t('Log out')}</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main ref={main} className={cx('px-4 md:px-8 py-8 md:py-10 max-w-[1400px] transition-[margin] duration-500', !open && 'lg:mx-auto')}>{loading ? <Loading /> : children}</main>
      </div>
    </div>
  )
}
