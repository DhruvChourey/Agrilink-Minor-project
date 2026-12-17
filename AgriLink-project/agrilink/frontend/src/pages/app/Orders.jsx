import { useState } from 'react'
import { Check, Truck, MessageSquare } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { commodity, dayLabel, STAGES } from '../../lib/data.js'
import { inr, cx } from '../../lib/format.js'
import { PageHead, Badge, Empty } from '../../components/ui.jsx'

export default function Orders() {
  const { state, t, notify, actions } = useStore()
  const [busy, setBusy] = useState(false)
  const hi = state.lang === 'hi'
  const orders = state.orders
  const [sel, setSel] = useState(orders[0]?.id)
  const o = orders.find((x) => x.id === sel) || orders[0]

  // Only the farmer or FPO of an order moves it on; buyers and admins watch
  const canAdvance = Boolean(o) && state.role === 'farmer' && o.mine !== false && o.stage < 3
  const sms = o && state.live ? state.notifications
    .filter((n) => n.orderId === o.oid && n.ch === 'SMS')
    .map((n) => ({ to: 'you', text: n.text, at: n.at }))
    .reverse() : o ? [
    { to: 'Farmer', text: `AgriLink: ${o.id} confirmed. ${o.buyer} buys ${o.qty} qtl ${commodity(o.cid).en} at Rs ${o.price}/qtl. Total Rs ${(o.price * o.qty).toLocaleString('en-IN')}.`, at: dayLabel(o.created) },
    { to: 'Buyer', text: `AgriLink: ${o.id} confirmed with ${o.farmer}. Pickup details shared in app.`, at: dayLabel(o.created) },
    ...(o.stage >= 1 ? [{ to: 'Buyer', text: `AgriLink: ${o.id} dispatched from farm. Vehicle MP09 xx 4412.`, at: dayLabel(o.created + 1) }] : []),
    ...(o.stage >= 3 ? [{ to: 'Farmer', text: `AgriLink: ${o.id} delivered and marked complete. Thank you.`, at: dayLabel(Math.min(0, o.created + 2)) }] : []),
  ] : []

  const advance = async () => {
    setBusy(true)
    const ok = await actions.advanceOrder(o.id)
    setBusy(false)
    if (ok) notify(`${o.id} moved to “${STAGES[o.stage + 1]}”. SMS sent.`, 'sms')
  }

  if (!o) return (<div><PageHead title={t('Orders')} /><Empty title="No orders yet">{state.role === 'buyer' ? 'An order appears here when a farmer accepts your bid.' : 'Accept a bid on one of your listings to create an order.'}</Empty></div>)

  return (
    <div>
      <PageHead title={t('Orders')} sub="Every accepted bid becomes an order tracked by both farmer and buyer, with an SMS at each step." />
      <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)_300px] items-start">
        <ul className="grid gap-3" data-anim>
          {orders.map((x) => (
            <li key={x.id}>
              <button onClick={() => setSel(x.id)} className={cx('w-full text-left rounded-2xl border p-4 transition', x.id === o.id ? 'bg-field text-white border-field' : 'bg-surface border-line hover:border-ink/25')}>
                <div className="flex justify-between items-center"><span className="num text-[13px] opacity-70">{x.id}</span><Badge tone={x.stage === 3 ? 'green' : 'haldi'}>{STAGES[x.stage]}</Badge></div>
                <div className="mt-2 font-semibold">{hi ? commodity(x.cid).hi : commodity(x.cid).en} · {x.qty} qtl</div>
                <div className={cx('text-[13px] mt-0.5', x.id === o.id ? 'text-white/65' : 'text-ink-2')}>{x.buyer} · <span className="num">{inr(x.price * x.qty)}</span></div>
              </button>
            </li>
          ))}
        </ul>

        <section className="card" data-anim key={o.id}>
          <div className="p-5 md:p-6 border-b border-line">
            <div className="text-[13px] text-ink-3 num">{o.id} · from {o.lid} · {dayLabel(o.created)}</div>
            <h2 className="mt-1 text-[22px] font-semibold tracking-tight">{commodity(o.cid).en}, {o.qty} qtl</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
              {[['Farmer', o.farmer], ['Buyer', o.buyer], ['Final price', inr(o.price) + '/qtl'], ['Total', inr(o.price * o.qty)]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-paper p-3"><div className="text-ink-3">{k}</div><div className="font-medium mt-0.5 truncate">{v}</div></div>
              ))}
            </div>
          </div>
          <div className="p-5 md:p-6">
            <h3 className="font-semibold mb-5">Status</h3>
            <ol className="relative">
              {STAGES.map((s, i) => {
                const doneS = i <= o.stage
                return (
                  <li key={s} className="flex gap-4 pb-7 last:pb-0 relative">
                    {i < STAGES.length - 1 && <span className={cx('absolute left-[15px] top-8 bottom-0 w-0.5', i < o.stage ? 'bg-field' : 'bg-line')} />}
                    <span className={cx('relative z-10 h-8 w-8 rounded-full grid place-items-center shrink-0 transition-colors', doneS ? 'bg-field text-haldi' : 'bg-surface border-2 border-line text-ink-3')}>
                      {doneS ? (i === o.stage && i < 3 ? <Truck size={15} /> : <Check size={15} strokeWidth={2.6} />) : <span className="num text-[12px]">{i + 1}</span>}
                    </span>
                    <div className="pt-1">
                      <div className={cx('font-medium', !doneS && 'text-ink-3')}>{s}</div>
                      <div className="text-[13px] text-ink-3">{doneS ? o.stageAt?.[i] ?? dayLabel(Math.min(0, o.created + i)) : 'Pending'}</div>
                    </div>
                  </li>
                )
              })}
            </ol>
            {canAdvance && <button className="btn btn-primary mt-6" onClick={advance} disabled={busy}>Mark as {STAGES[o.stage + 1].toLowerCase()}</button>}
            <p className="mt-3 text-[12px] text-ink-3">Payments and logistics are outside the pilot scope; status is updated by the farmer or FPO.</p>
          </div>
        </section>

        <section data-anim>
          <div className="mx-auto w-[280px] rounded-[38px] bg-[#141A16] p-2.5 shadow-pop">
            <div className="rounded-[30px] bg-[#F2F2EE] text-[#141A16] h-[520px] overflow-hidden flex flex-col">
              <div className="h-7 flex justify-center items-end"><span className="h-5 w-24 rounded-full bg-[#141A16]" /></div>
              <div className="px-4 py-3 text-center border-b border-black/5">
                <div className="mx-auto h-9 w-9 rounded-full bg-field text-haldi grid place-items-center"><MessageSquare size={16} /></div>
                <div className="text-[12px] font-medium mt-1">AGRLNK</div>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {sms.length === 0 && <div className="text-[11px] text-ink-3 text-center">No SMS for this order yet.</div>}
                {sms.map((m, i) => (
                  <div key={i}>
                    <div className="text-[10px] text-ink-3 text-center mb-1">{m.at} · to {m.to}</div>
                    <div className="bg-[#fff] rounded-2xl rounded-bl-md px-3 py-2 text-[12.5px] leading-snug shadow-card">{m.text}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="text-center text-[12px] text-ink-3 mt-3">SMS log · notifications collection</p>
        </section>
      </div>
    </div>
  )
}
