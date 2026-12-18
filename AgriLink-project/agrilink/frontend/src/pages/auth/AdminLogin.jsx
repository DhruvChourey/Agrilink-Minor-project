import { useRef, useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ShieldCheck, Eye, EyeOff, Mail, KeyRound } from 'lucide-react'
import { Logo } from '../../components/ui.jsx'
import { AuthLayout, StepPanel, Actions, ErrorLine, DemoLink, DEMO_LOGINS } from '../../components/auth.jsx'
import { useStore } from '../../lib/store.jsx'
import { go } from '../../lib/router.js'
import { COMMODITIES, MANDIS } from '../../lib/data.js'
import { useModelInfo } from '../../lib/useModel.js'
import { cx } from '../../lib/format.js'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function AdminAside() {
  const root = useRef(null)
  const model = useModelInfo()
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
    ['06:00:02', 'missing days filled by interpolation'],
    ['06:00:04', `forecast ${model?.version ?? 'baseline-v0'}${model?.mape != null ? ` · MAPE ${model.mape.toFixed(2)}% on real prices` : ''}`],
    ['06:00:05', 'price alerts checked'],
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
        <p className="mt-3 text-white/60 max-w-[40ch]">Restricted to AgriLink staff.</p>
      </div>
    </div>
  )
}

export default function AdminLogin() {
  const { notify, signIn } = useStore()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [caps, setCaps] = useState(false)
  const [keep, setKeep] = useState(true)
  const [err, setErr] = useState({})
  const [busy, setBusy] = useState(false)
  const [tries, setTries] = useState(0)

  const run = async (login) => {
    setErr({})
    setBusy(true)
    try {
      const who = await signIn({ ...login, role: 'admin', remember: keep })
      if (who.demo) notify('Server not reachable. Showing sample data (demo mode).', 'err')
      else notify('Signed in to the admin console.')
      go('admin')
    } catch (e) {
      setTries((n) => n + 1)
      setErr({ pw: e.message })
    } finally {
      setBusy(false)
    }
  }

  const submit = (e) => {
    e.preventDefault()
    const e2 = {}
    if (!EMAIL.test(email)) e2.email = 'Enter your work email'
    if (pw.length < 6) e2.pw = 'Password must be at least 6 characters'
    if (Object.keys(e2).length) return setErr(e2)
    run({ identifier: email, password: pw })
  }

  return (
    <AuthLayout aside={<AdminAside />} asideClass="bg-[#141A16] text-white" footer="Prototype. Use the demo account to look around.">
      <div className="flex items-center gap-2 text-[13px] text-ink-2 mb-8"><span className="h-7 w-7 rounded-lg bg-[#141A16] text-haldi grid place-items-center"><ShieldCheck size={15} /></span>Administrator</div>

      <form onSubmit={submit} noValidate>
        <StepPanel k="signin">
          <h1 className="text-[30px] font-semibold tracking-[-0.035em]">Admin sign in</h1>
          <p className="mt-2 text-ink-2">Use the work account issued by the operations team.</p>
          <div className="mt-8 grid gap-4">
          <label><span className="block text-[14px] font-medium mb-1.5">Work email</span>
            <div className="relative"><Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
              <input id="a-email" type="email" autoFocus autoComplete="username" className={cx('input pl-10', err.email && 'border-down')} value={email} onChange={(e) => setEmail(e.target.value.trim())} placeholder="name@agrilink.in" /></div>
            <ErrorLine>{err.email}</ErrorLine></label>
          <label><span className="flex justify-between text-[14px] font-medium mb-1.5"><span>Password</span><button type="button" onClick={() => notify('Password reset is not available yet. Ask the AgriLink operations team.', 'err')} className="text-field font-medium text-[13px]">Forgot password?</button></span>
            <div className="relative"><KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
              <input id="a-pw" type={show ? 'text' : 'password'} autoComplete="current-password" className={cx('input pl-10 pr-12', err.pw && 'border-down')} value={pw}
                onChange={(e) => setPw(e.target.value)} onKeyUp={(e) => setCaps(e.getModifierState?.('CapsLock'))} placeholder="••••••••" />
              <button type="button" onClick={() => setShow(!show)} className="absolute right-1.5 top-1.5 h-8 w-9 grid place-items-center rounded-lg text-ink-3 hover:bg-paper" aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button></div>
            {caps && <p className="mt-1.5 text-[13px] text-haldi-ink">Caps Lock is on</p>}
            <ErrorLine>{err.pw}</ErrorLine></label>
            <label className="flex items-center gap-2.5 text-[14px] text-ink-2 cursor-pointer select-none">
              <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="h-4 w-4 accent-field" />Keep me signed in on this device
            </label>
            {tries >= 3 && <p className="text-[13px] text-down">After 5 failed attempts the account is locked for 15 minutes.</p>}
          </div>
        </StepPanel>

        <Actions busy={busy} label="Sign in" />
        <DemoLink onClick={() => run(DEMO_LOGINS.admin)} disabled={busy} />
      </form>
      <p className="mt-8 text-[13px] text-ink-3">Admin accounts can't be created here. Contact the AgriLink operations team.</p>
    </AuthLayout>
  )
}
