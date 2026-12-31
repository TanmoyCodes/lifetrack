import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getDay, parseISO } from 'date-fns'
import { activityIds, activityInfo, type Activity, type Days } from '../model'
import { count, dates, label, type Range, type Week } from '../services/stats'
import { useLife } from '../store'
export default function Heatmap({ days, r, week }: { days: Days; r: Range; week: Week }) {
  const items = useLife((s) => s.items)
  const [mode, set] = useState<Activity | ''>('study'),
    [picked, pick] = useState('')
  const series = dates(r),
    offset = (getDay(parseISO(r[0])) - week + 7) % 7
  const value = (s: string) => count(days[s]?.entries, mode || undefined)
  const name = mode ? activityInfo(mode, items)[0] : 'Logging consistency',
    color = mode ? activityInfo(mode, items)[1] : 'var(--accent-strong)'
  const entries = days[picked]?.entries || {}
  const maximum = Math.max(mode ? 4 : 24, ...series.map(value))
  return (
    <section className="card pad stack">
      <div className="between wrap">
        <h2>{r[0].slice(0, 4)} heatmap</h2>
        <select
          aria-label="Heatmap activity"
          value={mode}
          onChange={(e) => set(e.target.value as Activity)}
        >
          <option value="">Logging consistency</option>
          {activityIds(items).map((i) => (
            <option value={i} key={i}>
              {activityInfo(i, items)[0]}
            </option>
          ))}
        </select>
      </div>
      <div className="overflow-x-auto pb-2">
        <div
          className="heat"
          style={{
            gridTemplateColumns:
              '32px repeat(' + Math.ceil((series.length + offset) / 7) + ',minmax(12px,1fr))',
          }}
        >
          {Array.from({ length: 7 }, (_, i) => (
            <small key={i} style={{ gridRow: i + 2, gridColumn: 1 }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][(week + i) % 7]}
            </small>
          ))}
          {series
            .filter((s) => s.endsWith('-01'))
            .map((d) => (
              <small
                key={d}
                style={{
                  gridRow: 1,
                  gridColumn: 2 + Math.floor((series.indexOf(d) + offset) / 7) + ' / span 3',
                }}
              >
                {label(d, 'MMM')}
              </small>
            ))}
          {series.map((s, i) => {
            const v = value(s),
              tip = label(s) + ' · ' + name + ' ' + v + 'h (' + ((v / 24) * 100).toFixed(2) + '%)'
            return (
              <button
                key={s}
                style={{
                  gridColumn: Math.floor((i + offset) / 7) + 2,
                  gridRow: 2 + ((i + offset) % 7),
                  background: v
                    ? 'color-mix(in srgb,' +
                      color +
                      ' ' +
                      (23 + (77 * v) / maximum) +
                      '%,var(--track))'
                    : 'var(--track)',
                }}
                aria-pressed={s === picked}
                title={tip}
                aria-label={tip}
                onClick={() => pick(s)}
              />
            )
          })}
        </div>
      </div>
      <small>Light to dark · 0–{maximum}h · Select a square for details.</small>
      {series.includes(picked) && (
        <div className="hint">
          <b>
            {label(picked)} · {name} {value(picked)}h
          </b>
          <p>
            {count(entries)}h logged ·{' '}
            {[
              ...new Set(
                Object.values(entries)
                  .map((e) => e.subject)
                  .filter(Boolean),
              ),
            ].join(', ') || 'No study'}
          </p>
          <Link className="link" to={'/?date=' + picked}>
            Open day →
          </Link>
        </div>
      )}
    </section>
  )
}
