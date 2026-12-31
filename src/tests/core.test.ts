import { it, expect, describe } from 'vitest'
import {
  entrySchema,
  daySchema,
  goalSchema,
  defaults,
  type Days,
  type Entry,
  type Goal,
  ids,
  settingsSchema,
  activityIds,
  activityInfo,
  customActivityId,
  custom,
  dayPhase,
  isNightHour,
} from '../model'
import {
  adjacent,
  assign,
  bounds,
  clock,
  dates,
  history,
  length,
  progress,
  summarize,
  time,
} from '../services/stats'
import { apply, patch } from '../services/repository'
import { parseBackup, buildBackup, csv, preview, restore } from '../services/backup'
const now = { date: '2028-02-29', hour: 10, time: '10:30' }
const study: Entry = { activity: 'study', subject: 'Java', note: '=2+3' }
const sleep: Entry = { activity: 'sleep', subject: null, note: '' }
const date = now.date,
  timezone = 'Asia/Kolkata'
const entries = assign(assign({}, 0, 7, sleep), 8, 9, study)
const days: Days = {
  [date]: { date, timezone, entries },
  '2028-02-28': { date: '2028-02-28', timezone, entries: { '01': study } },
}
const r = bounds('Daily', date, 1)
const goal: Goal = {
  kind: 'goal',
  activity: 'study',
  cycle: 'Daily',
  active: true,
  limit: false,
  target: 1,
  subject: 'Java',
  start: '2028-02-28',
}
describe('local dates', () => {
  it('assigns the four day phases and night theme boundary', () => {
    expect([5, 6, 11, 12, 16, 17, 18, 19, 23].map(dayPhase)).toEqual([
      'night',
      'morning',
      'morning',
      'afternoon',
      'afternoon',
      'evening',
      'evening',
      'night',
      'night',
    ])
    expect([5, 6, 18, 19].map(isNightHour)).toEqual([true, false, false, true])
  })
  it('handles leap days and year boundaries', () => {
    expect(length(bounds('Yearly', date, 1)) * 24).toBe(8784)
    expect(length(bounds('Yearly', '2100-03-01', 1)) * 24).toBe(8760)
    expect(dates(bounds('Monthly', date, 1))).toHaveLength(29)
    expect(bounds('Weekly', '2027-01-01', 1)).toEqual(['2026-12-28', '2027-01-03'])
    expect(bounds('Weekly', '2027-01-01', 0)).toEqual(['2026-12-27', '2027-01-02'])
    expect(adjacent(bounds('Monthly', '2027-01-22', 1), 'Monthly', 1, -1)).toEqual([
      '2026-12-01',
      '2026-12-31',
    ])
    expect(bounds('Quarterly', '2028-02-19', 1)).toEqual(['2028-01-01', '2028-03-31'])
  })
  it('converts the instant once and preserves nominal hours', () => {
    expect(clock(timezone, new Date('2026-12-31T18:30:00Z')).date).toBe('2027-01-01')
    expect(time(24, '12')).toBe('12:00 AM')
    expect(length(bounds('Daily', '2028-03-12', 0))).toBe(1)
  })
})
describe('hourly log and synchronization', () => {
  it('validates 17 categories and mandatory study subject', () => {
    expect(ids).toHaveLength(17)
    for (const subject of [null, '', '   ', 'Others'])
      expect(entrySchema.safeParse({ ...study, subject }).success).toBe(false)
    expect(daySchema.safeParse({ date, timezone, entries: { 24: sleep } }).success).toBe(false)
  })
  it('upserts single keys and clears without inventing miscellaneous', () => {
    const edited = assign(entries, 1, 2, study)
    expect(Object.keys(edited)).toHaveLength(8)
    expect(assign(edited, 1, 2, null)['01']).toBeUndefined()
    expect(edited['01'].activity).toBe('study')
  })
  it('patches unrelated edits and resolves same slot by commit order', () => {
    const a = patch(date, timezone, {}, { '01': sleep }),
      b = patch(date, timezone, {}, { '02': study }),
      c = patch(date, timezone, {}, { '01': study })
    if (a.kind !== 'days' || b.kind !== 'days' || c.kind !== 'days') throw Error()
    expect(apply(apply(apply(undefined, a), b), c).entries).toEqual({ '01': study, '02': study })
  })
  it('accepts and counts user-defined activities without preset study subjects', () => {
    const key = '33333333-3333-3333-3333-333333333333'
    const id = customActivityId(key)
    const items = {
      [key]: { kind: 'activity' as const, name: 'Gardening', icon: 'family' as const },
    }
    const customEntry: Entry = { activity: id, subject: null, note: '' }
    const customDays: Days = {
      [date]: { date, timezone, entries: { '00': customEntry } },
    }
    expect(activityIds(items)).toContain(id)
    expect(activityInfo(id, items)[0]).toBe('Gardening')
    expect(custom({})).toEqual([])
    expect(custom({ subject: { kind: 'subject', name: 'Physics' } })).toEqual(['Physics'])
    expect(entrySchema.safeParse(customEntry).success).toBe(true)
    expect(summarize(customDays, r, now).totals[id]).toBe(1)
  })
})
describe('settings', () => {
  it('defaults the color theme for existing preferences and rejects unsupported palettes', () => {
    const existing = Object.fromEntries(
      Object.entries(defaults).filter(
        ([key]) => !['colorTheme', 'iconColor', 'font', 'timelineFilter'].includes(key),
      ),
    )
    expect(settingsSchema.parse(existing)).toMatchObject({
      colorTheme: 'Forest',
      iconColor: 'Activity colors',
      font: 'Inter',
      timelineFilter: 'All hours',
    })
    expect(
      settingsSchema.safeParse({ ...defaults, colorTheme: 'Unknown', iconColor: 'Unknown' })
        .success,
    ).toBe(false)
    expect(settingsSchema.safeParse({ ...defaults, font: 'Comic' }).success).toBe(false)
  })
})
describe('derived statistics', () => {
  it.each([
    ['Weekly', 168],
    ['Monthly', 696],
    ['Yearly', 8784],
  ] as const)('%s totals', (p, total) => {
    expect(summarize(days, bounds(p, date, 1), now)).toMatchObject({
      total,
      logged: 9,
      totals: { sleep: 7, study: 2, misc: 0 },
      subjects: { Java: 2 },
      longest: 2,
      streak: 2,
    })
  })
  it('separates elapsed gaps and future slots', () => {
    expect(summarize(days, r, now)).toMatchObject({
      total: 24,
      elapsed: 10,
      untracked: 2,
      remaining: 14,
      unlogged: 16,
    })
    expect(summarize({}, r, now)).toMatchObject({ logged: 0, untracked: 10, consistency: 0 })
  })
  it('does not count future bookings toward streaks', () => {
    expect(summarize(days, r, { ...now, date: '2028-02-28' }).streak).toBe(0)
  })
  it('handles minimum, caps and decided periods', () => {
    expect(progress(goal, days, r, date).done).toBe(true)
    expect(progress({ ...goal, limit: true }, days, r, date).state).toBe('Within limit')
    expect(progress({ ...goal, limit: true }, days, r, '2028-03-01').done).toBe(true)
    expect(goalSchema.safeParse({ ...goal, target: 25 }).success).toBe(false)
    expect(history(goal, days, date, 1).streak).toBe(2)
  })
})
describe('backups', () => {
  const backup = buildBackup(days, { settings: defaults }, ['2028-02-28', date], false, true)
  it('round trips a full backup with overlap detection', () => {
    const data = parseBackup(JSON.stringify(backup))
    expect(data).toEqual(backup)
    expect(preview(data, days)).toEqual({ total: 9, overlap: 9 })
    expect(csv(data)).toContain("'=2+3")
  })
  it('keeps existing hours during merge and replaces on request', () => {
    const existing = { [date]: { date, timezone, entries: { '08': sleep } } }
    for (const replace of [true, false]) {
      const op = restore(backup, existing, {}, replace).find((x) => x.id === date)
      if (op?.kind !== 'days') throw Error()
      expect(apply(existing[date], op).entries['08']).toEqual(replace ? study : sleep)
    }
  })
  it('rejects malformed backups before writes', () => {
    expect(() => parseBackup(JSON.stringify({ ...backup, items: { bad: defaults } }))).toThrow()
    expect(() => parseBackup('{"version":2}')).toThrow()
  })
})
