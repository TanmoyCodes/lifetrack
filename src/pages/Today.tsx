import { useState, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Plus,
  Clock3,
  CalendarDays,
  Copy,
  Layers3,
  ChevronRight,
  Target,
  StickyNote,
  Pencil,
  ArrowDownToLine,
  Sun,
  Sunset,
  Moon,
  CheckCircle2,
} from 'lucide-react'
import { type Activity, activityInfo, hours, goals, dateSchema } from '../model'
import { useLife, useRange, logDay, notify, settings } from '../store'
import { shift, label, time, count, assign } from '../services/stats'
import { Icon, Ring, DateInput, Arrows, GoalLine, Skeleton } from '../components/ui'
import { Editor, Templates } from '../components/Editor'
import Landscape from '../components/Landscape'
export default function Today() {
  const [params, setParams] = useSearchParams(),
    now = useLife((s) => s.now)
  const date = dateSchema.safeParse(params.get('date')).data || now.date,
    today = date === now.date
  const previous = shift(date, -1)
  const { prefs, items, days, loading } = useRange([previous, date])
  const [editor, edit] = useState<number>(),
    [templates, show] = useState(false)
  const [preset, setPreset] = useState<Activity>()
  const filter = prefs.timelineFilter === 'Unlogged'
  const setFilter = (value: boolean) =>
    void settings({ timelineFilter: value ? 'Unlogged' : 'All hours' })
  const current = useRef<HTMLButtonElement>(null)
  const go = (s: string) => {
    edit(undefined)
    setParams(s === now.date ? {} : { date: s })
  }
  const entries = days[date]?.entries || {},
    logged = count(entries),
    daily = goals(items).filter(([, g]) => g.active && g.cycle === 'Daily' && g.start <= date)
  const hour = today
    ? now.hour
    : Math.max(
        0,
        hours.findIndex((h) => !entries[h]),
      )
  const greet = now.hour < 12 ? 'morning' : now.hour < 17 ? 'afternoon' : 'evening'
  const DayIcon = now.hour < 6 || now.hour >= 19 ? Moon : now.hour >= 17 ? Sunset : Sun
  async function copy() {
    const old = days[previous]?.entries
    if (!old || !count(old)) return notify('No entries for ' + label(previous) + '.')
    if (
      Object.keys(old).some((h) => entries[h]) &&
      !confirm('Replace overlapping entries with those from ' + label(previous) + '?')
    )
      return
    await logDay(date, { ...entries, ...old })
  }
  return (
    <>
      <div className="between pagehead">
        <h1>{today ? 'Today' : 'Day log'}</h1>
        <div className="row">
          {!today && (
            <button className="link" onClick={() => go(now.date)}>
              Today
            </button>
          )}
          <Arrows move={(n) => go(shift(date, n))}>
            <DateInput value={date} change={go}>
              <CalendarDays />
              {label(date, 'MMM d, yyyy')}
            </DateInput>
          </Arrows>
        </div>
      </div>
      <div className="hero">
        <Landscape hour={now.hour} />
        <div className="herocopy">
          <div className="row">
            <DayIcon size={18} />
            {label(date, 'EEEE, MMMM d')}
          </div>
          <h2>
            {today
              ? 'Good ' + greet + ', ' + prefs.name.split(' ')[0]
              : label(date, 'MMMM d, yyyy')}
          </h2>
          <div className="row">
            <button className="primary" disabled={loading} onClick={() => edit(hour)}>
              <Plus /> Log time
            </button>
            <button className="secondary" onClick={() => show(true)}>
              <Layers3 /> Templates
            </button>
          </div>
        </div>
      </div>
      {loading ? (
        <Skeleton />
      ) : (
        <>
          <section className="stats">
            <div className="card overall">
              <Ring percent={(100 * logged) / 24} size={70} />
              <div>
                <small>Day progress</small>
                <strong>
                  {logged}
                  <span> / 24h</span>
                </strong>
                <small>{24 - logged}h unlogged</small>
              </div>
            </div>
            {(['study', 'work', 'fitness', 'sleep'] as Activity[]).map((id, i) => (
              <Link
                to={'/analytics?period=Daily&date=' + date + (i === 0 ? '&study=1' : '')}
                key={id}
                className="card metric"
              >
                <div className="row">
                  <Icon id={id} />
                  {['Study', 'Work', 'Fitness', 'Sleep'][i]}
                </div>
                <strong>
                  {count(entries, id)}
                  <span>h</span>
                </strong>
              </Link>
            ))}
          </section>
          <div className="dashboard">
            <section className="card timeline">
              <div className="between pad">
                <h2>Hourly timeline</h2>
                <div className="row">
                  {today && (
                    <button
                      className="link"
                      onClick={() => {
                        requestAnimationFrame(() =>
                          current.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
                        )
                      }}
                    >
                      <ArrowDownToLine /> Now
                    </button>
                  )}
                  <select
                    aria-label="Timeline filter"
                    value={filter ? 'Unlogged' : 'All hours'}
                    onChange={(e) => setFilter(e.target.value === 'Unlogged')}
                  >
                    <option>All hours</option>
                    <option>Unlogged</option>
                  </select>
                </div>
              </div>
              {filter && logged === 24 && (
                <div className="pad row">
                  <CheckCircle2 />
                  All 24 hours logged.
                </div>
              )}
              {hours.map((h, i) => {
                const e = entries[h],
                  active = today && i === now.hour
                if (filter && e) return null
                return (
                  <button
                    key={h}
                    ref={active ? current : null}
                    onClick={() => edit(i)}
                    className={'slot ' + (active ? 'current' : '')}
                  >
                    <span className="slotTime">
                      {time(i, prefs.clock)} <span>– {time(i + 1, prefs.clock)}</span>
                    </span>
                    {e ? (
                      <>
                        <Icon id={e.activity} />
                        <span className="grow text-left">
                          <b>
                            {activityInfo(e.activity, items)[0]}
                            {e.subject ? ' · ' + e.subject : ''}
                          </b>
                          {e.note && (
                            <small className="row">
                              <StickyNote size={13} />
                              {e.note}
                            </small>
                          )}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="emptySlot" />
                        <span className="grow text-left muted">Unlogged</span>
                      </>
                    )}
                    {active && <span className="now">Now</span>}
                    {e ? <Pencil size={16} /> : <Plus size={18} />}
                  </button>
                )
              })}
            </section>
            <aside className="quickPanel">
              <section className="card pad stack">
                <div className="between">
                  <h2>Quick log</h2>
                  <Clock3 size={18} />
                </div>
                <p>
                  Log {time(hour, prefs.clock)} – {time(hour + 1, prefs.clock)}
                </p>
                <div className="quick">
                  {(['sleep', 'work', 'study', 'fitness', 'dining', 'care'] as Activity[]).map(
                    (id, i) => (
                      <button
                        key={id}
                        onClick={() => {
                          if (entries[hours[hour]] || id === 'study') {
                            setPreset(id)
                            edit(hour)
                          } else
                            void logDay(
                              date,
                              assign(entries, hour, hour + 1, {
                                activity: id,
                                note: '',
                                subject: null,
                              }),
                            )
                        }}
                      >
                        <Icon id={id} />
                        {['Sleep', 'Work', 'Study', 'Fitness', 'Dining', 'Care'][i]}
                      </button>
                    ),
                  )}
                </div>
                <button className="secondary" onClick={copy}>
                  <Copy /> Copy previous day
                </button>
              </section>
            </aside>
            {prefs.showGoals && (
              <section className="card pad stack goalPanel">
                <div className="between">
                  <h2>Daily goals</h2>
                  <Link className="link" to="/goals">
                    Manage <ChevronRight size={15} />
                  </Link>
                </div>
                {daily.length ? (
                  daily.map(([k, g]) => <GoalLine key={k} g={g} days={days} r={[date, date]} />)
                ) : (
                  <div className="empty">
                    <Target />
                    <p>Set a daily target to see your progress here.</p>
                    <Link className="link" to="/goals?new=1">
                      <Plus /> Add a goal
                    </Link>
                  </div>
                )}
              </section>
            )}
          </div>
        </>
      )}
      {editor !== undefined && (
        <Editor
          date={date}
          h={editor}
          preset={preset}
          close={() => {
            edit(undefined)
            setPreset(undefined)
          }}
        />
      )}
      {templates && <Templates date={date} close={() => show(false)} />}
    </>
  )
}
