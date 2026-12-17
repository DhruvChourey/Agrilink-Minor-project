import { useEffect, useLayoutEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useRoute } from './lib/router.js'
import { useStore } from './lib/store.jsx'
import Landing from './pages/Landing.jsx'
import Platform from './pages/Platform.jsx'
import LoginChooser from './pages/auth/LoginChooser.jsx'
import FarmerLogin from './pages/auth/FarmerLogin.jsx'
import BuyerLogin from './pages/auth/BuyerLogin.jsx'
import AdminLogin from './pages/auth/AdminLogin.jsx'
import AppShell from './components/AppShell.jsx'
import Dashboard from './pages/app/Dashboard.jsx'
import Prices from './pages/app/Prices.jsx'
import BestMandi from './pages/app/BestMandi.jsx'
import NewListing from './pages/app/NewListing.jsx'
import MyListings from './pages/app/MyListings.jsx'
import Market from './pages/app/Market.jsx'
import Orders from './pages/app/Orders.jsx'
import Alerts from './pages/app/Alerts.jsx'
import Admin from './pages/app/Admin.jsx'
import Toast from './components/Toast.jsx'
import { LogoutDialog } from './components/chrome.jsx'
import { Cursor, useMagnetic, useCurtain } from './components/fx.jsx'
import Customize from './components/Customize.jsx'

gsap.registerPlugin(ScrollTrigger)

const APP = {
  dashboard: Dashboard, prices: Prices, 'best-mandi': BestMandi, 'new-listing': NewListing,
  listings: MyListings, market: Market, orders: Orders, alerts: Alerts, admin: Admin,
}

const kindOf = (r) => (APP[r] ? 'app' : r.startsWith('login') ? 'auth' : 'site')

export default function App() {
  const liveRoute = useRoute()
  const [route, curtain] = useCurtain(liveRoute, kindOf)
  useMagnetic()
  const { state } = useStore()

  // spotlight that follows the pointer across any glass card
  useEffect(() => {
    let last
    const move = (e) => {
      const c = e.target.closest?.('.card')
      if (last && last !== c) { last.style.removeProperty('--mx'); last.style.removeProperty('--my') }
      if (!c) return
      const r = c.getBoundingClientRect()
      c.style.setProperty('--mx', e.clientX - r.left + 'px')
      c.style.setProperty('--my', e.clientY - r.top + 'px')
      last = c
    }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [])

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [route])

  useEffect(() => {
    const names = { home: 'AgriLink', platform: 'Platform · AgriLink', login: 'Sign in · AgriLink', 'login-farmer': 'Farmer sign in · AgriLink', 'login-buyer': 'Buyer sign in · AgriLink', 'login-admin': 'Admin sign in · AgriLink' }
    document.title = names[route] || `${route.replace('-', ' ').replace(/^\w/, (c) => c.toUpperCase())} · AgriLink`
  }, [route])

  let page
  if (APP[route]) {
    const Page = APP[route]
    page = <AppShell route={route}><Page key={route + state.role} /></AppShell>
  } else if (route === 'platform') page = <Platform />
  else if (route === 'login') page = <LoginChooser />
  else if (route === 'login-farmer') page = <FarmerLogin />
  else if (route === 'login-buyer') page = <BuyerLogin />
  else if (route === 'login-admin') page = <AdminLogin />
  else page = <Landing />

  return (
    <>
      {page}
      {curtain}
      <Cursor enabled={state.fx?.cursor !== false && (kindOf(route) === 'site' || route === 'login')} />
      <Customize />
      <Toast />
      <LogoutDialog />
    </>
  )
}
