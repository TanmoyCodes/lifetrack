import { useState } from 'react'
import { Trash2, Plus, LogOut, Download } from 'lucide-react'
import { configured, describe, useLife, saveItem, settings, notify } from '../store'
import {
  clean,
  custom,
  periods,
  zones,
  reminders,
  uid,
  activityInfo,
  customActivityId,
  colorThemes,
  iconColors,
  fontOptions,
  type Settings as Preferences,
} from '../model'
import { Icon, Select } from '../components/ui'
import { Templates } from '../components/Editor'
import Auth from '../components/Auth'
import Backup from '../components/Backup'
import { useRange } from '../store'
import { install, canInstall, calendarAlarm } from '../services/reminders'
export default function Settings() {
  const { items, now, prefs: p, id, email, pending } = useLife()
  const [name, setName] = useState(p.name),
    [subject, set] = useState(''),
    [panel, open] = useState('')
  const close = () => open('')
  useRange(panel === 'backup' ? ['1000-01-01', '9999-12-31'] : [now.date, now.date])
  async function reminder(x: Preferences['alerts'][number], on: boolean) {
    if (
      on &&
      (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')
    )
      return notify('Notifications are unavailable or blocked. On iPhone, install LifeTrack first.')
    void settings({ alerts: on ? [...p.alerts, x] : p.alerts.filter((a) => a !== x) })
  }
  return (
    <>
      <h1 className="pagehead">Settings</h1>
      <div className="columns">
        <div className="stack">
          <section className="card pad stack">
            <h2>Profile</h2>
            <p>{email || 'Device only · IndexedDB'}</p>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault()
                void settings({ name: clean(name) })
              }}
            >
              <input
                aria-label="Display name"
                value={name}
                required
                maxLength={60}
                onChange={(e) => setName(e.target.value)}
              />
              <button className="secondary" disabled={!clean(name)}>
                Save
              </button>
            </form>
            {id ? (
              <button
                className="secondary"
                onClick={async () => {
                  if (
                    pending > 0 &&
                    !confirm(
                      `${pending} change${pending === 1 ? '' : 's'} haven't synced. They will remain saved on this browser under this account and retry when you sign back in. Sign out anyway?`,
                    )
                  )
                    return
                  try {
                    await (await import('../services/firebase')).logout()
                  } catch (e) {
                    console.error('[LifeTrack] Sign out failed', e)
                    notify(describe(e))
                  }
                }}
              >
                <LogOut /> Sign out
              </button>
            ) : configured ? (
              <button className="primary" onClick={() => open('login')}>
                Sign in or register
              </button>
            ) : (
              <p>
                Cloud sign-in is off in this build. Connect Firebase using the setup guide to sync
                across devices.
              </p>
            )}
          </section>
          <section className="card pad stack">
            <h2>Preferences</h2>
            <Select
              title="Appearance"
              options={['System', 'Light', 'Dark', 'Time of day']}
              value={p.theme}
              onChange={(v) => settings({ theme: v as Preferences['theme'] })}
            />
            <fieldset className="palettePicker">
              <legend>Theme color</legend>
              <div className="paletteOptions">
                {colorThemes.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className="paletteOption"
                    aria-pressed={(p.colorTheme || 'Forest') === color}
                    onClick={() => settings({ colorTheme: color })}
                  >
                    <span className={'paletteSwatch ' + color.toLowerCase()} aria-hidden="true" />
                    {color}
                  </button>
                ))}
              </div>
            </fieldset>
            <Select
              title="Icon color"
              options={iconColors}
              value={p.iconColor || 'Activity colors'}
              onChange={(v) => settings({ iconColor: v as Preferences['iconColor'] })}
            />
            <Select
              title="Font"
              options={fontOptions}
              value={p.font || 'Inter'}
              onChange={(v) => settings({ font: v as Preferences['font'] })}
            />
            <div className="two">
              <Select
                title="Clock"
                options={['12-hour', '24-hour']}
                value={p.clock + '-hour'}
                onChange={(v) => settings({ clock: v === '12-hour' ? '12' : '24' })}
              />
              <Select
                title="Week starts"
                options={['Monday', 'Sunday']}
                value={p.week ? 'Monday' : 'Sunday'}
                onChange={(v) => settings({ week: v === 'Monday' ? 1 : 0 })}
              />
            </div>
            <Select
              title="Time zone"
              options={[...new Set([p.timezone, ...zones])]}
              value={p.timezone}
              onChange={(v) => settings({ timezone: v })}
            />
            <small>
              All dates have 24 local slots, including daylight saving days. Changing zones keeps
              past hours where you logged them.
            </small>
            <Select
              title="Default analytics view"
              options={periods}
              value={p.period}
              onChange={(v) => settings({ period: v as Preferences['period'] })}
            />
            <label className="row">
              <input
                type="checkbox"
                checked={p.showGoals}
                onChange={(e) => settings({ showGoals: e.target.checked })}
              />
              Show daily goals on Today
            </label>
          </section>
          <section className="card pad stack">
            <h2>Study subjects</h2>
            <p>
              Add the subjects you personally study. They will be available when logging study time.
            </p>
            {Object.entries(items).map(
              ([k, v]) =>
                v.kind === 'subject' && (
                  <div key={k} className="between">
                    {v.name}
                    <button
                      aria-label={'Remove ' + v.name}
                      onClick={() =>
                        confirm('Remove from suggestions? Logs are preserved.') && saveItem(k, null)
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                ),
            )}
            <form
              className="row"
              onSubmit={async (e) => {
                e.preventDefault()
                if (custom(items).some((x) => x.toLowerCase() === clean(subject).toLowerCase()))
                  return notify('Subject already saved.')
                if (await saveItem(uid(), { kind: 'subject', name: clean(subject) })) set('')
              }}
            >
              <input
                aria-label="New subject"
                placeholder="New subject"
                maxLength={60}
                value={subject}
                onChange={(e) => set(e.target.value)}
              />
              <button className="secondary" disabled={!clean(subject)}>
                <Plus /> Add
              </button>
            </form>
          </section>
          <section className="card pad stack">
            <h2>Custom activities</h2>
            <p>
              Add an activity title and choose its icon from the activity picker while logging time.
            </p>
            {Object.entries(items).map(
              ([key, value]) =>
                value.kind === 'activity' && (
                  <div key={key} className="row">
                    <Icon id={customActivityId(key)} />
                    <span>{activityInfo(customActivityId(key), items)[0]}</span>
                  </div>
                ),
            )}
            {!Object.values(items).some((value) => value.kind === 'activity') && (
              <small>No custom activities added yet.</small>
            )}
            <button className="secondary" onClick={() => open('templates')}>
              Daily routine templates
            </button>
          </section>
        </div>
        <div className="stack">
          <section className="card pad stack">
            <h2>Backup & restore</h2>
            <p>
              Only synced records are backed up in the cloud. Clearing browser storage may erase
              local records and unsent changes. Use a trusted device.
            </p>
            <button className="primary" onClick={() => open('backup')}>
              <Download /> Export or restore
            </button>
          </section>
          <section className="card pad stack">
            <h2>Reminders</h2>
            <p>
              While LifeTrack is open, check once a day at or after your selected local time.
              Background delivery is not guaranteed.
            </p>
            <label>
              Reminder time
              <input
                type="time"
                value={p.time}
                onChange={(e) => {
                  if (e.target.value) void settings({ time: e.target.value })
                }}
              />
            </label>
            {reminders.map((x) => (
              <label key={x} className="row">
                <input
                  type="checkbox"
                  checked={p.alerts.includes(x)}
                  onChange={(e) =>
                    reminder(x, e.target.checked).catch(() =>
                      notify('Unable to enable notifications.'),
                    )
                  }
                />
                {x}
              </label>
            ))}
            <button className="secondary" onClick={calendarAlarm}>
              Export calendar reminder
            </button>
            <small>
              Import the daily reminder into your calendar for alerts while LifeTrack is closed. It
              uses your calendar’s local clock.
            </small>
            {p.alerts.length > 0 &&
              'Notification' in window &&
              Notification.permission !== 'granted' && (
                <button className="secondary" onClick={() => Notification.requestPermission()}>
                  Enable on this device
                </button>
              )}
          </section>
          {import.meta.env.MODE === 'portable' ? (
            <p className="hint">
              This is a local HTML copy. Install the hosted PWA for offline launch and cloud
              features.
            </p>
          ) : (
            <section className="card pad stack">
              <h2>Install LifeTrack</h2>
              <p>
                <b>iPhone</b> · Open the site in Safari, tap Share, then Add to Home Screen. Enable
                Open as Web App if shown and tap Add.
              </p>
              <p>
                <b>Android or desktop</b> · Choose Install in the browser menu. In Safari on Mac
                choose Add to Dock.
              </p>
              {canInstall() && (
                <button className="secondary" onClick={install}>
                  Install app
                </button>
              )}
            </section>
          )}
          <button className="danger" disabled={!!pending} onClick={() => open('delete')}>
            {id ? 'Delete account & data' : 'Clear device-only data'}
          </button>
        </div>
      </div>
      {panel === 'templates' && <Routine date={now.date} close={close} />}
      {panel === 'backup' && <Backup close={close} />}
      {(panel === 'login' || panel === 'delete') && (
        <Auth close={close} remove={panel === 'delete'} />
      )}
    </>
  )
}
function Routine({ date, close }: { date: string; close: () => void }) {
  const { loading } = useRange([date, date])
  return loading ? null : <Templates date={date} close={close} />
}
