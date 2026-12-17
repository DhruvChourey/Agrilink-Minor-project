import { useState } from 'react'
import { Trash2, Plus, MessageSquare } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { COMMODITIES, MANDIS, commodity, mandi, latest } from '../../lib/data.js'
import { inr, cx } from '../../lib/format.js'
import { PageHead, Badge, Segmented, Ico } from '../../components/ui.jsx'
import { NOTE } from '../../components/AppShell.jsx'


export default function Alerts() {
  const { state, t, notify, actions } = useStore()
  const hi = state.lang === 'hi'
  const [f, setF] = useState({ cid: 'onion', mid: 'indore', op: '>', price: '' })
  const [filter, setFilter] = useState('all')
  const now = latest(f.cid, f.mid).modal

  const add = async (e) => {
    e.preventDefault()
    if (!+f.price) return notify('Enter a price for the alert.', 'err')
    if (!(await actions.addAlert({ ...f, price: Math.round(+f.price) }))) return
    notify(`Alert set: ${commodity(f.cid).en} at ${mandi(f.mid).en} ${f.op === '>' ? 'above' : 'below'} ${inr(+f.price)}.`)
    setF({ ...f, price: '' })
  }
  const feed = state.notifications.filter((n) => filter === 'all' || (filter === 'sms' ? n.ch === 'SMS' : n.ch === 'App'))

  return (
    <div>
      <PageHead title={t('Alerts')} sub="Get an SMS when a price crosses your number, when a buyer bids, or when an order moves." />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
        <div className="grid gap-5">
          <form onSubmit={add} className="card p-5 md:p-6" data-anim noValidate>
            <h2 className="font-semibold mb-4">New price alert</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <select className="select" value={f.cid} onChange={(e) => setF({ ...f, cid: e.target.value })} aria-label="Crop">{COMMODITIES.map((c) => <option key={c.id} value={c.id}>{hi ? c.hi : c.en}</option>)}</select>
              <select className="select" value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} aria-label="Mandi">{MANDIS.map((m) => <option key={m.id} value={m.id}>{hi ? m.hi : m.en}</option>)}</select>
              <Segmented value={f.op} onChange={(op) => setF({ ...f, op })} options={[{ value: '>', label: 'Goes above' }, { value: '<', label: 'Falls below' }]} />
              <input id="alert-price" type="number" inputMode="numeric" className="input num" placeholder={`e.g. ${now + (f.op === '>' ? 100 : -100)}`} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} aria-label="Price per quintal" />
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-[13px] text-ink-3">Now <span className="num text-ink">{inr(now)}</span>/qtl</span>
              <button className="btn btn-primary btn-sm"><Plus size={15} />Add alert</button>
            </div>
          </form>

          <section className="card" data-anim>
            <h2 className="font-semibold px-5 md:px-6 pt-5 pb-2">Your alerts</h2>
            <ul className="divide-y divide-line">
              {state.alerts.length === 0 && <li className="px-5 md:px-6 py-4 text-[14px] text-ink-2">No alerts yet. Add one above.</li>}
              {state.alerts.map((a) => {
                const cur = latest(a.cid, a.mid).modal
                const hit = a.op === '>' ? cur > a.price : cur < a.price
                return (
                  <li key={a.id} className="flex items-center gap-4 px-5 md:px-6 py-4">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium">{hi ? commodity(a.cid).hi : commodity(a.cid).en} · {hi ? mandi(a.mid).hi : mandi(a.mid).en}</div>
                      <div className="text-[13px] text-ink-2">{a.op === '>' ? 'above' : 'below'} <span className="num">{inr(a.price)}</span> · now <span className="num">{inr(cur)}</span></div>
                    </div>
                    {hit && a.on && <Badge tone="haldi">Triggered today</Badge>}
                    <button role="switch" aria-checked={a.on} aria-label="Alert on" onClick={() => actions.setAlerts([a.id], !a.on)} className={cx('relative h-6 w-11 rounded-full transition shrink-0', a.on ? 'bg-field' : 'bg-line')}>
                      <span className={cx('absolute top-1 h-4 w-4 rounded-full bg-[#fff] transition-all', a.on ? 'left-6' : 'left-1')} />
                    </button>
                    <button onClick={() => actions.removeAlert(a.id)} className="h-9 w-9 grid place-items-center rounded-full hover:bg-paper text-ink-3" aria-label="Delete alert"><Trash2 size={16} /></button>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>

        <section className="card" data-anim>
          <div className="flex items-center justify-between px-5 md:px-6 pt-5 pb-3">
            <h2 className="font-semibold">History</h2>
            <Segmented value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'sms', label: 'SMS' }, { value: 'app', label: 'In-app' }]} />
          </div>
          <ul className="px-5 md:px-6 pb-3">
            {feed.map((n) => { const [I, hue] = NOTE[n.kind] || [MessageSquare, 'green']; return (
              <li key={n.id} className="flex gap-3 py-3.5 border-t border-line first:border-0">
                <Ico icon={I} hue={hue} />
                <div className="text-[14px] leading-snug flex-1"><div>{n.text}</div><div className="text-[12px] text-ink-3 mt-1">{n.at}</div></div>
                <Badge tone={n.ch === 'SMS' ? 'dark' : 'neutral'}>{n.ch}</Badge>
              </li>
            ) })}
          </ul>
        </section>
      </div>
    </div>
  )
}
