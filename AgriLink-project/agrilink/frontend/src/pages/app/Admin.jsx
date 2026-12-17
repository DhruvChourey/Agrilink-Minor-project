import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Plus, RotateCcw, Database, CheckCircle2, AlertTriangle, Users, Package, Truck, IndianRupee, Target } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { COMMODITIES, MANDIS, dayLabel, shortDate } from '../../lib/data.js'
import { api } from '../../lib/api.js'
import { loadPrices, when } from '../../lib/live.js'
import { useModelInfo } from '../../lib/useModel.js'
import { inr, lakh } from '../../lib/format.js'
import { PageHead, Stat, Badge, Segmented } from '../../components/ui.jsx'
import { Bars } from '../../components/PriceChart.jsx'
import Modal from '../../components/Modal.jsx'

const DEMO_USERS = [
  ['Ramesh Patel', 'farmer', 'Dewas', 'hi', 'Today'],
  ['Kisan Shakti FPO', 'fpo', 'Dewas', 'hi', 'Today'],
  ['Shree Ganesh Traders', 'buyer', 'Indore', 'en', 'Today'],
  ['Sunita Verma', 'farmer', 'Ujjain', 'hi', 'Yesterday'],
  ['FreshKart Retail', 'buyer', 'Bhopal', 'en', 'Yesterday'],
  ['Malwa Agro FPO', 'fpo', 'Sehore', 'hi', '2 days ago'],
].map(([name, role, district, language, last]) => ({ id: name, name, role, district, language, last }))

const ROLE_LABEL = { farmer: 'Farmer', fpo: 'FPO', buyer: 'Buyer', admin: 'Admin' }

// Sample figures for the screen when there is no server
function demoView(state, mandis, model) {
  const trades = state.orders.length
  return {
    users: { total: '1,284', foot: '912 farmers · 41 FPOs · 331 buyers' },
    open: state.listings.filter((l) => l.status === 'OPEN').length,
    openFoot: `${state.bids.filter((b) => b.status === 'PENDING').length} pending bids`,
    orders: trades,
    ordersFoot: 'in the demo store',
    trade: lakh(state.orders.reduce((s, o) => s + o.price * o.qty, 0)),
    tradeFoot: 'confirmed orders',
    model,
    syncNote: 'Demo mode: sample grid',
    cols: COMMODITIES.map((c) => ({ id: c.id, name: c.en })),
    grid: MANDIS.map((m, i) => ({ id: m.id, name: m.en, cells: Object.fromEntries(COMMODITIES.map((c, j) => [c.id, (i * 5 + j) % 13 === 7 ? 'filled' : 'ok'])) })),
    trades: [-6, -5, -4, -3, -2, -1, 0].map((d, i) => ({ label: dayLabel(d), value: Math.round([4, 6, 3, 7, 5, 9, 6 + trades][i] * 1.4) })),
    mandis,
    crops: COMMODITIES.map((c) => ({ ...c, modal: c.base })),
    people: DEMO_USERS,
    footnote: 'Sample users and counts for the prototype.',
  }
}

function liveView({ metrics, mandis, commodities, users }) {
  const { byRole, blocked, total } = metrics.users
  const { lastSync, latestPriceDate, grid } = metrics.ingestion
  return {
    users: { total: total.toLocaleString('en-IN'), foot: `${byRole.farmer} farmers · ${byRole.fpo} FPOs · ${byRole.buyer} buyers${blocked ? ` · ${blocked} blocked` : ''}` },
    open: metrics.listings.byStatus.OPEN,
    openFoot: `${metrics.pendingBids} pending bids`,
    orders: metrics.orders.total,
    ordersFoot: `${metrics.orders.byStage.at(-1).count} completed`,
    trade: lakh(metrics.tradeValue),
    tradeFoot: `${lakh(metrics.gmv)} completed`,
    model: metrics.model,
    syncNote: [
      lastSync ? `Last sync ${when(lastSync.at)}${lastSync.skipped ? ' (fetch skipped)' : ''}` : 'No sync since the server started',
      latestPriceDate && `latest price ${shortDate(latestPriceDate)}`,
    ].filter(Boolean).join(' · '),
    cols: commodities.map((c) => ({ id: c.slug, name: c.nameEn })),
    grid: grid.map((g) => ({ id: g.mandi, name: g.nameEn, cells: g.crops })),
    trades: metrics.tradesPerDay.map((d) => ({ label: shortDate(d.date), value: d.count })),
    mandis: mandis.map((m) => ({ id: m.slug, en: m.nameEn, hi: m.nameHi, district: m.district, lng: m.location.coordinates[0], lat: m.location.coordinates[1], km: m.km, active: m.active })),
    crops: commodities.map((c) => ({ id: c.slug, en: c.nameEn, hi: c.nameHi, category: c.category, color: c.color, modal: c.indoreModal })),
    people: users.map((u) => ({
      id: u._id,
      name: u.business?.name || u.fpo?.name || u.name,
      role: u.role,
      district: u.district || u.business?.city || '—',
      language: u.language,
      last: u.lastActiveAt ? when(u.lastActiveAt) : 'Never',
      blocked: Boolean(u.blocked),
    })),
    footnote: 'From your database. Blocking a user stops their sign-in and hides their open lots.',
  }
}

