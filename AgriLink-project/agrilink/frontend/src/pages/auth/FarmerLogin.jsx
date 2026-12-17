import { useState } from 'react'
import { Check, Sprout, Users, MessageSquare } from 'lucide-react'
import FieldScene from '../../three/FieldScene.jsx'
import { Logo } from '../../components/ui.jsx'
import { AuthLayout, ModeTabs, Steps, StepPanel, PhoneInput, validPhone, OtpBoxes, useCountdown, Resend, Choice, Actions, ErrorLine, wait } from '../../components/auth.jsx'
import { useStore } from '../../lib/store.jsx'
import { go } from '../../lib/router.js'
import { COMMODITIES, MANDIS } from '../../lib/data.js'
import { cx } from '../../lib/format.js'

const T = {
  en: {
    signin: 'Sign in', register: 'Create account', h1: 'Farmer sign in', h1r: 'Join AgriLink as a farmer',
    sub: "We'll text a 6-digit code to your phone. No password needed.", phone: 'Mobile number', send: 'Send OTP',
    otpH: 'Enter the code', sentTo: 'Sent to', change: 'change', verify: 'Verify',
    who: 'Are you signing up for yourself or an FPO?', self: 'Individual farmer', selfSub: 'I grow and sell my own produce',
    fpo: 'Farmer Producer Organisation', fpoSub: 'I list produce for our members', lang: 'Language for the app and SMS',
    profH: 'Your farm', name: 'Your name', fpoName: 'FPO name', reg: 'FPO registration no.', members: 'Members',
    district: 'District', village: 'Village', crops: 'Crops you grow', cont: 'Continue', finish: 'Go to my dashboard',
    errPhone: 'Enter a valid 10-digit mobile number', errOtp: 'Enter all 6 digits', errName: 'Please enter a name',
    steps: ['Mobile', 'OTP', 'Type', 'Farm'], demo: 'Demo: any 6 digits work.',
  },
  hi: {
    signin: 'साइन इन', register: 'नया खाता', h1: 'किसान साइन इन', h1r: 'किसान के रूप में जुड़ें',
    sub: 'हम आपके फ़ोन पर 6 अंकों का कोड भेजेंगे। पासवर्ड की ज़रूरत नहीं।', phone: 'मोबाइल नंबर', send: 'OTP भेजें',
    otpH: 'कोड डालें', sentTo: 'भेजा गया', change: 'बदलें', verify: 'पुष्टि करें',
    who: 'आप खुद के लिए जुड़ रहे हैं या एफपीओ के लिए?', self: 'व्यक्तिगत किसान', selfSub: 'मैं अपनी उपज खुद बेचता हूँ',
    fpo: 'किसान उत्पादक संगठन (FPO)', fpoSub: 'मैं सदस्यों की उपज लिस्ट करता हूँ', lang: 'ऐप और SMS की भाषा',
    profH: 'आपका खेत', name: 'आपका नाम', fpoName: 'FPO का नाम', reg: 'FPO पंजीकरण संख्या', members: 'सदस्य',
    district: 'ज़िला', village: 'गाँव', crops: 'आपकी फसलें', cont: 'आगे बढ़ें', finish: 'डैशबोर्ड पर जाएं',
    errPhone: 'सही 10 अंकों का मोबाइल नंबर डालें', errOtp: 'सभी 6 अंक डालें', errName: 'कृपया नाम डालें',
    steps: ['मोबाइल', 'OTP', 'प्रकार', 'खेत'], demo: 'डेमो: कोई भी 6 अंक चलेंगे।',
  },
}

