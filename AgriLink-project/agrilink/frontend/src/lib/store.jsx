// UI settings live in localStorage. Business data comes from the server once signed in ("live");
// without a server the store falls back to the sample data ("demo").
import { createContext, useContext, useEffect, useReducer, useCallback, useState, useMemo } from 'react'
import { flushSync } from 'react-dom'
import { SEED, commodity } from './data.js'
import { translate } from './i18n.js'
import { inr } from './format.js'
import { api, ApiError, getToken, setToken, clearToken, DEMO_ONLY, SIGNED_OUT } from './api.js'
import { loadPrices, loadBusiness, toUser, uiRole } from './live.js'

const KEY = 'agrilink-demo-v1'
const Ctx = createContext(null)

const DEFAULTS = () => ({ ...structuredClone(SEED), role: 'farmer', lang: 'en', authed: false, demo: false, live: false, ready: true, theme: 'light', side: false, palette: 'teal', fx: { glass: true, aurora: true, bloom: true, cursor: true } })
const NOTHING = () => ({ user: { id: '', name: '', displayName: '', phone: '', role: '', village: '', district: '', city: '', crops: [] }, listings: [], bids: [], orders: [], notifications: [], alerts: [] })
const UI = ['role', 'lang', 'theme', 'side', 'palette', 'fx']
const pickUi = (s) => Object.fromEntries(UI.map((k) => [k, s[k]]))

// What was last kept in this browser: UI settings and the sample (demo) data
function kept() {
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

function load() {
  const saved = kept()
  if (!DEMO_ONLY && getToken()) return { ...saved, ...NOTHING(), live: true, ready: false, authed: true, demo: false }
  return { ...saved, live: false, ready: true, authed: Boolean((saved.demo || DEMO_ONLY) && saved.authed) }
}

const stamp = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })

