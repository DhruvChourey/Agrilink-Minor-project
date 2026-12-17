import { useEffect, useMemo, useState } from 'react'
import { ImagePlus, X, CheckCircle2, ArrowRight, Sparkles } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { COMMODITIES, latest, forecastChange, rankMandis, FORECAST, FORECAST_NOTE, ADVICE_NOTE, hasAdvice } from '../../lib/data.js'
import { inr, cx } from '../../lib/format.js'
import { api } from '../../lib/api.js'
import { PageHead, Field, Delta } from '../../components/ui.jsx'

const GRADES = [
  { id: 'A', label: 'Grade A', d: 'Uniform size, sorted, no damage', f: 1 },
  { id: 'B', label: 'Grade B', d: 'Mixed size, minor blemishes', f: 0.95 },
  { id: 'C', label: 'Grade C', d: 'Ungraded / fair average', f: 0.88 },
]

export default function NewListing() {
  const { state, t, notify, actions } = useStore()
  const [busy, setBusy] = useState(false)
  const hi = state.lang === 'hi'
  const [f, setF] = useState({ cid: 'onion', qty: 20, grade: 'A', floor: '', ready: new Date().toISOString().slice(0, 10), pickup: [state.user.village, state.user.district].filter(Boolean).join(', '), note: '' })
  const [photos, setPhotos] = useState([])
  const [done, setDone] = useState(null)
  const [touched, setTouched] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e })

  const local = useMemo(() => {
    const g = GRADES.find((x) => x.id === f.grade).f
    const m = latest(f.cid, 'indore').modal
    const up = forecastChange(f.cid, 'indore')
    const lo = Math.round((m * g * 0.97) / 10) * 10
    const hiP = Math.round((m * g * (1 + Math.max(hasAdvice(f.cid, 'indore') ? up : 0, 0) / 200 + 0.01)) / 10) * 10
    return { m, up, lo, hi: hiP, best: rankMandis(f.cid, +f.qty || 1)[0] }
  }, [f.cid, f.grade, f.qty])

  // The server's advice replaces the local estimate when it arrives
  const [advice, setAdvice] = useState(null)
  const key = `${f.cid}|${f.grade}|${f.qty}`
  useEffect(() => {
    if (!state.live || !(+f.qty > 0)) return
    const id = setTimeout(() => {
      api(`/listings/advisory?commodity=${f.cid}&grade=${f.grade}&quantity=${+f.qty}`)
        .then((a) => setAdvice({ key, m: a.modal, up: a.changePct, lo: a.suggestedFloor.min, hi: a.suggestedFloor.max, best: a.bestMandi && { en: a.bestMandi.nameEn, net: a.bestMandi.net } }))
        .catch((e) => notify(e.message, 'err'))
    }, 300)
    return () => clearTimeout(id)
  }, [key, state.live]) // eslint-disable-line
  const adv = advice?.key === key ? { ...advice, best: advice.best ?? local.best } : local

  const floor = +f.floor || adv.lo
  const errs = {
    qty: !(+f.qty > 0) ? 'Enter a quantity above 0' : +f.qty > 500 ? 'Large lots above 500 qtl go through an FPO account' : '',
    floor: f.floor && +f.floor < adv.m * 0.6 ? `That is far below today's rate of ${inr(adv.m)} — check the number` : '',
    pickup: !f.pickup.trim() ? 'Pickup location is needed for buyers and route advice' : '',
  }
  const valid = !Object.values(errs).some(Boolean)

  const addPhotos = (files) => {
    const list = [...files].filter((x) => x.type.startsWith('image/')).slice(0, 4 - photos.length)
    setPhotos((p) => [...p, ...list.map((x) => ({ name: x.name, url: URL.createObjectURL(x) }))])
  }

  const submit = async (e) => {
    e.preventDefault()
    setTouched(true)
    if (!valid) return notify('Fix the highlighted fields first.', 'err')
    const listing = { cid: f.cid, qty: +f.qty, grade: f.grade, floor, note: f.note || `${GRADES.find((g) => g.id === f.grade).d}`, photos: photos.length }
    const [village, ...rest] = f.pickup.split(',')
    const pickup = { village: village.trim(), district: rest.join(',').trim() || state.user.district }
    const body = {
      commodity: f.cid, quantity: +f.qty, grade: f.grade, floorPrice: Math.round(floor), note: listing.note,
      ...(f.ready && { readyFrom: f.ready }),
      ...(pickup.village.length > 1 && pickup.district.length > 1 && { pickup }),
    }
    setBusy(true)
    const ok = await actions.createListing({ body, local: listing })
    setBusy(false)
    if (!ok) return
    setDone({ ...listing })
    notify('Listing published. Buyers can see it in the marketplace now.')
  }

  if (done) {
    return (
      <div className="max-w-[620px] mx-auto text-center py-10" data-anim>
        <span className="mx-auto h-16 w-16 rounded-2xl bg-field text-haldi grid place-items-center"><CheckCircle2 size={30} /></span>
        <h1 className="mt-6 text-[32px] font-semibold tracking-[-0.035em]">Your lot is live</h1>
        <p className="mt-2 text-ink-2">{state.lastListing} · {COMMODITIES.find((c) => c.id === done.cid).en}, {done.qty} qtl, Grade {done.grade}, floor {inr(done.floor)}/qtl. You'll get an SMS for every bid.</p>
        <div className="mt-8 flex flex-wrap gap-3 justify-center">
          <a href="#listings" className="btn btn-primary">{t('My listings')} <ArrowRight size={16} /></a>
          <button className="btn btn-ghost" onClick={() => { setDone(null); setF({ ...f, floor: '', note: '' }); setPhotos([]); setTouched(false) }}>List another lot</button>
        </div>
        <p className="mt-6 text-[13px] text-ink-3">{state.live ? 'Tip: sign in as a buyer in a private window to bid on this lot.' : 'Tip: switch to the Buyer role from the top bar to bid on this lot yourself.'}</p>
      </div>
    )
  }

  return (
    <div>
      <PageHead title={t('New listing')} sub="Tell buyers what you have. The floor price is the lowest bid you will accept — we suggest one from today's mandi rates." />
      <form onSubmit={submit} noValidate className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] items-start">
        <div className="grid gap-5">
          <section className="card p-5 md:p-6" data-anim>
            <h2 className="font-semibold mb-4">{t('Crop')}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {COMMODITIES.map((c) => (
                <button type="button" key={c.id} onClick={() => setF({ ...f, cid: c.id, floor: '' })} aria-pressed={f.cid === c.id}
                  className={cx('rounded-xl border p-3.5 text-left transition', f.cid === c.id ? 'border-field bg-field text-white' : 'border-line hover:border-ink/25')}>
                  <span className="block h-2.5 w-2.5 rounded-full mb-3" style={{ background: c.color }} />
                  <span className="block font-medium text-[15px]">{hi ? c.hi : c.en}</span>
                  <span className={cx('block text-[12px] num mt-0.5', f.cid === c.id ? 'text-white/60' : 'text-ink-3')}>{inr(latest(c.id, 'indore').modal)}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="card p-5 md:p-6 grid gap-5 sm:grid-cols-2" data-anim>
            <Field label={`${t('Quantity')} (quintal)`} error={touched && errs.qty}>
              <input id="qty" type="number" inputMode="decimal" min="1" className="input num" value={f.qty} onChange={set('qty')} />
            </Field>
            <Field label="Available from" hint="Buyers see when they can pick up">
              <input id="ready" type="date" className="input" value={f.ready} onChange={set('ready')} />
            </Field>
            <div className="sm:col-span-2">
              <span className="block text-[14px] font-medium mb-1.5">{t('Grade')}</span>
              <div className="grid sm:grid-cols-3 gap-2.5">
                {GRADES.map((g) => (
                  <button type="button" key={g.id} onClick={() => setF({ ...f, grade: g.id, floor: '' })} aria-pressed={f.grade === g.id}
                    className={cx('rounded-xl border p-3.5 text-left transition', f.grade === g.id ? 'border-field ring-4 ring-field/10' : 'border-line hover:border-ink/25')}>
                    <span className="font-medium">{g.label}</span>
                    <span className="block text-[13px] text-ink-3 mt-0.5">{g.d}</span>
                  </button>
                ))}
              </div>
            </div>
            <Field label="Pickup location" error={touched && errs.pickup}>
              <input id="pickup" className="input" value={f.pickup} onChange={set('pickup')} />
            </Field>
            <Field label={`${t('Floor price')} (₹/qtl)`} error={errs.floor} hint={`Suggested ${inr(adv.lo)}–${inr(adv.hi)}`}>
              <div className="relative">
                <input id="floor" type="number" inputMode="numeric" className="input num pr-28" placeholder={String(adv.lo)} value={f.floor} onChange={set('floor')} />
                <button type="button" onClick={() => setF({ ...f, floor: String(adv.lo) })} className="absolute right-1.5 top-1.5 h-8 px-3 rounded-lg bg-paper text-[13px] font-medium hover:bg-wheat/60 flex items-center gap-1"><Sparkles size={13} />Use {inr(adv.lo)}</button>
              </div>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes for buyers" hint="Variety, size, moisture, packing">
                <textarea id="note" rows="3" className="input h-auto py-3" value={f.note} onChange={set('note')} placeholder="e.g. Red onion, 45–55 mm, bagged 50 kg" />
              </Field>
            </div>
          </section>

          <section className="card p-5 md:p-6" data-anim>
            <h2 className="font-semibold">Crop photos <span className="text-ink-3 font-normal text-[14px]">· up to 4 · preview only, not uploaded yet</span></h2>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {photos.map((p, i) => (
                <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-paper border border-line">
                  <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
                  <button type="button" onClick={() => setPhotos(photos.filter((_, j) => j !== i))} className="absolute top-2 right-2 h-7 w-7 rounded-full bg-[#fff] text-[#141A16] grid place-items-center" aria-label="Remove photo"><X size={14} /></button>
                </div>
              ))}
              {photos.length < 4 && (
                <label className="aspect-square rounded-xl border-2 border-dashed border-line hover:border-field/40 grid place-items-center text-center cursor-pointer text-ink-3 transition"
                  onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addPhotos(e.dataTransfer.files) }}>
                  <span><ImagePlus size={22} className="mx-auto mb-2" /><span className="text-[13px]">Add or drop photos</span></span>
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => addPhotos(e.target.files)} />
                </label>
              )}
            </div>
          </section>
        </div>

        <aside className="xl:sticky xl:top-24 grid gap-4">
          <section className="rounded-2xl bg-field text-white p-6" data-anim>
            <div className="text-[13px] text-white/60">Price advisory · Indore</div>
            <div className="mt-2 flex items-baseline gap-2"><span className="num text-[30px] font-semibold">{inr(adv.m)}</span><span className="text-white/55 text-[13px]">today</span></div>
            {adv.up == null || !FORECAST[f.cid].indore?.length ? <div className="mt-1 text-[13px] text-white/60">{t(FORECAST_NOTE)}</div> : (
              <div className="mt-1 text-[14px]">{t('7-day forecast')} <span className={cx('num', adv.up >= 0 ? 'text-[#7FD49B]' : 'text-[#FF9C85]')}>{adv.up >= 0 ? '+' : ''}{adv.up.toFixed(1)}%</span> → <span className="num">{inr(FORECAST[f.cid].indore[6].modal)}</span></div>
            )}
            {FORECAST[f.cid].indore?.length > 0 && !hasAdvice(f.cid, 'indore') && <div className="mt-1 text-[12px] text-white/55">{t(ADVICE_NOTE)}</div>}
            <div className="mt-5 rounded-xl bg-white/[0.07] p-4">
              <div className="text-[13px] text-white/60">Suggested floor for Grade {f.grade}</div>
              <div className="num text-haldi text-[20px] mt-1">{inr(adv.lo)} – {inr(adv.hi)}</div>
            </div>
            <div className="mt-3 rounded-xl bg-white/[0.07] p-4 text-[14px]">
              <div className="text-[13px] text-white/60">If you sell in a mandi instead</div>
              <div className="mt-1">{adv.best.en} nets <span className="num">{inr(adv.best.net)}</span>/qtl after transport</div>
            </div>
          </section>
          <section className="card p-5" data-anim>
            <div className="flex justify-between text-[14px]"><span className="text-ink-2">Lot value at floor</span><span className="num font-semibold">{inr(floor * (+f.qty || 0))}</span></div>
            <div className="flex justify-between text-[14px] mt-2"><span className="text-ink-2">Floor vs today</span><Delta v={((floor - adv.m) / adv.m) * 100} /></div>
            <button type="submit" className="btn btn-primary w-full mt-5 h-12" disabled={busy}>Publish listing</button>
            <p className="mt-3 text-[12px] text-ink-3 text-center">Buyers can only bid at or above your floor price.</p>
          </section>
        </aside>
      </form>
    </div>
  )
}
