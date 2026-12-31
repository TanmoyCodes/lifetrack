import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useEffect, Component, type ReactNode } from 'react'
import { HashRouter, Routes, Route, NavLink, Link, useLocation } from 'react-router-dom'
import {
  CalendarDays,
  ChartNoAxesColumn,
  LayoutDashboard,
  Target,
  Settings2,
  HardDrive,
  CloudCheck,
  CloudOff,
  RefreshCw,
  ChevronRight,
} from 'lucide-react'
import { registerSW } from 'virtual:pwa-register'
import { useLife, retry, start } from './store'
import { isNightHour } from './model'
import Today from './pages/Today'
import { Skeleton } from './components/ui'
import { checkAlerts } from './services/reminders'
import './style.css'
const Calendar = lazy(() => import('./pages/Calendar')),
  Analytics = lazy(() => import('./pages/Analytics')),
  Goals = lazy(() => import('./pages/Goals')),
  Settings = lazy(() => import('./pages/Settings'))
const paths = ['/', '/calendar', '/analytics', '/goals', '/settings']
const pages = [Today, Calendar, Analytics, Goals, Settings]
const titles = ['Today', 'Calendar', 'Analytics', 'Goals', 'Settings']
const icons = [LayoutDashboard, CalendarDays, ChartNoAxesColumn, Target, Settings2]
class Recovery extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <section className="card pad stack">
        <h2>LifeTrack couldn’t load this view</h2>
        <p>Reconnect to refresh application files. Avoid clearing your browser storage.</p>
        <button className="primary" onClick={() => location.reload()}>
          Reload
        </button>
      </section>
    ) : (
      this.props.children
    )
  }
}
function App() {
  const { id, ready, prefs, now, online, pending, synced, error, toast } = useLife()
  const loc = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme:dark)')
    document.documentElement.dataset.palette = prefs.colorTheme || 'Forest'
    document.documentElement.dataset.iconColor = prefs.iconColor || 'Activity colors'
    document.documentElement.dataset.font = prefs.font || 'Inter'
    const theme = () =>
      document.documentElement.classList.toggle(
        'dark',
      prefs.theme === 'Dark' ||
        (prefs.theme === 'System' && media.matches) ||
        (prefs.theme === 'Time of day' && isNightHour(now.hour)),
      )
    theme()
    media.addEventListener('change', theme)
    return () => media.removeEventListener('change', theme)
  }, [prefs.theme, prefs.colorTheme, prefs.iconColor, prefs.font, now.hour])
  const sync = error
    ? 'Synchronization failed'
    : !online
      ? 'Offline'
      : !id
        ? 'Device only'
        : pending
          ? 'Pending changes'
          : synced
            ? 'Synced'
            : 'Syncing'
  const Symbol = error || !online ? CloudOff : !id ? HardDrive : synced ? CloudCheck : RefreshCw
  const status = (
    <span className="row status">
      <Symbol size={17} />
      {sync}
      {pending ? ' · ' + pending : ''}
    </span>
  )
  const brand = (
    <Link className="brand" to="/">
      <img
        width="40"
        height="40"
        src={
          import.meta.env.MODE === 'portable'
            ? '__PORTABLE_LOGO__'
            : import.meta.env.BASE_URL + 'favicon.svg'
        }
        alt=""
      />
      <div>
        LifeTrack<small>Every Hour Counts</small>
      </div>
    </Link>
  )
  return (
    <div className="shell">
      <header>
        {brand}
        {error ? <button onClick={retry}>{status}</button> : <Link to="/settings">{status}</Link>}
      </header>
      <nav>
        {brand}
        <div className="navlinks">
          {paths.map((path, i) => {
            const Icon = icons[i]
            return (
              <NavLink aria-label={titles[i]} to={path} key={path}>
                <Icon />
                {titles[i]}
              </NavLink>
            )
          })}
        </div>
        <div className="account">
          {error ? (
            <button onClick={retry}>{status} · Retry</button>
          ) : (
            <Link to="/settings">{status}</Link>
          )}
          <Link className="profile" to="/settings">
            <strong>{prefs.name.slice(0, 1).toUpperCase()}</strong>
            <div>
              {prefs.name}
              <small>{id ? 'Cloud account' : 'Local profile'}</small>
            </div>
            <ChevronRight size={17} />
          </Link>
        </div>
      </nav>
      <main key={id}>
        <Recovery key={loc.pathname}>
          {error && (
            <div role="alert" className="hint mb-4">
              Storage or sync error · {error.slice(0, 140)}{' '}
              <button className="link" onClick={() => (ready ? retry() : location.reload())}>
                Retry
              </button>
            </div>
          )}
          {!ready ? (
            <Skeleton />
          ) : (
            <Suspense fallback={<Skeleton />}>
              <Routes>
                {pages.map((Page, i) => (
                  <Route key={i} path={paths[i]} element={<Page />} />
                ))}
                <Route path="*" element={<Today />} />
              </Routes>
            </Suspense>
          )}
        </Recovery>
      </main>
      {toast && (
        <div className="toast" role="status">
          {toast.message}
          {toast.undo && <button onClick={toast.undo}>Undo</button>}
        </div>
      )}
    </div>
  )
}
if (import.meta.env.MODE !== 'portable') {
  const update = registerSW({
    onNeedRefresh() {
      if (confirm('A new LifeTrack version is ready. Reload now?')) void update(true)
    },
    onRegisterError() {
      console.warn('Offline caching unavailable')
    },
  })
}
start()
setInterval(() => void checkAlerts().catch(() => {}), 60000)
createRoot(document.getElementById('root')!).render(
  <HashRouter>
    <App />
  </HashRouter>,
)
