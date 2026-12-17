import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches

/* ------------------------------------------------------------ preloader */
export function shouldIntro() {
  try { return !sessionStorage.getItem('al-intro') && !reduce() } catch { return false }
}

export function Preloader({ onDone }) {
  const root = useRef(null)
  const num = useRef(null)
  useLayoutEffect(() => {
    try { sessionStorage.setItem('al-intro', '1') } catch { /* ignore */ }
    const o = { v: 0 }
    const tl = gsap.timeline({ onComplete: onDone })
    tl.from('.pl-word span', { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.04 })
      .to(o, { v: 100, duration: 1.5, ease: 'power2.inOut', onUpdate: () => { if (num.current) num.current.textContent = String(Math.round(o.v)).padStart(3, '0') } }, 0)
      .to('.pl-bar', { scaleX: 1, duration: 1.5, ease: 'power2.inOut' }, 0)
      .to('.pl-word span', { yPercent: -110, duration: 0.6, ease: 'expo.in', stagger: 0.02 }, '+=0.1')
      .to('.pl-panel', { yPercent: -100, duration: 0.9, ease: 'expo.inOut', stagger: 0.06 }, '-=0.25')
    return () => tl.kill()
  }, []) // eslint-disable-line
  return (
    <div ref={root} className="fixed inset-0 z-[200] pointer-events-none" aria-hidden="true">
      <div className="pl-panel absolute inset-0 bg-haldi" />
      <div className="pl-panel absolute inset-0 bg-field-900 text-white flex flex-col justify-between p-6 md:p-10">
        <div className="flex justify-between text-[13px] text-white/50"><span>AgriLink · Minor project</span><span>Madhya Pradesh</span></div>
        <div>
          <div className="pl-word overflow-hidden text-[18vw] md:text-[13vw] font-semibold tracking-[-0.06em] leading-[0.85]">
            {'AgriLink'.split('').map((c, i) => <span key={i} className="inline-block">{c}</span>)}
          </div>
          <div className="mt-6 flex items-center gap-6">
            <span ref={num} className="num text-[15px] text-haldi w-10">000</span>
            <div className="flex-1 h-px bg-white/15 overflow-hidden"><div className="pl-bar h-full bg-haldi origin-left scale-x-0" /></div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------- custom cursor */
export function Cursor({ enabled }) {
  const dot = useRef(null), ring = useRef(null), label = useRef(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!enabled || !finePointer() || reduce()) { setOn(false); document.documentElement.classList.remove('cursor-on'); return }
    setOn(true)
    document.documentElement.classList.add('cursor-on')
    const pos = { x: innerWidth / 2, y: innerHeight / 2 }, ringPos = { ...pos }
    const xDot = gsap.quickSetter(dot.current, 'x', 'px'), yDot = gsap.quickSetter(dot.current, 'y', 'px')
    const xR = gsap.quickSetter(ring.current, 'x', 'px'), yR = gsap.quickSetter(ring.current, 'y', 'px')
    const move = (e) => {
      pos.x = e.clientX; pos.y = e.clientY; xDot(pos.x); yDot(pos.y)
      const t = e.target.closest?.('a,button,[data-cursor],input,select,textarea,label')
      const text = t?.dataset?.cursor
      const field = t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)
      gsap.to(ring.current, { scale: field ? 0.5 : text ? 2.6 : t ? 1.7 : 1, backgroundColor: text ? 'rgba(255,176,32,1)' : 'rgba(255,176,32,0)', borderColor: text ? 'rgba(255,176,32,0)' : 'rgba(255,176,32,.9)', duration: 0.35, ease: 'power3.out' })
      label.current.textContent = text || ''
    }
    const tick = () => { ringPos.x += (pos.x - ringPos.x) * 0.16; ringPos.y += (pos.y - ringPos.y) * 0.16; xR(ringPos.x); yR(ringPos.y) }
    const down = () => gsap.to(ring.current, { scale: '-=0.3', duration: 0.15, yoyo: true, repeat: 1 })
    addEventListener('pointermove', move, { passive: true })
    addEventListener('pointerdown', down)
    gsap.ticker.add(tick)
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerdown', down); gsap.ticker.remove(tick); document.documentElement.classList.remove('cursor-on') }
  }, [enabled])
  return (
    <div className={on ? '' : 'hidden'} aria-hidden="true">
      <div ref={ring} className="fixed left-0 top-0 z-[150] pointer-events-none -ml-5 -mt-5 h-10 w-10 rounded-full border-[1.5px] border-haldi grid place-items-center">
        <span ref={label} className="text-[5px] font-semibold text-field-900 whitespace-nowrap" />
      </div>
      <div ref={dot} className="fixed left-0 top-0 z-[151] pointer-events-none -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full bg-haldi" />
    </div>
  )
}

/* ---------------------------------------------- magnetic [data-magnetic] */
export function useMagnetic() {
  useEffect(() => {
    if (!finePointer() || reduce()) return
    let cur = null
    const move = (e) => {
      const el = e.target.closest?.('[data-magnetic]')
      if (cur && cur !== el) { gsap.to(cur, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.4)' }); cur = null }
      if (!el) return
      cur = el
      const r = el.getBoundingClientRect()
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.4, duration: 0.4, ease: 'power3.out' })
    }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [])
}

/* ---------------------------------------------------- route curtain */
export function useCurtain(route, kindOf) {
  const [shown, setShown] = useState(route)
  const el = useRef(null)
  const last = useRef(route)
  useEffect(() => {
    if (route === last.current) return
    const sameKind = kindOf(route) === kindOf(last.current)
    last.current = route
    if (sameKind || reduce() || !el.current) { setShown(route); return }
    const tl = gsap.timeline()
    tl.set(el.current, { display: 'block' })
      .fromTo(el.current.children, { yPercent: 100 }, { yPercent: 0, duration: 0.55, ease: 'expo.inOut', stagger: 0.05 })
      .add(() => { setShown(route); scrollTo(0, 0) })
      .to(el.current.children, { yPercent: -100, duration: 0.6, ease: 'expo.inOut', stagger: 0.05, delay: 0.1 })
      .set(el.current, { display: 'none' })
    return () => tl.progress(1)
  }, [route]) // eslint-disable-line
  const curtain = (
    <div ref={el} className="fixed inset-0 z-[190] pointer-events-none hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-haldi" />
      <div className="absolute inset-0 bg-field-900 grid place-items-center">
        <svg width="56" height="56" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="rgb(var(--accent))" /><path d="M8.5 22.5 16 9l7.5 13.5" stroke="rgb(var(--brand-800))" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M11.5 18h9" stroke="rgb(var(--brand-800))" strokeWidth="2.4" strokeLinecap="round" /></svg>
      </div>
    </div>
  )
  return [shown, curtain]
}
