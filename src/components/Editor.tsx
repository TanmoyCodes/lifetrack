import { useState } from 'react'
import { Check, Trash2, Plus } from 'lucide-react'
import {
  activityIds,
  activityInfo,
  customActivityId,
  ids,
  type Activity,
  type BuiltinActivity,
  hours,
  custom,
  clean,
  uid,
  type Entries,
} from '../model'
import { assign, time, label } from '../services/stats'
import { useLife, itemOp, logDay, notify, saveItem } from '../store'
import { Icon, Modal } from './ui'
export function Editor({
  date,
  h,
  close,
  preset,
}: {
  date: string
  h: number
  preset?: Activity
  close: () => void
}) {
  const { items, days, prefs } = useLife(),
    entries = days[date]?.entries || {},
    entry = entries[hours[h]]
  const [start, setStart] = useState(h),
    [end, setEnd] = useState(h + 1),
    [id, choose] = useState<Activity | undefined>(preset || entry?.activity)
  const [subject, setSubject] = useState(entry?.subject || ''),
    [other, setOther] = useState(''),
    [note, setNote] = useState(entry?.note || ''),
    [busy, setBusy] = useState(false),
    [addingActivity, showActivityForm] = useState(false),
    [activityName, setActivityName] = useState(''),
    [activityIcon, setActivityIcon] = useState<BuiltinActivity>('work')
  const list = custom(items)
  const names =
    subject && subject !== 'Others' && !list.includes(subject) ? [...list, subject] : list
  const sub = subject === 'Others' ? clean(other) : subject
  const valid = id && (id !== 'study' || (sub && sub.toLowerCase() !== 'others'))
  const existing = hours.slice(start, end).filter((x) => entries[x]).length
  const allActivities = activityIds(items)
  const orderedActivities = [
    'study',
    'work',
    'sleep',
    'fitness',
    ...allActivities.filter((x) => !['study', 'work', 'sleep', 'fitness'].includes(x)),
  ] as Activity[]
  async function addActivity() {
    const name = clean(activityName)
    if (!name) return
    if (allActivities.some((x) => activityInfo(x, items)[0].toLowerCase() === name.toLowerCase()))
      return notify('Activity already exists.')
    const key = uid()
    if (await saveItem(key, { kind: 'activity', name, icon: activityIcon }, 'Activity added')) {
      choose(customActivityId(key))
      setActivityName('')
      showActivityForm(false)
    }
  }
  async function save(remove = false) {
    if (busy || (!remove && !valid)) return
    if (
      (existing > 1 || (existing && start !== h)) &&
      !confirm((remove ? 'Clear ' : 'Replace ') + existing + ' logged hour(s)?')
    )
      return
    setBusy(true)
    const canonical = names.find((x) => x.toLowerCase() === sub.toLowerCase())
    const add = !remove && id === 'study' && !canonical
    try {
      const next = assign(
        entries,
        start,
        end,
        remove
          ? null
          : { activity: id!, subject: id === 'study' ? canonical || sub : null, note: clean(note) },
      )
      if (await logDay(date, next, add ? [itemOp(uid(), { kind: 'subject', name: sub })] : []))
        close()
    } catch {
      notify('Check the subject and note.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={entry ? 'Edit time' : 'Log time'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
        className="stack"
      >
        <div className="between">
          <span>{label(date, 'EEE, MMM d')}</span>
          <b>{end - start}h selected</b>
        </div>
        <div className="two">
          <label>
            Start
            <select
              aria-label="Start"
              value={start}
              onChange={(e) => {
                const n = +e.target.value
                setStart(n)
                setEnd(Math.max(end, n + 1))
              }}
            >
              {hours.map((x, i) => (
                <option value={i} key={x}>
                  {time(i, prefs.clock)}
                </option>
              ))}
            </select>
          </label>
          <label>
            End
            <select aria-label="End" value={end} onChange={(e) => setEnd(+e.target.value)}>
              {hours.map(
                (x, i) =>
                  i >= start && (
                    <option value={i + 1} key={x}>
                      {time(i + 1, prefs.clock)}
                      {i === 23 ? ' (+1)' : ''}
                    </option>
                  ),
              )}
            </select>
          </label>
        </div>
        {id === 'study' && (
          <>
            <label>
              Study subject
              <select required value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">Choose a subject</option>
                {names.map((s) => (
                  <option key={s}>{s}</option>
                ))}
                <option>Others</option>
              </select>
            </label>
            {subject === 'Others' && (
              <label>
                New subject
                <input
                  required
                  maxLength={60}
                  value={other}
                  onChange={(e) => setOther(e.target.value)}
                  placeholder="e.g. System Design"
                />
              </label>
            )}
          </>
        )}
        <div className="activityGrid">
          {orderedActivities.map((a) => (
            <button type="button" key={a} aria-pressed={id === a} onClick={() => choose(a)}>
              <Icon id={a} />
              {activityInfo(a, items)[0]}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => showActivityForm(!addingActivity)}
        >
          <Plus /> Add custom activity
        </button>
        {addingActivity && (
          <div className="card pad stack">
            <label>
              Activity title
              <input
                required
                maxLength={60}
                value={activityName}
                onChange={(e) => setActivityName(e.target.value)}
                placeholder="e.g. Gardening"
              />
            </label>
            <label>
              Icon
              <select
                aria-label="Custom activity icon"
                value={activityIcon}
                onChange={(e) => setActivityIcon(e.target.value as BuiltinActivity)}
              >
                {ids.map((x) => (
                  <option value={x} key={x}>
                    {activityInfo(x, items)[0]}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="primary"
              disabled={!clean(activityName)}
              onClick={() => void addActivity()}
            >
              Save activity
            </button>
          </div>
        )}
        <label>
          Note (optional)
          <input
            maxLength={500}
            placeholder="What did you do?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="row stickyFooter">
          {existing > 0 && (
            <button type="button" className="danger" onClick={() => save(true)}>
              <Trash2 /> Delete
            </button>
          )}
          <button disabled={!valid || busy} className="primary grow">
            <Check /> Save {end - start}h
          </button>
        </div>
      </form>
    </Modal>
  )
}
export function Templates({ date, close }: { date: string; close: () => void }) {
  const { items, days } = useLife(),
    [name, setName] = useState(''),
    entries = days[date]?.entries || {}
  const list = Object.entries(items).filter(([, v]) => v.kind === 'template')
  async function apply(e: Entries) {
    const overlap = Object.keys(e).filter((h) => entries[h]).length
    if (
      overlap &&
      !confirm('Replace ' + overlap + ' overlapping hours? Other hours will stay unchanged.')
    )
      return
    if (await logDay(date, { ...entries, ...e })) close()
  }
  return (
    <Modal title="Daily routines" close={close}>
      <div className="stack">
        <p>Apply a saved routine to {label(date)}. Hours outside the routine stay unchanged.</p>
        {list.map(
          ([id, v]) =>
            v.kind === 'template' && (
              <div className="between" key={id}>
                <b>
                  {v.name} · {Object.keys(v.entries).length}h
                </b>
                <div className="row">
                  <button className="secondary" onClick={() => apply(v.entries)}>
                    Apply
                  </button>
                  <button
                    aria-label={'Delete ' + v.name}
                    onClick={() =>
                      confirm('Delete routine?') && saveItem(id, null, 'Routine deleted')
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
            ),
        )}
        {Object.keys(entries).length ? (
          <>
            <label>
              Save this day as a template
              <input
                placeholder="Weekday routine"
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button
              className="primary"
              disabled={!clean(name)}
              onClick={async () => {
                if (
                  await saveItem(
                    uid(),
                    { kind: 'template', entries, name: clean(name) },
                    'Routine saved',
                  )
                )
                  setName('')
              }}
            >
              Save routine
            </button>
          </>
        ) : (
          <p className="hint">Log some hours to save this day as a routine.</p>
        )}
      </div>
    </Modal>
  )
}
