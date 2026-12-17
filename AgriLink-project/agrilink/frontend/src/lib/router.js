import { useEffect, useState } from 'react'

// Plain #name routing so the build works from any static host (and inside claude.ai artifacts).
const read = () => (location.hash.replace('#', '') || 'home').split('?')[0]

export function useRoute() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => setRoute(read())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return route
}

export function go(name) {
  if (read() === name) return
  location.hash = name === 'home' ? '' : name
  if (name === 'home') history.replaceState(null, '', location.pathname)
  dispatchEvent(new HashChangeEvent('hashchange'))
}
