import { createContext, useContext, useEffect, useReducer, useCallback, useState } from 'react'
import { flushSync } from 'react-dom'
import { SEED, commodity } from './data.js'
import { translate } from './i18n.js'
import { inr } from './format.js'

const KEY = 'agrilink-demo-v1'
const Ctx = createContext(null)

const DEFAULTS = () => ({ ...structuredClone(SEED), role: 'farmer', lang: 'en', authed: false, theme: 'light', side: false, palette: 'teal', fx: { glass: true, aurora: true, bloom: true, cursor: true } })

function load() {
  try {
    const hot = window.claude?.hot?.data
    if (hot && hot.listings) return { ...DEFAULTS(), ...hot }
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const saved = JSON.parse(raw)
      // merge so older saves (or partial ones) still get every field
      if (saved && Array.isArray(saved.listings)) return { ...DEFAULTS(), ...saved, fx: { ...DEFAULTS().fx, ...(saved.fx || {}) } }
    }
  } catch { /* storage unavailable */ }
  return DEFAULTS()
}

const stamp = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })

function reducer(s, a) {
  switch (a.type) {
    case 'set': return { ...s, ...a.patch }
    case 'reset': return { ...structuredClone(SEED), role: s.role, lang: s.lang, authed: s.authed, theme: s.theme, side: s.side, palette: s.palette, fx: s.fx }
    case 'listing': {
      const n = Math.max(...s.listings.map((l) => +l.id.split('-')[1])) + 1
      const l = { id: 'LST-' + n, farmer: s.user.name, village: `${s.user.village}, ${s.user.district}`, status: 'OPEN', created: 0, km: 9, ...a.listing }
      const note = { id: 'N' + Date.now(), kind: 'listing', text: `${l.id} published: ${commodity(l.cid).en}, ${l.qty} qtl, floor ${inr(l.floor)}/qtl`, at: stamp(), ch: 'App' }
      return { ...s, listings: [l, ...s.listings], notifications: [note, ...s.notifications], lastListing: l.id }
    }
    case 'bid': {
      const n = Math.max(...s.bids.map((b) => +b.id.split('-')[1])) + 1
      const b = { id: 'BID-' + n, status: 'PENDING', at: stamp(), ...a.bid }
      const note = { id: 'N' + Date.now(), kind: 'bid', text: `New bid ${inr(b.price)}/qtl on ${b.lid} from ${b.buyer}`, at: b.at, ch: 'SMS' }
      return { ...s, bids: [b, ...s.bids], notifications: [note, ...s.notifications] }
    }
    case 'accept': {
      const bid = s.bids.find((b) => b.id === a.id)
      const l = s.listings.find((x) => x.id === bid.lid)
      const n = Math.max(...s.orders.map((o) => +o.id.split('-')[1])) + 1
      const order = { id: 'ORD-' + n, lid: l.id, cid: l.cid, qty: l.qty, price: bid.price, buyer: bid.buyer, farmer: l.farmer, stage: 0, created: 0 }
      const note = { id: 'N' + Date.now(), kind: 'order', text: `${order.id} confirmed: ${bid.buyer} at ${inr(bid.price)}/qtl. SMS sent to both parties.`, at: stamp(), ch: 'SMS' }
      return {
        ...s,
        bids: s.bids.map((b) => (b.lid === l.id ? { ...b, status: b.id === a.id ? 'ACCEPTED' : 'REJECTED' } : b)),
        listings: s.listings.map((x) => (x.id === l.id ? { ...x, status: 'SOLD' } : x)),
        orders: [order, ...s.orders],
        notifications: [note, ...s.notifications],
      }
    }
    case 'advance': return { ...s, orders: s.orders.map((o) => (o.id === a.id ? { ...o, stage: Math.min(3, o.stage + 1) } : o)) }
    case 'alert': return { ...s, alerts: a.alert.id ? s.alerts.map((x) => (x.id === a.alert.id ? { ...x, ...a.alert } : x)) : [...s.alerts, { ...a.alert, id: 'A' + Date.now(), on: true }] }
    case 'unalert': return { ...s, alerts: s.alerts.filter((x) => x.id !== a.id) }
    default: return s
  }
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, load)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* ignore */ }
    document.documentElement.lang = state.lang
    const h = document.documentElement
    h.classList.toggle('dark', state.theme === 'dark')
    h.dataset.palette = state.palette || 'teal'
    h.classList.toggle('fx-noglass', state.fx?.glass === false)
    h.classList.toggle('fx-noaurora', state.fx?.aurora === false)
  }, [state])

  useEffect(() => {
    window.claude?.hot?.snapshot?.(() => state)
  })

  const notify = useCallback((msg, tone = 'ok') => {
    setToast({ msg, tone, id: Date.now() })
  }, [])
  const t = useCallback((s) => translate(state.lang, s), [state.lang])
  const [askLogout, setAskLogout] = useState(false)

  // Any look change (light/dark, colour theme) spreads out in a circle from the click point
  const reveal = useCallback((e, patch, dom) => {
    const apply = () => { dom?.(); dispatch({ type: 'set', patch }) }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduce) {
      document.documentElement.classList.add('theme-anim')
      apply()
      setTimeout(() => document.documentElement.classList.remove('theme-anim'), 400)
      return
    }
    const x = e?.clientX ?? innerWidth - 40, y = e?.clientY ?? 40
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const vt = document.startViewTransition(() => flushSync(apply))
    vt.ready.then(() => {
      document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 650, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' })
    }).catch(() => {})
  }, [])

  const toggleTheme = useCallback((e) => {
    const next = state.theme === 'dark' ? 'light' : 'dark'
    reveal(e, { theme: next }, () => document.documentElement.classList.toggle('dark', next === 'dark'))
  }, [state.theme, reveal])

  const setPalette = useCallback((id, e) => {
    if (id === state.palette) return
    reveal(e, { palette: id }, () => { document.documentElement.dataset.palette = id })
  }, [state.palette, reveal])

  const setFx = useCallback((k, v) => dispatch({ type: 'set', patch: { fx: { ...state.fx, [k]: v } } }), [state.fx])

  const logout = useCallback(() => {
    dispatch({ type: 'set', patch: { authed: false } })
    setAskLogout(false)
    setToast({ msg: state.lang === 'hi' ? 'आप लॉग आउट हो गए।' : 'You have been logged out.', tone: 'ok', id: Date.now() })
    location.hash = 'login'
  }, [state.lang])

  return <Ctx.Provider value={{ state, dispatch, t, toast, notify, setToast, toggleTheme, setPalette, setFx, askLogout, setAskLogout, logout }}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)
