import { useState } from 'react'
import { RefreshCw, Plus, RotateCcw, Database, CheckCircle2, AlertTriangle, Users, Package, Truck, IndianRupee, Target } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { COMMODITIES, MANDIS, MODEL, dayLabel } from '../../lib/data.js'
import { inr, lakh } from '../../lib/format.js'
import { PageHead, Stat, Badge, Segmented } from '../../components/ui.jsx'
import { Bars } from '../../components/PriceChart.jsx'
import Modal from '../../components/Modal.jsx'

const USERS = [
  ['Ramesh Patel', 'Farmer', 'Dewas', 'हिं', 'Today'],
  ['Kisan Shakti FPO', 'FPO', 'Dewas', 'हिं', 'Today'],
  ['Shree Ganesh Traders', 'Buyer', 'Indore', 'EN', 'Today'],
  ['Sunita Verma', 'Farmer', 'Ujjain', 'हिं', 'Yesterday'],
  ['FreshKart Retail', 'Buyer', 'Bhopal', 'EN', 'Yesterday'],
  ['Malwa Agro FPO', 'FPO', 'Sehore', 'हिं', '2 days ago'],
]
const MAPE = { onion: 3.81, tomato: 6.9, potato: 3.2, wheat: 1.6, soybean: 2.4 }
const NAIVE = { onion: 7.62, tomato: 11.4, potato: 5.9, wheat: 2.8, soybean: 4.1 }

