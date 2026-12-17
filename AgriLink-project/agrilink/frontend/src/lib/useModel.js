import { useEffect, useState } from 'react'
import { api, DEMO_ONLY } from './api.js'

let cached = null

// Measured forecast accuracy from GET /api/model; null until it arrives or if the server is off
export function useModelInfo() {
  const [model, setModel] = useState(cached)
  useEffect(() => {
    if (DEMO_ONLY) return
    api('/model', { token: null }).then((m) => { cached = m; setModel(m) }).catch(() => {})
  }, [])
  return model
}
