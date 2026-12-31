import { useLife, currentRepo } from '../store'
import { goals } from '../model'
import { bounds, count, shift } from './stats'
interface Install extends Event {
  prompt: () => Promise<void>
}
let event: Install | undefined
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  event = e as Install
})
export function canInstall() {
  return !!event
}
export async function install() {
  await event?.prompt()
  event = undefined
}
export async function checkAlerts() {
  const { prefs, now, id, items, ready } = useLife.getState()
  if (
    !ready ||
    !prefs.alerts.length ||
    now.time < prefs.time ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  )
    return
  const key = 'lt-reminder-' + id + now.date
  if (localStorage.getItem(key)) return
  const week = bounds('Weekly', now.date, prefs.week)
  const { days } = await currentRepo().read([shift(week[0], -1), now.date])
  const today = days[now.date]?.entries
  const study = count(today, 'study')
  const messages = {
    'Missing hours': count(today) < now.hour ? 'Check for missing hours.' : '',
    'Evening review': 'Review today’s ' + count(today) + ' logged hours.',
    'Weekly review': now.date === week[1] ? 'Review your week in Analytics.' : '',
    'Study streak':
      !study && count(days[shift(now.date, -1)]?.entries, 'study')
        ? 'Keep your study streak going.'
        : '',
    'Study goal': goals(items).some(
      ([, g]) =>
        g.active &&
        !g.limit &&
        g.cycle === 'Daily' &&
        g.activity === 'study' &&
        count(today, 'study', g.subject) < g.target,
    )
      ? 'Review your study goal.'
      : '',
  }
  const body = prefs.alerts
    .map((a) => messages[a])
    .filter(Boolean)
    .join(' ')
  if (!body) return
  const sw = await navigator.serviceWorker?.getRegistration()
  if (sw)
    await sw.showNotification('LifeTrack', {
      body,
      tag: key,
      icon: import.meta.env.BASE_URL + 'icons/icon-192.png',
    })
  else new Notification('LifeTrack', { body })
  localStorage.setItem(key, '1')
}
// Calendar alarms can run independently of the browser. No service credentials are needed.
export async function calendarAlarm() {
  const { prefs, now } = useLife.getState()
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
  const start = now.date.replaceAll('-', '') + 'T' + prefs.time.replace(':', '') + '00'
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LifeTrack//Review//EN',
    'BEGIN:VEVENT',
    'UID:' + crypto.randomUUID() + '@lifetrack',
    'DTSTAMP:' + stamp,
    'DTSTART:' + start,
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:LifeTrack daily review',
    'URL:' + location.href.split('#')[0],
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Review your hourly log',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
  const { download } = await import('./backup')
  download('LifeTrack-reminder.ics', lines.join('\r\n'), 'text/calendar;charset=utf-8')
}
