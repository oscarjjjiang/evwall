import { useState } from 'react'
import { getThemePref, setThemePref, type ThemePref } from '../lib/theme'
import { cx } from './ui'

const OPTIONS: { value: ThemePref; icon: string; label: string }[] = [
  { value: 'light', icon: '☀️', label: 'Light' },
  { value: 'dark', icon: '🌙', label: 'Dark' },
  { value: 'auto', icon: '🖥️', label: 'Auto' },
]

/** Light / Dark / Auto (follow the device). The choice is saved on this device. */
export default function ThemeSwitcher({ showLabels = false }: { showLabels?: boolean }) {
  const [pref, setPref] = useState<ThemePref>(getThemePref)
  return (
    <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-sm" role="radiogroup" aria-label="Colour mode">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={pref === o.value}
          title={o.value === 'auto' ? 'Auto: match this device' : o.label}
          onClick={() => {
            setThemePref(o.value)
            setPref(o.value)
          }}
          className={cx('rounded px-2 py-0.5', pref === o.value ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-800')}
        >
          <span aria-hidden>{o.icon}</span>
          <span className={showLabels ? 'ml-1' : 'sr-only'}>{o.label}</span>
        </button>
      ))}
    </div>
  )
}