export default function FarmerLogin() {
  const { state, dispatch, notify } = useStore()
  const [lang, setLang] = useState(state.lang)
  const t = T[lang]
  const [mode, setMode] = useState('signin')
  const [step, setStep] = useState(0)
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState(Array(6).fill(''))
  const [kind, setKind] = useState('self')
  const [p, setP] = useState({ name: '', fpo: '', reg: '', members: '', district: 'Dewas', village: '', crops: ['onion', 'wheat'] })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [timer, resetTimer] = useCountdown(step === 1)
  const steps = mode === 'signin' ? t.steps.slice(0, 2) : t.steps

  const switchMode = (m) => { setMode(m); setStep(0); setErr('') }

  const finish = (patch) => {
    dispatch({ type: 'set', patch: { authed: true, role: 'farmer', lang, ...patch } })
    notify(lang === 'hi' ? 'स्वागत है! आप साइन इन हो गए।' : 'Signed in. Welcome to AgriLink.')
    go('dashboard')
  }

  const next = async (e) => {
    e.preventDefault()
    setErr('')
    if (step === 0) {
      if (!validPhone(phone)) return setErr(t.errPhone)
      setBusy(true); await wait(); setBusy(false)
      setOtp(Array(6).fill('')); resetTimer()
      notify(`OTP sent to +91 ${phone.slice(0, 5)} ${phone.slice(5)}`, 'sms')
      return setStep(1)
    }
    if (step === 1) {
      if (otp.join('').length !== 6) return setErr(t.errOtp)
      setBusy(true); await wait(); setBusy(false)
      if (mode === 'signin') return finish({ user: { ...state.user, phone: `${phone.slice(0, 5)} ${phone.slice(5, 7)}xxx` } })
      return setStep(2)
    }
    if (step === 2) return setStep(3)
    if (step === 3) {
      const name = kind === 'fpo' ? p.fpo : p.name
      if (!name.trim()) return setErr(t.errName)
      setBusy(true); await wait(); setBusy(false)
      finish({ user: { ...state.user, name: name.trim(), district: p.district, village: p.village || state.user.village, crops: p.crops.length ? p.crops : ['onion'], phone: `${phone.slice(0, 5)} ${phone.slice(5, 7)}xxx` } })
    }
  }

  const aside = (
    <>
      <FieldScene className="canvas-host absolute inset-0 opacity-90" />
      <div className="absolute inset-0 bg-gradient-to-b from-field-900/85 via-field-900/10 to-field-900/95 pointer-events-none" />
      <div className="relative h-full flex flex-col justify-between p-10">
        <Logo dark />
        <div>
          <p className="hi text-haldi text-[15px] mb-3">किसानों के लिए</p>
          <h2 className="text-[44px] font-semibold tracking-[-0.04em] leading-[1.02] max-w-[14ch]">Know your price before you load the trolley.</h2>
          <ul className="mt-6 space-y-2.5 text-white/75 text-[15px]">
            {['Today\'s rate in 8 mandis near you', '7-day forecast: hold or sell', 'Bids from verified buyers by SMS'].map((x) => <li key={x} className="flex gap-2.5"><Check size={17} className="text-haldi mt-0.5" />{x}</li>)}
          </ul>
          <div className="mt-8 inline-flex items-center gap-3 rounded-2xl bg-white/[0.07] backdrop-blur border border-white/10 px-4 py-3">
            <MessageSquare size={18} className="text-haldi" />
            <div className="text-[13px] leading-tight hi"><div className="font-medium">AgriLink SMS</div><div className="text-white/70">प्याज़ · इंदौर ₹1,855 · 7 दिन में +6%</div></div>
          </div>
        </div>
      </div>
    </>
  )

  return (
    <AuthLayout aside={aside}>
      <div className={cx(lang === 'hi' && 'hi')}>
        <div className="flex items-center justify-between mb-6">
          <span className="inline-flex items-center gap-2 text-[13px] text-ink-2"><span className="h-7 w-7 rounded-lg bg-field text-haldi grid place-items-center"><Sprout size={15} /></span>Farmer / FPO</span>
          <div className="inline-flex p-1 rounded-full bg-paper border border-line text-[13px]" role="group" aria-label="Language">
            {[['en', 'EN'], ['hi', 'हिंदी']].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setLang(v)} aria-pressed={lang === v} className={cx('h-7 px-3 rounded-full font-medium transition', lang === v ? 'bg-field text-white' : 'text-ink-2')}>{l}</button>
            ))}
          </div>
        </div>

        <ModeTabs mode={mode} setMode={switchMode} labels={[t.signin, t.register]} />
        {(mode === 'register' || step > 0) && <Steps steps={steps} at={step} />}

        <form onSubmit={next} noValidate>
          <StepPanel k={mode + step}>
            {step === 0 && (<>
              <h1 className="text-[30px] font-semibold tracking-[-0.035em] leading-tight">{mode === 'signin' ? t.h1 : t.h1r}</h1>
              <p className="mt-2 text-ink-2">{t.sub}</p>
              <div className="mt-8"><PhoneInput value={phone} onChange={setPhone} error={err} label={t.phone} /></div>
            </>)}

            {step === 1 && (<>
              <h1 className="text-[30px] font-semibold tracking-[-0.035em]">{t.otpH}</h1>
              <p className="mt-2 text-ink-2">{t.sentTo} <span className="num text-ink">+91 {phone.slice(0, 5)} {phone.slice(5)}</span> · <button type="button" className="text-field font-medium" onClick={() => setStep(0)}>{t.change}</button></p>
              <div className="mt-8"><OtpBoxes value={otp} onChange={setOtp} error={err} /></div>
              <Resend t={timer} onResend={() => { resetTimer(); notify('A new OTP has been sent.', 'sms') }} />
              <p className="mt-1 text-[12px] text-ink-3">{t.demo}</p>
            </>)}

            {step === 2 && (<>
              <h1 className="text-[26px] font-semibold tracking-[-0.03em] leading-tight">{t.who}</h1>
              <div className="mt-6 grid gap-3">
                <Choice on={kind === 'self'} onClick={() => setKind('self')} icon={Sprout} title={t.self} sub={t.selfSub} />
                <Choice on={kind === 'fpo'} onClick={() => setKind('fpo')} icon={Users} title={t.fpo} sub={t.fpoSub} />
              </div>
              <div className="mt-6">
                <span className="block text-[14px] font-medium mb-2">{t.lang}</span>
                <div className="grid grid-cols-2 gap-3">
                  {[['hi', 'हिंदी'], ['en', 'English']].map(([v, l]) => (
                    <button type="button" key={v} onClick={() => setLang(v)} aria-pressed={lang === v} className={cx('h-12 rounded-xl border font-medium transition', lang === v ? 'bg-field text-white border-field' : 'border-line hover:border-ink/25', v === 'hi' && 'hi')}>{l}</button>
                  ))}
                </div>
              </div>
            </>)}

            {step === 3 && (<>
              <h1 className="text-[30px] font-semibold tracking-[-0.035em]">{t.profH}</h1>
              <div className="mt-6 grid gap-4">
                {kind === 'self' ? (
                  <label><span className="block text-[14px] font-medium mb-1.5">{t.name}</span><input id="f-name" className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Ramesh Patel" /></label>
                ) : (<>
                  <label><span className="block text-[14px] font-medium mb-1.5">{t.fpoName}</span><input id="f-fpo" className="input" value={p.fpo} onChange={(e) => setP({ ...p, fpo: e.target.value })} placeholder="Kisan Shakti FPO" /></label>
                  <div className="grid grid-cols-[1.4fr_1fr] gap-3">
                    <label><span className="block text-[14px] font-medium mb-1.5">{t.reg}</span><input id="f-reg" className="input" value={p.reg} onChange={(e) => setP({ ...p, reg: e.target.value })} placeholder="U01403MP2021PTC…" /></label>
                    <label><span className="block text-[14px] font-medium mb-1.5">{t.members}</span><input id="f-mem" inputMode="numeric" className="input num" value={p.members} onChange={(e) => setP({ ...p, members: e.target.value.replace(/\D/g, '') })} placeholder="320" /></label>
                  </div>
                </>)}
                <div className="grid grid-cols-2 gap-3">
                  <label><span className="block text-[14px] font-medium mb-1.5">{t.district}</span><select id="f-dist" className="select" value={p.district} onChange={(e) => setP({ ...p, district: e.target.value })}>{MANDIS.map((m) => <option key={m.id} value={m.district}>{lang === 'hi' ? m.hi : m.district}</option>)}</select></label>
                  <label><span className="block text-[14px] font-medium mb-1.5">{t.village}</span><input id="f-vill" className="input" value={p.village} onChange={(e) => setP({ ...p, village: e.target.value })} placeholder="Bisalkhedi" /></label>
                </div>
                <div>
                  <span className="block text-[14px] font-medium mb-2">{t.crops}</span>
                  <div className="flex flex-wrap gap-2">
                    {COMMODITIES.map((c) => (
                      <button type="button" key={c.id} onClick={() => setP({ ...p, crops: p.crops.includes(c.id) ? p.crops.filter((x) => x !== c.id) : [...p.crops, c.id] })} aria-pressed={p.crops.includes(c.id)}
                        className={cx('chip h-9 px-3.5 border text-[13px] transition', p.crops.includes(c.id) ? 'bg-field text-white border-field' : 'border-line text-ink-2')}>{lang === 'hi' ? c.hi : c.en}</button>
                    ))}
                  </div>
                </div>
              </div>
            </>)}
          </StepPanel>

          <ErrorLine>{err}</ErrorLine>
          <Actions busy={busy} onBack={step > 0 ? () => { setErr(''); setStep(step - 1) } : null}
            label={step === 0 ? t.send : step === 1 ? t.verify : step === 2 ? t.cont : t.finish} />
        </form>

        <p className="mt-8 text-[13px] text-ink-3">Buying produce? <a href="#login-buyer" className="text-field font-medium">Buyer sign in</a></p>
      </div>
    </AuthLayout>
  )
}
