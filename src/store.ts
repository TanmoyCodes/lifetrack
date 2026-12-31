import { create } from 'zustand'
import { useEffect } from 'react'
import {
  type Days,
  type Items,
  type Settings,
  type Item,
  defaults,
  itemSchema,
  daySchema,
  type Entries,
  hours,
} from './model'
import { clock, shift, type Range } from './services/stats'
import { Repository, patch, type Operation, type Remote } from './services/repository'
const env = import.meta.env
export const configured =
  import.meta.env.MODE !== 'portable' &&
  !!(
    env.VITE_FIREBASE_API_KEY &&
    env.VITE_FIREBASE_PROJECT_ID &&
    env.VITE_FIREBASE_APP_ID &&
    env.VITE_FIREBASE_AUTH_DOMAIN
  )
type State = {
  id: string
  email: string
  days: Days
  items: Items
  prefs: Settings
  now: ReturnType<typeof clock>
  online: boolean
  ready: boolean
  loading: boolean
  synced: boolean
  pending: number
  error: string
  range: Range
  toast?: { message: string; undo?: () => void }
}
const init = (): State => ({
  id: '',
  email: '',
  days: {},
  items: {},
  prefs: defaults,
  now: clock(defaults.timezone),
  online: navigator.onLine,
  ready: false,
  loading: true,
  synced: false,
  pending: 0,
  error: '',
  range: ['', ''],
})
export const useLife = create<State>(init)
const get = useLife.getState,
  set = useLife.setState
let repo: Repository,
  base = defaults,
  seq = 0,
  unItems = () => {},
  unDays = () => {},
  dayReady = false,
  itemReady = false
export const currentRepo = () => repo
export function notify(message: string, undo?: () => void) {
  const toast = { message, undo }
  set({ toast })
  setTimeout(
    () => {
      if (get().toast === toast) set({ toast: undefined })
    },
    undo ? 10000 : 4700,
  )
}
export function describe(e: unknown) {
  const code = (e as { code?: string })?.code
  if (typeof code === 'string')
    return code === 'auth/invalid-credential'
      ? 'Check your email and password.'
      : code.replace(/^auth\//, '').replaceAll('-', ' ')
  return e instanceof Error ? e.message : 'Storage is unavailable.'
}
function fail(e: unknown) {
  console.error('[LifeTrack] Storage or synchronization failure', e)
  set({ error: describe(e), loading: false })
  notify('Could not sync or save. ' + describe(e).slice(0, 110))
}
async function refresh() {
  const token = ++seq
  try {
    const { days, items, pending } = await repo.read(get().range)
    if (token !== seq) return
    const prefs = items.settings?.kind === 'settings' ? items.settings : base
    set({
      days,
      items,
      prefs,
      now: clock(prefs.timezone),
      pending,
      ready: true,
      loading: false,
      synced: dayReady && itemReady && !pending,
    })
  } catch (e) {
    if (token === seq) fail(e)
  }
}
function listen(kind: 'items' | 'days') {
  const db = repo,
    range = get().range
  let active = true
  const off = db.remote?.listen(
    kind,
    range,
    (values) => {
      if (!active) return
      void db
        .reconcile(kind, range, values)
        .then(() => {
          if (!active) return
          if (kind === 'days') dayReady = true
          else itemReady = true
          set({ synced: dayReady && itemReady && !get().pending })
        })
        .catch(fail)
    },
    (e) => {
      if (active) fail(e)
    },
  )
  return () => {
    active = false
    off?.()
  }
}
function select(range: Range) {
  unDays()
  dayReady = false
  set({ range, loading: true, synced: false })
  void refresh()
  unDays = listen('days')
}
export function useRange([a, b]: Range) {
  const state = useLife()
  useEffect(() => {
    if (get().range.join() !== [a, b].join()) select([a, b])
  }, [a, b])
  return { ...state, loading: state.loading || a !== state.range[0] || b !== state.range[1] }
}
export function retry() {
  unItems()
  itemReady = false
  set({ error: '', online: navigator.onLine })
  unItems = listen('items')
  select(get().range)
  void repo.flush()
}
function session(id = '', name = '', email = '', remote?: Remote) {
  unItems()
  unDays()
  repo?.close()
  seq++
  base = name ? { ...defaults, name: name.slice(0, 60) } : defaults
  const today = clock(base.timezone).date
  set({ ...init(), id, email, prefs: base, range: [shift(today, -1), today], toast: undefined })
  repo = new Repository(
    id ? env.VITE_FIREBASE_PROJECT_ID + '-' + id : 'device',
    remote,
    refresh,
    fail,
  )
  retry()
}
export function start() {
  if (configured)
    void import('./services/firebase')
      .then((f) =>
        f.observe((id, n, e) => session(id, id ? n : '', e, id ? f.cloud(id) : undefined)),
      )
      .catch(fail)
  else session()
  window.addEventListener('online', () => {
    if (repo) retry()
  })
  window.addEventListener('offline', () => set({ online: false, synced: false }))
  const tick = () => {
    if (repo) {
      set({ now: clock(get().prefs.timezone) })
      if (get().pending && !get().error) void repo.flush()
    }
  }
  setInterval(tick, 30000)
  window.addEventListener('focus', tick)
}
export async function commit(ops: Operation[], message: string, undo?: () => void) {
  try {
    await repo.save(ops)
    await refresh()
    notify(message, undo)
    return true
  } catch (e) {
    fail(e)
    return false
  }
}
export const itemOp = (id: string, value: Item | null): Operation => ({
  kind: 'items',
  id,
  value: value ? itemSchema.parse(value) : null,
})
export function saveItem(id: string, value: Item | null, message = 'Saved') {
  try {
    return commit([itemOp(id, value)], message)
  } catch {
    notify('Please check your input.')
    return Promise.resolve(false)
  }
}
export const settings = (changes: Partial<Settings>) =>
  saveItem('settings', { ...get().prefs, ...changes }, 'Preferences saved')
export async function logDay(date: string, entries: Entries, extra: Operation[] = []) {
  const { days, prefs } = get(),
    old = days[date]?.entries || {},
    zone = days[date]?.timezone || prefs.timezone
  daySchema.parse({ date, timezone: zone, entries })
  const op = patch(date, zone, old, entries),
    db = repo
  return commit([...extra, op], 'Timeline updated', async () => {
    if (db !== repo) return
    const current = (await db.read([date, date])).days[date]?.entries || {}
    const changed = hours.filter((h) => JSON.stringify(old[h]) !== JSON.stringify(entries[h]))
    if (changed.some((h) => JSON.stringify(current[h]) !== JSON.stringify(entries[h])))
      return notify('An hour changed since this edit. Review before undoing.')
    await commit([patch(date, zone, entries, old)], 'Edit undone')
  })
}
