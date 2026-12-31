import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, deleteDoc, deleteField } from 'firebase/firestore'
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const env = await initializeTestEnvironment({
  projectId: 'demo-lifetrack',
  firestore: { rules: readFileSync('firestore.rules', 'utf8') },
})
after(() => env.cleanup())
const alice = env.authenticatedContext('alice').firestore()
const day = '2028-02-29',
  path = 'users/alice/days/' + day,
  ref = doc(alice, path)
const entry = { activity: 'study', subject: 'DSA', note: 'One hour' }
const full = Object.fromEntries(
  Array.from({ length: 24 }, (_, i) => [String(i).padStart(2, '0'), entry]),
)
const record = { date: day, timezone: 'Asia/Kolkata', entries: full }
async function saveDay(target, value) {
  if (!(await getDoc(target)).exists())
    await setDoc(target, { date: value.date, timezone: value.timezone, entries: {} })
  for (const [hour, entry] of Object.entries(value.entries))
    await setDoc(target, { entries: { [hour]: entry } }, { mergeFields: ['entries.' + hour] })
}
async function saveTemplate(target, value) {
  if (!(await getDoc(target)).exists())
    await setDoc(target, { kind: 'template', name: value.name, entries: {} })
  for (const [hour, entry] of Object.entries(value.entries))
    await setDoc(target, { entries: { [hour]: entry } }, { mergeFields: ['entries.' + hour] })
}
test('owner may save all 24 hours and apply field updates', async () => {
  await assertSucceeds(saveDay(ref, record))
  await assertSucceeds(
    setDoc(ref, { ...record, entries: { '01': deleteField() } }, { mergeFields: ['entries.01'] }),
  )
  assert.equal(Object.keys((await getDoc(ref)).data().entries).length, 23)
})
test('no reads, writes or deletion outside account', async () => {
  for (const user of [env.unauthenticatedContext(), env.authenticatedContext('bob')]) {
    const target = doc(user.firestore(), path)
    await assertFails(getDoc(target))
    await assertFails(setDoc(target, record))
    await assertFails(deleteDoc(target))
  }
})
test('owner may write below a non-deletion parent document', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const root = doc(context.firestore(), 'users/alice')
    await setDoc(root, { profile: 'legacy' })
    await assertSucceeds(saveDay(ref, record))
    await deleteDoc(root)
  })
})
test('reject extra fields, wrong dates, hours, ids and absent subjects', async () => {
  for (const bad of [
    { admin: true },
    { date: '2020-01-01' },
    { entries: { 24: entry } },
    { entries: { 23: { ...entry, activity: 'invalid' } } },
    { entries: { '00': { ...entry, subject: null } } },
    { entries: { '00': { ...entry, note: 'a'.repeat(501) } } },
  ]) {
    await assertFails(setDoc(ref, { ...record, ...bad }))
  }
})
test('item schemas and template validation', async () => {
  const target = doc(alice, 'users/alice/items/11111111-1111-1111-1111-111111111111')
  await assertSucceeds(saveTemplate(target, { kind: 'template', name: 'Routine', entries: full }))
  await assertFails(
    setDoc(doc(alice, 'users/alice/items/55555555-5555-5555-5555-555555555555'), {
      kind: 'template',
      name: 'Invalid',
      entries: { '00': { ...entry, extra: true } },
    }),
  )
  const goal = {
    kind: 'goal',
    subject: null,
    cycle: 'Daily',
    activity: 'work',
    target: 4,
    active: true,
    limit: false,
    start: day,
  }
  await assertSucceeds(setDoc(target, goal))
  await assertFails(setDoc(target, { ...goal, target: 26 }))
  await assertFails(setDoc(doc(alice, 'users/alice/items/settings'), goal))
})
test('24 non-study entries, full template and settings are accepted', async () => {
  const all = Object.fromEntries(
    Object.keys(full).map((h) => [h, { activity: 'work', note: 'Office' }]),
  )
  await assertSucceeds(saveDay(ref, { ...record, entries: all }))
  const legacy = Object.fromEntries(
    Object.keys(full).map((h) => [h, { activity: 'work', subject: null, note: 'Office' }]),
  )
  await assertSucceeds(saveDay(ref, { ...record, entries: legacy }))
  await assertSucceeds(
    saveDay(ref, {
      ...record,
      entries: { '00': { activity: 'sleep', note: 'Rest' } },
    }),
  )
  await assertSucceeds(
    saveTemplate(doc(alice, 'users/alice/items/22222222-2222-2222-2222-222222222222'), {
      kind: 'template',
      name: 'All hours',
      entries: all,
    }),
  )
  const activityKey = '33333333-3333-3333-3333-333333333333'
  await assertSucceeds(
    setDoc(doc(alice, 'users/alice/items/' + activityKey), {
      kind: 'activity',
      name: 'Gardening',
      icon: 'family',
    }),
  )
  await assertFails(
    setDoc(doc(alice, 'users/alice/items/44444444-4444-4444-4444-444444444444'), {
      kind: 'activity',
      name: 'Gardening',
      icon: 'unknown',
    }),
  )
  await assertSucceeds(
    saveDay(ref, {
      ...record,
      entries: {
        ...full,
        '00': { activity: 'custom-' + activityKey, note: 'Gardening' },
      },
    }),
  )
  const settings = {
    kind: 'settings',
    name: 'Alex',
    theme: 'System',
    colorTheme: 'Forest',
    iconColor: 'Activity colors',
    font: 'Inter',
    timezone: 'Asia/Kolkata',
    week: 1,
    clock: '12',
    period: 'Weekly',
    alerts: [],
    time: '20:30',
    showGoals: true,
  }
  const { colorTheme, iconColor, font, ...legacySettings } = settings
  await assertSucceeds(setDoc(doc(alice, 'users/alice/items/settings'), legacySettings))
  await assertSucceeds(setDoc(doc(alice, 'users/alice/items/settings'), settings))
  await assertFails(
    setDoc(doc(alice, 'users/alice/items/settings'), { ...settings, colorTheme: 'Unknown' }),
  )
  await assertFails(
    setDoc(doc(alice, 'users/alice/items/settings'), { ...settings, iconColor: 'Unknown' }),
  )
  await assertFails(
    setDoc(doc(alice, 'users/alice/items/settings'), { ...settings, font: 'Comic' }),
  )
  await assertFails(setDoc(ref, { ...record, entries: { '01': { ...entry, extra: 'bad' } } }))
})
test('recent reauthentication locks writes during deletion, reads and deletes still work', async () => {
  const id = 'deleter'
  const ctx = env.authenticatedContext(id, { auth_time: Math.floor(Date.now() / 1000) }).firestore()
  const target = doc(ctx, 'users/' + id + '/days/' + day)
  await assertSucceeds(saveDay(target, record))
  await assertSucceeds(setDoc(doc(ctx, 'users/' + id), { deleting: true }))
  await assertFails(setDoc(target, record))
  await assertSucceeds(deleteDoc(target))
})
