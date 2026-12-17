import { useState } from 'react'
import { PlusSquare, Gavel, Check, MessageSquare } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { commodity, latest } from '../../lib/data.js'
import { isMine } from '../../lib/live.js'
import { inr, cx, pct } from '../../lib/format.js'
import { PageHead, Badge, Segmented, Empty } from '../../components/ui.jsx'
import Modal from '../../components/Modal.jsx'

export default function MyListings() {
  const { state, t, notify, actions } = useStore()
  const [busy, setBusy] = useState(false)
  const hi = state.lang === 'hi'
  const [tab, setTab] = useState('OPEN')
  const mine = state.listings.filter((l) => isMine(l, state.user))
  const shown = mine.filter((l) => tab === 'ALL' || l.status === tab)
  const [sel, setSel] = useState(() => shown[0]?.id)
  const [confirm, setConfirm] = useState(null)
  const cur = mine.find((l) => l.id === sel) || shown[0]
  const bids = cur ? state.bids.filter((b) => b.lid === cur.id).sort((a, b) => b.price - a.price) : []
  const bench = cur ? latest(cur.cid, 'indore').modal : 0

  const accept = async () => {
    setBusy(true)
    const ok = await actions.acceptBid(cur.id, confirm.id)
    setBusy(false)
    if (!ok) return setConfirm(null)
    notify(`Order confirmed with ${confirm.buyer} at ${inr(confirm.price)}/qtl. SMS sent to both of you.`, 'sms')
    setConfirm(null)
  }

  return (
    <div>
      <PageHead title={t('My listings')} sub="Compare every bid with today's mandi rate and accept the one that pays most.">
        <a href="#new-listing" className="btn btn-primary btn-sm"><PlusSquare size={15} />{t('New listing')}</a>
      </PageHead>
      <div className="mb-5" data-anim>
        <Segmented value={tab} onChange={(v) => { setTab(v); setSel(null) }} options={[{ value: 'OPEN', label: `Open · ${mine.filter((l) => l.status === 'OPEN').length}` }, { value: 'SOLD', label: `Sold · ${mine.filter((l) => l.status === 'SOLD').length}` }, { value: 'ALL', label: 'All' }]} />
      </div>

      {shown.length === 0 ? <Empty title="Nothing here yet">Publish a lot to start getting bids.</Empty> : (
        <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)] items-start">
          <ul className="grid gap-3" data-anim>
            {shown.map((l) => {
              const c = commodity(l.cid)
              const n = state.bids.filter((b) => b.lid === l.id && b.status === 'PENDING').length
              const active = cur?.id === l.id
              return (
                <li key={l.id}>
                  <button onClick={() => setSel(l.id)} className={cx('w-full text-left rounded-2xl border p-4 transition', active ? 'bg-field text-white border-field' : 'bg-surface border-line hover:border-ink/25')}>
                    <div className="flex items-center justify-between">
                      <span className={cx('text-[12px] num', active ? 'text-white/55' : 'text-ink-3')}>{l.id}</span>
                      {l.status === 'SOLD' ? <Badge tone={active ? 'haldi' : 'green'}>Sold</Badge> : n > 0 ? <Badge tone="haldi">{n} bid{n > 1 ? 's' : ''}</Badge> : <Badge>No bids yet</Badge>}
                    </div>
                    <div className="mt-2 text-[17px] font-semibold">{hi ? c.hi : c.en} · {l.qty} qtl</div>
                    <div className={cx('text-[13px] mt-0.5', active ? 'text-white/65' : 'text-ink-2')}>Grade {l.grade} · floor <span className="num">{inr(l.floor)}</span></div>
                  </button>
                </li>
              )
            })}
          </ul>

          {cur && (
            <section className="card" data-anim key={cur.id}>
              <div className="p-5 md:p-6 border-b border-line flex flex-wrap justify-between gap-4">
                <div>
                  <div className="text-[13px] text-ink-3 num">{cur.id} · {cur.village}</div>
                  <h2 className="mt-1 text-[22px] font-semibold tracking-tight">{hi ? commodity(cur.cid).hi : commodity(cur.cid).en}, {cur.qty} qtl, Grade {cur.grade}</h2>
                  <p className="text-[14px] text-ink-2 mt-1">{cur.note}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 text-[13px]">
                  <div className="rounded-xl bg-paper p-3"><div className="text-ink-3">{t('Floor price')}</div><div className="num text-[17px] font-semibold mt-0.5">{inr(cur.floor)}</div></div>
                  <div className="rounded-xl bg-paper p-3"><div className="text-ink-3">Indore today</div><div className="num text-[17px] font-semibold mt-0.5">{inr(bench)}</div></div>
                </div>
              </div>

              <div className="p-5 md:p-6">
                <h3 className="font-semibold flex items-center gap-2 mb-4"><Gavel size={16} />Bids · highest first</h3>
                {bids.length === 0 ? <p className="text-ink-2 text-[14px]">No bids yet. Buyers can see this lot in the marketplace.</p> : (
                  <ul className="grid gap-2.5">
                    {bids.map((b, i) => {
                      const vs = ((b.price - bench) / bench) * 100
                      return (
                        <li key={b.id} className={cx('rounded-xl border p-4 flex flex-wrap items-center gap-4 justify-between', b.status === 'ACCEPTED' ? 'border-up/40 bg-up/5' : b.status === 'REJECTED' ? 'border-line opacity-55' : i === 0 ? 'border-haldi bg-haldi-100/40' : 'border-line')}>
                          <div className="min-w-[180px]">
                            <div className="font-medium">{b.buyer}</div>
                            <div className="text-[13px] text-ink-3">{b.city} · {b.at}</div>
                          </div>
                          <div className="flex items-center gap-5">
                            <div className="text-right">
                              <div className="num text-[18px] font-semibold">{inr(b.price)}</div>
                              <div className={cx('text-[12px] num', vs >= 0 ? 'text-up' : 'text-down')}>{pct(vs)} vs mandi</div>
                            </div>
                            <div className="text-right hidden sm:block">
                              <div className="text-[12px] text-ink-3">Lot total</div>
                              <div className="num text-[14px]">{inr(b.price * cur.qty)}</div>
                            </div>
                            {b.status === 'PENDING' && cur.status === 'OPEN' && <button onClick={() => setConfirm(b)} className={cx('btn btn-sm', i === 0 ? 'btn-primary' : 'btn-ghost')}><Check size={15} />{t('Accept bid')}</button>}
                            {b.status === 'ACCEPTED' && <Badge tone="green">Accepted</Badge>}
                            {b.status === 'REJECTED' && <Badge>Closed</Badge>}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {cur.status === 'SOLD' && <a href="#orders" className="mt-5 inline-flex text-[14px] font-medium text-field">Track the order →</a>}
              </div>
            </section>
          )}
        </div>
      )}

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Accept this bid?">
        {confirm && (
          <div>
            <div className="rounded-2xl bg-paper p-4 grid grid-cols-2 gap-3 text-[14px]">
              <div><div className="text-ink-3 text-[13px]">Buyer</div><div className="font-medium">{confirm.buyer}</div></div>
              <div><div className="text-ink-3 text-[13px]">Price</div><div className="num font-medium">{inr(confirm.price)} / qtl</div></div>
              <div><div className="text-ink-3 text-[13px]">Quantity</div><div className="num">{cur.qty} qtl</div></div>
              <div><div className="text-ink-3 text-[13px]">You receive</div><div className="num font-semibold">{inr(confirm.price * cur.qty)}</div></div>
            </div>
            <p className="mt-4 text-[14px] text-ink-2 flex gap-2"><MessageSquare size={16} className="mt-0.5 shrink-0 text-field" />The lot closes, other bids are declined, and both of you get an SMS with the order number.</p>
            <div className="mt-6 flex gap-2 justify-end">
              <button className="btn btn-ghost" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={accept} disabled={busy}>Confirm order</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
