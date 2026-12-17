import { useState } from 'react'
import { Check, Sprout, Users, MessageSquare } from 'lucide-react'
import FieldScene from '../../three/FieldScene.jsx'
import { Logo } from '../../components/ui.jsx'
import { AuthLayout, ModeTabs, Steps, StepPanel, PhoneInput, validPhone, PasswordInput, DemoLink, DEMO_LOGINS, Choice, Actions, ErrorLine } from '../../components/auth.jsx'
import { useStore } from '../../lib/store.jsx'
import { go } from '../../lib/router.js'
import { COMMODITIES, MANDIS } from '../../lib/data.js'
import { cx } from '../../lib/format.js'

const T = {
  en: {
    signin: 'Sign in', register: 'Create account', h1: 'Farmer sign in', h1r: 'Join AgriLink as a farmer',
    sub: 'Sign in with your mobile number and password.', subR: 'Start with your mobile number. You will sign in with it.', phone: 'Mobile number', send: 'Continue',
    pwH: 'Enter your password', newPwH: 'Create a password', pw: 'Password', pwHint: 'At least 6 characters', forNum: 'For', change: 'change', verify: 'Sign in', demoLink: 'Use demo account',
    who: 'Are you signing up for yourself or an FPO?', self: 'Individual farmer', selfSub: 'I grow and sell my own produce',
    fpo: 'Farmer Producer Organisation', fpoSub: 'I list produce for our members', lang: 'Language for the app and SMS',
    profH: 'Your farm', name: 'Your name', fpoName: 'FPO name', reg: 'FPO registration no.', members: 'Members',
    district: 'District', village: 'Village', crops: 'Crops you grow', cont: 'Continue', finish: 'Go to my dashboard',
    errPhone: 'Enter a valid 10-digit mobile number', errPw: 'Use at least 6 characters', errNoPw: 'Enter your password', errName: 'Please enter a name', errVill: 'Please enter your village',
    steps: ['Mobile', 'Password', 'Type', 'Farm'],
  },
  hi: {
    signin: 'साइन इन', register: 'नया खाता', h1: 'किसान साइन इन', h1r: 'किसान के रूप में जुड़ें',
    sub: 'अपने मोबाइल नंबर और पासवर्ड से साइन इन करें।', subR: 'अपने मोबाइल नंबर से शुरू करें। इसी से साइन इन होगा।', phone: 'मोबाइल नंबर', send: 'आगे बढ़ें',
    pwH: 'पासवर्ड डालें', newPwH: 'पासवर्ड बनाएं', pw: 'पासवर्ड', pwHint: 'कम से कम 6 अक्षर', forNum: 'नंबर', change: 'बदलें', verify: 'साइन इन', demoLink: 'डेमो खाता इस्तेमाल करें',
    who: 'आप खुद के लिए जुड़ रहे हैं या एफपीओ के लिए?', self: 'व्यक्तिगत किसान', selfSub: 'मैं अपनी उपज खुद बेचता हूँ',
    fpo: 'किसान उत्पादक संगठन (FPO)', fpoSub: 'मैं सदस्यों की उपज लिस्ट करता हूँ', lang: 'ऐप और SMS की भाषा',
    profH: 'आपका खेत', name: 'आपका नाम', fpoName: 'FPO का नाम', reg: 'FPO पंजीकरण संख्या', members: 'सदस्य',
    district: 'ज़िला', village: 'गाँव', crops: 'आपकी फसलें', cont: 'आगे बढ़ें', finish: 'डैशबोर्ड पर जाएं',
    errPhone: 'सही 10 अंकों का मोबाइल नंबर डालें', errPw: 'कम से कम 6 अक्षर रखें', errNoPw: 'पासवर्ड डालें', errName: 'कृपया नाम डालें', errVill: 'कृपया गाँव का नाम डालें',
    steps: ['मोबाइल', 'पासवर्ड', 'प्रकार', 'खेत'],
  },
}

