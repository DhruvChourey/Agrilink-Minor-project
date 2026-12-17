import { useMemo, useState } from 'react'
import { Search, SlidersHorizontal, MapPin, Gavel, AlertCircle, TrendingUp } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { COMMODITIES, commodity, latest, forecastChange } from '../../lib/data.js'
import { homeMandi } from '../../lib/live.js'
import { inr, cx } from '../../lib/format.js'
import { PageHead, Badge, Empty, Delta } from '../../components/ui.jsx'
import Modal from '../../components/Modal.jsx'

const SAMPLE_BUYER = { name: 'Shree Ganesh Traders', city: 'Indore' }

export default function Market() {
  const { state, t, notify, actions } = useStore()
  const hi = state.lang === 'hi'
  const buyer = state.live ? { name: state.user.displayName, city: state.user.city || state.user.district } : SAMPLE_BUYER
  const canBid = state.role === 'buyer'
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [crops, setCrops] = useState([])
  const [grade, setGrade] = useState('any')
  const [radius, setRadius] = useState(150)
  const [sort, setSort] = useState('new')
  const [showFilters, setShowFilters] = useState(false)
  const [bidOn, setBidOn] = useState(null)
  const [price, setPrice] = useState('')
  const [err, setErr] = useState('')

  const lots = useMemo(() => state.listings
    .filter((l) => l.status === 'OPEN')
    .filter((l) => !crops.length || crops.includes(l.cid))
    .filter((l) => grade === 'any' || l.grade === grade)
    .filter((l) => l.km == null || l.km <= radius)
    .filter((l) => (l.id + l.farmer + l.village + commodity(l.cid).en + commodity(l.cid).hi).toLowerCase().includes(q.toLowerCase()))
    .map((l) => {
      const bids = state.bids.filter((b) => b.lid === l.id && b.status === 'PENDING')
      // A buyer only gets their own bids from the server, so the lot carries the count and top bid
      return { ...l, count: l.bidCount ?? bids.length, top: l.topBid ?? bids.reduce((m, b) => Math.max(m, b.price), 0), bench: latest(l.cid, 'indore').modal }
    })
    .sort((a, b) => sort === 'new' ? b.created - a.created || b.id.localeCompare(a.id) : sort === 'near' ? (a.km ?? 1e9) - (b.km ?? 1e9) : sort === 'qty' ? b.qty - a.qty : (a.floor / a.bench) - (b.floor / b.bench)),
  [state.listings, state.bids, crops, grade, radius, q, sort])

  const open = (l) => { setBidOn(l); setPrice(String(Math.max(l.floor, l.top ? l.top + 10 : l.floor))); setErr('') }
  const submit = async (e) => {
    e.preventDefault()
    const p = +price
    if (!p) return setErr('Enter your bid per quintal')
    if (p < bidOn.floor) return setErr(`Bid rejected: ${inr(p)} is below the farmer's floor price of ${inr(bidOn.floor)}/qtl.`)
    setBusy(true)
    const ok = await actions.placeBid(bidOn.id, p, { buyer: buyer.name, city: buyer.city })
    setBusy(false)
    if (!ok) return
    notify(`Bid of ${inr(p)}/qtl placed on ${bidOn.id}. ${bidOn.farmer} has been sent an SMS.`, 'sms')
    setBidOn(null)
  }

  const filters = (
    <div className="grid gap-6">
      <div>
        <div className="text-[14px] font-medium mb-2">{t('Crop')}</div>
        <div className="flex flex-wrap gap-2">
          {COMMODITIES.map((c) => (
            <button key={c.id} onClick={() => setCrops((s) => s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id])} aria-pressed={crops.includes(c.id)}
              className={cx('chip h-8 px-3 border transition', crops.includes(c.id) ? 'bg-field text-white border-field' : 'bg-surface border-line text-ink-2 hover:border-ink/25')}>{hi ? c.hi : c.en}</button>
          ))}
        </div>
      </div>
      <div>
        <div className="text-[14px] font-medium mb-2">{t('Grade')}</div>
        <div className="grid grid-cols-4 gap-1.5">
          {['any', 'A', 'B', 'C'].map((g) => <button key={g} onClick={() => setGrade(g)} aria-pressed={grade === g} className={cx('h-9 rounded-lg border text-[13px] font-medium', grade === g ? 'bg-field text-white border-field' : 'border-line text-ink-2')}>{g === 'any' ? 'Any' : g}</button>)}
        </div>
      </div>
      <label className="block">
        <span className="flex justify-between text-[14px] font-medium mb-1"><span>Within</span><span className="num">{radius} km</span></span>
        <input type="range" min="10" max="250" step="10" value={radius} onChange={(e) => setRadius(+e.target.value)} className="w-full accent-field h-10" />
        <span className="text-[12px] text-ink-3">{state.live ? `of ${homeMandi(state.user).en} mandi (estimated road km)` : 'of Indore warehouse'}</span>
      </label>
      <button className="text-[13px] text-field font-medium text-left" onClick={() => { setCrops([]); setGrade('any'); setRadius(150); setQ('') }}>Clear filters</button>
    </div>
  )

  return (
    <div>
      <PageHead title={t('Marketplace')} sub="Open produce lots from farmers and FPOs. Bids must be at or above each lot's floor price." />

      <div className="flex flex-wrap gap-2 mb-5" data-anim>
        <div className="relative flex-1 min-w-[220px]"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" /><input className="input pl-10" placeholder="Search crop, village, FPO or lot ID" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select w-[190px]" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="new">Newest first</option><option value="near">Nearest first</option><option value="qty">Largest lots</option><option value="value">Floor vs mandi (lowest)</option>
        </select>
        <button className="btn btn-ghost lg:hidden" onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={16} />Filters</button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)] items-start">
        <aside className={cx('card p-5 lg:sticky lg:top-24', !showFilters && 'hidden lg:block')} data-anim>{filters}</aside>
        <div>
          <div className="text-[13px] text-ink-3 mb-3" data-anim>{lots.length} open lot{lots.length !== 1 && 's'}</div>
          {lots.length === 0 ? <Empty title="No lots match">Widen the distance or clear a filter.</Empty> : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {lots.map((l) => {
                const c = commodity(l.cid)
                const fc = forecastChange(l.cid, 'indore')
                return (
                  <article key={l.id} className="card overflow-hidden flex flex-col hover:shadow-pop transition-shadow" data-anim>
                    <div className="h-1.5" style={{ background: c.color }} />
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-center justify-between text-[12px] text-ink-3"><span className="num">{l.id}</span><span>{l.created === 0 ? 'Listed today' : `${-l.created}d ago`}</span></div>
                      <h3 className="mt-2 text-[19px] font-semibold tracking-tight">{hi ? c.hi : c.en} · <span className="num">{l.qty}</span> qtl</h3>
                      <div className="mt-1 text-[13px] text-ink-2 flex items-center gap-1.5"><MapPin size={13} />{l.village}{l.km != null && ` · ${l.km} km`}</div>
                      <div className="mt-1 text-[13px] text-ink-3">{l.farmer}</div>
                      <p className="mt-3 text-[13px] text-ink-2 line-clamp-2">{l.note}</p>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        <Badge>Grade {l.grade}</Badge>
                        {fc > 3 && <Badge tone="haldi"><TrendingUp size={12} />Rising {fc.toFixed(0)}%</Badge>}
                        {(l.isFpo ?? l.farmer.includes('FPO')) && <Badge tone="dark">FPO</Badge>}
                      </div>
                      <div className="mt-auto pt-5 grid grid-cols-3 gap-2 text-[12px]">
                        <div><div className="text-ink-3">Floor</div><div className="num text-[15px] font-semibold text-ink">{inr(l.floor)}</div></div>
                        <div><div className="text-ink-3">Mandi</div><div className="num text-[15px] text-ink-2">{inr(l.bench)}</div></div>
                        <div><div className="text-ink-3">Top bid</div><div className="num text-[15px] text-ink-2">{l.top ? inr(l.top) : '—'}</div></div>
                      </div>
                      {canBid && <button className="btn btn-primary w-full mt-4" onClick={() => open(l)}><Gavel size={16} />{t('Place bid')}{l.count > 0 && <span className="text-white/60 font-normal">· {l.count}</span>}</button>}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <Modal open={!!bidOn} onClose={() => setBidOn(null)} title={bidOn ? `Bid on ${bidOn.id}` : ''}>
        {bidOn && (
          <form onSubmit={submit} noValidate>
            <div className="rounded-2xl bg-paper p-4 text-[14px]">
              <div className="font-medium">{commodity(bidOn.cid).en}, {bidOn.qty} qtl, Grade {bidOn.grade}</div>
              <div className="text-ink-2 text-[13px]">{bidOn.farmer} · {bidOn.village}</div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
                <div><div className="text-ink-3">Floor</div><div className="num text-[15px] font-semibold">{inr(bidOn.floor)}</div></div>
                <div><div className="text-ink-3">Indore modal</div><div className="num text-[15px]">{inr(bidOn.bench)}</div></div>
                <div><div className="text-ink-3">Top bid</div><div className="num text-[15px]">{bidOn.top ? inr(bidOn.top) : '—'}</div></div>
              </div>
            </div>
            <label className="block mt-5">
              <span className="block text-[14px] font-medium mb-1.5">Your bid (₹ per quintal)</span>
              <input id="bid" type="number" inputMode="numeric" className={cx('input num text-[20px] h-14', err && 'border-down focus:border-down focus:ring-down/10')} value={price} onChange={(e) => { setPrice(e.target.value); setErr('') }} />
            </label>
            <div className="mt-2 flex gap-2">
              {[0, 20, 50].map((d) => { const v = Math.max(bidOn.floor, bidOn.top) + d; return <button type="button" key={d} onClick={() => { setPrice(String(v)); setErr('') }} className="chip h-8 px-3 bg-paper border border-line num">{inr(v)}</button> })}
            </div>
            {err && <div className="mt-3 rounded-xl bg-down/5 border border-down/25 text-down text-[13px] p-3 flex gap-2" role="alert"><AlertCircle size={16} className="shrink-0 mt-0.5" />{err}</div>}
            <div className="mt-4 flex justify-between text-[14px]"><span className="text-ink-2">Lot total</span><span className="num font-semibold">{inr((+price || 0) * bidOn.qty)}</span></div>
            {+price > 0 && <div className="mt-1 flex justify-between text-[13px]"><span className="text-ink-3">vs Indore mandi</span><Delta v={((+price - bidOn.bench) / bidOn.bench) * 100} /></div>}
            <div className="mt-6 flex gap-2 justify-end">
              <button type="button" className="btn btn-ghost" onClick={() => setBidOn(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>Submit bid</button>
            </div>
            <p className="mt-3 text-[12px] text-ink-3">Bidding as {buyer.name}, {buyer.city}. The server re-checks the floor price (HTTP 400 if below).</p>
          </form>
        )}
      </Modal>
    </div>
  )
}
