import { useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ShoppingBasket, Store, Factory, Building2, Truck, BadgeCheck, MapPin } from 'lucide-react'
import { Logo } from '../../components/ui.jsx'
import { AuthLayout, ModeTabs, Steps, StepPanel, PhoneInput, validPhone, PasswordInput, DemoLink, DEMO_LOGINS, Choice, Actions, ErrorLine } from '../../components/auth.jsx'
import { useStore } from '../../lib/store.jsx'
import { go } from '../../lib/router.js'
import { COMMODITIES, MANDIS, latest, commodity } from '../../lib/data.js'
import { inr, cx } from '../../lib/format.js'

const TYPES = [
  { id: 'trader', icon: Truck, t: 'Trader / wholesaler', s: 'Buy in bulk for mandis and markets' },
  { id: 'retail', icon: Store, t: 'Retailer', s: 'Shops, chains and quick-commerce' },
  { id: 'processor', icon: Factory, t: 'Processor', s: 'Mills, oil plants, food factories' },
  { id: 'inst', icon: Building2, t: 'Institution', s: 'Hostels, hospitals, canteens' },
]
const GST = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

const LOTS = [
  { id: 'LST-1042', cid: 'onion', qty: 20, place: 'Dewas', floor: 1820, bid: 1900 },
  { id: 'LST-1043', cid: 'soybean', qty: 80, place: 'Sehore', floor: 4600, bid: 4640 },
  { id: 'LST-1045', cid: 'potato', qty: 60, place: 'Dewas', floor: 1210, bid: 1245 },
  { id: 'LST-1038', cid: 'wheat', qty: 15, place: 'Indore', floor: 2440, bid: 2460 },
]

function BuyerAside() {
  const root = useRef(null)
  useGSAP(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const cards = gsap.utils.toArray('.lot')
    gsap.set(cards, { y: (i) => i * 18, scale: (i) => 1 - i * 0.05, opacity: (i) => (i < 3 ? 1 - i * 0.25 : 0), zIndex: (i) => 10 - i })
    const cycle = () => {
      const [first, ...rest] = gsap.utils.toArray('.lot').sort((a, b) => +b.style.zIndex - +a.style.zIndex)
      const tl = gsap.timeline({ onComplete: () => gsap.delayedCall(1.6, cycle) })
      tl.to(first.querySelector('.bid-flash'), { opacity: 1, duration: 0.25 })
        .to(first.querySelector('.bid-flash'), { opacity: 0, duration: 0.5 }, '+=0.5')
        .to(first, { y: -60, opacity: 0, scale: 1.02, duration: 0.6, ease: 'power2.in' })
        .to(rest, { y: (i) => i * 18, scale: (i) => 1 - i * 0.05, opacity: (i) => (i < 3 ? 1 - i * 0.25 : 0), duration: 0.6, ease: 'power3.out' }, '<0.15')
        .add(() => {
          rest.forEach((c, i) => (c.style.zIndex = 10 - i))
          first.style.zIndex = 10 - rest.length
          gsap.set(first, { y: rest.length * 18, scale: 1 - rest.length * 0.05, opacity: 0 })
        })
    }
    gsap.delayedCall(1.2, cycle)
  }, { scope: root })

  return (
    <div ref={root} className="relative h-full flex flex-col justify-between p-10">
      <Logo className="!text-[#141A16]" />
      <div className="relative mx-auto w-full max-w-[400px] h-[260px]">
        {LOTS.map((l) => {
          const c = commodity(l.cid)
          return (
            <div key={l.id} className="lot absolute inset-x-0 top-0 rounded-3xl bg-surface p-6 shadow-pop border border-field/5">
              <div className="flex items-center justify-between text-[12px] text-ink-3"><span className="num">{l.id}</span><span className="flex items-center gap-1"><MapPin size={12} />{l.place}</span></div>
              <div className="mt-2 flex items-center gap-2.5"><span className="h-3 w-3 rounded-full" style={{ background: c.color }} /><span className="text-[22px] font-semibold tracking-tight text-ink">{c.en} · {l.qty} qtl</span></div>
              <div className="mt-5 grid grid-cols-3 gap-2 text-[12px]">
                <div><div className="text-ink-3">Floor</div><div className="num text-[16px] font-semibold text-ink">{inr(l.floor)}</div></div>
                <div><div className="text-ink-3">Indore</div><div className="num text-[16px] text-ink-2">{inr(latest(l.cid, 'indore').modal)}</div></div>
                <div className="relative"><div className="text-ink-3">Your bid</div><div className="num text-[16px] font-semibold text-up">{inr(l.bid)}</div>
                  <span className="bid-flash absolute -inset-2 rounded-xl bg-haldi/30 opacity-0" /></div>
              </div>
            </div>
          )
        })}
      </div>
      <div>
        <h2 className="text-[42px] font-semibold tracking-[-0.04em] leading-[1.02] max-w-[15ch] text-field-800">Buy straight from the farm gate.</h2>
        <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 text-[14px] text-field-800/75 max-w-[420px]">
          {['Graded lots from farmers & FPOs', 'Mandi rate beside every lot', 'Sold directly by growers', 'Order tracking by SMS'].map((x) => <li key={x} className="flex gap-2"><BadgeCheck size={16} className="text-field-800 mt-0.5 shrink-0" />{x}</li>)}
        </ul>
      </div>
    </div>
  )
}

