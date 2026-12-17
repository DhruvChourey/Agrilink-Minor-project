import { useEffect, useState } from 'react'
import { Route, Info } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { COMMODITIES, MANDIS, rankMandis, commodity, hasForecast, hasAdvice, FORECAST_NOTE, ADVICE_NOTE } from '../../lib/data.js'
import { inr, cx } from '../../lib/format.js'
import { api } from '../../lib/api.js'
import { originOf } from '../../lib/live.js'
import { PageHead, Badge, Segmented } from '../../components/ui.jsx'

const VEHICLES = [
  { id: 'trolley', label: 'Tractor trolley', rate: 22 },
  { id: 'ace', label: 'Mini truck', rate: 28 },
  { id: 'truck', label: '407 truck', rate: 35 },
]
const SAMPLE_FARM = { lat: 22.99, lng: 76.15 }

export default function BestMandi() {
  const { state, t, notify } = useStore()
  const hi = state.lang === 'hi'
  const [cid, setCid] = useState('onion')
  const [qty, setQty] = useState(20)
  const [veh, setVeh] = useState('ace')
  const [picked, setWhen] = useState('today')
  // Ranking on the forecast is offered only when it is accurate enough
  const canRankAhead = MANDIS.some((m) => hasAdvice(cid, m.id))
  const when = canRankAhead ? picked : 'today'
  const rate = VEHICLES.find((v) => v.id === veh).rate
  // Live: the server ranks, using road distance from OSRM
  const [server, setServer] = useState(null)
  useEffect(() => {
    if (!state.live) return
    let stale = false
    const id = setTimeout(() => {
      api('/prices/best-mandi', { method: 'POST', body: { commodity: cid, quantity: qty, ratePerKm: rate, useForecast: when === 'later', from: originOf(state.user) } })
        .then((res) => !stale && setServer(res))
        .catch((e) => !stale && notify(e.message, 'err'))
    }, 300)
    return () => { stale = true; clearTimeout(id) }
  }, [cid, qty, rate, when, state.live]) // eslint-disable-line
  const r = !state.live
    ? rankMandis(cid, qty, rate, when === 'later')
    : (server?.results ?? []).flatMap((x) => {
        const m = MANDIS.find((y) => y.id === x.mandi)
        return m ? [{ ...m, km: x.km, gross: x.gross, transport: x.transport, fees: x.fees, net: x.net }] : []
      })
  const FARM = (state.live && server?.from) || SAMPLE_FARM
  const maxG = Math.max(...r.map((x) => x.gross))
  const best = r[0]
  // "In 3 days" ranks these on today's price
  const waiting = when === 'later' ? MANDIS.filter((m) => !hasForecast(cid, m.id)) : []
  const anyForecast = MANDIS.some((m) => hasForecast(cid, m.id))
  const highestGross = [...r].sort((a, b) => b.gross - a.gross)[0]

  // simple equirectangular projection for the map
  const lats = MANDIS.map((m) => m.lat).concat(FARM.lat), lngs = MANDIS.map((m) => m.lng).concat(FARM.lng)
  const [minLa, maxLa, minLo, maxLo] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)]
  const P = (la, lo) => [40 + ((lo - minLo) / (maxLo - minLo)) * 420, 30 + ((maxLa - la) / (maxLa - minLa)) * 260]
  const farm = P(FARM.lat, FARM.lng)

  if (!best) {
    return (
      <div>
        <PageHead title={t('Best mandi')} sub="Ranking mandis by what you take home…" />
        <div className="card p-6 animate-pulse" aria-busy="true"><div className="h-64 rounded-xl bg-line" /></div>
      </div>
    )
  }

  return (
    <div>
      <PageHead title={t('Best mandi')} sub="Mandis ranked by what you actually take home: expected modal price minus road transport and market fees." />

      <div className="card p-5 mb-5 grid gap-4 lg:grid-cols-4" data-anim>
        <label><span className="label block mb-1">{t('Crop')}</span>
          <select className="select" value={cid} onChange={(e) => setCid(e.target.value)}>{COMMODITIES.map((x) => <option key={x.id} value={x.id}>{hi ? x.hi : x.en}</option>)}</select>
        </label>
        <label><span className="label flex justify-between mb-1"><span>{t('Quantity')}</span><span className="num text-ink">{qty} qtl</span></span>
          <input type="range" min="2" max="100" value={qty} onChange={(e) => setQty(+e.target.value)} className="w-full accent-field h-11" />
        </label>
        <label><span className="label block mb-1">Vehicle · ₹/km</span>
          <select className="select" value={veh} onChange={(e) => setVeh(e.target.value)}>{VEHICLES.map((v) => <option key={v.id} value={v.id}>{v.label} · ₹{v.rate}/km</option>)}</select>
        </label>
        <div><span className="label block mb-1">Price basis</span>
          <Segmented value={when} onChange={setWhen} options={canRankAhead ? [{ value: 'today', label: 'Sell today' }, { value: 'later', label: 'In 3 days' }] : [{ value: 'today', label: "Today's price" }]} />
        </div>
      </div>

      {!canRankAhead && (
        <p className="mb-4 text-[13px] text-ink-2 flex items-start gap-1.5"><Info size={14} className="mt-0.5 shrink-0" />
          <span>{t(anyForecast ? ADVICE_NOTE : FORECAST_NOTE)}. Mandis are ranked on today's modal prices.</span>
        </p>
      )}

      {waiting.length > 0 && (
        <p className="mb-4 text-[13px] text-ink-2 flex items-start gap-1.5"><Info size={14} className="mt-0.5 shrink-0" />
          <span>{t(FORECAST_NOTE)}. {waiting.length === MANDIS.length ? "Showing today's modal prices." : `Today's modal price is used for ${waiting.map((m) => (hi ? m.hi : m.en)).join(', ')}.`}</span>
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section className="card p-5 md:p-6" data-anim>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <h2 className="font-semibold">Ranked by net price</h2>
            <div className="flex gap-3 text-[12px] text-ink-3">
              <span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm bg-field inline-block" />{t('Net')}</span>
              <span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm bg-down/60 inline-block" />{t('Transport')}</span>
              <span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm bg-ink-3/40 inline-block" />{t('Fees')}</span>
            </div>
          </div>
          <ol className="space-y-4">
            {r.map((m, i) => (
              <li key={m.id}>
                <div className="flex items-center justify-between text-[14px] mb-1.5">
                  <span className="flex items-center gap-2"><span className="num text-ink-3 w-4">{i + 1}</span><span className="font-medium">{hi ? m.hi : m.en}</span><span className="text-ink-3">{m.km} km</span>{i === 0 && <Badge tone="haldi">Best</Badge>}</span>
                  <span className="num font-semibold">{inr(m.net)}</span>
                </div>
                <div className="flex h-3 rounded-full overflow-hidden bg-paper ml-6" style={{ width: `calc(${(m.gross / maxG) * 100}% - 24px)` }}>
                  <div className={cx('h-full transition-all duration-500', i === 0 ? 'bg-haldi' : 'bg-field')} style={{ width: `${(m.net / m.gross) * 100}%` }} />
                  <div className="h-full bg-down/60 transition-all duration-500" style={{ width: `${(m.transport / m.gross) * 100}%` }} />
                  <div className="h-full bg-ink-3/40" style={{ width: `${(m.fees / m.gross) * 100}%` }} />
                </div>
                <div className="ml-6 mt-1 text-[12px] text-ink-3 num">{inr(m.gross)} − {inr(m.transport)} − {inr(m.fees)}</div>
              </li>
            ))}
          </ol>
        </section>

        <div className="grid gap-5 content-start">
          <section className="card p-4" data-anim>
            <div className="flex items-center justify-between px-1 pb-2"><h2 className="font-semibold">Routes from your farm</h2><span className="text-[12px] text-ink-3 flex items-center gap-1"><Route size={13} />OSRM road distance</span></div>
            <svg viewBox="0 0 500 320" className="w-full h-auto rounded-xl bg-paper">
              <defs><pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgb(var(--line))" /></pattern></defs>
              <rect width="500" height="320" fill="url(#g)" />
              {r.map((m) => { const [x, y] = P(m.lat, m.lng); const b = m.id === best.id; const mx = (x + farm[0]) / 2, my = (y + farm[1]) / 2 - 30; return (
                <path key={m.id} d={`M${farm[0]} ${farm[1]} Q${mx} ${my} ${x} ${y}`} fill="none" stroke={b ? 'rgb(var(--accent-600))' : 'rgb(var(--chart-ink))'} strokeOpacity={b ? 1 : 0.18} strokeWidth={b ? 2.5 : 1.2} strokeDasharray={b ? '' : '4 4'} />
              ) })}
              {r.map((m) => { const [x, y] = P(m.lat, m.lng); const b = m.id === best.id; return (
                <g key={m.id}>
                  <circle cx={x} cy={y} r={b ? 9 : 6} fill={b ? 'rgb(var(--accent))' : 'rgb(var(--surface))'} stroke="rgb(var(--chart-ink))" strokeWidth="1.5" />
                  {(() => { const left = x > 400 || (Math.abs(x - farm[0]) < 60 && Math.abs(y - farm[1]) < 40 && x < farm[0]); const tx = left ? x - 12 : x + 12; const an = left ? 'end' : 'start'; return (<>
                    <text x={tx} y={y + 4} fontSize="12" fill="rgb(var(--ink))" fontWeight={b ? 600 : 400} textAnchor={an}>{hi ? m.hi : m.en}</text>
                    <text x={tx} y={y + 18} fontSize="10.5" fill="rgb(var(--ink-3))" textAnchor={an}>{inr(m.net)}</text>
                  </>) })()}
                </g>
              ) })}
              <rect x={farm[0] - 8} y={farm[1] - 8} width="16" height="16" rx="3" fill="rgb(var(--chart-ink))" />
              <text x={farm[0] + 12} y={farm[1] + 22} fontSize="11.5" fill="rgb(var(--chart-ink))" fontWeight="600">Your farm</text>
            </svg>
          </section>

          <section className="rounded-2xl bg-field text-white p-6" data-anim>
            <div className="text-[13px] text-white/60">Recommendation</div>
            <p className="mt-2 text-[18px] leading-snug">Take your {qty} qtl of {hi ? commodity(cid).hi : commodity(cid).en.toLowerCase()} to <b className="text-haldi">{hi ? best.hi : best.en}</b> by {VEHICLES.find((v) => v.id === veh).label.toLowerCase()} for about <span className="num">{inr(best.net * qty)}</span> net.</p>
            {highestGross.id !== best.id && (
              <p className="mt-3 text-[14px] text-white/70">{hi ? highestGross.hi : highestGross.en} quotes more ({inr(highestGross.gross)}), but {highestGross.km} km of haulage leaves you {inr(best.net - r.find((x) => x.id === highestGross.id).net)} / qtl less.</p>
            )}
            <div className="mt-5 rounded-xl bg-white/[0.07] p-3.5 text-[13px] text-white/80 num leading-relaxed">
              Net/qtl = modal − (km × ₹{rate} ÷ {qty} qtl) − 1% fee
            </div>
          </section>
          <p className="text-[12px] text-ink-3 flex items-start gap-1.5"><Info size={13} className="mt-0.5 shrink-0" />If OSRM times out, the service falls back to Haversine distance × 1.28 so advice never stalls.{' '}
            {!state.live ? 'Distances shown are sample values from Dewas.' : server.results.some((x) => x.distanceSource === 'estimate') ? 'Some distances above are these straight-line estimates.' : 'All distances above are OSRM road distances.'}</p>
        </div>
      </div>
    </div>
  )
}


