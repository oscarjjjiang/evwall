export type ThemePref = 'light' | 'dark' | 'auto'
const KEY = 'evwall-theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

export function getThemePref(): ThemePref {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'auto'
}

/** Put the resolved theme on <html data-theme>. The Gantt library reads the same attribute. */
export function applyTheme(pref: ThemePref = getThemePref()) {
  const dark = pref === 'dark' || (pref === 'auto' && media().matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

export function setThemePref(pref: ThemePref) {
  if (pref === 'auto') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, pref)
  applyTheme(pref)
}

/** In Auto mode, follow the device when it switches between light and dark (e.g. at sunset). */
export function watchSystemTheme() {
  const onChange = () => getThemePref() === 'auto' && applyTheme('auto')
  media().addEventListener('change', onChange)
}