export default function BuyerLogin() {
  const { state, notify, signIn, register } = useStore()
  const [mode, setMode] = useState('signin')
  const [step, setStep] = useState(0)
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [b, setB] = useState({ name: '', type: 'trader', city: 'Indore', gst: '', licence: '', crops: ['onion', 'soybean'] })
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const steps = mode === 'signin' ? ['Mobile', 'Password'] : ['Mobile', 'Password', 'Business', 'Interests']

  const finish = (who) => {
    if (who.demo) notify('Server not reachable. Showing sample data (demo mode).', 'err')
    else notify(mode === 'signin' ? `Signed in as ${who.name}.` : `Account created for ${who.name}. You can browse and bid now.`)
    go({ farmer: 'dashboard', admin: 'admin' }[who.role] ?? 'market')
  }

  const run = async (call) => {
    setErr({})
    setBusy(true)
    try { finish(await call()) } catch (e) { setErr({ server: e.message }) } finally { setBusy(false) }
  }
  const useDemo = () => run(() => signIn({ ...DEMO_LOGINS.buyer, role: 'buyer' }))

  const next = async (e) => {
    e.preventDefault()
    setErr({})
    if (step === 0) {
      if (!validPhone(phone)) return setErr({ phone: 'Enter a valid 10-digit Indian mobile number' })
      return setStep(1)
    }
    if (step === 1) {
      if (mode === 'signin') return password ? run(() => signIn({ identifier: phone, password, role: 'buyer' })) : setErr({ pw: 'Enter your password' })
      return password.length < 6 ? setErr({ pw: 'Use at least 6 characters' }) : setStep(2)
    }
    if (step === 2) {
      const e2 = {}
      if (b.name.trim().length < 2) e2.name = 'Business name is required'
      if (b.gst && !GST.test(b.gst)) e2.gst = 'GSTIN should look like 23ABCDE1234F1Z5'
      if (Object.keys(e2).length) return setErr(e2)
      return setStep(3)
    }
    if (!b.crops.length) return setErr({ crops: 'Pick at least one crop' })
    const name = b.name.trim()
    run(() => register(
      { role: 'buyer', name, phone, password, crops: b.crops, language: state.lang, business: { name, type: b.type, city: b.city, gstin: b.gst, apmcLicence: b.licence } },
      { district: MANDIS.find((m) => m.en === b.city)?.district ?? b.city },
    ))
  }

  return (
    <AuthLayout aside={<BuyerAside />} asideClass="bg-wheat text-field-800">
      <div className="flex items-center gap-2 text-[13px] text-ink-2 mb-6"><span className="h-7 w-7 rounded-lg bg-wheat text-field grid place-items-center"><ShoppingBasket size={15} /></span>Buyer / trader</div>
      <ModeTabs mode={mode} setMode={(m) => { setMode(m); setStep(0); setErr({}) }} />
      {(mode === 'register' || step > 0) && <Steps steps={steps} at={step} />}

      <form onSubmit={next} noValidate>
        <StepPanel k={mode + step}>
          {step === 0 && (<>
            <h1 className="text-[30px] font-semibold tracking-[-0.035em] leading-tight">{mode === 'signin' ? 'Buyer sign in' : 'Register your business'}</h1>
            <p className="mt-2 text-ink-2">{mode === 'signin' ? 'Use the mobile number on your buyer account.' : 'Start with the mobile number your team will use for bids and SMS updates.'}</p>
            <div className="mt-8"><PhoneInput value={phone} onChange={setPhone} error={err.phone} label="Business mobile number" /></div>
            <ErrorLine>{err.phone}</ErrorLine>
          </>)}

          {step === 1 && (<>
            <h1 className="text-[30px] font-semibold tracking-[-0.035em]">{mode === 'signin' ? 'Enter your password' : 'Create a password'}</h1>
            <p className="mt-2 text-ink-2">For <span className="num text-ink">+91 {phone.slice(0, 5)} {phone.slice(5)}</span> · <button type="button" className="text-field font-medium" onClick={() => setStep(0)}>change</button></p>
            <div className="mt-8"><PasswordInput value={password} onChange={setPassword} error={err.pw} hint={mode === 'register' ? 'At least 6 characters' : undefined} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} /></div>
            <ErrorLine>{err.pw}</ErrorLine>
          </>)}

          {step === 2 && (<>
            <h1 className="text-[30px] font-semibold tracking-[-0.035em]">Your business</h1>
            <div className="mt-6 grid gap-4">
              <label><span className="block text-[14px] font-medium mb-1.5">Business name</span>
                <input id="b-name" className={cx('input', err.name && 'border-down')} value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} placeholder="Shree Ganesh Traders" />
                <ErrorLine>{err.name}</ErrorLine></label>
              <div>
                <span className="block text-[14px] font-medium mb-2">Business type</span>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {TYPES.map((x) => <Choice key={x.id} on={b.type === x.id} onClick={() => setB({ ...b, type: x.id })} icon={x.icon} title={x.t} />)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label><span className="block text-[14px] font-medium mb-1.5">City</span>
                  <select id="b-city" className="select" value={b.city} onChange={(e) => setB({ ...b, city: e.target.value })}>{MANDIS.map((m) => <option key={m.id}>{m.en}</option>)}</select></label>
                <label><span className="block text-[14px] font-medium mb-1.5">APMC licence <span className="text-ink-3 font-normal">· optional</span></span>
                  <input id="b-lic" className="input" value={b.licence} onChange={(e) => setB({ ...b, licence: e.target.value })} placeholder="IND/2024/…" /></label>
              </div>
              <label><span className="block text-[14px] font-medium mb-1.5">GSTIN <span className="text-ink-3 font-normal">· optional, speeds up verification</span></span>
                <input id="b-gst" className={cx('input num uppercase', err.gst && 'border-down')} maxLength={15} value={b.gst} onChange={(e) => setB({ ...b, gst: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '') })} placeholder="23ABCDE1234F1Z5" />
                <ErrorLine>{err.gst}</ErrorLine></label>
            </div>
          </>)}

          {step === 3 && (<>
            <h1 className="text-[30px] font-semibold tracking-[-0.035em]">What do you buy?</h1>
            <p className="mt-2 text-ink-2">We'll alert you when new lots of these crops are listed near {b.city}.</p>
            <div className="mt-6 grid gap-2.5">
              {COMMODITIES.map((c) => (
                <button type="button" key={c.id} onClick={() => setB({ ...b, crops: b.crops.includes(c.id) ? b.crops.filter((x) => x !== c.id) : [...b.crops, c.id] })} aria-pressed={b.crops.includes(c.id)}
                  className={cx('flex items-center justify-between rounded-xl border px-4 h-14 transition', b.crops.includes(c.id) ? 'border-field ring-4 ring-field/10' : 'border-line hover:border-ink/25')}>
                  <span className="flex items-center gap-3"><span className="h-3 w-3 rounded-full" style={{ background: c.color }} /><span className="font-medium">{c.en}</span><span className="hi text-ink-3 text-[13px]">{c.hi}</span></span>
                  <span className="num text-[13px] text-ink-2">{inr(latest(c.id, 'indore').modal)}/qtl</span>
                </button>
              ))}
            </div>
            <ErrorLine>{err.crops}</ErrorLine>
          </>)}
        </StepPanel>

        <ErrorLine>{err.server}</ErrorLine>
        <Actions busy={busy} onBack={step > 0 ? () => { setErr({}); setStep(step - 1) } : null}
          label={step === 0 ? 'Continue' : step === 1 ? (mode === 'signin' ? 'Sign in' : 'Continue') : step === 2 ? 'Continue' : 'Open marketplace'} />
        {mode === 'signin' && <DemoLink onClick={useDemo} disabled={busy} />}
      </form>
      <p className="mt-8 text-[13px] text-ink-3">Selling produce? <a href="#login-farmer" className="text-field font-medium">Farmer sign in</a></p>
    </AuthLayout>
  )
}
