import { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ArrowRight } from 'lucide-react'
import { SiteNav, SiteFooter, useLenis } from '../components/Site.jsx'
import { useModelInfo } from '../lib/useModel.js'

const NODES = [
  { id: 'client', x: 40, y: 150, w: 170, h: 74, t: 'React client', s: 'Tailwind · Chart.js · हिं/EN', dark: true },
  { id: 'api', x: 300, y: 150, w: 190, h: 74, t: 'Node.js + Express', s: 'JWT · RBAC · node-cron', dark: true },
  { id: 'db', x: 590, y: 40, w: 170, h: 74, t: 'MongoDB Atlas', s: '9 collections' },
  { id: 'ml', x: 590, y: 150, w: 170, h: 74, t: 'FastAPI ML', s: 'planned · XGBoost + LSTM', accent: true },
  { id: 'sms', x: 590, y: 260, w: 170, h: 74, t: 'SMS gateway', s: 'bids · alerts · orders' },
  { id: 'gov', x: 850, y: 90, w: 170, h: 74, t: 'data.gov.in', s: 'Agmarknet prices' },
  { id: 'osrm', x: 850, y: 210, w: 170, h: 74, t: 'OSRM', s: 'road distance' },
]
const EDGES = [['client', 'api', 'HTTPS / JSON'], ['api', 'db'], ['api', 'ml', 'REST'], ['api', 'sms'], ['api', 'gov', '06:00 cron'], ['ml', 'osrm']]

const COLLECTIONS = [
  ['users', 'phone, role, language, district, coordinates'], ['commodities', 'onion, tomato, potato, wheat, soybean'], ['mandis', 'district, lat, lng for routing'],
  ['mandiprices', 'min, max, modal per mandi-crop-day'], ['priceforecasts', '7-day predictions, model version'], ['listings', 'quantity, grade, floor price, status'],
  ['bids', 'bidPrice ≥ floorPrice, state'], ['orders', 'final price, total, delivery stage'], ['notifications', 'SMS and in-app audit log'],
]
const API = [
  ['POST', '/api/auth/login', 'Public', 'Check password, issue JWT with userId and role'],
  ['GET', '/api/prices/latest', 'All roles', 'Latest min, max, modal per mandi'],
  ['GET', '/api/prices/forecast', 'All roles', '7-day forecast (baseline-v0) and trend'],
  ['POST', '/api/listings', 'Farmer', 'Create a lot with floor price advisory'],
  ['GET', '/api/listings', 'All roles', 'Filter open lots by crop, grade, radius'],
  ['POST', '/api/listings/:id/bids', 'Buyer', 'Reject if bid < floor (HTTP 400); SMS farmer'],
  ['POST', '/api/listings/:id/bids/:bidId/accept', 'Farmer', 'Atomically create order, close lot'],
  ['GET', '/api/admin/metrics', 'Admin', 'Ingestion health, trades, model MAPE'],
]
const PLAN = [
  ['Requirements & survey', 0, 2], ['UI/UX & system design', 1, 2], ['Data pipeline & DB', 2, 3], ['Backend API & auth', 3, 3],
  ['ML forecasting service', 4, 3], ['Marketplace & bidding', 6, 2], ['Integration & testing', 8, 2], ['Deploy, report & demo', 10, 2],
]

