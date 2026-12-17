import { useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { Palette, X, Sun, Moon, Layers, Waves, Sparkles, MousePointer2, RotateCcw, Check } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { cx } from '../lib/format.js'

export const PALETTES = [
  { id: 'teal', name: 'Teal harvest', sub: 'Teal · mango', a: '#0B4F5C', b: '#FFB020', c: '#FF7A59' },
  { id: 'lime', name: 'Midnight lime', sub: 'Indigo · lime', a: '#1B1F4B', b: '#C6F432', c: '#F25C8B' },
  { id: 'saffron', name: 'Soil and saffron', sub: 'Earth · saffron', a: '#3B2416', b: '#F2A007', c: '#B5532F' },
  { id: 'sky', name: 'Sky and wheat', sub: 'Blue · wheat', a: '#1D4ED8', b: '#FACC15', c: '#16A36A' },
  { id: 'green', name: 'Field green', sub: 'Green · haldi', a: '#0E2B20', b: '#F2B705', c: '#B5532F' },
]

const EFFECTS = [
  { k: 'glass', icon: Layers, t: 'Glass panels', s: 'Frosted cards and bars' },
  { k: 'aurora', icon: Waves, t: 'Moving background', s: 'Drifting colour fields' },
  { k: 'bloom', icon: Sparkles, t: '3D glow', s: 'Bloom on the farm scene' },
  { k: 'cursor', icon: MousePointer2, t: 'Custom cursor', s: 'On the website pages' },
]

function Switch({ on, onClick, label }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={onClick} className={cx('relative h-6 w-11 rounded-full transition-colors shrink-0', on ? 'bg-field' : 'bg-line')}>
      <span className={cx('absolute top-1 h-4 w-4 rounded-full bg-[#fff] shadow transition-all duration-300', on ? 'left-6' : 'left-1')} />
    </button>
  )
}

export default function Customize() {
  const { state, setPalette, setFx, toggleTheme, dispatch } = useStore()
  const [open, setOpen] = useState(false)
  const panel = useRef(null)
  const fab = useRef(null)
  const fx = state.fx || {}

  useEffect(() => {
    if (!open) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduce) {
      gsap.fromTo(panel.current, { y: 24, opacity: 0, scale: 0.96, transformOrigin: 'bottom right' }, { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' })
      gsap.fromTo(panel.current.querySelectorAll('[data-row]'), { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out', stagger: 0.035, delay: 0.08 })
    }
    const close = (e) => { if (!e.target.closest('[data-customize]')) setOpen(false) }
    const key = (e) => e.key === 'Escape' && setOpen(false)
    addEventListener('pointerdown', close)
    addEventListener('keydown', key)
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', key) }
  }, [open])

  const spin = () => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.fromTo(fab.current.querySelector('svg'), { rotate: 0 }, { rotate: 180, duration: 0.6, ease: 'back.out(1.6)' }) }

  const reset = (e) => {
    setPalette('teal', e)
    dispatch({ type: 'set', patch: { fx: { glass: true, aurora: true, bloom: true, cursor: true } } })
  }

  return (
    <div data-customize className="fixed z-[120] right-4 bottom-4 md:right-6 md:bottom-6">
      {open && (
        <div ref={panel} role="dialog" aria-label="Customize the look" className="absolute right-0 bottom-16 w-[min(360px,calc(100vw-32px))] max-h-[calc(100vh-120px)] overflow-y-auto card shadow-pop p-5">
          <div className="flex items-center justify-between mb-4" data-row>
            <div>
              <div className="font-semibold text-[17px] tracking-tight">Customize</div>
              <div className="text-[13px] text-ink-3">Colour theme, mode and effects</div>
            </div>
            <button onClick={() => setOpen(false)} className="h-9 w-9 -mr-2 grid place-items-center rounded-full hover:bg-paper" aria-label="Close"><X size={17} /></button>
          </div>

          <div className="text-[13px] font-medium mb-2" data-row>Colour theme</div>
          <div className="grid gap-2" data-row>
            {PALETTES.map((p) => {
              const on = (state.palette || 'teal') === p.id
              return (
                <button key={p.id} onClick={(e) => setPalette(p.id, e)} aria-pressed={on}
                  className={cx('group flex items-center gap-3 rounded-xl border p-2.5 text-left transition', on ? 'border-field ring-4 ring-field/10 bg-surface' : 'border-line hover:border-ink/25')}>
                  <span className="relative h-10 w-10 shrink-0 rounded-xl overflow-hidden transition-transform duration-500 group-hover:rotate-12" style={{ background: p.a }}>
                    <span className="absolute -right-2 -bottom-2 h-7 w-7 rounded-full" style={{ background: p.b }} />
                    <span className="absolute left-1.5 top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: p.c }} />
                  </span>
                  <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium">{p.name}</span><span className="block text-[12px] text-ink-3">{p.sub}</span></span>
                  {on && <span className="h-6 w-6 rounded-full bg-field text-white grid place-items-center"><Check size={13} strokeWidth={3} /></span>}
                </button>
              )
            })}
          </div>

          <div className="text-[13px] font-medium mt-5 mb-2" data-row>Mode</div>
          <div className="grid grid-cols-2 gap-2" data-row>
            {[['light', Sun, 'Light'], ['dark', Moon, 'Dark']].map(([m, I, l]) => (
              <button key={m} onClick={(e) => state.theme !== m && toggleTheme(e)} aria-pressed={state.theme === m}
                className={cx('h-11 rounded-xl border flex items-center justify-center gap-2 text-[14px] font-medium transition', state.theme === m ? 'bg-field text-white border-field' : 'border-line hover:border-ink/25')}><I size={16} />{l}</button>
            ))}
          </div>

          <div className="text-[13px] font-medium mt-5 mb-1" data-row>Effects</div>
          <ul className="divide-y divide-line" data-row>
            {EFFECTS.map((x) => (
              <li key={x.k} className="flex items-center gap-3 py-3">
                <span className="h-8 w-8 rounded-lg bg-paper text-field grid place-items-center shrink-0"><x.icon size={15} /></span>
                <span className="flex-1 min-w-0"><span className="block text-[14px]">{x.t}</span><span className="block text-[12px] text-ink-3">{x.s}</span></span>
                <Switch on={fx[x.k] !== false} onClick={() => setFx(x.k, fx[x.k] === false)} label={x.t} />
              </li>
            ))}
          </ul>
          <p className="text-[12px] text-ink-3 mt-1" data-row>Turn off glass and 3D glow on slower laptops or projectors.</p>

          <button onClick={reset} className="btn btn-ghost btn-sm w-full mt-4" data-row><RotateCcw size={14} />Reset to default</button>
        </div>
      )}
      <button ref={fab} onClick={() => { setOpen(!open); spin() }} aria-label={open ? 'Close customize panel' : 'Customize colours and effects'} aria-expanded={open} title="Customize"
        className="relative h-12 w-12 rounded-full bg-field text-white shadow-pop grid place-items-center ring-4 ring-haldi/30 hover:ring-haldi/60 transition">
        <Palette size={20} />
        <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface" style={{ background: (PALETTES.find((p) => p.id === (state.palette || 'teal')) || PALETTES[0]).b }} />
      </button>
    </div>
  )
}
