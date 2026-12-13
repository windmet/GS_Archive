// Only shorten a complete series wrapper. Hyphens inside song names are significant.
export function compactEventTitle(source) {
  return String(source || '').replace(/^(復刻 |复刻 )?GROWING (?:SIGN@L|SELECTION)\s*-\s*(.+?)\s*-$/u, '$1$2')
}

export function eventTitle(source, locale, compact = false) {
  const title = compact ? compactEventTitle(source) : source || ''
  if (locale !== 'zh-CN') return title
  if (['315カーニバル', '315 CARNIVAL', '315 Carnival'].includes(title)) return '315 嘉年华'
  return compact && title !== source ? title.replace(/^復刻 /u, '复刻 ') : title
}
