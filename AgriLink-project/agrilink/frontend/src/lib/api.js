// Every call to the AgriLink backend goes through here
const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api'
const KEY = 'agrilink-token'

// VITE_DEMO=true: never call the server, run on the sample data
export const DEMO_ONLY = import.meta.env.VITE_DEMO === 'true'
export const SIGNED_OUT = 'agrilink:signed-out'

export const getToken = () => localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)
export function clearToken() {
  localStorage.removeItem(KEY)
  sessionStorage.removeItem(KEY)
}
export function setToken(token, remember = true) {
  clearToken()
  ;(remember ? localStorage : sessionStorage).setItem(KEY, token)
}

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

// Pass token: null for calls made while signing in
export async function api(path, { method = 'GET', body, token = getToken() } = {}) {
  let res
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    })
  } catch {
    throw new ApiError(0, 'UNREACHABLE', 'Cannot reach the AgriLink server')
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const { code = 'ERROR', message = `The server answered ${res.status}` } = data.error ?? {}
    // A token that stopped working signs the person out (once, however many calls fail)
    if (token && token === getToken() && (res.status === 401 || code === 'ACCOUNT_BLOCKED')) {
      clearToken()
      dispatchEvent(new CustomEvent(SIGNED_OUT, { detail: message }))
    }
    throw new ApiError(res.status, code, message)
  }
  return data
}
