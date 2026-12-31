import { z } from 'zod'
import { isMatch } from 'date-fns'
import {
  Moon,
  Bath,
  TrainFront,
  NotebookPen,
  BriefcaseBusiness,
  Palette,
  Dumbbell,
  HouseHeart,
  Users,
  Smartphone,
  Popcorn,
  CookingPot,
  Utensils,
  Lightbulb,
  Shapes,
  Plane,
  GraduationCap,
  type LucideIcon,
} from 'lucide-react'
export const ids = [
  'sleep',
  'care',
  'commute',
  'plan',
  'work',
  'extra',
  'fitness',
  'family',
  'friends',
  'digital',
  'leisure',
  'cooking',
  'dining',
  'learning',
  'misc',
  'travel',
  'study',
] as const
export type BuiltinActivity = (typeof ids)[number]
export type Activity = BuiltinActivity | `custom-${string}`
export const activities: Record<BuiltinActivity, [string, string, LucideIcon]> = {
  sleep: ['Sleep', '#585bc7', Moon],
  care: ['Personal care', '#08867e', Bath],
  commute: ['Commute / Travel', '#64748b', TrainFront],
  plan: ['Planning & reflection', '#347bc0', NotebookPen],
  work: ['Work / Office', '#316fdb', BriefcaseBusiness],
  extra: ['Extra-curricular activities', '#cd458f', Palette],
  fitness: ['Health & fitness', '#15935c', Dumbbell],
  family: ['Family time', '#db6a24', HouseHeart],
  friends: ['Friends / Socializing', '#dd4867', Users],
  digital: ['Digital time', '#078aab', Smartphone],
  leisure: ['Leisure / Entertainment', '#db4540', Popcorn],
  cooking: ['Cooking & kitchen work', '#d97706', CookingPot],
  dining: ['Dining / Eating', '#bf9300', Utensils],
  learning: ['Learning new things', '#008767', Lightbulb],
  misc: ['Miscellaneous', '#777881', Shapes],
  travel: ['Travel to new places', '#259dd7', Plane],
  study: ['Study', '#8854ce', GraduationCap],
}
const customActivitySchema = z
  .string()
  .regex(/^custom-[a-f0-9-]{36}$/)
  .transform((id): `custom-${string}` => id as `custom-${string}`)
export const activitySchema = z.union([z.enum(ids), customActivitySchema])
export const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
export const periods = [
  'Daily',
  'Weekly',
  'Monthly',
  'Quarterly',
  'Yearly',
  'All time',
  'Custom',
] as const
export type Period = (typeof periods)[number]
export const dayPhase = (hour: number) =>
  hour < 6 || hour >= 19 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
export const isNightHour = (hour: number) => dayPhase(hour) === 'night'
export const colorThemes = ['Forest', 'Ocean', 'Violet', 'Rose', 'Amber'] as const
export const iconColors = ['Activity colors', 'Theme color', ...colorThemes] as const
export const fontOptions = ['Inter', 'System', 'Serif'] as const
export const cycles = ['Daily', 'Weekly', 'Monthly', 'Yearly'] as const
export const zones = Array.from(
  new Set(['Asia/Kolkata', 'UTC', ...Intl.supportedValuesOf('timeZone')]),
).sort()
export const clean = (v: string) => v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
const word = z
  .string()
  .min(1)
  .max(60)
  .refine((x) => clean(x) === x)
const subject = word.refine((x) => x.toLowerCase() !== 'others')
export const dateSchema = z
  .string()
  .regex(/^[1-9]\d{3}-\d\d-\d\d$/)
  .refine((x) => isMatch(x, 'yyyy-MM-dd'))
const zone = z
  .string()
  .max(80)
  .refine((x) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: x })
      return true
    } catch {
      return false
    }
  })
const pair = { activity: activitySchema, subject: subject.nullable() }
export const entrySchema = z
  .strictObject({ ...pair, note: z.string().max(500) })
  .refine((e) => (e.activity === 'study' ? !!e.subject : e.subject === null))
