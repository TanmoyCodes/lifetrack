import { useEffect, useRef, type ReactNode } from 'react'
import { X, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react'
import { activityInfo, type Activity, type Goal, type Days } from '../model'
import { useLife } from '../store'
import { progress, type Range } from '../services/stats'
export function Icon({ id }: { id: Activity }) {
  const items = useLife((s) => s.items)
  const [, color, Glyph] = activityInfo(id, items)
  const iconColor = useLife((s) => s.prefs.iconColor || 'Activity colors')
  const themed = iconColor !== 'Activity colors'
  return (
    <span
      className={'glyph' + (themed ? ' themedGlyph' : '')}
      style={
        themed
          ? undefined
          : { color, backgroundColor: 'color-mix(in srgb,' + color + ' 12%,var(--paper))' }
      }
    >
      <Glyph size={19} />
    </span>
  )
}
export function Ring({
  percent,
  size = 72,
  children,
}: {
  percent: number
  size?: number
  children?: ReactNode
}) {
  return (
    <div className="progressRing" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="43" stroke="var(--track)" />
        <circle
          cx="50"
          cy="50"
          r="43"
          stroke="var(--accent)"
          pathLength="100"
          strokeDasharray={Math.min(100, percent) + ' 100'}
          strokeLinecap="round"
          opacity={percent ? 1 : 0}
        />
      </svg>
      <strong>{children ?? Math.round(percent) + '%'}</strong>
    </div>
  )
}
export function Bar({ percent, color }: { percent: number; color?: string }) {
  return (
    <div className="bar">
      <div style={{ width: Math.min(100, percent) + '%', background: color }} />
    </div>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <div className="between mb-4">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Arrows({ move, children }: { move: (n: number) => void; children: ReactNode }) {
  return (
    <div className="arrows">
      <button aria-label="Previous" onClick={() => move(-1)}>
        <ChevronLeft />
      </button>
      {children}
      <button aria-label="Next" onClick={() => move(1)}>
        <ChevronRight />
      </button>
    </div>
  )
}
export function DateInput({
  value,
  change,
  caption = 'Date',
  children,
}: {
  value: string
  change: (s: string) => void
  caption?: string
  children?: ReactNode
}) {
  return (
    <label className={children ? 'picker' : ''}>
      {children || caption}
      <input
        type="date"
        min="1000-01-01"
        max="9999-12-31"
        aria-label={caption}
        value={value}
        onChange={(e) => {
          if (e.target.validity.valid && e.target.value) change(e.target.value)
        }}
      />
      {children && <ChevronDown size={15} />}
    </label>
  )
}
export function Select({
  title,
  value,
  options,
  onChange,
}: {
  title: string
  value: string
  options: readonly string[]
  onChange: (s: string) => void
}) {
  return (
    <label>
      {title}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  )
}
export function GoalLine({ g, days, r }: { g: Goal; days: Days; r: Range }) {
  const today = useLife((s) => s.now.date),
    items = useLife((s) => s.items)
  const x = progress(g, days, r, today)
  return (
    <div className="goal">
      <div className="between">
        <span className="row">
          <Icon id={g.activity} />
          <b>{g.subject || activityInfo(g.activity, items)[0]}</b>
        </span>
        <b>
          {x.actual} / {g.target}h
        </b>
      </div>
      <Bar
        percent={x.pct}
        color={x.delta < 0 && g.limit ? '#db5151' : activityInfo(g.activity, items)[1]}
      />
      <small className="between">
        <span>
          {x.state} · {x.pct}% {g.limit ? 'used' : ''}
        </span>
        <span>
          {g.limit && x.delta < 0 ? -x.delta + 'h over' : Math.max(0, x.delta) + 'h left'}
        </span>
      </small>
    </div>
  )
}
export const Skeleton = () => (
  <div className="skeleton" role="status" aria-label="Loading records" />
)