export default function FarmerLogin() {
  const { state, dispatch, notify, signIn, register } = useStore()
  const [lang, setLang] = useState(state.lang)
  const t = T[lang]
  const [mode, setMode] = useState('signin')
  const [step, setStep] = useState(0)
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [kind, setKind] = useState('self')
  const [p, setP] = useState({ name: '', fpo: '', reg: '', members: '', district: 'Dewas', village: '', crops: ['onion', 'wheat'] })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const steps = mode === 'signin' ? t.steps.slice(0, 2) : t.steps

  const switchMode = (m) => { setMode(m); setStep(0); setErr('') }

  const finish = (who) => {
    dispatch({ type: 'set', patch: { lang } })
    if (who.demo) notify('Server not reachable. Showing sample data (demo mode).', 'err')
    else notify(lang === 'hi' ? 'स्वागत है! आप साइन इन हो गए।' : `Signed in as ${who.name}.`)
    go({ buyer: 'market', admin: 'admin' }[who.role] ?? 'dashboard')
  }

  const run = async (call) => {
    setErr('')
    setBusy(true)
    try { finish(await call()) } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const useDemo = () => run(() => signIn({ ...DEMO_LOGINS.farmer, role: 'farmer' }))

  const next = async (e) => {
    e.preventDefault()
    setErr('')
    if (step === 0) {
      if (!validPhone(phone)) return setErr(t.errPhone)
      return setStep(1)
    }
    if (step === 1) {
      if (mode === 'signin') return password ? run(() => signIn({ identifier: phone, password, role: 'farmer' })) : setErr(t.errNoPw)
      return password.length < 6 ? setErr(t.errPw) : setStep(2)
    }
    if (step === 2) return setStep(3)
    const name = (kind === 'fpo' ? p.fpo : p.name).trim()
    if (name.length < 2) return setErr(t.errName)
    if (p.village.trim().length < 2) return setErr(t.errVill)
    run(() => register({
      role: kind === 'fpo' ? 'fpo' : 'farmer', name, phone, password, village: p.village.trim(), district: p.district, crops: p.crops, language: lang,
      ...(kind === 'fpo' && { fpo: { name, regNo: p.reg, members: p.members } }),
    }))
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
            {['Today\'s rate in 8 mandis near you', '7-day forecast: hold or sell', 'Bids from buyers, with SMS updates'].map((x) => <li key={x} className="flex gap-2.5"><Check size={17} className="text-haldi mt-0.5" />{x}</li>)}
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
              <p className="mt-2 text-ink-2">{mode === 'signin' ? t.sub : t.subR}</p>
              <div className="mt-8"><PhoneInput value={phone} onChange={setPhone} error={err} label={t.phone} /></div>
            </>)}

            {step === 1 && (<>
              <h1 className="text-[30px] font-semibold tracking-[-0.035em]">{mode === 'signin' ? t.pwH : t.newPwH}</h1>
              <p className="mt-2 text-ink-2">{t.forNum} <span className="num text-ink">+91 {phone.slice(0, 5)} {phone.slice(5)}</span> · <button type="button" className="text-field font-medium" onClick={() => setStep(0)}>{t.change}</button></p>
              <div className="mt-8"><PasswordInput value={password} onChange={setPassword} error={err} label={t.pw} hint={mode === 'register' ? t.pwHint : undefined} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} /></div>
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
            label={step === 0 ? t.send : step === 1 ? (mode === 'signin' ? t.verify : t.cont) : step === 2 ? t.cont : t.finish} />
          {mode === 'signin' && <DemoLink onClick={useDemo} disabled={busy}>{t.demoLink}</DemoLink>}
        </form>

        <p className="mt-8 text-[13px] text-ink-3">Buying produce? <a href="#login-buyer" className="text-field font-medium">Buyer sign in</a></p>
      </div>
    </AuthLayout>
  )
}