export const slots = z.record(z.string().regex(/^(0\d|1\d|2[0-3])$/), entrySchema)
export const daySchema = z.strictObject({ date: dateSchema, timezone: zone, entries: slots })
export type Entry = z.infer<typeof entrySchema>
export type Entries = Record<string, Entry>
export type Day = z.infer<typeof daySchema>
export type Days = Record<string, Day>
export const reminders = [
  'Missing hours',
  'Evening review',
  'Study goal',
  'Weekly review',
  'Study streak',
] as const
export const settingsSchema = z.strictObject({
  kind: z.literal('settings'),
  name: word,
  theme: z.enum(['System', 'Light', 'Dark', 'Time of day']),
  colorTheme: z.enum(colorThemes).default('Forest'),
  iconColor: z.enum(iconColors).default('Activity colors'),
  font: z.enum(fontOptions).default('Inter'),
  timezone: zone,
  week: z.union([z.literal(0), z.literal(1)]),
  clock: z.enum(['12', '24']),
  period: z.enum(periods),
  alerts: z.array(z.enum(reminders)).max(5),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  timelineFilter: z.enum(['All hours', 'Unlogged']).default('All hours'),
  showGoals: z.boolean(),
})
export type Settings = z.infer<typeof settingsSchema>
export const defaults: Settings = {
  kind: 'settings',
  name: 'Tanmoy',
  theme: 'System',
  colorTheme: 'Forest',
  iconColor: 'Activity colors',
  font: 'Inter',
  timezone: 'Asia/Kolkata',
  week: 1,
  clock: '12',
  period: 'Weekly',
  alerts: [],
  time: '20:00',
  timelineFilter: 'All hours',
  showGoals: true,
}
export const goalSchema = z
  .strictObject({
    kind: z.literal('goal'),
    ...pair,
    cycle: z.enum(cycles),
    limit: z.boolean(),
    target: z.number().int().positive().max(8784),
    active: z.boolean(),
    start: dateSchema,
  })
  .refine(
    (g) =>
      (g.activity === 'study' || !g.subject) &&
      g.target <= { Daily: 24, Weekly: 168, Monthly: 744, Yearly: 8784 }[g.cycle],
  )
export type Goal = z.infer<typeof goalSchema>
export const itemSchema = z.union([
  settingsSchema,
  goalSchema,
  z.strictObject({ kind: z.literal('template'), name: word, entries: slots }),
  z.strictObject({ kind: z.literal('subject'), name: subject }),
  z.strictObject({ kind: z.literal('activity'), name: word, icon: z.enum(ids) }),
])
export type Item = z.infer<typeof itemSchema>
export type Items = Record<string, Item>
export const itemKey = z.string().regex(/^(settings|[a-f0-9-]{36})$/)
export const customActivityId = (key: string): `custom-${string}` => `custom-${key}`
export function activityIds(items: Items): Activity[] {
  const custom = Object.entries(items)
    .filter(([, value]) => value.kind === 'activity')
    .sort(([, a], [, b]) =>
      a.kind === 'activity' && b.kind === 'activity' ? a.name.localeCompare(b.name) : 0,
    )
    .map(([key]) => customActivityId(key))
  return [...ids, ...custom]
}
export function activityInfo(id: Activity, items: Items): [string, string, LucideIcon] {
  if (id.startsWith('custom-')) {
    const item = items[id.slice(7)]
    if (item?.kind === 'activity') {
      const [, color, Icon] = activities[item.icon]
      return [item.name, color, Icon]
    }
  }
  return activities[id as BuiltinActivity] || ['Custom activity', '#777881', Shapes]
}
export function custom(items: Items) {
  return Array.from(
    new Set([
      ...Object.values(items).flatMap((i) => (i.kind === 'subject' ? [i.name] : [])),
    ]),
  )
}
export function goals(items: Items) {
  return Object.entries(items).filter((x): x is [string, Goal] => x[1].kind === 'goal')
}
export const uid = () => crypto.randomUUID()
