import {
  format,
  parseISO,
  addDays,
  addMonths,
  startOfWeek,
  startOfMonth,
  startOfQuarter,
  startOfYear,
  differenceInCalendarDays,
  eachDayOfInterval,
} from 'date-fns'
import {
  type Days,
  type Goal,
  type Period,
  type Activity,
  ids,
  hours,
  type Entries,
  type Entry,
} from '../model'
export type Range = [string, string]
export type Week = 0 | 1
export const key = (d: Date) => format(d, 'yyyy-MM-dd')
export const shift = (s: string, n: number) => key(addDays(parseISO(s), n))
export const label = (s: string, pattern = 'MMM d, yyyy') => format(parseISO(s), pattern)
export const length = ([a, b]: Range) => differenceInCalendarDays(parseISO(b), parseISO(a)) + 1
export const dates = ([a, b]: Range) =>
  eachDayOfInterval({ start: parseISO(a), end: parseISO(b) }).map(key)
export function clock(zone: string, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  return {
    date: [parts.year, parts.month, parts.day].join('-'),
    hour: Number(parts.hour),
    time: parts.hour + ':' + parts.minute,
  }
}
export function time(h: number, mode: string) {
  return mode === '24'
    ? String(h).padStart(2, '0') + ':00'
    : (h % 12 || 12) + ':00 ' + (h % 24 >= 12 ? 'PM' : 'AM')
}
export function bounds(p: Period, s: string, w: Week): Range {
  const d = parseISO(s)
  if (p === 'Weekly') {
    const a = key(startOfWeek(d, { weekStartsOn: w }))
    return [a, shift(a, 6)]
  }
  const months = p === 'Monthly' ? 1 : p === 'Quarterly' ? 3 : p === 'Yearly' ? 12 : 0
  if (!months) return [s, s]
  const a = months === 1 ? startOfMonth(d) : months === 3 ? startOfQuarter(d) : startOfYear(d)
  return [key(a), shift(key(addMonths(a, months)), -1)]
}
export function adjacent(r: Range, p: Period, w: Week, n: number): Range {
  if (p === 'Custom' || p === 'All time')
    return [shift(r[0], n * length(r)), shift(r[1], n * length(r))]
  return bounds(p, shift(n < 0 ? r[0] : r[1], n), w)
}
export function assign(entries: Entries, start: number, end: number, e: Entry | null) {
  const out = { ...entries }
  for (const h of hours.slice(start, end)) {
    if (e) out[h] = e
    else delete out[h]
  }
  return out
}
export const within = (s: string, r: Range) => s >= r[0] && s <= r[1]
export function count(entries: Entries = {}, activity?: Activity, subject?: string | null) {
  return Object.values(entries).filter(
    (e) => (!activity || e.activity === activity) && (!subject || e.subject === subject),
  ).length
}
export function summarize(days: Days, r: Range, now: ReturnType<typeof clock>) {
  const total = length(r) * 24,
    elapsed = Math.max(0, Math.min(total, (length([r[0], now.date]) - 1) * 24 + now.hour))
  const totals: Record<string, number> = Object.fromEntries(ids.map((i) => [i, 0]))
  const subjects: Record<string, number> = Object.create(null)
  let logged = 0,
    past = 0,
    best = '',
    peak = 0
  const studied = new Set<string>()
  for (const d of Object.keys(days)
    .filter((x) => within(x, r))
    .sort()) {
    let study = 0
    for (const [h, e] of Object.entries(days[d].entries)) {
      logged++
      totals[e.activity] = (totals[e.activity] || 0) + 1
      if (d < now.date || (d === now.date && +h < now.hour)) past++
      if (e.subject) {
        subjects[e.subject] = (subjects[e.subject] || 0) + 1
        study++
      }
    }
    if (study && d <= now.date) studied.add(d)
    if (study > peak) {
      peak = study
      best = d
    }
  }
  let streak = 0,
    longest = 0,
    last = ''
  for (const d of studied) {
    streak = last && shift(last, 1) === d ? streak + 1 : 1
    longest = Math.max(longest, streak)
    last = d
  }
  const end = now.date < r[1] ? now.date : r[1]
  if (last !== end && !(end === now.date && last === shift(end, -1))) streak = 0
  const span = Math.max(0, length([r[0], end]))
  return {
    total,
    elapsed,
    remaining: total - elapsed,
    untracked: elapsed - past,
    unlogged: total - logged,
    logged,
    totals,
    subjects,
    best,
    peak,
    streak,
    longest,
    span,
    consistency: span ? (100 * studied.size) / span : 0,
    top: Object.keys(subjects).sort((a, b) => subjects[b] - subjects[a])[0],
  }
}
export function progress(g: Goal, days: Days, r: Range, today: string) {
  let actual = 0
  for (const [date, d] of Object.entries(days))
    if (within(date, r)) actual += count(d.entries, g.activity, g.subject)
  const delta = g.target - actual
  const done = g.limit ? delta >= 0 && r[1] < today : delta <= 0
  const state = done
    ? 'Completed'
    : g.limit && delta < 0
      ? 'Over limit'
      : r[1] < today
        ? 'Missed'
        : g.limit
          ? 'Within limit'
          : 'In progress'
  return { actual, done, delta, state, pct: Math.round((actual / g.target) * 100) }
}
export function history(g: Goal, days: Days, today: string, w: Week) {
  let r = bounds(g.cycle, today, w)
  const rows = []
  while (r[1] >= g.start && rows.length < 100000) {
    const subset: Days = {}
    for (const d of dates(r)) if (days[d]) subset[d] = days[d]
    rows.push({ range: r, ...progress(g, subset, r, today) })
    r = adjacent(r, g.cycle, w, -1)
  }
  let streak = 0,
    longest = 0,
    run = 0
  const closed = rows.filter((x) => x.range[1] < today || x.done)
  for (const x of closed) {
    run = x.done ? run + 1 : 0
    longest = Math.max(longest, run)
  }
  for (const x of closed) {
    if (!x.done) break
    streak++
  }
  return {
    rows,
    streak,
    longest,
    won: closed.filter((x) => x.done).length,
    finished: closed.length,
  }
}