function reducer(s, a) {
  switch (a.type) {
    case 'set': return { ...s, ...a.patch }
    case 'live-start': return { ...s, ...NOTHING(), user: a.user, role: a.role, live: true, ready: false, authed: true, demo: false }
    case 'loaded': return { ...s, ...a.data, ready: true }
    case 'data': return { ...s, ...a.data }
    case 'demo': return { ...kept(), ...pickUi(s), role: a.role, authed: true, demo: true, live: false, ready: true }
    case 'signout': return { ...kept(), ...pickUi(s), authed: false, demo: false, live: false, ready: true }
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
    // Server data is never written here, so the sample data survives a live session
    const save = state.live ? { ...kept(), ...pickUi(state), authed: false, demo: false, live: false } : state
    try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* ignore */ }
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

  // Fetch this person's data again, after a change or when a screen opens
  const refresh = useCallback(async () => {
    const token = getToken()
    if (!token) return
    const { user: me } = await api('/auth/me')
    const user = toUser(me)
    const data = await loadBusiness(user)
    if (getToken() === token) dispatch({ type: 'data', data: { user, role: uiRole(me.role), ...data } })
  }, [])

  // First load after sign-in or a page reload
  useEffect(() => {
    if (!state.live || state.ready) return
    let stale = false
    ;(async () => {
      try {
        const { user: me } = await api('/auth/me')
        const user = toUser(me)
        await loadPrices(user)
        const data = await loadBusiness(user)
        if (!stale) dispatch({ type: 'loaded', data: { user, role: uiRole(me.role), ...data } })
      } catch (err) {
        if (stale || !getToken()) return // a 401 already signed out
        notify(`${err.message}. Showing sample data.`, 'err')
        dispatch({ type: 'demo', role: state.role })
      }
    })()
    return () => { stale = true }
  }, [state.live, state.ready, state.user.id]) // eslint-disable-line

  useEffect(() => {
    const out = (e) => {
      dispatch({ type: 'signout' })
      notify(e.detail || 'Please sign in again.', 'err')
      location.hash = 'login'
    }
    addEventListener(SIGNED_OUT, out)
    return () => removeEventListener(SIGNED_OUT, out)
  }, [notify])

  const enter = useCallback((token, account, remember) => {
    setToken(token, remember)
    dispatch({ type: 'live-start', user: toUser(account), role: uiRole(account.role) })
    return { role: uiRole(account.role), name: account.business?.name || account.name }
  }, [])

  // If the server cannot be reached the sign-in opens the sample data instead
  const demo = useCallback((role) => {
    dispatch({ type: 'demo', role })
    return { role, demo: true }
  }, [])

  const signIn = useCallback(async ({ identifier, password, role, remember = true }) => {
    if (DEMO_ONLY) return demo(role)
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: { identifier, password }, token: null })
      if (role === 'admin' && user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'This is not an administrator account')
      return enter(token, user, remember)
    } catch (err) {
      if (err.code !== 'UNREACHABLE') throw err
      return demo(role)
    }
  }, [enter, demo])

  // profile: fields the sign-up route does not take, saved right after
  const register = useCallback(async (body, profile) => {
    if (DEMO_ONLY) return demo(uiRole(body.role))
    try {
      const { token, user } = await api('/auth/register', { method: 'POST', body, token: null })
      const saved = profile ? await api('/auth/me', { method: 'PATCH', body: profile, token }).catch(() => null) : null
      return enter(token, saved?.user ?? user, true)
    } catch (err) {
      if (err.code !== 'UNREACHABLE') throw err
      return demo(uiRole(body.role))
    }
  }, [enter, demo])

  // Every change to business data: the server when live, the sample store otherwise
  const actions = useMemo(() => {
    const act = async (call, local) => {
      if (!state.live) { dispatch(local); return true }
      try {
        const out = await call()
        await refresh().catch(() => {})
        return out ?? true
      } catch (err) {
        notify(err.message, 'err')
        if (err.status === 409) refresh().catch(() => {}) // someone else got there first
        return null
      }
    }
    const post = (path, body) => api(path, { method: 'POST', body })
    const patch = (path, body) => api(path, { method: 'PATCH', body })
    return {
      createListing: ({ body, local }) => act(async () => {
        const { listing } = await post('/listings', body)
        dispatch({ type: 'set', patch: { lastListing: listing.code } })
      }, { type: 'listing', listing: local }),
      placeBid: (lid, price, buyer) => act(() => post(`/listings/${lid}/bids`, { bidPrice: price }), { type: 'bid', bid: { lid, price, ...buyer } }),
      acceptBid: (lid, bidId) => act(() => post(`/listings/${lid}/bids/${bidId}/accept`), { type: 'accept', id: bidId }),
      advanceOrder: (id) => act(() => patch(`/orders/${id}/advance`), { type: 'advance', id }),
      addAlert: ({ cid, mid, op, price }) => act(() => post('/alerts', { commodity: cid, mandi: mid, op, price }), { type: 'alert', alert: { cid, mid, op, price } }),
      setAlerts: async (ids, on) => {
        if (!state.live) return ids.forEach((id) => dispatch({ type: 'alert', alert: { id, on } }))
        return act(() => Promise.all(ids.map((id) => patch(`/alerts/${id}`, { on }))))
      },
      removeAlert: (id) => act(() => api(`/alerts/${id}`, { method: 'DELETE' }), { type: 'unalert', id }),
      markRead: (ids) => state.live && ids.length && act(() => Promise.all(ids.map((id) => patch(`/notifications/${id}/read`)))),
    }
  }, [state.live, refresh, notify])

  const logout = useCallback(() => {
    clearToken()
    dispatch({ type: 'signout' })
    setAskLogout(false)
    setToast({ msg: state.lang === 'hi' ? 'आप लॉग आउट हो गए।' : 'You have been logged out.', tone: 'ok', id: Date.now() })
    location.hash = 'login'
  }, [state.lang])

  return <Ctx.Provider value={{ state, dispatch, t, toast, notify, setToast, toggleTheme, setPalette, setFx, askLogout, setAskLogout, logout, signIn, register, actions, refresh }}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)
