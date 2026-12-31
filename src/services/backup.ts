import { z } from 'zod'
import { daySchema, itemSchema, itemKey, dateSchema, type Days, type Items, hours } from '../model'
import { within, type Range } from './stats'
import { patch, type Operation } from './repository'
const schema = z.strictObject({
  version: z.literal(1),
  full: z.boolean(),
  days: z.record(dateSchema, daySchema),
  items: z.record(itemKey, itemSchema),
})
export type Backup = z.infer<typeof schema>
export function parseBackup(raw: string) {
  const backup = schema.parse(JSON.parse(raw))
  for (const [k, d] of Object.entries(backup.days)) if (k !== d.date) throw Error('Mismatched date')
  for (const [k, v] of Object.entries(backup.items))
    if ((k === 'settings') !== (v.kind === 'settings')) throw Error('Invalid item key')
  return backup
}
export function buildBackup(
  days: Days,
  items: Items,
  r: Range,
  study: boolean,
  full: boolean,
): Backup {
  const selected: Days = {}
  for (const [key, d] of Object.entries(days))
    if (within(key, r)) {
      const entries = Object.fromEntries(
        Object.entries(d.entries).filter(([, e]) => !study || e.activity === 'study'),
      )
      if (Object.keys(entries).length) selected[key] = { ...d, entries }
    }
  return { version: 1, days: selected, items: full ? items : {}, full }
}
export function preview(data: Backup, days: Days) {
  let total = 0,
    overlap = 0
  for (const d of Object.values(data.days))
    for (const h in d.entries) {
      total++
      if (days[d.date]?.entries[h]) overlap++
    }
  return { total, overlap }
}
export function restore(data: Backup, days: Days, items: Items, replace: boolean) {
  const ops: Operation[] = []
  for (const id of new Set([
    ...Object.keys(data.days),
    ...(replace && data.full ? Object.keys(days) : []),
  ])) {
    const old = days[id],
      incoming = data.days[id]
    const before = old?.entries || {}
    const after = replace ? incoming?.entries || {} : { ...incoming?.entries, ...before }
    ops.push(patch(id, old?.timezone || incoming.timezone, before, after))
  }
  for (const [id, value] of Object.entries(data.items))
    if (replace || !items[id]) ops.push({ kind: 'items', id, value })
  if (replace && data.full)
    for (const id of Object.keys(items))
      if (!data.items[id]) ops.push({ kind: 'items', id, value: null })
  return ops
}
function escapeCell(s: string) {
  return '"' + (/^[\s]*[+=@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
}
export function csv(data: Backup) {
  const rows = [['Date', 'Timezone', 'Hour', 'Activity', 'Subject', 'Note', 'Minutes']]
  for (const k of Object.keys(data.days).sort())
    for (const h of hours) {
      const day = data.days[k],
        e = day.entries[h]
      if (e) rows.push([k, day.timezone, h + ':00', e.activity, e.subject || '', e.note, '60'])
    }
  return rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')
}
export function download(filename: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type })),
    a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
