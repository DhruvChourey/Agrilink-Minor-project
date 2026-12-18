import { useState } from 'react'
import { ArrowRight, PlusSquare, MessageSquare, Gavel, TrendingUp, LineChart, Truck, Package, Info, MapPin, Wallet } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { COMMODITIES, HISTORY, latest, change, forecastChange, rankMandis, FORECAST, commodity, modelLabel, FORECAST_NOTE, ADVICE_NOTE, hasAdvice } from '../../lib/data.js'
import { useModelInfo } from '../../lib/useModel.js'
import { isMine } from '../../lib/live.js'
import { inr, cx } from '../../lib/format.js'
import { Delta, Badge, Spark, Segmented, CountUp, Ico } from '../../components/ui.jsx'
import { NOTE } from '../../components/AppShell.jsx'
import { PriceChart } from '../../components/PriceChart.jsx'


const TINT = { haldi: 'bg-gradient-to-br from-haldi-100 to-transparent', green: 'bg-gradient-to-br from-leaf-soft to-transparent', clay: 'bg-gradient-to-br from-clay-soft to-transparent', sky: 'bg-gradient-to-br from-sky-soft to-transparent' }

export default function Dashboard() {
  const { state, t, actions } = useStore()
  const model = useModelInfo()
  const [cid, setCid] = useState('onion')
  const [demoSms, setSms] = useState(true)
  // Live: the switch pauses or resumes all of this person's alerts
  const sms = state.live ? state.alerts.some((a) => a.on) : demoSms
  const toggleSms = () => (state.live ? actions.setAlerts(state.alerts.map((a) => a.id), !sms) : setSms(!sms))
  const hi = state.lang === 'hi'
  const c = commodity(cid)
  const now = latest(cid, 'indore')
  const fch = forecastChange(cid, 'indore')
  const advised = hasAdvice(cid, 'indore')
  const hold = advised && fch > 3
  const ranked = rankMandis(cid, 20)
  const myLots = state.listings.filter((l) => isMine(l, state.user))
  const openBids = state.bids.filter((b) => b.status === 'PENDING' && myLots.some((l) => l.id === b.lid))
  const bestBid = openBids.reduce((m, b) => Math.max(m, b.price), 0)
  const hour = new Date().getHours()
  const greet = hour < 12 ? t('Good morning') : hour < 17 ? (hi ? 'नमस्ते' : 'Good afternoon') : hi ? 'शुभ संध्या' : 'Good evening'

  return (
    <div>
      <section className="relative overflow-hidden rounded-3xl mb-6 p-6 md:p-8 text-white bg-[linear-gradient(120deg,rgb(var(--brand-800))_0%,rgb(var(--brand-700))_45%,rgb(var(--brand-600))_75%,rgb(var(--brand-500))_100%)] shadow-pop" data-anim>
        <span className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-haldi/40 blur-3xl" />
        <span className="absolute right-40 -bottom-28 h-64 w-64 rounded-full bg-[#78B0E2]/30 blur-3xl" />
        <svg className="absolute right-0 bottom-0 h-full w-1/2 opacity-[.14]" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M0 ${200 - i * 18} C120 ${160 - i * 22} 260 ${210 - i * 20} 400 ${150 - i * 18}`} fill="none" stroke="#fff" strokeWidth="1.2" />)}
        </svg>
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-white/65 text-[14px]">{new Date().toLocaleDateString(hi ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h1 className="mt-1 text-[30px] md:text-[40px] font-semibold tracking-[-0.035em] leading-[1.05]">{greet}, {state.user.name.split(' ')[0]}</h1>
            <p className="mt-2 text-white/75 max-w-[52ch]">{fch == null ? t(FORECAST_NOTE) : !advised ? t(ADVICE_NOTE) : <>{hi ? c.hi : c.en} {hi ? 'का भाव' : 'is'} {hold ? (hi ? 'बढ़ने की उम्मीद है — 3–4 दिन रुकना फ़ायदेमंद हो सकता है।' : 'expected to rise this week — holding 3–4 days may pay more.') : (hi ? 'स्थिर है — आज बेचना ठीक है।' : 'steady — selling today is fine.')}</>}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="#best-mandi" className="btn bg-white/10 border border-white/20 backdrop-blur hover:bg-white/20"><MapPin size={16} />{t('Best mandi')}</a>
            <a href="#new-listing" className="btn btn-haldi shine"><PlusSquare size={17} />{t('Create listing')}</a>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[
          [MapPin, 'haldi', 'Best net today', inr(ranked[0].net), `${hi ? ranked[0].hi : ranked[0].en} · 20 qtl`],
          [TrendingUp, fch >= 0 ? 'green' : 'clay', '7-day outlook', fch == null ? '—' : (fch >= 0 ? '+' : '') + fch.toFixed(1) + '%', fch == null ? 'After 7 live days' : hi ? c.hi : c.en],
          [Gavel, 'sky', t('Open bids'), String(openBids.length), bestBid ? `best ${inr(bestBid)}` : 'none yet'],
          [Wallet, 'clay', state.live ? 'Order value' : 'Sold this month', inr(state.orders.filter((o) => isMine(o, state.user)).reduce((s, o) => s + o.price * o.qty, 0)), `${state.orders.filter((o) => isMine(o, state.user)).length} orders`],
        ].map(([I, hue, l, v, s]) => (
          <div key={l} className={cx('card lift p-4 flex items-center gap-3.5 overflow-hidden', TINT[hue])} data-anim>
            <Ico icon={I} hue={hue} size={17} className="!h-11 !w-11 !rounded-2xl" />
            <div className="min-w-0"><div className="text-[12px] text-ink-3 truncate">{l}</div><div className="num text-[19px] font-semibold leading-tight">{v}</div><div className="text-[12px] text-ink-3 truncate">{s}</div></div>
          </div>
        ))}
      </div>

      <div className="mb-6 overflow-x-auto -mx-4 px-4" data-anim>
        <Segmented value={cid} onChange={setCid} options={COMMODITIES.map((x) => ({ value: x.id, label: hi ? x.hi : x.en }))} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card p-5 md:p-7" data-anim>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="label">{t("Today's modal price")} · {hi ? c.hi : c.en} · {hi ? 'इंदौर' : 'Indore'}</div>
              <div className="mt-2 flex items-baseline gap-3">
                <CountUp value={now.modal} format={inr} className="num text-[40px] md:text-[48px] font-semibold tracking-[-0.04em] leading-none" />
                <span className="text-ink-3 text-[14px]">/ qtl</span>
                <Delta v={change(cid, 'indore')} />
              </div>
              <div className="mt-2 text-[13px] text-ink-3 num">Min {inr(now.min)} · Max {inr(now.max)}{now.arrivals > 0 && ` · ${now.arrivals} qtl arrived`}</div>
            </div>
            {fch == null ? <div className="rounded-2xl px-4 py-3 max-w-[260px] bg-paper text-[13px] text-ink-2">{t(FORECAST_NOTE)}</div> : !advised ? (
              <div className="rounded-2xl px-4 py-3 max-w-[260px] bg-paper">
                <div className="text-[13px] text-ink-2">{t('7-day forecast')}: <span className="num">{fch > 0 ? '+' : ''}{fch.toFixed(1)}%</span> → <span className="num">{inr(FORECAST[cid].indore[6].modal)}</span></div>
                <div className="text-[12px] text-ink-3 mt-1">{t(ADVICE_NOTE)}</div>
              </div>
            ) : (
            <div className={cx('rounded-2xl px-4 py-3 max-w-[260px]', hold ? 'bg-haldi-100' : 'bg-up/10')}>
              <div className={cx('text-[15px] font-semibold', hold ? 'text-haldi-ink' : 'text-up')}>{hold ? t('Hold for 3–4 days') : t('Sell today')}</div>
              <div className="text-[13px] text-ink-2 mt-0.5">{t('7-day forecast')}: <span className="num">{fch > 0 ? '+' : ''}{fch.toFixed(1)}%</span> → <span className="num">{inr(FORECAST[cid].indore[6].modal)}</span></div>
            </div>
            )}
          </div>
          <div className="mt-6"><PriceChart cid={cid} mid="indore" days={30} height={340} /></div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-ink-3">
            <span className="flex items-center gap-1.5"><i className="w-4 h-0.5 bg-field inline-block" />Last 30 days</span>
            {fch != null && <>
              <span className="flex items-center gap-1.5"><i className="w-4 h-0.5 bg-haldi-600 inline-block" />Forecast · {modelLabel(model)}</span>
              <span className="flex items-center gap-1.5"><i className="w-4 h-2 bg-haldi/25 inline-block" />Likely range</span>
            </>}
          </div>
        </section>

        <div className="grid gap-5 content-start">
          <a href="#best-mandi" className="group rounded-2xl bg-field text-white p-6 block lift shine" data-anim>
            <div className="text-[13px] text-white/60">{t('Recommended mandi')} · 20 qtl</div>
            <div className="mt-2 text-[26px] font-semibold tracking-tight">{hi ? ranked[0].hi : ranked[0].en}</div>
            <div className="num text-haldi text-[18px]">{inr(ranked[0].net)} <span className="text-white/60 text-[13px]">{t('Net after transport')}</span></div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-[12px]">
              {[[t('Distance'), ranked[0].km + ' km'], [t('Transport'), inr(ranked[0].transport)], [t('Gross'), inr(ranked[0].gross)]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white/[0.07] p-2.5"><div className="text-white/55">{k}</div><div className="num mt-0.5">{v}</div></div>
              ))}
            </div>
            <div className="mt-4 text-[13px] text-white/70 flex items-center gap-1.5">{inr(ranked[0].net - ranked[1].net)} more than {hi ? ranked[1].hi : ranked[1].en} <ArrowRight size={14} className="transition group-hover:translate-x-1" /></div>
          </a>

          <a href="#listings" className="card lift p-6 block" data-anim>
            <div className="flex items-center justify-between"><div className="label">{t('Open bids')}</div><Ico icon={Gavel} hue="sky" size={15} className="!h-8 !w-8 !rounded-lg" /></div>
            <div className="mt-2 flex items-baseline gap-2"><span className="num text-[32px] font-semibold">{openBids.length}</span><span className="text-[13px] text-ink-2">on {myLots.filter((l) => l.status === 'OPEN').length} {t('Active listings').toLowerCase()}</span></div>
            {bestBid > 0 && <div className="mt-1 text-[13px] text-ink-2">Best <span className="num text-ink font-medium">{inr(bestBid)}</span> / qtl</div>}
          </a>

          <div className="card p-6" data-anim>
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-medium flex items-center gap-2"><MessageSquare size={16} className="text-field" />{t('SMS price alerts')}</div>
                <div className="text-[13px] text-ink-3 mt-0.5">to {state.user.phone}</div>
              </div>
              <button role="switch" aria-checked={sms} onClick={toggleSms} className={cx('relative h-7 w-12 rounded-full transition', sms ? 'bg-field' : 'bg-line')}>
                <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-[#fff] shadow transition-all', sms ? 'left-6' : 'left-1')} />
              </button>
            </div>
            <a href="#alerts" className="mt-4 block text-[13px] text-field font-medium">{state.alerts.filter((a) => a.on).length} alerts active · manage</a>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section className="card" data-anim>
          <div className="flex items-center justify-between px-5 md:px-6 pt-5 pb-3">
            <h2 className="font-semibold">Nearby mandis · {hi ? c.hi : c.en}</h2>
            <a href="#prices" className="text-[13px] text-field font-medium">{t('View all')}</a>
          </div>
          <div className="scroll-x">
            <table className="tbl">
              <thead><tr><th>{t('Mandi')}</th><th className="text-right">Modal</th><th className="text-right">Change</th><th className="text-right">{t('Distance')}</th><th className="text-right">{t('Net')} / qtl</th></tr></thead>
              <tbody>
                {ranked.slice(0, 6).map((m, i) => (
                  <tr key={m.id}>
                    <td><span className="font-medium">{hi ? m.hi : m.en}</span>{i === 0 && <Badge tone="haldi" className="ml-2">Best net</Badge>}</td>
                    <td className="text-right num">{inr(m.gross)}</td>
                    <td className="text-right"><Delta v={change(cid, m.id)} /></td>
                    <td className="text-right num text-ink-2">{m.km} km</td>
                    <td className="text-right num font-medium">{inr(m.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card p-5 md:p-6" data-anim>
          <h2 className="font-semibold mb-4">{t('Recent activity')}</h2>
          <ul className="space-y-4">
            {state.notifications.slice(0, 5).map((n) => { const [I, hue] = NOTE[n.kind] || [MessageSquare, 'green']; return (
              <li key={n.id} className="flex gap-3">
                <Ico icon={I} hue={hue} size={15} className="!h-8 !w-8 !rounded-lg" />
                <div className="text-[14px] leading-snug"><div>{n.text}</div><div className="text-[12px] text-ink-3 mt-0.5">{n.ch} · {n.at}</div></div>
              </li>
            ) })}
          </ul>
        </section>
      </div>

      <section className="mt-5" data-anim>
        <h2 className="font-semibold mb-3">{t('Your crops')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.user.crops.filter((id) => commodity(id)).map((id) => { const x = commodity(id); return (
            <button key={id} onClick={() => { setCid(id); scrollTo({ top: 0, behavior: 'smooth' }) }} className="card lift p-5 text-left">
              <div className="flex items-center justify-between"><span className="font-medium">{hi ? x.hi : x.en}</span><Delta v={change(id, 'indore')} /></div>
              <div className="mt-3 flex items-end justify-between">
                <div><div className="num text-[24px] font-semibold">{inr(latest(id, 'indore').modal)}</div><div className="text-[12px] text-ink-3">Indore · {t('per quintal')}</div></div>
                <Spark data={HISTORY[id].indore.slice(-30).map((d) => d.modal)} color={x.color} />
              </div>
            </button>
          ) })}
        </div>
      </section>
      <p className="mt-6 text-[12px] text-ink-3 flex items-center gap-1.5"><Info size={13} />{state.live ? 'Prices are from data.gov.in where the mandi reported; other days are filled in or sample data.' : 'Demo mode with sample prices.'} Forecast: {modelLabel}.</p>
    </div>
  )
}
