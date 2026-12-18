import { useMemo, useState } from 'react'
import { Search, Download, Cpu } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { COMMODITIES, MANDIS, latest, change, forecastChange, FORECAST, HISTORY, dayLabel, shortDate, modelLabel, FORECAST_NOTE, ADVICE_NOTE, hasAdvice, commodity, mandi } from '../../lib/data.js'
import { useModelInfo } from '../../lib/useModel.js'
import { inr, cx } from '../../lib/format.js'
import { PageHead, Delta, Segmented, Spark, Badge } from '../../components/ui.jsx'
import { PriceChart } from '../../components/PriceChart.jsx'

export default function Prices() {
  const { state, t, notify } = useStore()
  const model = useModelInfo()
  const percent = (v) => (v == null ? '—' : Number(v.toFixed(2)) + '%')
  const hi = state.lang === 'hi'
  const [cid, setCid] = useState('onion')
  const [mid, setMid] = useState('indore')
  const [days, setDays] = useState(30)
  const [cmp, setCmp] = useState([])
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('modal')
  const c = commodity(cid), m = mandi(mid)
  const fc = FORECAST[cid][mid] ?? []

  // "Live" only for mandis whose newest price really came from data.gov.in
  const liveDay = MANDIS.map((x) => latest(cid, x.id)).filter((d) => d.source === 'agmarknet').map((d) => d.date).sort().at(-1)
  const silent = MANDIS.filter((x) => latest(cid, x.id).source !== 'agmarknet' || latest(cid, x.id).date !== liveDay)
  const sample = MANDIS.some((x) => HISTORY[cid][x.id].some((d) => d.source === 'seed'))
  const sub = liveDay
    ? `Live data from data.gov.in (${shortDate(liveDay)}). ${silent.length ? `No report from ${silent.map((x) => x.en).join(', ')} for ${c.en}, so the last stored price is shown there. ` : ''}${sample ? 'Some older days are sample data.' : ''}`
    : 'Daily min, max and modal rates for every mandi and crop. Sample data (live sync from data.gov.in when an API key is set).'

  const rows = useMemo(() => {
    return MANDIS.filter((x) => (x.en + x.hi + x.district).toLowerCase().includes(q.toLowerCase()))
      .map((x) => ({ ...x, d: latest(cid, x.id), ch: change(cid, x.id), f: forecastChange(cid, x.id) }))
      .sort((a, b) => sort === 'modal' || (sort === 'forecast' && !hasAdvice(cid, a.id) && !hasAdvice(cid, b.id)) ? b.d.modal - a.d.modal : sort === 'change' ? b.ch - a.ch : sort === 'km' ? a.km - b.km : (b.f ?? -1e9) - (a.f ?? -1e9))
  }, [cid, q, sort])

  const toggle = (id) => setCmp((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 3 ? [...s, id] : s))

  return (
    <div>
      <PageHead title={t('Mandi prices')} sub={sub}>
        <button className="btn btn-ghost btn-sm" onClick={() => notify('CSV export runs on the API in the full build (GET /api/prices/latest).')}><Download size={15} />Export CSV</button>
      </PageHead>

      <div className="card p-4 md:p-5 mb-5 grid gap-3 md:grid-cols-[1fr_1fr_auto]" data-anim>
        <label><span className="label block mb-1">{t('Crop')}</span>
          <select className="select" value={cid} onChange={(e) => setCid(e.target.value)}>{COMMODITIES.map((x) => <option key={x.id} value={x.id}>{hi ? x.hi : x.en}</option>)}</select>
        </label>
        <label><span className="label block mb-1">{t('Mandi')}</span>
          <select className="select" value={mid} onChange={(e) => { setMid(e.target.value); setCmp((s) => s.filter((x) => x !== e.target.value)) }}>{MANDIS.map((x) => <option key={x.id} value={x.id}>{hi ? x.hi : x.en} · {x.district}</option>)}</select>
        </label>
        <div><span className="label block mb-1">Range</span>
          <Segmented value={days} onChange={setDays} options={[{ value: 14, label: '2W' }, { value: 30, label: '1M' }, { value: 60, label: '2M' }]} />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="card p-5 md:p-7" data-anim>
          <div className="flex flex-wrap justify-between gap-4">
            <div>
              <div className="label">{hi ? c.hi : c.en} · {hi ? m.hi : m.en}</div>
              <div className="mt-1 flex items-baseline gap-3"><span className="num text-[38px] font-semibold tracking-[-0.04em]">{inr(latest(cid, mid).modal)}</span><Delta v={change(cid, mid)} /></div>
            </div>
            <div className="text-right">
              <div className="label">{t('7-day forecast')}</div>
              {fc.length ? (<>
                <div className="mt-1 num text-[22px] font-semibold">{inr(fc[6].modal)}</div>
                <Delta v={forecastChange(cid, mid)} />
              </>) : <div className="mt-1 text-[13px] text-ink-3 max-w-[210px]">{t(FORECAST_NOTE)}</div>}
            </div>
          </div>
          <div className="mt-5"><PriceChart cid={cid} mid={mid} days={days} compare={cmp} height={320} /></div>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-ink-3 mr-1">Compare with</span>
            {MANDIS.filter((x) => x.id !== mid).map((x) => (
              <button key={x.id} onClick={() => toggle(x.id)} aria-pressed={cmp.includes(x.id)} className={cx('chip h-8 px-3 border transition', cmp.includes(x.id) ? 'bg-field text-white border-field' : 'bg-surface border-line text-ink-2 hover:border-ink/25')}>{hi ? x.hi : x.en}</button>
            ))}
          </div>
        </section>

        <div className="grid gap-5 content-start">
          <section className="card p-5" data-anim>
            <h2 className="font-semibold mb-3">Next 7 days</h2>
            {!fc.length && <p className="text-[13px] text-ink-3">{t(FORECAST_NOTE)}</p>}
            {fc.length > 0 && !hasAdvice(cid, mid) && <p className="text-[12px] text-ink-3 mb-2">{t(ADVICE_NOTE)}</p>}
            <ul className="divide-y divide-line">
              {fc.map((d, i) => (
                <li key={i} className="flex items-center justify-between py-2.5 text-[14px]">
                  <span className="text-ink-2 w-16">{d.date ? shortDate(d.date) : dayLabel(i + 1)}</span>
                  <span className="num text-ink-3 text-[12px]">{inr(d.lo)}–{inr(d.hi)}</span>
                  <span className="num font-medium">{inr(d.modal)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-2xl bg-field text-white p-5" data-anim>
            <div className="flex items-center gap-2 text-[13px] text-white/60"><Cpu size={15} />Forecast model</div>
            <div className="mt-2 font-semibold">{modelLabel(model)}</div>
            <div className="text-[13px] text-white/55">Error measured 7 days ahead, on real prices only</div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-[13px]">
              {[['MAPE · all crops', percent(model?.mape)], ['Naive · all crops', percent(model?.naiveMape)], [`MAPE · ${c.en}`, percent(model?.byCommodity.find((x) => x.commodity === cid)?.mape)], [`Naive · ${c.en}`, percent(model?.byCommodity.find((x) => x.commodity === cid)?.naiveMape)]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white/[0.07] p-2.5"><div className="text-white/55">{k}</div><div className="num mt-0.5">{v}</div></div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <section className="card mt-5" data-anim>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 md:px-6 pt-5 pb-3">
          <h2 className="font-semibold">All mandis · {hi ? c.hi : c.en} · today</h2>
          <div className="flex gap-2 flex-wrap">
            <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" /><input className="input h-9 pl-9 text-[14px] w-[200px]" placeholder={t('Search') + ' mandi'} value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <select className="select h-9 text-[14px] w-[170px]" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
              <option value="modal">Highest modal</option><option value="change">Biggest gain today</option>{rows.some((x) => hasAdvice(cid, x.id)) && <option value="forecast">Best 7-day outlook</option>}<option value="km">Nearest first</option>
            </select>
          </div>
        </div>
        <div className="scroll-x">
          <table className="tbl min-w-[760px]">
            <thead><tr><th>{t('Mandi')}</th><th>District</th><th className="text-right">Min</th><th className="text-right">Max</th><th className="text-right">Modal</th><th className="text-right">Today</th><th className="text-right">7-day</th><th>30-day trend</th></tr></thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id} className={cx('cursor-pointer', x.id === mid && '!bg-haldi-100/60')} onClick={() => { setMid(x.id); scrollTo({ top: 0, behavior: 'smooth' }) }}>
                  <td className="font-medium">{hi ? x.hi : x.en} {x.id === mid && <Badge tone="dark" className="ml-1">Viewing</Badge>}</td>
                  <td className="text-ink-2">{x.district}</td>
                  <td className="text-right num text-ink-2">{inr(x.d.min)}</td>
                  <td className="text-right num text-ink-2">{inr(x.d.max)}</td>
                  <td className="text-right num font-medium">{inr(x.d.modal)}</td>
                  <td className="text-right"><Delta v={x.ch} /></td>
                  <td className="text-right"><Delta v={x.f} /></td>
                  <td><Spark data={HISTORY[cid][x.id].slice(-30).map((d) => d.modal)} color={(x.f ?? x.ch) >= 0 ? '#1E7A46' : '#C2412D'} w={88} h={26} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-5 md:px-6 py-4 text-[12px] text-ink-3 border-t border-line">{liveDay ? 'Days without a report are filled in or, after a longer gap, sample data.' : 'Sample data shaped like the mandiprices and priceforecasts collections.'}</p>
      </section>
    </div>
  )
}
