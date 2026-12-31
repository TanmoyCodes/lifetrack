import { useState } from 'react'
import { Download } from 'lucide-react'
import { useRange, commit, notify } from '../store'
import { allDates } from '../services/repository'
import {
  buildBackup,
  parseBackup,
  preview,
  restore,
  download,
  csv,
  type Backup as Data,
} from '../services/backup'
import { DateInput, Modal, Select, Skeleton } from './ui'
export default function Backup({ close }: { close: () => void }) {
  const { days, items, loading, now, id, synced } = useRange(allDates)
  const [range, toggle] = useState(false),
    [study, filter] = useState(false),
    [a, from] = useState(now.date),
    [b, to] = useState(now.date)
  const [data, load] = useState<Data>(),
    [mode, set] = useState('Merge'),
    [busy, save] = useState(false)
  const replace = mode === 'Replace',
    stats = data && preview(data, days),
    partial = !!id && !synced
  function exportFile(json: boolean) {
    const backup = buildBackup(
      days,
      items,
      range ? [a, b] : allDates,
      study,
      !range && !study && !partial,
    )
    download(
      'LifeTrack-' + now.date + (json ? '.json' : '.csv'),
      json ? JSON.stringify(backup) : csv(backup),
      json ? 'application/json' : 'text/csv;charset=utf-8',
    )
  }
  async function apply() {
    if (
      !data ||
      !confirm(
        replace
          ? data.full
            ? 'Replace ALL local and linked cloud records with this backup?'
            : 'Replace ALL entries on dates present in this file?'
          : 'Add missing records and keep existing entries?',
      )
    )
      return
    save(true)
    if (await commit(restore(data, days, items, replace), 'Backup restored')) close()
    else save(false)
  }
  return (
    <Modal title="Backup & restore" close={close}>
      {loading ? (
        <Skeleton />
      ) : (
        <div className="stack">
          {partial && (
            <p className="hint">
              Waiting for cloud records. Exports include only this device’s cached data and can’t
              replace a complete backup.
            </p>
          )}
          <p>
            Full JSON includes hours, preferences, subjects, activities, goals and routines. CSV
            contains hourly logs only. Keep exports private.
          </p>
          <label className="row">
            <input type="checkbox" checked={study} onChange={(e) => filter(e.target.checked)} />
            Study only
          </label>
          <label className="row">
            <input type="checkbox" checked={range} onChange={(e) => toggle(e.target.checked)} />
            Custom dates
          </label>
          {range && (
            <div className="two">
              <DateInput caption="From" value={a} change={from} />
              <DateInput caption="Through" value={b} change={to} />
            </div>
          )}
          <div className="two">
            <button className="primary" disabled={range && a > b} onClick={() => exportFile(true)}>
              <Download /> JSON
            </button>
            <button
              className="secondary"
              disabled={range && a > b}
              onClick={() => exportFile(false)}
            >
              <Download /> CSV
            </button>
          </div>
          <label>
            Restore a JSON file
            <input
              type="file"
              accept=".json,application/json"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                load(undefined)
                if (f)
                  try {
                    load(parseBackup(await f.text()))
                  } catch {
                    alert('Invalid backup. No changes were made.')
                  }
              }}
            />
          </label>
          {data && stats && (
            <>
              <b>
                {stats.total} hours · {stats.overlap} overlaps · {Object.keys(data.items).length}{' '}
                profile items
              </b>
              <Select
                title="Import mode"
                value={mode}
                options={['Merge', 'Replace']}
                onChange={set}
              />
              <p>
                {replace
                  ? data.full
                    ? 'Deletes records and preferences absent from this file.'
                    : 'Overwrites entire dates in this file, including non-study entries.'
                  : 'Existing hours and matching item IDs take priority.'}
              </p>
              <button className="primary" disabled={partial || busy} onClick={apply}>
                Restore backup
              </button>
            </>
          )}
        </div>
      )}
    </Modal>
  )
}
