import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addMonths, parseISO, getDay } from 'date-fns'
import { Check, Search } from 'lucide-react'
import { useLife, useRange } from '../store'
import { activityIds, activityInfo, custom } from '../model'
import { bounds, dates, label, count, key, time } from '../services/stats'
import { Arrows, Icon, Select, Skeleton } from '../components/ui'
import { allDates } from '../services/repository'
export default function Calendar() {
  const { prefs, now } = useLife()
  const [s, change] = useState(now.date),
    [a, select] = useState('All activities'),
    [sub, subject] = useState('All subjects'),
    [q, search] = useState(''),
    [all, scope] = useState(false)
  const range = bounds('Monthly', s, prefs.week)
  const { days, items, loading } = useRange(all ? allDates : range)
  const [n, more] = useState(30)
  const offset = (getDay(parseISO(range[0])) - prefs.week + 7) % 7
  const results = Object.keys(days)
    .sort()
    .reverse()
    .flatMap((d) =>
      Object.entries(days[d].entries)
        .sort()
        .filter(
          ([, e]) =>
            (a === 'All activities' || activityInfo(e.activity, items)[0] === a) &&
            (sub === 'All subjects' || e.subject === sub) &&
            [e.note, e.subject, d, activityInfo(e.activity, items)[0]]
              .join(' ')
              .toLowerCase()
              .includes(q.toLowerCase()),
        )
        .map(([h, e]) => ({ d, h, e })),
    )
  return (
    <>
      <div className="pagehead between">
        <h1>Calendar</h1>
        <button className="secondary" onClick={() => change(now.date)}>
          Today
        </button>
      </div>
      <section className="card pad stack">
        <div className="between wrap">
          <Arrows move={(n) => change(key(addMonths(parseISO(s), n)))}>
            <label className="picker">
              {label(s, 'MMMM yyyy')}
              <input
                aria-label="Choose month"
                type="month"
                value={s.slice(0, 7)}
                onChange={(e) => {
                  if (/^\d{4}-\d\d$/.test(e.target.value)) change(e.target.value + '-01')
                }}
              />
            </label>
          </Arrows>
          <small>✓ Complete · ◐ Partial · – Empty</small>
        </div>
        <div className="calendar">
          {Array.from({ length: 7 }, (_, i) => (
            <small key={i}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][(i + prefs.week) % 7]}
            </small>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <span key={i} />
          ))}
          {dates(range).map((d) => {
            const entries = days[d]?.entries,
              c = count(entries),
              st = count(entries, 'study')
            return (
              <Link
                key={d}
                to={'/?date=' + d}
                aria-label={label(d) + ', ' + c + 'h logged, ' + st + 'h study'}
                className={
                  (c === 24 ? 'full' : c ? 'partial' : 'emptyDay') +
                  (now.date === d ? ' selected' : '')
                }
              >
                <b>{+d.slice(-2)}</b>
                <small>{c === 24 ? <Check size={14} /> : c ? '◐ ' + c : '–'}</small>
                {st > 0 && (
                  <small>
                    {st}h<span className="desktop"> study</span>
                  </small>
                )}
              </Link>
            )
          })}
        </div>
      </section>
      <section className="card pad stack mt-5">
        <h2 className="row">
          <Search /> Search history
        </h2>
        <input
          type="search"
          placeholder="Search notes, dates or activities"
          aria-label="Search history"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <div className="two">
          <Select
            title="Activity"
            value={a}
            options={['All activities', ...activityIds(items).map((i) => activityInfo(i, items)[0])]}
            onChange={select}
          />
          <Select
            title="Subject"
            value={sub}
            options={[
              'All subjects',
              ...new Set([
                ...custom(items),
                ...Object.values(days).flatMap((d) =>
                  Object.values(d.entries).flatMap((e) => (e.subject ? [e.subject] : [])),
                ),
              ]),
            ]}
            onChange={subject}
          />
        </div>
        <label className="row">
          <input type="checkbox" checked={all} onChange={(e) => scope(e.target.checked)} />
          Search all years
        </label>
        {loading ? (
          <Skeleton />
        ) : results.length ? (
          results.slice(0, n).map(({ d, h, e }) => (
            <Link key={d + h} className="row" to={'/?date=' + d}>
              <Icon id={e.activity} />
              <div>
                <b>{e.subject || activityInfo(e.activity, items)[0]}</b>
                <small>
                  {label(d)} · {time(+h, prefs.clock)} {e.note && '· ' + e.note}
                </small>
              </div>
            </Link>
          ))
        ) : (
          <p>No matching hours {all ? '' : label(s, '· MMMM yyyy')}</p>
        )}
        {n < results.length && (
          <button className="secondary" onClick={() => more(n + 30)}>
            Show more
          </button>
        )}
      </section>
    </>
  )
}
