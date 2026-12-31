import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Pencil, Trash2, Target, Trophy } from 'lucide-react'
import {
  activityIds,
  activityInfo,
  custom,
  cycles,
  goals,
  type Goal,
  goalSchema,
  uid,
} from '../model'
import { useLife, useRange, saveItem, notify } from '../store'
import { bounds, history, label, progress } from '../services/stats'
import { GoalLine, Modal, Ring, Select, Skeleton } from '../components/ui'
function Edit({ id, g, close }: { id: string; g: Goal; close: () => void }) {
  const { items } = useLife()
  const [draft, set] = useState(g)
  const update = (p: Partial<Goal>) => set({ ...draft, ...p })
  return (
    <Modal title={id ? 'Edit goal' : 'Create goal'} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!goalSchema.safeParse(draft).success)
            return notify('Choose a whole number of hours within the period.')
          if (await saveItem(id || uid(), draft, 'Goal saved')) close()
        }}
      >
        <label>
          Activity
          <select
            value={draft.activity}
            onChange={(e) =>
              update({ activity: e.target.value as Goal['activity'], subject: null })
            }
          >
            {activityIds(items).map((i) => (
              <option key={i} value={i}>
                {activityInfo(i, items)[0]}
              </option>
            ))}
          </select>
        </label>
        {draft.activity === 'study' && (
          <label>
            Subject
            <select
              value={draft.subject || ''}
              onChange={(e) => update({ subject: e.target.value || null })}
            >
              <option value="">All subjects</option>
              {[...new Set([...custom(items), ...(draft.subject ? [draft.subject] : [])])].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </label>
        )}
        <div className="two">
          <Select
            title="Period"
            options={cycles}
            value={draft.cycle}
            onChange={(x) => update({ cycle: x as Goal['cycle'] })}
          />
          <Select
            title="Goal type"
            options={['Minimum', 'Maximum']}
            value={draft.limit ? 'Maximum' : 'Minimum'}
            onChange={(x) => update({ limit: x === 'Maximum' })}
          />
        </div>
        <label>
          Target hours
          <input
            required
            min={1}
            step={1}
            type="number"
            value={draft.target || ''}
            onChange={(e) => update({ target: +e.target.value })}
          />
        </label>
        <p>
          {id
            ? 'Editing recalculates past results with this target.'
            : 'The current period includes any hours already logged.'}{' '}
          {draft.limit && 'Maximum goals close at the end of the period.'}
        </p>
        <button className="primary">Save goal</button>
      </form>
    </Modal>
  )
}
export default function Goals() {
  const [params, setParams] = useSearchParams()
  const { items, now, prefs } = useLife(),
    list = goals(items)
  const start = list.map(([, g]) => bounds(g.cycle, g.start, prefs.week)[0]).sort()[0] || now.date
  const end =
    list
      .map(([, g]) => bounds(g.cycle, now.date, prefs.week)[1])
      .sort()
      .at(-1) || now.date
  const { days, loading } = useRange([start < now.date ? start : now.date, end])
  const [edit, change] = useState<string | null>(params.has('new') ? '' : null)
  const enabled = list.filter(([, g]) => g.active)
  const won = enabled.filter(
    ([, g]) => progress(g, days, bounds(g.cycle, now.date, prefs.week), now.date).done,
  ).length
  return (
    <>
      <div className="pagehead between">
        <h1>Goals</h1>
        <button className="primary" onClick={() => change('')}>
          <Plus /> New goal
        </button>
      </div>
      {loading ? (
        <Skeleton />
      ) : (
        <>
          <section className="card pad row mb-5">
            <Ring percent={enabled.length ? (100 * won) / enabled.length : 0} />
            <div>
              <h2>
                {won} of {enabled.length} active goals met
              </h2>
              <p>Each goal follows its own calendar period.</p>
            </div>
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            {list.map(([id, g]) => {
              const h = history(g, days, now.date, prefs.week)
              return (
                <section key={id} className="card pad stack">
                  <div className="between">
                    <b>
                      {g.cycle} · {g.limit ? 'Maximum' : 'Minimum'}
                    </b>
                    <div className="row">
                      <button aria-label="Edit goal" onClick={() => change(id)}>
                        <Pencil size={17} />
                      </button>
                      <button
                        aria-label="Delete goal"
                        onClick={() =>
                          confirm('Delete this goal and its performance view?') &&
                          saveItem(id, null, 'Goal deleted')
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                  <GoalLine g={g} days={days} r={bounds(g.cycle, now.date, prefs.week)} />
                  <div className="between">
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={g.active}
                        onChange={() => saveItem(id, { ...g, active: !g.active })}
                      />{' '}
                      {g.active ? 'Enabled' : 'Paused'}
                    </label>
                    <small className="row">
                      <Trophy size={16} /> {h.streak} streak · Best {h.longest}
                    </small>
                  </div>
                  <details>
                    <summary>
                      History · {h.won} of {h.finished} decided periods met
                    </summary>
                    <p>
                      {h.finished ? Math.round((100 * h.won) / h.finished) + '% success · ' : ''}
                      {[1, 3, 7, 14, 30, 100, 365]
                        .filter((n) => n <= h.longest)
                        .map((n) => n + '×')
                        .join(' ') || 'First milestone at one completion'}
                    </p>
                    <div className="scroll">
                      {h.rows.map((x) => (
                        <small key={x.range[0]} className="between py-2">
                          <span>{label(x.range[0])}</span>
                          {x.actual}h · {x.state}
                        </small>
                      ))}
                    </div>
                  </details>
                </section>
              )
            })}
          </div>
          {!list.length && (
            <div className="card empty">
              <Target />
              <h2>What would you like to track?</h2>
              <p>Try a weekly study target or a daily limit on digital time.</p>
              <button className="secondary" onClick={() => change('')}>
                Create your first goal
              </button>
            </div>
          )}
        </>
      )}
      {edit !== null && (
        <Edit
          id={edit}
          close={() => {
            change(null)
            setParams({})
          }}
          g={
            edit
              ? (items[edit] as Goal)
              : {
                  kind: 'goal',
                  activity: 'study',
                  subject: null,
                  active: true,
                  limit: false,
                  cycle: 'Daily',
                  target: 1,
                  start: now.date,
                }
          }
        />
      )}
    </>
  )
}
