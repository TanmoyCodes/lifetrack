import { useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Line,
  LineChart,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'
import {
  activityIds,
  activityInfo,
  periods,
  goals,
  hours,
  dateSchema,
  type Days,
  type Period,
  type Activity,
} from '../model'
import { useLife, useRange } from '../store'
import {
  adjacent,
  bounds,
  count,
  dates,
  label,
  length,
  progress,
  summarize,
  time,
  within,
  type Range,
  type Week,
} from '../services/stats'
import { allDates } from '../services/repository'
import { Arrows, DateInput, Ring, GoalLine, Skeleton, Bar as Meter } from '../components/ui'
import Heatmap from '../components/Heatmap'
const colors = ['#8854ce', '#167c61', '#3175d5', '#d06c1e', '#bd4777', '#168ca7', '#626fc2']
const pointLabel = { position: 'right' as const, fill: 'var(--ink)', fontSize: 10 }
const pct = (n: number, d: number) => (d ? ((100 * n) / d).toFixed(2) + '%' : '0%')
function groups(
  days: Days,
  r: Range,
  grain: Period,
  w: Week,
  activityList: Activity[],
  subjects: string[],
) {
  const slots = new Map<
    string,
    { name: string; capacity: number; [key: string]: string | number }
  >()
  for (const d of dates(r)) {
    const bins = bounds(grain, d, w),
      key = bins[0]
    let row = slots.get(key)
    if (!row) {
      row = {
        name: label(
          key,
          grain === 'Monthly'
            ? length(r) > 366
              ? 'MMM yy'
              : 'MMM'
            : grain === 'Yearly'
              ? 'yyyy'
              : 'MMM d',
        ),
        capacity: 0,
      }
      for (const id of activityList) row[id] = 0
      subjects.forEach((_, i) => (row!['s' + i] = 0))
      slots.set(key, row)
    }
    row.capacity += 24
    for (const e of Object.values(days[d]?.entries || {})) {
      row[e.activity] = Number(row[e.activity] || 0) + 1
      if (e.subject) {
        const k = 's' + subjects.indexOf(e.subject)
        row[k] = Number(row[k] || 0) + 1
      }
    }
  }
  return Array.from(slots.values())
}
function Tiles({ data }: { data: Record<string, string | number> }) {
  return (
    <div className="tiles">
      {Object.entries(data).map(([name, value]) => (
        <div key={name}>
          <small>{name}</small>
          <b>{value}</b>
        </div>
      ))}
    </div>
  )
}
function Frame({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <div className="card pad stack min-w-0">
      <h2>{title}</h2>
      <div style={{ height: 245, width: '100%' }}>
        <ResponsiveContainer minWidth={0}>{children}</ResponsiveContainer>
      </div>
    </div>
  )
}
function tip(capacity: number, previous?: number) {
  return (
    <Tooltip
      content={({ active, payload, label }) =>
        active && payload?.length ? (
          <div className="tooltip">
            <b>{label}</b>
            {payload
              .filter((x) => payload.length === 1 || Number(x.value) > 0)
              .map((x) => (
                <div key={String(x.name)}>
                  {x.name} · {x.value}h ·{' '}
                  {pct(
                    Number(x.value),
                    x.dataKey === 'previous' && previous
                      ? previous
                      : x.payload.capacity || capacity,
                  )}
                </div>
              ))}
          </div>
        ) : null
      }
    />
  )
}
const axis = { fontSize: 11, tickLine: false, axisLine: false, stroke: 'var(--muted)' }
export default function Analytics() {
  const [params] = useSearchParams(),
    { now, prefs } = useLife()
  const anchor = dateSchema.safeParse(params.get('date')).data || now.date
  const [period, set] = useState<Period>(
    periods.find((x) => x === params.get('period')) || prefs.period,
  )
  const [range, change] = useState<Range>(bounds(period, anchor, prefs.week))
  const [study, tab] = useState(params.has('study')),
    [weekly, toggle] = useState(false)
  const [area, metric] = useState('study')
  const prev = adjacent(range, period, prefs.week, -1)
  const { days, items, loading } = useRange(
    study || period === 'All time' ? allDates : [prev[0], range[1]],
  )
  const recorded = Object.keys(days)
    .filter((k) => count(days[k].entries) > 0)
    .sort()
  const r: Range =
    period === 'All time'
      ? [
          recorded[0] && recorded[0] < now.date ? recorded[0] : now.date,
          recorded.at(-1) && recorded.at(-1)! > now.date ? recorded.at(-1)! : now.date,
        ]
      : range
  const n = length(r),
    w = prefs.week
  const stats = useMemo(() => summarize(days, r, now), [days, r[0], r[1], now])
  const past = summarize(days, prev, now)
  const { totals: t, subjects, logged, total, top } = stats
  const activityList = useMemo(() => activityIds(items), [items])
  const names = Object.keys(subjects).sort((a, b) => subjects[b] - subjects[a])
  const grain =
    n > 1096 ? 'Yearly' : n > 100 ? 'Monthly' : n > 35 || (weekly && n > 7) ? 'Weekly' : 'Daily'
  const rows = useMemo(
    () => groups(days, r, grain, w, activityList, names),
    [days, r[0], r[1], grain, w, activityList, names],
  )
  const bestMonth =
    grain === 'Monthly' && t.study
      ? rows.reduce((a, b) => (+a.study >= +b.study ? a : b)).name
      : '—'
  const active = activityList.filter((i) => t[i])
  const compare = activityList
    .filter((i) => t[i] || past.totals[i])
    .map((i) => ({
      name: activityInfo(i, items)[0],
      current: t[i],
      previous: past.totals[i] || 0,
    }))
  const allocation = activityList
    .filter((i) => t[i] > 0)
    .sort(
      (a, b) => t[b] - t[a] || activityInfo(a, items)[0].localeCompare(activityInfo(b, items)[0]),
    )
  const unusedActivities = activityList
    .filter((i) => !t[i])
    .sort((a, b) => activityInfo(a, items)[0].localeCompare(activityInfo(b, items)[0]))
  const goalList = goals(items).filter(
    ([, g]) =>
      g.cycle === period && g.active && g.start <= r[1] && (!study || g.activity === 'study'),
  )
  const completed = goalList.filter(([, g]) => progress(g, days, r, now.date).done).length
  const avg = (v: number) => (v / n).toFixed(2) + 'h'
  const dist = study
    ? names.map((name, i) => ({ name, value: subjects[name], fill: colors[i % colors.length] }))
    : active.map((i) => ({
        name: activityInfo(i, items)[0],
        value: t[i],
        fill: activityInfo(i, items)[1],
      }))
  const sum = study ? t.study : logged
  function switchTo(p: Period) {
    set(p)
    toggle(false)
    change(bounds(p, r[0], w))
  }
  const dailyEntries = days[r[0]]?.entries || {}
  return (
    <div className="stack analytics">
      <div className="pagehead between wrap">
        <h1>Analytics</h1>
        <div className="seg">
          {['Overview', 'Study'].map((x, i) => (
            <button key={x} aria-pressed={!!i === study} onClick={() => tab(!!i)}>
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="between wrap">
        <select
          aria-label="Period"
          value={period}
          onChange={(e) => switchTo(e.target.value as Period)}
        >
          {periods.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        {period !== 'All time' && period !== 'Custom' ? (
          <Arrows move={(n) => change(adjacent(r, period, w, n))}>
            <DateInput value={r[0]} change={(s) => change(bounds(period, s, w))}>
              {period === 'Weekly'
                ? label(r[0], 'MMM d') + ' – ' + label(r[1])
                : label(
                    r[0],
                    period === 'Yearly'
                      ? 'yyyy'
                      : period === 'Monthly'
                        ? 'MMMM yyyy'
                        : period === 'Quarterly'
                          ? 'QQQ yyyy'
                          : 'MMM d, yyyy',
                  )}
            </DateInput>
          </Arrows>
        ) : period === 'All time' ? (
          <small>
            {label(r[0])} – {label(r[1])}
          </small>
        ) : null}
        <button
          className="link"
          onClick={() => {
            change(bounds(period === 'All time' ? 'Weekly' : period, now.date, w))
            if (period === 'All time') set('Weekly')
          }}
        >
          Current
        </button>
      </div>
      {period === 'Custom' && (
        <div className="two">
          <DateInput
            caption="From"
            value={r[0]}
            change={(s) => {
              if (s <= r[1] && length([s, r[1]]) < 37000) change([s, r[1]])
              else change([s, s])
            }}
          />
          <DateInput
            caption="Through"
            value={r[1]}
            change={(s) => {
              if (s >= r[0] && length([r[0], s]) < 37000) change([r[0], s])
              else change([s, s])
            }}
          />
        </div>
      )}
      {loading ? (
        <Skeleton />
      ) : (
        <>
          {study ? (
            <>
              <Tiles
                data={Object.fromEntries(
                  (['Daily', 'Weekly', 'Monthly', 'Yearly'] as Period[]).map((p) => [
                    p + ' · current',
                    summarize(days, bounds(p, now.date, w), now).totals.study + 'h',
                  ]),
                )}
              />
              <Tiles
                data={{
                  'Selected study': t.study + 'h',
                  'Daily average': avg(t.study),
                  'Top subject': top || '—',
                  'Best day': stats.best
                    ? label(stats.best, 'MMM d') + ' · ' + stats.peak + 'h'
                    : '—',
                  Consistency: Math.round(stats.consistency) + '%',
                  'Period streak': stats.streak + ' days',
                  'Longest in range': stats.longest + ' days',
                  'All-time best': summarize(days, allDates, now).longest + ' days',
                }}
              />
            </>
          ) : (
            <>
              <section className="card pad row">
                <Ring percent={(logged / total) * 100} size={82} />
                <div>
                  <h2>
                    {logged.toLocaleString()} of {total.toLocaleString()} hours logged
                  </h2>
                  <p>
                    {stats.unlogged.toLocaleString()}h unlogged · {stats.elapsed.toLocaleString()}h
                    elapsed
                  </p>
                  <small>
                    {stats.untracked}h missed · {stats.remaining}h remaining including this hour
                  </small>
                </div>
              </section>
              <Tiles
                data={{
                  Study: t.study + 'h',
                  Work: t.work + 'h',
                  Sleep: t.sleep + 'h',
                  Fitness: t.fitness + 'h',
                  'Digital time': t.digital + 'h',
                  'Study / day': avg(t.study),
                  'Sleep / day': avg(t.sleep),
                  'Top subject': top || '—',
                  'Study consistency': Math.round(stats.consistency) + '%',
                  'Best study day': stats.best
                    ? label(stats.best, 'MMM d') + ' · ' + stats.peak + 'h'
                    : '—',
                  ...(period === 'Yearly' ? { 'Top study month': bestMonth } : {}),
                }}
              />
            </>
          )}
          {n === 1 && (
            <div className="card pad stack">
              <h2>24-hour timeline</h2>
              <div className="flex gap-0.5">
                {hours.map((h) => {
                  const e = dailyEntries[h],
                    title =
                      time(+h, prefs.clock) +
                      ' · ' +
                      (e ? activityInfo(e.activity, items)[0] + ' 1h (4.17%)' : 'Unlogged')
                  return (
                    <Link
                      key={h}
                      className="grow h-12 rounded-sm hourCell"
                      style={{
                        background: e ? activityInfo(e.activity, items)[1] : 'var(--track)',
                      }}
                      aria-label={title}
                      title={title}
                      to={'/?date=' + r[0]}
                    >
                      {e && (
                        <span aria-hidden="true">
                          {activityInfo(e.activity, items)[0].trim().charAt(0).toUpperCase()}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </div>
              <small className="between">
                <span>00:00</span>12:00<span>24:00</span>
              </small>
            </div>
          )}
          {!sum ? (
            <div className="card empty">
              <h2>No {study ? 'study ' : ''}hours logged in this period</h2>
              <Link to={'/?date=' + (within(now.date, r) ? now.date : r[0])} className="link">
                Open a day to log time →
              </Link>
            </div>
          ) : (
            <>
              <div className="chartGrid">
                <Frame title={study ? 'Study by subject' : 'Share of logged time'}>
                  <PieChart>
                    <Pie
                      data={dist}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={study ? 0 : 62}
                      outerRadius={98}
                      stroke="var(--paper)"
                      isAnimationActive={false}
                    >
                      {dist.map((d) => (
                        <Cell key={d.name} fill={d.fill} />
                      ))}
                    </Pie>
                    {tip(sum)}
                  </PieChart>
                </Frame>
                <div className="card pad stack">
                  <h2>{study ? 'Subject hours' : 'Activity breakdown'}</h2>
                  <div className="scroll">
                    {dist.map((d) => (
                      <div className="mb-3" key={d.name}>
                        <div className="between mb-1">
                          <span>{d.name}</span>
                          <small>
                            {d.value}h · {pct(d.value, sum)}
                          </small>
                        </div>
                        <Meter percent={(d.value / sum) * 100} color={d.fill} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {n > 1 && (
                <>
                  {n > 7 && n <= 35 && (
                    <label className="row">
                      <input type="checkbox" checked={weekly} onChange={() => toggle(!weekly)} />
                      Group by week
                    </label>
                  )}
                  <Frame title={grain + (study ? ' subject trends' : ' activity breakdown')}>
                    {study ? (
                      <LineChart data={rows}>
                        <XAxis dataKey="name" {...axis} />
                        <YAxis {...axis} width={36} />
                        {tip(total)}
                        {names.map((s, i) => (
                          <Line
                            key={s}
                            dataKey={'s' + i}
                            name={s}
                            stroke={colors[i % colors.length]}
                            strokeWidth={2}
                            dot={rows.length < 35}
                            label={rows.length <= 14 ? pointLabel : false}
                            isAnimationActive={false}
                          />
                        ))}
                      </LineChart>
                    ) : (
                      <LineChart data={rows}>
                        <CartesianGrid vertical={false} stroke="var(--line)" />
                        <XAxis dataKey="name" {...axis} />
                        <YAxis width={36} {...axis} />
                        {tip(total)}
                        {active.map((i) => (
                          <Line
                            key={i}
                            dataKey={i}
                            name={activityInfo(i, items)[0]}
                            type="monotone"
                            stroke={activityInfo(i, items)[1]}
                            strokeWidth={2}
                            dot={rows.length < 35}
                            label={rows.length <= 14 ? pointLabel : false}
                            isAnimationActive={false}
                          />
                        ))}
                      </LineChart>
                    )}
                  </Frame>
                  {!study && (
                    <>
                      <label>
                        Trend activity
                        <select value={area} onChange={(e) => metric(e.target.value)}>
                          {activityList.map((i) => (
                            <option key={i} value={i}>
                              {activityInfo(i, items)[0]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Frame title={activityInfo(area as Activity, items)[0] + ' trend'}>
                        <AreaChart data={rows}>
                          <XAxis dataKey="name" {...axis} />
                          <YAxis width={36} {...axis} />
                          {tip(total)}
                          <Area
                            dataKey={area}
                            name={activityInfo(area as Activity, items)[0]}
                            fill="var(--accent)"
                            stroke="var(--accent)"
                            fillOpacity={0.16}
                            dot={rows.length < 35}
                            label={rows.length <= 14 ? pointLabel : false}
                          />
                        </AreaChart>
                      </Frame>
                    </>
                  )}
                  <details className="card pad">
                    <summary>Trend data by period</summary>
                    <div className="scroll">
                      {rows.map((x, i) => (
                        <p key={i}>
                          {x.name} ·{' '}
                          {(study
                            ? names.map((s, j) => s + ' ' + x['s' + j] + 'h')
                            : active.map((k) => activityInfo(k, items)[0] + ' ' + x[k] + 'h')
                          ).join(' · ')}
                        </p>
                      ))}
                    </div>
                  </details>
                </>
              )}
            </>
          )}
          {!study && (
            <section className="card pad stack">
              <h2>Time allocation</h2>
              <table>
                <thead>
                  <tr>
                    <th>Activity</th>
                    <th>Hours</th>
                    <th>Days</th>
                    <th>% of time</th>
                  </tr>
                </thead>
                <tbody>
                  {allocation.map((i) => (
                    <tr key={i}>
                      <td>
                        <i style={{ background: activityInfo(i, items)[1] }} />
                        {activityInfo(i, items)[0]}
                      </td>
                      <td>{t[i]}</td>
                      <td>{(t[i] / 24).toFixed(1)}</td>
                      <td>{pct(t[i], total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {unusedActivities.length > 0 && (
                <details>
                  <summary>Show activities with 0 hours ({unusedActivities.length})</summary>
                  <div className="scroll mt-3">
                    {unusedActivities.map((i) => (
                      <div className="between py-2" key={i}>
                        <span className="row">
                          <i style={{ background: activityInfo(i, items)[1] }} />
                          {activityInfo(i, items)[0]}
                        </span>
                        <b>0h</b>
                      </div>
                    ))}
                  </div>
                </details>
              )}
              <small>
                Percentages use all {total} available hours. Daily averages include every day in the
                period. Consistency counts elapsed dates including today.
              </small>
              <button className="secondary" onClick={() => tab(true)}>
                Study breakdown · {t.study}h
              </button>
            </section>
          )}
          {period !== 'All time' && compare.length > 0 && !study && (
            <>
              <Frame title="Current vs previous period">
                <LineChart data={compare}>
                  <CartesianGrid vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="name" {...axis} />
                  <YAxis width={36} {...axis} />
                  {tip(total, past.total)}
                  <Line
                    dataKey="current"
                    name="Current"
                    type="monotone"
                    stroke="var(--accent-strong)"
                    strokeWidth={2}
                    dot
                    label={compare.length <= 8 ? pointLabel : false}
                  />
                  <Line
                    dataKey="previous"
                    name="Previous"
                    type="monotone"
                    stroke="var(--secondary)"
                    strokeWidth={2}
                    dot
                    label={compare.length <= 8 ? pointLabel : false}
                  />
                </LineChart>
              </Frame>
              <div className="card pad stack">
                <p>
                  Previous · {label(prev[0])} – {label(prev[1])}
                </p>
                {compare.map((c) => (
                  <div className="between" key={c.name}>
                    <span>{c.name}</span>
                    <small>
                      {c.current}h vs {c.previous}h · {c.current > c.previous ? '+' : ''}
                      {c.current - c.previous}h
                    </small>
                  </div>
                ))}
              </div>
            </>
          )}
          {goalList.length > 0 && (
            <section className="card pad stack">
              <h2>
                Goals · {completed}/{goalList.length} met ({pct(completed, goalList.length)})
              </h2>
              {goalList.map(([k, g]) => (
                <GoalLine key={k} g={g} days={days} r={r} />
              ))}
            </section>
          )}
          {period === 'Yearly' && <Heatmap days={days} r={r} week={w} />}
        </>
      )}
    </div>
  )
}