export default function Admin() {
  const { state, dispatch, notify } = useStore()
  const [tab, setTab] = useState('mandis')
  const [mandis, setMandis] = useState(MANDIS.map((m) => ({ ...m, active: true })))
  const [syncing, setSyncing] = useState(false)
  const [add, setAdd] = useState(false)
  const [nm, setNm] = useState({ en: '', district: '', lat: '', lng: '' })
  const trades = state.orders.length
  const gmv = state.orders.reduce((s, o) => s + o.price * o.qty, 0)
  const vol = [4, 6, 3, 7, 5, 9, 6 + trades].map((v) => v * 1.4)

  const sync = () => {
    setSyncing(true)
    setTimeout(() => { setSyncing(false); notify('Agmarknet sync finished: 40 of 40 mandi–crop pairs updated.') }, 1600)
  }
  const saveMandi = (e) => {
    e.preventDefault()
    if (!nm.en.trim() || !nm.district.trim()) return notify('Name and district are required.', 'err')
    setMandis([...mandis, { id: nm.en.toLowerCase(), en: nm.en, hi: nm.en, district: nm.district, lat: +nm.lat || 0, lng: +nm.lng || 0, km: '—', active: true }])
    setAdd(false); setNm({ en: '', district: '', lat: '', lng: '' })
    notify(`${nm.en} mandi added. It will be included in tomorrow's 06:00 sync.`)
  }

  return (
    <div>
      <PageHead title="Admin console" sub="Data freshness, forecast accuracy, trades and master data across the pilot.">
        <button className="btn btn-ghost btn-sm" onClick={() => { dispatch({ type: 'reset' }); notify('Demo data reset to the original sample.') }}><RotateCcw size={15} />Reset demo data</button>
        <button className="btn btn-primary btn-sm" onClick={sync} disabled={syncing}><RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />{syncing ? 'Syncing…' : 'Run sync now'}</button>
      </PageHead>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        <Stat icon={Users} hue="sky" label="Registered users" value="1,284" foot="912 farmers · 41 FPOs · 331 buyers" />
        <Stat icon={Package} hue="green" label="Open listings" value={state.listings.filter((l) => l.status === 'OPEN').length} foot={`${state.bids.filter((b) => b.status === 'PENDING').length} pending bids`} />
        <Stat icon={Truck} hue="clay" label="Orders" value={trades} foot="in the demo store" />
        <Stat icon={IndianRupee} hue="haldi" label="Trade value" value={lakh(gmv)} foot="confirmed orders" />
        <Stat icon={Target} hue="green" label="Forecast MAPE" value={MODEL.mape + '%'} foot={`naive ${MODEL.naive}% · ${MODEL.version}`} className="col-span-2 lg:col-span-1" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="card p-5 md:p-6" data-anim>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold flex items-center gap-2"><Database size={16} />Daily ingestion · data.gov.in</h2>
            <span className="text-[13px] text-ink-3">Last run today 06:00 IST · 84 ms avg</span>
          </div>
          <div className="scroll-x">
            <table className="w-full text-[13px] min-w-[520px]">
              <thead><tr><th className="text-left font-normal text-ink-3 pb-2">Mandi</th>{COMMODITIES.map((c) => <th key={c.id} className="font-normal text-ink-3 pb-2">{c.en}</th>)}</tr></thead>
              <tbody>
                {MANDIS.map((m, i) => (
                  <tr key={m.id} className="border-t border-line">
                    <td className="py-2.5 font-medium">{m.en}</td>
                    {COMMODITIES.map((c, j) => {
                      const late = (i * 5 + j) % 13 === 7
                      return <td key={c.id} className="text-center py-2.5">{late ? <span title="Filled by interpolation" className="inline-flex items-center gap-1 text-haldi-ink"><AlertTriangle size={13} />filled</span> : <CheckCircle2 size={15} className="inline text-up" />}</td>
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
            <Bars labels={[-6, -5, -4, -3, -2, -1, 0].map(dayLabel)} values={vol.map(Math.round)} highlight={6} money={false} height={180} />
          </section>
          <section className="card p-5 md:p-6" data-anim>
            <h2 className="font-semibold mb-4">Forecast error by crop (MAPE)</h2>
            <ul className="space-y-3 text-[13px]">
              {COMMODITIES.map((c) => (
                <li key={c.id}>
                  <div className="flex justify-between mb-1"><span>{c.en}</span><span className="num"><b>{MAPE[c.id]}%</b> <span className="text-ink-3">vs {NAIVE[c.id]}%</span></span></div>
                  <div className="relative h-2 rounded-full bg-paper">
                    <div className="absolute inset-y-0 left-0 rounded-full bg-ink-3/25" style={{ width: `${(NAIVE[c.id] / 12) * 100}%` }} />
                    <div className="absolute inset-y-0 left-0 rounded-full bg-field" style={{ width: `${(MAPE[c.id] / 12) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-ink-3">Dark bar: ensemble model. Light bar: naive (yesterday's price) baseline. Only onion is from the report's test run; the rest are sample values.</p>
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
              <tbody>{mandis.map((m) => (
                <tr key={m.id}>
                  <td className="font-medium">{m.en} <span className="text-ink-3 font-normal hi">{m.hi !== m.en && m.hi}</span></td><td>{m.district}</td>
                  <td className="text-right num text-ink-2">{m.lat.toFixed(3)}</td><td className="text-right num text-ink-2">{m.lng.toFixed(3)}</td><td className="text-right num">{m.km}</td>
                  <td><button onClick={() => setMandis(mandis.map((x) => x.id === m.id ? { ...x, active: !x.active } : x))}><Badge tone={m.active ? 'green' : 'neutral'}>{m.active ? 'Active' : 'Paused'}</Badge></button></td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {tab === 'crops' && (
            <table className="tbl min-w-[560px]">
              <thead><tr><th>Commodity</th><th>Hindi</th><th>Category</th><th>Unit</th><th className="text-right">Indore modal</th></tr></thead>
              <tbody>{COMMODITIES.map((c) => (
                <tr key={c.id}><td className="font-medium flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full inline-block" style={{ background: c.color }} />{c.en}</td><td className="hi">{c.hi}</td><td>{c.category}</td><td>Quintal</td><td className="text-right num">{inr(c.base)}</td></tr>
              ))}</tbody>
            </table>
          )}
          {tab === 'users' && (
            <table className="tbl min-w-[560px]">
              <thead><tr><th>Name</th><th>Role</th><th>District</th><th>Language</th><th>Last active</th></tr></thead>
              <tbody>{USERS.map((u) => (
                <tr key={u[0]}><td className="font-medium">{u[0]}</td><td><Badge tone={u[1] === 'Buyer' ? 'neutral' : u[1] === 'FPO' ? 'dark' : 'green'}>{u[1]}</Badge></td><td>{u[2]}</td><td className="hi">{u[3]}</td><td className="text-ink-2">{u[4]}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
        <p className="px-5 md:px-6 py-4 text-[12px] text-ink-3 border-t border-line">Sample users and counts for the prototype.</p>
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
    </div>
  )
}