export default function Platform() {
  useLenis()
  const model = useModelInfo()
  const percent = (v) => (v == null ? '—' : v + '%')
  const root = useRef(null)
  useGSAP(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.from('.pl-line > span', { yPercent: 110, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.2 })
    gsap.from('.arch-node', { opacity: 0, y: 14, stagger: 0.08, duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: '.arch', start: 'top 75%' } })
    gsap.utils.toArray('.arch-edge').forEach((p, i) => {
      const len = p.getTotalLength()
      gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.8, delay: 0.4 + i * 0.1, ease: 'power2.inOut', scrollTrigger: { trigger: '.arch', start: 'top 75%' } })
    })
    gsap.to('.arch-pulse', { strokeDashoffset: -40, duration: 1.4, repeat: -1, ease: 'none' })
    gsap.utils.toArray('[data-reveal]').forEach((el) => gsap.fromTo(el, { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 86%' } }))
    gsap.from('.plan-bar', { scaleX: 0, transformOrigin: 'left', stagger: 0.08, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: '.plan', start: 'top 75%' } })
  }, { scope: root })

  const node = (id) => NODES.find((n) => n.id === id)
  return (
    <div ref={root}>
      <SiteNav tone="dark" />
      <section className="bg-field-900 text-white pt-36 pb-20 grain relative overflow-hidden">
        <div className="wrap relative">
          <p className="text-[15px] text-white/55 mb-5">Platform</p>
          <h1 className="h-display text-[44px] md:text-[72px] max-w-[16ch]">
            <span className="split-line pl-line"><span>A MERN app with a</span></span>
            <span className="split-line pl-line"><span>separate forecasting brain.</span></span>
          </h1>
          <p className="mt-6 max-w-[56ch] text-white/70 text-[17px]">The marketplace runs on React, Express and MongoDB. Price forecasting and mandi ranking will move to a Python FastAPI service, so heavy model work never blocks a bid. Today the Node server does both, with a placeholder forecast.</p>
        </div>

        <div className="wrap mt-16 arch">
          <div className="rounded-3xl bg-white/[0.04] border border-white/10 p-4 md:p-8 overflow-x-auto">
            <svg viewBox="0 0 1060 370" className="min-w-[860px] w-full h-auto">
              {EDGES.map(([a, b, l]) => {
                const A = node(a), B = node(b)
                const x1 = A.x + A.w, y1 = A.y + A.h / 2, x2 = B.x, y2 = B.y + B.h / 2
                const mx = (x1 + x2) / 2
                const d = `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`
                return (
                  <g key={a + b}>
                    <path className="arch-edge" d={d} fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="1.5" />
                    <path className="arch-pulse" d={d} fill="none" stroke="rgb(var(--accent))" strokeWidth="1.8" strokeDasharray="4 36" opacity=".9" />
                    {l && <text x={mx} y={(y1 + y2) / 2 - 8} textAnchor="middle" fontSize="11.5" fill="rgba(255,255,255,.5)">{l}</text>}
                  </g>
                )
              })}
              {NODES.map((n) => (
                <g key={n.id} className="arch-node">
                  <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="14" fill={n.accent ? 'rgb(var(--accent))' : n.dark ? 'rgb(var(--brand-600))' : 'rgba(255,255,255,.06)'} stroke={n.accent ? 'none' : 'rgba(255,255,255,.16)'} />
                  <text x={n.x + 18} y={n.y + 31} fontSize="15" fontWeight="600" fill={n.accent ? 'rgb(var(--brand-800))' : '#fff'}>{n.t}</text>
                  <text x={n.x + 18} y={n.y + 52} fontSize="12" fill={n.accent ? 'rgba(14,43,32,.7)' : 'rgba(255,255,255,.55)'}>{n.s}</text>
                </g>
              ))}
            </svg>
          </div>
        </div>
      </section>

      <section className="bg-surface py-24">
        <div className="wrap grid gap-14 lg:grid-cols-2">
          <div data-reveal>
            <p className="text-[15px] text-ink-3 mb-3">Forecasting</p>
            <h2 className="text-[34px] md:text-[46px] font-semibold tracking-[-0.04em] leading-[1.03]">Planned: two models, blended 60 / 40.</h2>
            <p className="mt-5 text-ink-2 text-[17px] leading-relaxed">XGBoost will read lagged prices, rolling volatility and calendar features; an LSTM will keep the 7-day path smooth. Until then, baseline-v0 (placeholder) - XGBoost + LSTM ensemble planned - carries a moving average along the recent trend and is measured against a naive “price stays the same” forecast.</p>
            <div className="mt-8 grid grid-cols-2 gap-3">
              {[['MAPE', percent(model?.mape), 'baseline-v0, mostly sample prices'], ['Naive MAPE', percent(model?.naiveMape), 'price stays the same'], ['Model', 'v0', 'placeholder'], ['Horizon', '7 days', 'ahead']].map(([k, v, s]) => (
                <div key={k} className="card p-5"><div className="label">{k}</div><div className="num text-[30px] font-semibold tracking-tight mt-1">{v}</div><div className="text-[13px] text-ink-3">{s}</div></div>
              ))}
            </div>
          </div>
          <div data-reveal>
            <p className="text-[15px] text-ink-3 mb-3">Best-mandi rule</p>
            <h2 className="text-[34px] md:text-[46px] font-semibold tracking-[-0.04em] leading-[1.03]">Rank by what reaches the pocket.</h2>
            <div className="mt-7 rounded-2xl bg-field text-white p-6 md:p-7">
              <div className="num text-[17px] md:text-[19px] leading-relaxed">net / qtl = modal<sub className="text-white/50">expected</sub><br />− (road km × ₹/km ÷ qty)<br />− market fees (1%)</div>
            </div>
            <div className="mt-5 card p-5 text-[15px] text-ink-2 leading-relaxed">
              Example from testing: 20 qtl of onion from Dewas. Sehore quotes a higher gross rate, but at 112 km it nets less than <b className="text-ink">Indore at 38 km, which ranks first at ₹1,790/qtl net</b>. If OSRM is slow (&gt;3 s), distance falls back to Haversine × 1.28.
            </div>
          </div>
        </div>
      </section>

      <section className="bg-paper py-24">
        <div className="wrap">
          <div className="max-w-[640px]" data-reveal>
            <p className="text-[15px] text-ink-3 mb-3">Data model</p>
            <h2 className="text-[34px] md:text-[46px] font-semibold tracking-[-0.04em] leading-[1.03]">Nine collections in agrilink_db.</h2>
          </div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-reveal>
            {COLLECTIONS.map(([n, d]) => (
              <div key={n} className="card p-5"><div className="num font-medium text-field">{n}</div><div className="text-[14px] text-ink-2 mt-1">{d}</div></div>
            ))}
          </div>
          <p className="mt-4 text-[13px] text-ink-3">Compound unique index on {'{ mandiId, commodityId, date }'} keeps the daily sync idempotent.</p>

          <div className="mt-16 card overflow-hidden" data-reveal>
            <div className="px-5 md:px-6 py-4 font-semibold border-b border-line">REST API</div>
            <div className="scroll-x">
              <table className="tbl min-w-[780px]">
                <thead><tr><th>Method</th><th>Route</th><th>Role</th><th>What it does</th></tr></thead>
                <tbody>{API.map(([m, r, ro, d]) => (
                  <tr key={r + m}><td><span className={`chip num ${m === 'GET' ? 'bg-up/10 text-up' : 'bg-haldi-100 text-haldi-ink'}`}>{m}</span></td><td className="num text-[13px]">{r}</td><td className="text-ink-2">{ro}</td><td className="text-ink-2">{d}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface py-24 plan">
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-6 mb-10" data-reveal>
            <div>
              <p className="text-[15px] text-ink-3 mb-3">Delivery</p>
              <h2 className="text-[34px] md:text-[46px] font-semibold tracking-[-0.04em] leading-[1.03]">Twelve weeks, six sprints.</h2>
            </div>
            <p className="text-ink-2 max-w-[40ch]">Agile, two-week sprints from design approval to the final demo.</p>
          </div>
          <div className="card p-5 md:p-7 overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-[220px_repeat(12,1fr)] text-[12px] text-ink-3 mb-3">
                <span />{Array.from({ length: 12 }, (_, i) => <span key={i} className="text-center">W{i + 1}</span>)}
              </div>
              {PLAN.map(([n, s, d], i) => (
                <div key={n} className="grid grid-cols-[220px_repeat(12,1fr)] items-center py-2 border-t border-line">
                  <span className="text-[14px]">{n}</span>
                  <div className="relative h-7" style={{ gridColumn: `${s + 2} / span ${d}` }}>
                    <div className={`plan-bar absolute inset-0 rounded-lg ${i === PLAN.length - 1 ? 'bg-haldi' : 'bg-field'}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-field text-white">
        <div className="wrap py-20 grid md:grid-cols-[1.4fr_1fr] gap-8 items-end">
          <div data-reveal>
            <h2 className="text-[34px] md:text-[48px] font-semibold tracking-[-0.04em] leading-[1.03]">Harsh Yadav, Dhruv Chourey, Devanshu Shukla</h2>
            <p className="mt-4 text-white/65">Guided by Dr Leeladhar Chourasiya · Department of CSE, Acropolis Institute of Technology & Research, Indore</p>
          </div>
          <div className="flex md:justify-end" data-reveal><a href="#dashboard" className="btn btn-haldi h-12 px-6">Try the prototype <ArrowRight size={17} /></a></div>
        </div>
      </section>
      <SiteFooter />
    </div>
  )
}
