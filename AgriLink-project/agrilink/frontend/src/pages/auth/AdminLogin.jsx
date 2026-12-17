import { useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ShieldCheck, Eye, EyeOff, Mail, KeyRound, CheckCircle2, ArrowLeft } from 'lucide-react'
import { Logo } from '../../components/ui.jsx'
import { AuthLayout, Steps, StepPanel, OtpBoxes, Actions, ErrorLine, wait } from '../../components/auth.jsx'
import { useStore } from '../../lib/store.jsx'
import { go } from '../../lib/router.js'
import { COMMODITIES, MANDIS, MODEL } from '../../lib/data.js'
import { cx } from '../../lib/format.js'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function AdminAside() {
  const root = useRef(null)
  useGSAP(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.5 })
    tl.set('.cell', { backgroundColor: 'rgba(255,255,255,.08)' })
      .set('.log', { opacity: 0, x: -8 })
      .to('.cell', { backgroundColor: (i) => (i === 7 || i === 21 ? 'rgb(var(--accent))' : '#3FA36B'), duration: 0.18, stagger: { each: 0.035, from: 'start' } })
      .to('.log', { opacity: 1, x: 0, duration: 0.35, stagger: 0.35 }, 0.3)
  }, { scope: root })

  const logs = [
    ['06:00:00', 'cron · agmarknet sync started'],
    ['06:00:02', `${MANDIS.length * COMMODITIES.length} mandi–crop pairs fetched`],
    ['06:00:02', '2 gaps filled by interpolation'],
    ['06:00:04', `forecast ${MODEL.version} · MAPE ${MODEL.mape}%`],
    ['06:00:05', 'SMS alerts queued · 37'],
  ]
  return (
    <div ref={root} className="relative h-full flex flex-col justify-between p-10">
      <Logo dark />
      <div className="max-w-[440px]">
        <div className="flex justify-between text-[12px] text-white/45 mb-3"><span>Daily ingestion · today</span><span>{MANDIS.length} mandis × {COMMODITIES.length} crops</span></div>
        <div className="grid grid-cols-8 gap-1.5">
          {Array.from({ length: MANDIS.length * COMMODITIES.length }, (_, i) => <span key={i} className="cell aspect-square rounded-md bg-white/[0.08]" />)}
        </div>
        <div className="mt-6 rounded-2xl bg-white/[0.04] border border-white/10 p-4 font-mono text-[12px] leading-6">
          {logs.map(([t, m]) => <div key={t + m} className="log"><span className="text-white/35">{t}</span> <span className="text-white/80">{m}</span></div>)}
        </div>
      </div>
      <div>
        <h2 className="text-[40px] font-semibold tracking-[-0.04em] leading-[1.03] max-w-[15ch]">Operations console.</h2>
        <p className="mt-3 text-white/60 max-w-[40ch]">Restricted to AgriLink staff. Every sign-in and change is logged.</p>
      </div>
    </div>
  )
}