export default function Admin() {
  const { state, dispatch, notify, logout } = useStore()
  const [tab, setTab] = useState('mandis')
  const [demoMandis, setDemoMandis] = useState(() => MANDIS.map((m) => ({ ...m, active: true })))
  const [server, setServer] = useState(null)
  const [syncing, setSyncing] = useState(false)
  const [add, setAdd] = useState(false)
  const [reset, setReset] = useState(false)
  const [nm, setNm] = useState({ en: '', district: '', lat: '', lng: '' })
  const publicModel = useModelInfo()

  const load = useCallback(async () => {
    const [metrics, mandis, commodities, users] = await Promise.all([
      api('/admin/metrics'), api('/admin/mandis'), api('/admin/commodities'), api('/admin/users?limit=100'),
    ])
    setServer({ metrics, mandis: mandis.mandis, commodities: commodities.commodities, users: users.users })
  }, [])

  useEffect(() => {
    if (state.live) load().catch((e) => notify(e.message, 'err'))
  }, [state.live, load, notify])

  // Change something on the server, then redraw
  const change = async (call, done) => {
    try {
      const out = await call()
      await Promise.all([load(), loadPrices(state.user)])
      notify(typeof done === 'function' ? done(out) : done)
      return true
    } catch (e) {
      notify(e.message, 'err')
      return false
    }
  }

  const sync = async () => {
    setSyncing(true)
    if (state.live) {
      await change(() => api('/admin/sync', { method: 'POST' }), (r) => (r.skipped
        ? `Price fetch skipped: ${r.reason}. ${r.alertsSent ?? 0} alert SMS sent.`
        : `Sync finished: ${r.saved} prices saved for ${r.pairsUpdated} mandi–crop pairs.`))
    } else {
      notify('Demo mode: there is no server, so nothing was fetched.', 'err')
    }
    setSyncing(false)
  }

  const saveMandi = async (e) => {
    e.preventDefault()
    if (!nm.en.trim() || !nm.district.trim()) return notify('Name and district are required.', 'err')
    if (state.live) {
      if (!nm.lat || !nm.lng || Number.isNaN(+nm.lat) || Number.isNaN(+nm.lng)) return notify('Latitude and longitude are required.', 'err')
      const body = { nameEn: nm.en.trim(), district: nm.district.trim(), lat: +nm.lat, lng: +nm.lng }
      if (!(await change(() => api('/admin/mandis', { method: 'POST', body }), `${body.nameEn} mandi added. It shows on price screens once it has prices.`))) return
    } else {
      setDemoMandis([...demoMandis, { id: nm.en.toLowerCase(), en: nm.en, hi: nm.en, district: nm.district, lat: +nm.lat || 0, lng: +nm.lng || 0, km: '—', active: true }])
      notify(`${nm.en} mandi added. It will be included in tomorrow's 06:00 sync.`)
    }
    setAdd(false)
    setNm({ en: '', district: '', lat: '', lng: '' })
  }

  const toggleMandi = (m) => {
    if (!state.live) return setDemoMandis(demoMandis.map((x) => (x.id === m.id ? { ...x, active: !x.active } : x)))
    change(() => api(`/admin/mandis/${m.id}`, { method: 'PATCH', body: { active: !m.active } }), `${m.en} ${m.active ? 'paused' : 'active again'}.`)
  }

  const toggleBlock = (u) =>
    change(() => api(`/admin/users/${u.id}`, { method: 'PATCH', body: { blocked: !u.blocked } }), `${u.name} ${u.blocked ? 'unblocked' : 'blocked'}.`)

  const resetData = async () => {
    setReset(false)
    if (!state.live) {
      dispatch({ type: 'reset' })
      return notify('Demo data reset to the original sample.')
    }
    try {
      await api('/admin/reset-demo', { method: 'POST', body: { confirm: 'RESET' } })
      // Every account is re-created, so the old sign-in no longer works
      logout()
      location.hash = 'login-admin'
      notify('Demo data reset. Sign in again.')
    } catch (e) {
      notify(e.message, 'err')
    }
  }

  if (state.live && !server) {
    return (
      <div>
        <PageHead title="Admin console" sub="Loading figures from the server…" />
        <div className="card p-6 animate-pulse" aria-busy="true"><div className="h-64 rounded-xl bg-line" /></div>
      </div>
    )
  }

  const v = state.live ? liveView(server) : demoView(state, demoMandis, publicModel)
  const model = v.model
  const modelName = `${model?.version ?? 'baseline-v0'} (placeholder)`
  const percent = (n) => (n == null ? '—' : n + '%')
  // The longest error bar fills most of the track
  const barMax = Math.max(1, ...(model?.byCommodity ?? []).flatMap((r) => [r.mape ?? 0, r.naiveMape ?? 0])) * 1.05

  return (
    <div>
      <PageHead title="Admin console" sub="Data freshness, forecast accuracy, trades and master data across the pilot.">
        <button className="btn btn-ghost btn-sm" onClick={() => (state.live ? setReset(true) : resetData())}><RotateCcw size={15} />Reset demo data</button>
        <button className="btn btn-primary btn-sm" onClick={sync} disabled={syncing}><RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />{syncing ? 'Syncing…' : 'Run sync now'}</button>
      </PageHead>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        <Stat icon={Users} hue="sky" label="Registered users" value={v.users.total} foot={v.users.foot} />
        <Stat icon={Package} hue="green" label="Open listings" value={v.open} foot={v.openFoot} />
        <Stat icon={Truck} hue="clay" label="Orders" value={v.orders} foot={v.ordersFoot} />
        <Stat icon={IndianRupee} hue="haldi" label="Trade value" value={v.trade} foot={v.tradeFoot} />
        <Stat icon={Target} hue="green" label="Forecast MAPE" value={percent(model?.mape)} foot={`naive ${percent(model?.naiveMape)} · ${modelName}`} className="col-span-2 lg:col-span-1" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="card p-5 md:p-6" data-anim>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold flex items-center gap-2"><Database size={16} />Daily ingestion · data.gov.in</h2>
            <span className="text-[13px] text-ink-3">{v.syncNote}</span>
          </div>
          <div className="scroll-x">
            <table className="w-full text-[13px] min-w-[520px]">
              <thead><tr><th className="text-left font-normal text-ink-3 pb-2">Mandi</th>{v.cols.map((c) => <th key={c.id} className="font-normal text-ink-3 pb-2">{c.name}</th>)}</tr></thead>
              <tbody>
                {v.grid.map((m) => (
                  <tr key={m.id} className="border-t border-line">
                    <td className="py-2.5 font-medium">{m.name}</td>
                    {v.cols.map((c) => {
                      const status = m.cells[c.id] ?? 'missing'
                      return <td key={c.id} className="text-center py-2.5">{status === 'ok' ? <CheckCircle2 size={15} className="inline text-up" /> : <span className="inline-flex items-center gap-1 text-haldi-ink"><AlertTriangle size={13} />{status}</span>}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12px] text-ink-3">“filled” means the mandi did not report that day and the value was interpolated before forecasting.</p>
        </section>

        <div className="grid gap-5">
          <section className="card p-5 md:p-6" data-anim>
            <h2 className="font-semibold mb-3">Trades per day</h2>
            <Bars labels={v.trades.map((d) => d.label)} values={v.trades.map((d) => d.value)} highlight={6} money={false} height={180} />
          </section>
          <section className="card p-5 md:p-6" data-anim>
            <h2 className="font-semibold mb-4">Forecast error by crop (MAPE)</h2>
            <ul className="space-y-3 text-[13px]">
              {v.cols.map((c) => {
                const row = model?.byCommodity.find((r) => r.commodity === c.id)
                return (
                  <li key={c.id}>
                    <div className="flex justify-between mb-1"><span>{c.name}</span><span className="num"><b>{percent(row?.mape)}</b> <span className="text-ink-3">vs {percent(row?.naiveMape)}</span></span></div>
                    <div className="relative h-2 rounded-full bg-paper">
                      <div className="absolute inset-y-0 left-0 rounded-full bg-ink-3/25" style={{ width: `${((row?.naiveMape ?? 0) / barMax) * 100}%` }} />
                      <div className="absolute inset-y-0 left-0 rounded-full bg-field" style={{ width: `${((row?.mape ?? 0) / barMax) * 100}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="mt-3 text-[12px] text-ink-3">Dark bar: {modelName}. Light bar: naive (last known price). Measured 7 days ahead, on real prices only.{model && ` Sell/hold advice is ${model.advice ? 'on' : 'off'}.`} XGBoost + LSTM ensemble planned.</p>
          </section>
        </div>
      </div>

      <section className="card mt-5" data-anim>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 md:px-6 pt-5 pb-3">
          <Segmented value={tab} onChange={setTab} options={[{ value: 'mandis', label: 'Mandis' }, { value: 'crops', label: 'Commodities' }, { value: 'users', label: 'Users' }]} />
          {tab === 'mandis' && <button className="btn btn-ghost btn-sm" onClick={() => setAdd(true)}><Plus size={15} />Add mandi</button>}
        </div>
        <div className="scroll-x">
          {tab === 'mandis' && (
            <table className="tbl min-w-[640px]">
              <thead><tr><th>Mandi</th><th>District</th><th className="text-right">Lat</th><th className="text-right">Lng</th><th className="text-right">Road km (sample farm)</th><th>Status</th></tr></thead>
              <tbody>{v.mandis.map((m) => (
                <tr key={m.id}>
                  <td className="font-medium">{m.en} <span className="text-ink-3 font-normal hi">{m.hi !== m.en && m.hi}</span></td><td>{m.district}</td>
                  <td className="text-right num text-ink-2">{m.lat.toFixed(3)}</td><td className="text-right num text-ink-2">{m.lng.toFixed(3)}</td><td className="text-right num">{m.km}</td>
                  <td><button onClick={() => toggleMandi(m)}><Badge tone={m.active ? 'green' : 'neutral'}>{m.active ? 'Active' : 'Paused'}</Badge></button></td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {tab === 'crops' && (
            <table className="tbl min-w-[560px]">
              <thead><tr><th>Commodity</th><th>Hindi</th><th>Category</th><th>Unit</th><th className="text-right">Indore modal</th></tr></thead>
              <tbody>{v.crops.map((c) => (
                <tr key={c.id}><td className="font-medium flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full inline-block" style={{ background: c.color }} />{c.en}</td><td className="hi">{c.hi}</td><td>{c.category}</td><td>Quintal</td><td className="text-right num">{c.modal == null ? '—' : inr(c.modal)}</td></tr>
              ))}</tbody>
            </table>
          )}
          {tab === 'users' && (
            <table className="tbl min-w-[560px]">
              <thead><tr><th>Name</th><th>Role</th><th>District</th><th>Language</th><th>Last active</th>{state.live && <th>Status</th>}</tr></thead>
              <tbody>{v.people.map((u) => (
                <tr key={u.id}>
                  <td className="font-medium">{u.name}</td><td><Badge tone={u.role === 'buyer' ? 'neutral' : u.role === 'fpo' ? 'dark' : 'green'}>{ROLE_LABEL[u.role]}</Badge></td><td>{u.district}</td><td className="hi">{u.language === 'hi' ? 'हिं' : 'EN'}</td><td className="text-ink-2">{u.last}</td>
                  {state.live && <td>{u.role !== 'admin' && <button onClick={() => toggleBlock(u)} title={u.blocked ? 'Unblock' : 'Block'}><Badge tone={u.blocked ? 'red' : 'green'}>{u.blocked ? 'Blocked' : 'Active'}</Badge></button>}</td>}
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
        <p className="px-5 md:px-6 py-4 text-[12px] text-ink-3 border-t border-line">{v.footnote}</p>
      </section>

      <Modal open={add} onClose={() => setAdd(false)} title="Add a mandi">
        <form onSubmit={saveMandi} className="grid gap-3" noValidate>
          <input id="m-name" className="input" placeholder="Mandi name, e.g. Khandwa" value={nm.en} onChange={(e) => setNm({ ...nm, en: e.target.value })} />
          <input id="m-dist" className="input" placeholder="District" value={nm.district} onChange={(e) => setNm({ ...nm, district: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <input id="m-lat" className="input num" placeholder="Latitude" value={nm.lat} onChange={(e) => setNm({ ...nm, lat: e.target.value })} />
            <input id="m-lng" className="input num" placeholder="Longitude" value={nm.lng} onChange={(e) => setNm({ ...nm, lng: e.target.value })} />
          </div>
          <p className="text-[12px] text-ink-3">Coordinates are used for OSRM road distance.</p>
          <div className="flex justify-end gap-2 mt-2"><button type="button" className="btn btn-ghost" onClick={() => setAdd(false)}>Cancel</button><button className="btn btn-primary">Save mandi</button></div>
        </form>
      </Modal>

      <Modal open={reset} onClose={() => setReset(false)} title="Reset all data?">
        <p className="text-ink-2 text-[14px]">This deletes every account, listing, bid and order in your database and loads the sample data again. Everyone, including you, has to sign in again.</p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => setReset(false)}>Cancel</button>
          <button type="button" className="btn bg-down text-white hover:opacity-90" onClick={resetData}>Delete and reload</button>
        </div>
      </Modal>
    </div>
  )
}
