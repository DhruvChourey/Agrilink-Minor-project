import { useRef } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { ArrowRight, Sprout, ShoppingBasket, ShieldCheck, Smartphone, Mail } from 'lucide-react'
import { Logo } from '../../components/ui.jsx'
import { ThemeToggle, Aurora } from '../../components/chrome.jsx'

const ROLES = [
  {
    href: '#login-farmer', icon: Sprout, tag: 'Mobile + password', tagIcon: Smartphone,
    title: 'Farmer or FPO', hi: 'किसान / एफपीओ',
    body: 'Check mandi prices, get the 7-day forecast and sell your produce to verified buyers.',
    tone: 'bg-field text-white', iconTone: 'bg-haldi text-field', sub: 'text-white/65',
  },
  {
    href: '#login-buyer', icon: ShoppingBasket, tag: 'Mobile + password', tagIcon: Smartphone,
    title: 'Buyer or trader', hi: 'खरीदार / व्यापारी',
    body: 'Source graded lots from farms and FPOs and bid against live mandi benchmarks.',
    tone: 'bg-wheat text-field-800', iconTone: 'bg-field-800 text-haldi', sub: 'text-field-800/70',
  },
  {
    href: '#login-admin', icon: ShieldCheck, tag: 'Email + password', tagIcon: Mail,
    title: 'Administrator', hi: 'एडमिन',
    body: 'Manage mandis and crops, watch data sync and forecast accuracy, review trades.',
    tone: 'bg-[#141A16] text-white', iconTone: 'bg-white/10 text-haldi', sub: 'text-white/60',
  },
]

export default function LoginChooser() {
  const root = useRef(null)
  useGSAP(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.from('.ch-line > span', { yPercent: 110, duration: 1, ease: 'expo.out', stagger: 0.08 })
    gsap.from('.ch-card', { y: 60, opacity: 0, rotateX: -12, transformOrigin: 'top center', duration: 1, ease: 'power3.out', stagger: 0.1, delay: 0.25 })
  }, { scope: root })

  const tilt = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    gsap.to(e.currentTarget, { rotateY: x * 6, rotateX: -y * 6, duration: 0.5, ease: 'power2.out' })
  }
  const untilt = (e) => gsap.to(e.currentTarget, { rotateY: 0, rotateX: 0, duration: 0.6, ease: 'power3.out' })

  return (
    <div ref={root} className="relative overflow-hidden min-h-screen bg-paper flex flex-col">
      <Aurora className="absolute inset-0" />
      <header className="relative wrap flex h-16 items-center justify-between">
        <Logo />
        <div className="flex items-center gap-3"><a href="#" className="text-[14px] text-ink-2 hover:text-ink">Back to website</a><ThemeToggle /></div>
      </header>
      <main className="relative wrap flex-1 flex flex-col justify-center py-12">
        <div className="max-w-[720px]">
          <p className="text-[15px] text-ink-3 mb-4">Sign in to AgriLink</p>
          <h1 className="h-display text-[40px] sm:text-[56px] lg:text-[68px]">
            <span className="split-line ch-line"><span>Who is signing in</span></span>
            <span className="split-line ch-line"><span className="text-ink-3">today?</span></span>
          </h1>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3" style={{ perspective: '1200px' }}>
          {ROLES.map((r) => (
            <a key={r.href} href={r.href} onMouseMove={tilt} onMouseLeave={untilt}
              className={`ch-card group relative rounded-3xl p-7 min-h-[340px] flex flex-col ${r.tone} transition-shadow hover:shadow-pop`} style={{ transformStyle: 'preserve-3d' }}>
              <div className="flex items-start justify-between">
                <span className={`h-14 w-14 rounded-2xl grid place-items-center ${r.iconTone}`}><r.icon size={26} /></span>
                <span className={`inline-flex items-center gap-1.5 text-[12px] ${r.sub}`}><r.tagIcon size={13} />{r.tag}</span>
              </div>
              <h2 className="mt-auto text-[28px] font-semibold tracking-[-0.03em] leading-tight">{r.title}</h2>
              <div className={`hi text-[15px] mt-0.5 ${r.sub}`}>{r.hi}</div>
              <p className={`mt-4 text-[15px] leading-relaxed ${r.sub}`}>{r.body}</p>
              <span className="mt-6 inline-flex items-center gap-2 font-medium">Continue <ArrowRight size={17} className="transition group-hover:translate-x-1" /></span>
            </a>
          ))}
        </div>
        <p className="mt-8 text-[14px] text-ink-2">New here? Pick your role — each page lets you create an account too. Admin accounts are issued by the AgriLink operations team.</p>
      </main>
    </div>
  )
}