export default function AdminLogin() {
  const { dispatch, notify } = useStore()
  const [view, setView] = useState('signin') // signin | otp | forgot | sent
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [caps, setCaps] = useState(false)
  const [keep, setKeep] = useState(true)
  const [otp, setOtp] = useState(Array(6).fill(''))
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const [tries, setTries] = useState(0)

  const submit = async (e) => {
    e.preventDefault()
    setErr({})
    if (view === 'signin') {
      const e2 = {}
      if (!EMAIL.test(email)) e2.email = 'Enter your work email'
      if (pw.length < 8) e2.pw = 'Password must be at least 8 characters'
      if (Object.keys(e2).length) { setTries(tries + 1); return setErr(e2) }
      setBusy(true); await wait(800); setBusy(false)
      setOtp(Array(6).fill(''))
      return setView('otp')
    }
    if (view === 'otp') {
      if (otp.join('').length !== 6) return setErr({ otp: 'Enter the 6-digit code from your authenticator app' })
      setBusy(true); await wait(800); setBusy(false)
      dispatch({ type: 'set', patch: { authed: true, role: 'admin' } })
      notify('Signed in to the admin console.')
      return go('admin')
    }
    if (view === 'forgot') {
      if (!EMAIL.test(email)) return setErr({ email: 'Enter your work email' })
      setBusy(true); await wait(); setBusy(false)
      return setView('sent')
    }
  }

  return (
    <AuthLayout aside={<AdminAside />} asideClass="bg-[#141A16] text-white" footer="Prototype. Demo: any email and 8+ character password, then any 6 digits.">
      <div className="flex items-center gap-2 text-[13px] text-ink-2 mb-8"><span className="h-7 w-7 rounded-lg bg-[#141A16] text-haldi grid place-items-center"><ShieldCheck size={15} /></span>Administrator</div>
      {(view === 'signin' || view === 'otp') && <Steps steps={['Password', '2-step code']} at={view === 'otp' ? 1 : 0} />}

      <form onSubmit={submit} noValidate>
        <StepPanel k={view}>
          {view === 'signin' && (<>
            <h1 className="text-[30px] font-semibold tracking-[-0.035em]">Admin sign in</h1>
            <p className="mt-2 text-ink-2">Use the work account issued by the operations team.</p>
            <div className="mt-8 grid gap-4">
              <label><span className="block text-[14px] font-medium mb-1.5">Work email</span>
                <div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
                  <input id="a-email" type="email" autoFocus autoComplete="username" className={cx('input pl-10', err.email && 'border-down')} value={email} onChange={(e) => setEmail(e.target.value.trim())} placeholder="name@agrilink.in" /></div>
                <ErrorLine>{err.email}</ErrorLine></label>
              <label><span className="flex justify-between text-[14px] font-medium mb-1.5"><span>Password</span><button type="button" onClick={() => { setErr({}); setView('forgot') }} className="text-field font-medium text-[13px]">Forgot password?</button></span>
                <div className="relative"><KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
                  <input id="a-pw" type={show ? 'text' : 'password'} autoComplete="current-password" className={cx('input pl-10 pr-12', err.pw && 'border-down')} value={pw}
                    onChange={(e) => setPw(e.target.value)} onKeyUp={(e) => setCaps(e.getModifierState?.('CapsLock'))} placeholder="••••••••" />
                  <button type="button" onClick={() => setShow(!show)} className="absolute right-1.5 top-1.5 h-8 w-9 grid place-items-center rounded-lg text-ink-3 hover:bg-paper" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
                {caps && <p className="mt-1.5 text-[13px] text-haldi-ink">Caps Lock is on</p>}
                <ErrorLine>{err.pw}</ErrorLine></label>
              <label className="flex items-center gap-2.5 text-[14px] text-ink-2 cursor-pointer select-none">
                <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="h-4 w-4 accent-field" />Keep me signed in on this device for 8 hours
              </label>
              {tries >= 3 && <p className="text-[13px] text-down">After 5 failed attempts the account is locked for 15 minutes.</p>}
            </div>
          </>)}

          {view === 'otp' && (<>
            <h1 className="text-[30px] font-semibold tracking-[-0.035em]">2-step verification</h1>
            <p className="mt-2 text-ink-2">Open your authenticator app and enter the code for <span className="text-ink">{email}</span>.</p>
            <div className="mt-8"><OtpBoxes value={otp} onChange={setOtp} error={err.otp} /></div>
            <ErrorLine>{err.otp}</ErrorLine>
            <p className="mt-4 text-[13px] text-ink-3">Lost your device? Ask another admin to reset your 2-step method.</p>
          </>)}

          {view === 'forgot' && (<>
            <h1 className="text-[30px] font-semibold tracking-[-0.035em]">Reset password</h1>
            <p className="mt-2 text-ink-2">We'll email a reset link to your work address. It expires in 30 minutes.</p>
            <label className="block mt-8"><span className="block text-[14px] font-medium mb-1.5">Work email</span>
              <input id="a-email2" type="email" autoFocus className={cx('input', err.email && 'border-down')} value={email} onChange={(e) => setEmail(e.target.value.trim())} placeholder="name@agrilink.in" />
              <ErrorLine>{err.email}</ErrorLine></label>
          </>)}

          {view === 'sent' && (
            <div className="text-center">
              <span className="mx-auto h-14 w-14 rounded-2xl bg-field text-haldi grid place-items-center"><CheckCircle2 size={26} /></span>
              <h1 className="mt-5 text-[26px] font-semibold tracking-[-0.03em]">Check your inbox</h1>
              <p className="mt-2 text-ink-2">If <span className="text-ink">{email}</span> has an admin account, a reset link is on its way.</p>
              <button type="button" onClick={() => setView('signin')} className="btn btn-ghost mt-8"><ArrowLeft size={16} />Back to sign in</button>
            </div>
          )}
        </StepPanel>

        {view !== 'sent' && (
          <Actions busy={busy} onBack={view !== 'signin' ? () => { setErr({}); setView('signin') } : null}
            label={view === 'signin' ? 'Continue' : view === 'otp' ? 'Verify and sign in' : 'Send reset link'} />
        )}
      </form>
      <p className="mt-8 text-[13px] text-ink-3">Admin accounts can't be created here. Contact the AgriLink operations team.</p>
    </AuthLayout>
  )
}
