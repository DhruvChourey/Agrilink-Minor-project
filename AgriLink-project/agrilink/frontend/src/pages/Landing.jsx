import { useRef, useState } from 'react'
import { SplitText } from 'gsap/SplitText'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Preloader, shouldIntro } from '../components/fx.jsx'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ArrowRight, ArrowUpRight, Database, LineChart, MapPin, Gavel, Check, Minus, Sprout, ShoppingBasket, ShieldCheck, MessageSquare, Languages } from 'lucide-react'
import FieldScene from '../three/FieldScene.jsx'
import { SiteNav, SiteFooter, useLenis } from '../components/Site.jsx'
import { Delta, Spark } from '../components/ui.jsx'
import { COMMODITIES, MANDIS, HISTORY, FORECAST, latest, change, forecastChange, rankMandis, MODEL_LABEL, FORECAST_NOTE } from '../lib/data.js'
import { useModelInfo } from '../lib/useModel.js'
import { inr } from '../lib/format.js'
import { Aurora } from '../components/chrome.jsx'

export default function Landing() {
  useLenis()
  const root = useRef(null)
  const hero = useRef(null)
  const [intro] = useState(shouldIntro)
  const [ready, setReady] = useState(!intro)

  useGSAP(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return
    // hero copy
    gsap.registerPlugin(SplitText)
    const tl = gsap.timeline({ delay: intro ? 2.75 : 0.35 })
    tl.from('.hero-line > span', { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.09 })
      .from('.hero-fade', { y: 18, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08 }, '-=0.7')
      .from('.hero-card', { y: 30, opacity: 0, duration: 1, ease: 'power3.out' }, '-=0.4')

    // section headings: words rise out of a mask as they scroll in
    gsap.utils.toArray('[data-split]').forEach((el) => {
      SplitText.create(el, { type: 'lines,words', mask: 'lines', autoSplit: true, onSplit: (self) => gsap.from(self.words, { yPercent: 115, duration: 1, ease: 'expo.out', stagger: 0.035, scrollTrigger: { trigger: el, start: 'top 85%' } }) })
    })

    // big marquee: direction follows scroll, skews with scroll speed
    const rows = gsap.utils.toArray('.mq-row')
    const loops = rows.map((r, i) => (i % 2 ? gsap.fromTo(r, { xPercent: -50 }, { xPercent: 0, duration: 30, ease: 'none', repeat: -1 }) : gsap.to(r, { xPercent: -50, duration: 30, ease: 'none', repeat: -1 })))
    
    const skew = gsap.quickTo('.mq-wrap', 'skewX', { duration: 0.5, ease: 'power3.out' })
    ScrollTrigger.create({ trigger: '.mq', start: 'top bottom', end: 'bottom top', onUpdate: (self) => {
      const v = self.getVelocity()
      skew(gsap.utils.clamp(-8, 8, v / -300))
      loops.forEach((l) => l.timeScale(gsap.utils.clamp(1, 5, 1 + Math.abs(v) / 400) * (self.direction === 1 ? 1 : -1)))
    } })

    // ticker
    gsap.to('.ticker-track', { xPercent: -50, duration: 38, ease: 'none', repeat: -1 })

    // generic reveals
    gsap.utils.toArray('[data-reveal]').forEach((el) => {
      gsap.fromTo(el, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' } })
    })
    gsap.utils.toArray('[data-stagger]').forEach((el) => {
      gsap.fromTo(el.children, { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: el, start: 'top 82%' } })
    })

    const mm = gsap.matchMedia()
    mm.add('(min-width: 1024px)', () => {
      // ---- problem: pinned story
      const p = gsap.timeline({ scrollTrigger: { trigger: '.problem', start: 'top top', end: '+=160%', scrub: 0.8, pin: true } })
      p.from('.chain-node', { y: 40, opacity: 0, stagger: 0.12, duration: 0.6 })
        .from('.chain-link', { scaleX: 0, transformOrigin: 'left', stagger: 0.12, duration: 0.4 }, '<0.2')
        .fromTo('.share-farmer', { width: '100%' }, { width: '35%', duration: 1 }, '+=0.1')
        .fromTo('.share-label', { innerText: 100 }, { innerText: 35, snap: { innerText: 1 }, duration: 1 }, '<')
        .to('.chain-mid', { opacity: 0.12, y: 14, duration: 0.6 }, '+=0.3')
        .to('.chain-link', { opacity: 0.15, duration: 0.6 }, '<')
        .to('.story-a', { opacity: 0, y: -20, duration: 0.5 }, '<')
        .fromTo('.story-b', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5 }, '<0.2')
        .fromTo('.direct', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, transformOrigin: 'left', duration: 0.8 }, '<')
        .fromTo('.direct-tag', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 })

      // ---- how it works: horizontal track
      const track = document.querySelector('.how-track')
      const dist = () => track.scrollWidth - innerWidth + 64
      gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: { trigger: '.how', start: 'top top', end: () => '+=' + dist(), scrub: 0.7, pin: true, invalidateOnRefresh: true },
      })
    })

    // ---- product preview tilt
    gsap.fromTo('.tilt', { rotateX: 28, y: 80, scale: 0.92 }, { rotateX: 0, y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.preview', start: 'top 85%', end: 'top 15%', scrub: 0.6 } })
    gsap.from('.float-a', { y: 60, opacity: 0, scrollTrigger: { trigger: '.preview', start: 'top 40%', end: 'top 0%', scrub: 1 } })
    gsap.from('.float-b', { y: 100, opacity: 0, scrollTrigger: { trigger: '.preview', start: 'top 30%', end: 'top -10%', scrub: 1 } })

    // counters
    gsap.utils.toArray('[data-count]').forEach((el) => {
      const end = parseFloat(el.dataset.count), d = +(el.dataset.dec || 0)
      const o = { v: 0 }
      gsap.to(o, { v: end, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 88%' }, onUpdate: () => { el.textContent = o.v.toFixed(d) } })
    })

    // pins are created after some reveals, so re-sort by page position and re-measure
    ScrollTrigger.sort()
    ScrollTrigger.refresh()
    document.fonts?.ready.then(() => ScrollTrigger.refresh())
  }, { scope: root })

  return (
    <div ref={root}>
      {intro && !ready && <Preloader onDone={() => { setReady(true); ScrollTrigger.refresh() }} />}
      <SiteNav tone="dark" />
      <Hero heroRef={hero} intro={intro} />
      <Ticker />
      <Problem />
      <How />
      <Preview />
      <Marquee />
      <Numbers />
      <Compare />
      <Roles />
      <Cta />
      <SiteFooter />
    </div>
  )
}

/* ------------------------------------------------------------------ hero */
function Hero({ heroRef, intro }) {
  const best = rankMandis('onion', 20)[0]
  return (
    <section ref={heroRef} className="relative h-[100svh] min-h-[660px] bg-field-900 text-white overflow-hidden grain">
      <FieldScene className="canvas-host absolute inset-0" trigger={heroRef} delay={intro ? 2.3 : 0.2} />
      <div className="absolute inset-0 bg-gradient-to-r from-field-900 via-field-900/75 to-field-900/0 pointer-events-none md:via-field-900/55" />
      <div className="absolute inset-0 bg-field-900/45 md:hidden pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-field-900 to-transparent pointer-events-none" />

      <div className="wrap relative h-full flex flex-col justify-center pt-10">
        <p className="hero-fade flex items-center gap-2 text-[14px] text-white/70 mb-6">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full rounded-full bg-haldi opacity-60 animate-ping" /><span className="relative inline-flex h-2 w-2 rounded-full bg-haldi" /></span>
          Pilot across 8 Madhya Pradesh mandis · 5 crops
        </p>
        <h1 className="h-display text-[46px] sm:text-[64px] lg:text-[84px] max-w-[11.5ch]">
          <span className="split-line hero-line"><span>Sell at the</span></span>
          <span className="split-line hero-line"><span>right price,</span></span>
          <span className="split-line hero-line"><span className="text-white/55">in the right mandi.</span></span>
        </h1>
        <p className="hero-fade mt-7 max-w-[46ch] text-[17px] md:text-[18px] leading-relaxed text-white/75">
          AgriLink gives farmers and FPOs today's mandi rates, a 7-day price forecast and the mandi that pays most after transport — then lets verified buyers bid on their produce directly.
        </p>
        <div className="hero-fade mt-9 flex flex-wrap gap-3">
          <a href="#dashboard" data-magnetic className="btn btn-haldi h-12 px-6 shine">Open farmer dashboard <ArrowRight size={17} /></a>
          <a href="#market" data-magnetic className="btn btn-ghost-dark h-12 px-6">Browse as a buyer</a>
        </div>
      </div>

      <div className="hero-card hidden lg:block absolute right-8 xl:right-[max(32px,calc((100vw-1240px)/2+32px))] bottom-28 w-[330px] rounded-2xl bg-white/[0.07] backdrop-blur-xl border border-white/12 p-5 text-white">
        <div className="flex items-center justify-between text-[13px] text-white/60">
          <span>Onion · Indore mandi</span><span>Today, 06:00</span>
        </div>
        <div className="mt-3 flex items-end justify-between">
          <div>
            <div className="num text-[34px] font-semibold tracking-tight">{inr(latest('onion', 'indore').modal)}</div>
            <div className="text-[13px] text-white/60">modal price per quintal</div>
          </div>
          <Spark data={HISTORY.onion.indore.slice(-24).map((d) => d.modal).concat(FORECAST.onion.indore.map((d) => d.modal))} color="rgb(var(--accent))" w={110} h={42} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
          <div className="rounded-xl bg-white/[0.06] p-3">
            <div className="text-white/55">7-day outlook</div>
            {forecastChange('onion', 'indore') == null
              ? <div className="mt-1 text-[11px] leading-snug text-white/70">{FORECAST_NOTE}</div>
              : <div className="mt-1 num text-haldi font-medium">{forecastChange('onion', 'indore') >= 0 ? '+' : ''}{forecastChange('onion', 'indore').toFixed(1)}%</div>}
          </div>
          <div className="rounded-xl bg-white/[0.06] p-3">
            <div className="text-white/55">Best net, 20 qtl</div>
            <div className="mt-1 num font-medium">{best.en} {inr(best.net)}</div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Ticker() {
  const items = COMMODITIES.flatMap((c) => ['indore', 'ujjain', 'bhopal'].map((m) => ({ c, m: MANDIS.find((x) => x.id === m) })))
  const row = items.map(({ c, m }, i) => (
    <span key={i} className="flex items-center gap-3 px-7 whitespace-nowrap">
      <span className="text-white/55">{c.en} · {m.en}</span>
      <span className="num text-white">{inr(latest(c.id, m.id).modal)}</span>
      <Delta v={change(c.id, m.id)} className="!text-[12px] [&]:text-current" />
    </span>
  ))
  return (
    <div className="bg-field-900 border-t border-white/10 overflow-hidden py-4 text-[14px] [&_.text-up]:text-[#7FD49B] [&_.text-down]:text-[#FF9C85]">
      <div className="ticker-track flex w-max">{row}{row}</div>
    </div>
  )
}

/* ------------------------------------------------------------- problem */
function Problem() {
  const chain = ['Farmer', 'Commission agent', 'Trader / wholesaler', 'Retailer', 'Consumer']
  return (
    <section className="problem relative bg-surface min-h-screen flex items-center py-24 overflow-hidden">
      <div className="wrap grid gap-14 lg:grid-cols-[0.9fr_1.1fr] items-center">
        <div className="relative min-h-[300px]">
          <div className="story-a">
            <p className="text-[15px] text-ink-3 mb-4">The problem</p>
            <h2 className="text-[36px] md:text-[52px] font-semibold tracking-[-0.04em] leading-[1.02]">Most of the rupee never reaches the farm.</h2>
            <p className="mt-6 text-[17px] text-ink-2 max-w-[44ch] leading-relaxed">Small farmers sell at the nearest mandi without knowing prices elsewhere or where prices are heading. Every hand between farm and plate takes a margin.</p>
            <p className="mt-6 text-[13px] text-ink-3">Tomato, onion and potato. Source: RBI Working Paper 08/2024.</p>
          </div>
          <div className="story-b absolute inset-0 opacity-0 lg:opacity-0 max-lg:static max-lg:opacity-100 max-lg:mt-12">
            <p className="text-[15px] text-ink-3 mb-4">The AgriLink way</p>
            <h2 className="text-[36px] md:text-[52px] font-semibold tracking-[-0.04em] leading-[1.02]">Farmer sets the floor. Buyers compete.</h2>
            <p className="mt-6 text-[17px] text-ink-2 max-w-[44ch] leading-relaxed">Verified buyers bid on a listing at or above the farmer's floor price. The farmer compares each bid with live mandi rates and accepts the best one.</p>
          </div>
        </div>

        <div className="card p-6 md:p-9 bg-paper/60">
          <div className="grid grid-cols-5 gap-2 items-start relative">
            {chain.map((n, i) => (
              <div key={n} className={`chain-node relative flex flex-col items-center text-center ${i > 0 && i < 4 ? 'chain-mid' : ''}`}>
                <div className={`h-14 w-14 md:h-16 md:w-16 rounded-2xl grid place-items-center ${i === 0 ? 'bg-field text-haldi' : i === 4 ? 'bg-[#141A16] text-white' : 'bg-surface border border-line text-ink-2'}`}>
                  {i === 0 ? <Sprout size={24} /> : i === 4 ? <ShoppingBasket size={22} /> : <span className="num text-[15px]">{i}</span>}
                </div>
                <div className="mt-3 text-[12px] md:text-[13px] leading-tight text-ink-2">{n}</div>
                {i < 4 && <div className="chain-link absolute top-7 md:top-8 left-[calc(50%+34px)] w-[calc(100%-68px+0.5rem)] h-px bg-ink/25" />}
              </div>
            ))}
            <div className="direct absolute top-7 md:top-8 left-[10%] right-[10%] h-[3px] rounded bg-haldi opacity-0" />
            <div className="direct-tag absolute -top-3 left-1/2 -translate-x-1/2 opacity-0 bg-field text-white text-[12px] px-3 py-1 rounded-full whitespace-nowrap">Direct on AgriLink</div>
          </div>

          <div className="mt-12">
            <div className="flex justify-between text-[13px] text-ink-3 mb-2"><span>Share of the consumer price</span><span>₹100 at the shop</span></div>
            <div className="h-12 rounded-xl bg-surface border border-line overflow-hidden flex">
              <div className="share-farmer h-full bg-field text-white flex items-center px-4 text-[14px] whitespace-nowrap" style={{ width: '35%' }}>
                Farmer&nbsp;<span className="share-label num">35</span>%
              </div>
              <div className="flex-1 grid place-items-center overflow-hidden whitespace-nowrap text-[13px] text-ink-3 bg-[repeating-linear-gradient(135deg,rgb(var(--surface))_0_8px,rgb(var(--paper))_8px_16px)]">Margins along the chain</div>
            </div>
            <div className="mt-4 text-[14px] text-ink-2">Farmers receive about <b className="text-ink">33–37%</b> of what consumers pay for vegetables.</div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- how it works */
function How() {
  const steps = [
    { k: 'Collect', icon: Database, t: 'Daily mandi prices, cleaned', d: 'A scheduled job pulls arrivals and modal prices from data.gov.in (Agmarknet) at 06:00 IST, fills gaps and stores them in MongoDB.', v: <VCollect /> },
    { k: 'Forecast', icon: LineChart, t: 'Where prices go this week', d: 'Today a placeholder baseline (baseline-v0) estimates the modal price for the next 7 days and is measured against a naive forecast. An XGBoost + LSTM ensemble is planned.', v: <VForecast /> },
    { k: 'Recommend', icon: MapPin, t: 'The mandi that pays most, net', d: 'Mandis are ranked by net price after road transport (OSRM distance) and market fees — not by the headline rate.', v: <VRank /> },
    { k: 'Connect', icon: Gavel, t: 'Buyers bid on your lot', d: 'List with a floor price. Buyers bid at or above it, you get an SMS for every bid, and accept the best one in a tap.', v: <VBids /> },
  ]
  return (
    <section id="how" className="how relative bg-paper overflow-hidden">
      <div className="lg:h-screen flex flex-col justify-center py-24 lg:py-0">
        <div className="wrap mb-10 lg:mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[15px] text-ink-3 mb-3">How it works</p>
            <h2 data-split className="text-[36px] md:text-[52px] font-semibold tracking-[-0.04em] leading-[1.02] max-w-[16ch]">Price information, forecast and direct selling.</h2>
          </div>
          <p className="text-ink-2 max-w-[38ch] hidden lg:block">Scroll to walk through the four services that run behind every screen.</p>
        </div>
        <div className="how-track flex flex-col lg:flex-row gap-5 px-5 md:px-8 lg:pl-[max(32px,calc((100vw-1240px)/2+32px))] lg:w-max">
          {steps.map((s, i) => (
            <article key={s.k} className="card lg:w-[min(860px,78vw)] shrink-0 p-6 md:p-8 grid md:grid-cols-[1fr_1.15fr] gap-8 items-center">
              <div>
                <div className="flex items-center gap-3">
                  <span className="h-10 w-10 rounded-xl bg-field text-haldi grid place-items-center"><s.icon size={19} /></span>
                  <span className="text-[14px] text-ink-3">Step {i + 1} of 4 · {s.k}</span>
                </div>
                <h3 className="mt-6 text-[26px] md:text-[30px] font-semibold tracking-[-0.03em] leading-tight">{s.t}</h3>
                <p className="mt-3 text-ink-2 leading-relaxed">{s.d}</p>
              </div>
              <div className="rounded-xl bg-paper border border-line p-4 md:p-5 min-h-[260px]">{s.v}</div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function VCollect() {
  return (
    <div className="text-[13px]">
      <div className="flex justify-between text-ink-3 mb-3"><span>agmarknet · sync 06:00 IST</span><span className="text-up">● 8/8 mandis</span></div>
      <table className="w-full">
        <thead><tr className="text-ink-3 text-left"><th className="font-normal pb-2">Mandi</th><th className="font-normal pb-2 text-right">Min</th><th className="font-normal pb-2 text-right">Max</th><th className="font-normal pb-2 text-right">Modal</th></tr></thead>
        <tbody>
          {MANDIS.slice(0, 6).map((m) => { const d = latest('onion', m.id); return (
            <tr key={m.id} className="border-t border-line"><td className="py-2">{m.en}</td><td className="py-2 text-right num text-ink-2">{d.min}</td><td className="py-2 text-right num text-ink-2">{d.max}</td><td className="py-2 text-right num font-medium">{d.modal}</td></tr>
          ) })}
        </tbody>
      </table>
    </div>
  )
}

function VForecast() {
  const model = useModelInfo()
  const h = HISTORY.onion.indore.slice(-21).map((d) => d.modal)
  const f = FORECAST.onion.indore
  const all = [...h, ...f.map((d) => d.hi), ...f.map((d) => d.lo)]
  const min = Math.min(...all), max = Math.max(...all)
  const W = 400, H = 200, n = h.length + f.length
  const x = (i) => (i / (n - 1)) * W, y = (v) => H - 10 - ((v - min) / (max - min)) * (H - 30)
  const hp = h.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ')
  const fp = [h.at(-1), ...f.map((d) => d.modal)].map((v, i) => `${i ? 'L' : 'M'}${x(h.length - 1 + i)} ${y(v)}`).join(' ')
  const band = [...f.map((d, i) => `${i ? 'L' : 'M'}${x(h.length + i)} ${y(d.hi)}`), ...f.slice().reverse().map((d, i) => `L${x(n - 1 - i)} ${y(d.lo)}`)].join(' ') + 'Z'
  return (
    <div>
      <div className="flex justify-between text-[13px] mb-2"><span className="text-ink-3">Onion · Indore</span>{f.length > 0 && <span className="text-up num">{forecastChange('onion', 'indore') >= 0 ? '+' : ''}{forecastChange('onion', 'indore').toFixed(1)}% in 7 days</span>}</div>
      {!f.length && <div className="mb-2 text-[12px] text-ink-3">{FORECAST_NOTE}</div>}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <line x1={x(h.length - 1)} x2={x(h.length - 1)} y1="0" y2={H} stroke="rgb(var(--line))" strokeDasharray="3 4" />
        {f.length > 0 && <path d={band} fill="rgb(var(--accent))" opacity=".18" />}
        <path d={hp} fill="none" stroke="rgb(var(--chart-ink))" strokeWidth="2" />
        {f.length > 0 && <>
          <path d={fp} fill="none" stroke="rgb(var(--accent-600))" strokeWidth="2.2" strokeDasharray="5 4" />
          <text x={x(h.length - 1) + 6} y="14" fontSize="11" fill="rgb(var(--ink-3))">forecast</text>
        </>}
      </svg>
      <div className="mt-2 text-[12px] text-ink-3">{MODEL_LABEL}{model?.mape != null && ` · MAPE ${model.mape}% vs naive ${model.naiveMape}% on real prices`}</div>
    </div>
  )
}

function VRank() {
  const r = rankMandis('onion', 20).slice(0, 5)
  const max = r[0].net
  return (
    <div className="text-[13px]">
      <div className="flex justify-between text-ink-3 mb-3"><span>Onion · 20 qtl from Dewas</span><span>net ₹/qtl</span></div>
      <div className="space-y-2.5">
        {r.map((m, i) => (
          <div key={m.id}>
            <div className="flex justify-between mb-1"><span className={i === 0 ? 'font-medium' : ''}>{m.en} <span className="text-ink-3">· {m.km} km</span></span><span className="num">{inr(m.net)}</span></div>
            <div className="h-2 rounded-full bg-surface border border-line overflow-hidden"><div className={`h-full rounded-full ${i === 0 ? 'bg-haldi' : 'bg-field/70'}`} style={{ width: `${(m.net / max) * 100}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="mt-4 text-[12px] text-ink-3">Net = modal − (km × ₹28 ÷ qty) − 1% fee</div>
    </div>
  )
}

function VBids() {
  return (
    <div className="text-[13px] space-y-2.5">
      <div className="flex justify-between text-ink-3"><span>LST-1042 · Onion · 20 qtl</span><span>floor ₹1,820</span></div>
      {[['Shree Ganesh Traders', 1900, 'best'], ['FreshKart Retail', 1860], ['Mahakal Sabzi Co.', 1835], ['Unknown buyer', 1750, 'low']].map(([b, p, k]) => (
        <div key={b} className={`flex items-center justify-between rounded-xl px-3.5 py-3 border ${k === 'best' ? 'bg-surface border-haldi' : k === 'low' ? 'bg-down/5 border-down/20' : 'bg-surface border-line'}`}>
          <span>{b}</span>
          <span className="flex items-center gap-2">
            <span className={`num font-medium ${k === 'low' ? 'line-through text-down' : ''}`}>{inr(p)}</span>
            {k === 'best' && <span className="chip bg-field text-white">Accept</span>}
            {k === 'low' && <span className="text-down text-[12px]">below floor</span>}
          </span>
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------- preview */
function Preview() {
  const best = rankMandis('onion', 20)
  return (
    <section className="preview relative bg-field-900 text-white overflow-hidden grain pt-28 pb-32">
      <div className="wrap text-center" data-reveal>
        <p className="text-[15px] text-white/55 mb-3">The farmer dashboard</p>
        <h2 data-split className="text-[36px] md:text-[56px] font-semibold tracking-[-0.04em] leading-[1.02] max-w-[18ch] mx-auto">One screen to decide when and where to sell.</h2>
        <p className="mt-5 text-white/65 max-w-[52ch] mx-auto">Today's rate, the week ahead, the best mandi and live bids — in Hindi or English, with SMS when something changes.</p>
      </div>

      <div className="wrap mt-16 relative" style={{ perspective: '1600px' }}>
        <div className="tilt mx-auto max-w-[1040px] rounded-[22px] bg-paper text-ink p-3 md:p-4 shadow-[0_60px_120px_-30px_rgba(0,0,0,.6)] border border-white/10" style={{ transformStyle: 'preserve-3d' }}>
          <div className="flex items-center gap-1.5 px-2 pb-3"><span className="h-2.5 w-2.5 rounded-full bg-ink/15" /><span className="h-2.5 w-2.5 rounded-full bg-ink/15" /><span className="h-2.5 w-2.5 rounded-full bg-ink/15" /><span className="ml-3 text-[12px] text-ink-3">agrilink · farmer dashboard</span></div>
          <div className="grid md:grid-cols-[1.5fr_1fr] gap-3">
            <div className="card p-5">
              <div className="flex justify-between text-[13px] text-ink-3"><span>Onion · Indore</span><span>7-day forecast</span></div>
              <div className="mt-2 flex items-baseline gap-3"><span className="num text-[32px] font-semibold">{inr(latest('onion', 'indore').modal)}</span><Delta v={change('onion', 'indore')} /></div>
              <div className="mt-3"><VForecast /></div>
            </div>
            <div className="grid gap-3">
              <div className="card p-5 bg-field text-white border-field">
                <div className="text-[13px] text-white/60">Recommended mandi</div>
                <div className="mt-1 text-[22px] font-semibold">{best[0].en}</div>
                <div className="num text-haldi">{inr(best[0].net)} net / qtl</div>
                <div className="mt-3 text-[13px] text-white/60">{inr(best[0].net - best[1].net)} more than {best[1].en}</div>
              </div>
              <div className="card p-5">
                <div className="text-[13px] text-ink-3">Open bids on your lots</div>
                <div className="mt-1 flex items-baseline gap-2"><span className="num text-[28px] font-semibold">4</span><span className="text-[13px] text-ink-2">best {inr(1900)} / qtl</span></div>
              </div>
            </div>
          </div>
        </div>

        <div className="float-a hidden md:flex absolute left-[2%] top-[18%] items-center gap-3 rounded-2xl bg-surface text-ink px-4 py-3 shadow-pop">
          <MessageSquare size={18} className="text-field" />
          <div className="text-[13px] leading-tight"><div className="font-medium">SMS · AgriLink</div><div className="text-ink-2">New bid ₹1,900/qtl on LST-1042</div></div>
        </div>
        <div className="float-b hidden md:flex absolute right-[2%] bottom-[10%] items-center gap-3 rounded-2xl bg-haldi text-field px-4 py-3 shadow-pop">
          <Languages size={18} />
          <div className="text-[13px] leading-tight hi"><div className="font-semibold">आज का भाव</div><div>प्याज़ · इंदौर ₹1,850</div></div>
        </div>
      </div>
    </section>
  )
}

function Numbers() {
  const model = useModelInfo()
  const n = [
    { v: 5, l: 'pilot crops', s: 'onion, tomato, potato, wheat, soybean' },
    { v: 8, l: 'mandis in Madhya Pradesh', s: 'Malwa and Bhopal belts' },
    // Read from the API, so it is not animated like the fixed counts
    { live: model?.mape != null ? model.mape : '—', l: '% forecast MAPE · baseline-v0', s: model?.mape != null ? `placeholder, on real prices (naive ${model.naiveMape}%). XGBoost + LSTM ensemble planned` : MODEL_LABEL },
    { v: 7, l: 'day price horizon', s: 'refreshed every morning' },
  ]
  return (
    <section className="bg-surface border-b border-line">
      <div className="wrap grid grid-cols-2 lg:grid-cols-4 divide-x divide-line" data-stagger>
        {n.map((x) => (
          <div key={x.l} className="py-12 px-5 first:pl-0">
            <div className="text-[44px] md:text-[60px] font-semibold tracking-[-0.05em] leading-none num">{x.live !== undefined ? <span>{x.live}</span> : <span data-count={x.v} data-dec={x.d || 0}>{x.v}</span>}</div>
            <div className="mt-3 font-medium">{x.l}</div>
            <div className="mt-1 text-[14px] text-ink-3">{x.s}</div>
          </div>
        ))}
      </div>
      <p className="wrap pb-6 text-[12px] text-ink-3">The forecast figure is measured by the server on real market prices only.</p>
    </section>
  )
}

/* ------------------------------------------------------------- compare */
function Compare() {
  const cols = ['Live mandi prices', '7-day forecast', 'Transport-adjusted advice', 'Direct farmer bidding', 'Hindi + SMS']
  const rows = [
    ['e-NAM', [1, 0, 0, 1, 0], 'e-auction only once produce reaches the mandi'],
    ['Agmarknet', [2, 0, 0, 0, 0], 'raw price tables, no trading'],
    ['AgriBazaar', [0, 0, 0, 1, 0], 'built for bulk grain traders'],
    ['DeHaat', [0, 0, 0, 0, 1], 'price set by the platform'],
    ['Ninjacart', [0, 0, 0, 0, 0], 'farmer is a price-taker'],
    ['AgriLink', [2, 2, 2, 2, 2], 'all in one bilingual platform'],
  ]
  const cell = (v) => v === 2 ? <span className="inline-flex items-center gap-1.5 text-up"><Check size={16} strokeWidth={2.4} />Yes</span> : v === 1 ? <span className="text-ink-2">Partly</span> : <Minus size={16} className="text-ink-3/60" />
  return (
    <section id="compare" className="relative overflow-hidden bg-surface py-24 md:py-32">
      <Aurora className="absolute inset-0" strength={0.7} />
      <div className="wrap relative">
        <div className="grid lg:grid-cols-[1fr_1.6fr] gap-10 mb-12">
          <div data-reveal>
            <p className="text-[15px] text-ink-3 mb-3">Why AgriLink</p>
            <h2 data-split className="text-[36px] md:text-[48px] font-semibold tracking-[-0.04em] leading-[1.02]">Existing tools solve one piece each.</h2>
          </div>
          <p className="text-ink-2 text-[17px] leading-relaxed self-end max-w-[54ch]" data-reveal>We surveyed five widely used platforms. None combines live prices, a short-term forecast, transport-adjusted mandi advice and direct bidding in one simple, bilingual place. That gap is what AgriLink is built for.</p>
        </div>
        <div className="card overflow-hidden" data-reveal>
          <div className="scroll-x">
            <table className="tbl min-w-[860px]">
              <thead><tr><th className="w-[200px]">Platform</th>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>
                {rows.map(([n, v, note]) => (
                  <tr key={n} className={n === 'AgriLink' ? '!bg-field text-white [&_td]:border-0 [&_.text-up]:text-haldi' : ''}>
                    <td><div className="font-medium">{n}</div><div className={`text-[12px] ${n === 'AgriLink' ? 'text-white/60' : 'text-ink-3'}`}>{note}</div></td>
                    {v.map((x, i) => <td key={i}>{cell(x)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}

/* --------------------------------------------------------------- roles */
function Roles() {
  const roles = [
    { hue: 'bg-leaf-soft text-leaf', bar: 'bg-leaf', icon: Sprout, h: 'Farmers & FPOs', d: 'Know today\'s rate, the week ahead and the best mandi before loading the trolley.', l: ['Price dashboard in Hindi or English', 'Floor price suggested from live rates', 'Compare bids with mandi benchmark', 'SMS for bids and price alerts'], href: '#dashboard', cta: 'Farmer dashboard' },
    { hue: 'bg-haldi-100 text-haldi-ink', bar: 'bg-haldi', icon: ShoppingBasket, h: 'Buyers & traders', d: 'Source graded lots straight from farms and FPOs, with the mandi rate beside every listing.', l: ['Filter by crop, grade and distance', 'Bid at or above the floor price', 'Order tracking to delivery', 'Buy directly from farmers and FPOs'], href: '#market', cta: 'Open marketplace' },
    { hue: 'bg-sky-soft text-sky', bar: 'bg-sky', icon: ShieldCheck, h: 'Administrators', d: 'Keep data fresh and trades healthy across mandis, crops and users.', l: ['Daily ingestion health', 'Forecast accuracy (MAPE) tracking', 'Mandi and commodity master data', 'Trade volume analytics'], href: '#admin', cta: 'Admin console' },
  ]
  return (
    <section id="roles" className="relative overflow-hidden bg-paper py-24 md:py-32">
      <Aurora className="absolute inset-0" />
      <div className="wrap relative">
        <div className="max-w-[640px] mb-12" data-reveal>
          <p className="text-[15px] text-ink-3 mb-3">Built for every side of the trade</p>
          <h2 data-split className="text-[36px] md:text-[48px] font-semibold tracking-[-0.04em] leading-[1.02]">Three roles, one source of truth.</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-5" data-stagger>
          {roles.map((r) => (
            <a key={r.h} href={r.href} data-cursor="Open" className="group card p-7 flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-pop">
              <span className={`absolute inset-x-0 top-0 h-1 ${r.bar} origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500`} />
              <span className={`h-12 w-12 rounded-2xl grid place-items-center ${r.hue} transition-transform duration-500 group-hover:rotate-[-6deg] group-hover:scale-110`}><r.icon size={22} /></span>
              <h3 className="mt-6 text-[22px] font-semibold tracking-tight">{r.h}</h3>
              <p className="mt-2 text-ink-2 leading-relaxed">{r.d}</p>
              <ul className="mt-6 space-y-2.5 text-[14px] flex-1">
                {r.l.map((x) => <li key={x} className="flex gap-2.5"><Check size={16} className="text-up mt-0.5 shrink-0" />{x}</li>)}
              </ul>
              <span className="mt-8 inline-flex items-center gap-1.5 font-medium text-field">{r.cta} <ArrowUpRight size={16} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></span>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

function Cta() {
  return (
    <section className="bg-haldi text-field">
      <div className="wrap py-20 md:py-24 grid md:grid-cols-[1.4fr_1fr] gap-8 items-end">
        <h2 className="text-[36px] md:text-[56px] font-semibold tracking-[-0.045em] leading-[1]" data-reveal>Walk through the prototype — list a lot, bid on it, close the order.</h2>
        <div className="flex flex-wrap gap-3 md:justify-end" data-reveal>
          <a href="#login" data-magnetic className="btn btn-primary h-12 px-6">Sign in <ArrowRight size={17} /></a>
          <a href="#platform" data-magnetic className="btn h-12 px-6 border border-field/25 hover:bg-field/5">See the architecture</a>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------- marquee */
function Marquee() {
  const a = ['Know the price', 'Pick the mandi', 'Sell direct', 'भाव जानें', 'सही मंडी चुनें']
  const b = ['Onion', 'Tomato', 'Potato', 'Wheat', 'Soybean', 'प्याज़', 'गेहूँ', 'सोयाबीन']
  const row = (items, outline) => [...items, ...items].map((t, i) => (
    <span key={i} className="flex items-center gap-8 pr-8 whitespace-nowrap">
      <span className={outline && i % 2 ? 'text-transparent [-webkit-text-stroke:1.5px_rgb(var(--ink)/.35)]' : ''}>{t}</span>
      <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0"><path d="M16 2 19 13 30 16 19 19 16 30 13 19 2 16 13 13Z" fill="rgb(var(--accent))" /></svg>
    </span>
  ))
  return (
    <section className="mq relative overflow-hidden bg-surface py-14 md:py-20 border-b border-line" aria-label="AgriLink in a few words">
      <div className="mq-wrap">
        <div className="mq-row flex w-max text-[56px] md:text-[104px] font-semibold tracking-[-0.05em] leading-none hi">{row(a, true)}</div>
        <div className="mq-row flex w-max mt-4 text-[40px] md:text-[64px] font-semibold tracking-[-0.04em] leading-none text-field hi">{row(b, true)}</div>
      </div>
    </section>
  )
}
