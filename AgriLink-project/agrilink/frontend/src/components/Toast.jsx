import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { CheckCircle2, AlertTriangle, MessageSquare } from 'lucide-react'
import { useStore } from '../lib/store.jsx'

export default function Toast() {
  const { toast, setToast } = useStore()
  const el = useRef(null)

  useEffect(() => {
    if (!toast || !el.current) return
    gsap.fromTo(el.current, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' })
    const id = setTimeout(() => {
      gsap.to(el.current, { y: 16, opacity: 0, duration: 0.3, onComplete: () => setToast(null) })
    }, 3600)
    return () => clearTimeout(id)
  }, [toast, setToast])

  if (!toast) return null
  const Icon = toast.tone === 'err' ? AlertTriangle : toast.tone === 'sms' ? MessageSquare : CheckCircle2
  return (
    <div className="fixed z-[100] bottom-5 left-1/2 -translate-x-1/2 w-[min(440px,calc(100vw-32px))]" role="status" aria-live="polite">
      <div ref={el} className="flex items-start gap-3 rounded-2xl bg-field text-white px-4 py-3.5 shadow-pop">
        <Icon size={18} className={toast.tone === 'err' ? 'text-[#FF9C85] mt-0.5' : 'text-haldi mt-0.5'} />
        <div className="text-[14px] leading-snug">{toast.msg}</div>
      </div>
    </div>
  )
}
