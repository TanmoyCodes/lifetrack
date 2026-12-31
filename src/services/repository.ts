import { openDB, type DBSchema } from 'idb'
import { type Day, type Days, type Item, type Items, type Entry, hours } from '../model'
import type { Range } from './stats'
export type Operation =
  | { kind: 'items'; id: string; value: Item | null }
  | { kind: 'days'; id: string; timezone: string; changes: Record<string, Entry | null> }
interface Database extends DBSchema {
  days: { key: string; value: Day }
  items: { key: string; value: Item }
  queue: { key: number; value: Operation }
}
export const allDates: Range = ['1000-01-01', '9999-12-31']
export function patch(
  id: string,
  timezone: string,
  before: Day['entries'],
  after: Day['entries'],
): Operation {
  return {
    kind: 'days',
    id,
    timezone,
    changes: Object.fromEntries(
      hours
        .filter((h) => JSON.stringify(before[h]) !== JSON.stringify(after[h]))
        .map((h) => [h, after[h] ?? null]),
    ),
  }
}
export function apply(day: Day | undefined, op: Extract<Operation, { kind: 'days' }>): Day {
  const entries = { ...day?.entries }
  for (const [h, e] of Object.entries(op.changes)) {
    if (e) entries[h] = e
    else delete entries[h]
  }
  return { date: op.id, timezone: day?.timezone || op.timezone, entries }
}
export type Remote = {
  listen: (
    kind: 'items' | 'days',
    range: Range,
    receive: (values: Days | Items) => void,
    error: (e: unknown) => void,
  ) => () => void
  write: (op: Operation) => Promise<void>
}
export class Repository {
  db
  signal
  saving = false
  alive = true
  constructor(
    readonly scope: string,
    readonly remote: Remote | undefined,
    readonly refresh: () => void,
    readonly fail: (e: unknown) => void,
  ) {
    this.db = openDB<Database>('lifetrack-v1-' + scope, 1, {
      upgrade(db) {
        db.createObjectStore('days')
        db.createObjectStore('items')
        db.createObjectStore('queue', { autoIncrement: true })
      },
    })
    this.signal =
      typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('lifetrack-v1-' + scope)
    if (this.signal)
      this.signal.onmessage = () => {
        this.refresh()
        void this.flush()
      }
  }
  close() {
    this.alive = false
    this.signal?.close()
    void this.db.then((d) => d.close())
  }
  async read(range: Range) {
    const tx = (await this.db).transaction(['days', 'items', 'queue'])
    const days: Days = {},
      items: Items = {}
    const [records, keys, values, pending] = await Promise.all([
      tx.objectStore('days').getAll(IDBKeyRange.bound(...range)),
      tx.objectStore('items').getAllKeys(),
      tx.objectStore('items').getAll(),
      tx.objectStore('queue').count(),
    ])
    records.forEach((d) => (days[d.date] = d))
    keys.forEach((k, i) => (items[k] = values[i]))
    return { days, items, pending }
  }
  async save(ops: Operation[]) {
    if (!this.alive) throw Error('Session changed')
    const tx = (await this.db).transaction(['days', 'items', 'queue'], 'readwrite')
    const d = tx.objectStore('days'),
      items = tx.objectStore('items')
    for (const op of ops) {
      if (op.kind === 'days') {
        if (!Object.keys(op.changes).length) continue
        const next = apply(await d.get(op.id), op)
        op.timezone = next.timezone
        await d.put(next, op.id)
      } else if (op.value) await items.put(op.value, op.id)
      else await items.delete(op.id)
      if (this.remote) await tx.objectStore('queue').add(op)
    }
    await tx.done
    if (this.alive) {
      this.signal?.postMessage('change')
      this.refresh()
      void this.flush()
    }
  }
  // A complete server snapshot replaces its range, with unsent edits layered on top.
  async reconcile(kind: 'days' | 'items', range: Range, values: Days | Items) {
    const tx = (await this.db).transaction(['days', 'items', 'queue'], 'readwrite')
    const pending = await tx.objectStore('queue').getAll()
    for (const op of pending) {
      if (op.kind !== kind) continue
      if (op.kind === 'days') {
        if (op.id >= range[0] && op.id <= range[1])
          values[op.id] = apply((values as Days)[op.id], op)
      } else if (op.value) values[op.id] = op.value
      else delete values[op.id]
    }
    const store = tx.objectStore(kind)
    if (kind === 'items') await store.clear()
    else await store.delete(IDBKeyRange.bound(...range))
    for (const [id, value] of Object.entries(values)) void store.put(value, id)
    await tx.done
    if (this.alive) this.refresh()
  }
  async flush() {
    if (this.saving || !this.remote || !navigator.onLine || !this.alive) return
    this.saving = true
    const drain = async () => {
      const db = await this.db
      while (this.alive && navigator.onLine) {
        const first = await db.transaction('queue').store.openCursor()
        if (!first) break
        try {
          await this.remote!.write(first.value)
        } catch (e) {
          console.error(
            '[LifeTrack] Cloud write failed',
            { collection: first.value.kind, documentId: first.value.id },
            e,
          )
          throw e
        }
        await db.delete('queue', first.key)
        if (this.alive) {
          this.refresh()
          this.signal?.postMessage('ack')
        }
      }
    }
    try {
      if (navigator.locks) await navigator.locks.request('lifetrack-' + this.scope, drain)
      else await drain()
    } catch (e) {
      if (this.alive) this.fail(e)
    } finally {
      this.saving = false
      if (this.alive) this.refresh()
    }
  }
  async clear() {
    const tx = (await this.db).transaction(['days', 'items', 'queue'], 'readwrite')
    await Promise.all([
      tx.objectStore('days').clear(),
      tx.objectStore('items').clear(),
      tx.objectStore('queue').clear(),
      tx.done,
    ])
    this.refresh()
  }
}
