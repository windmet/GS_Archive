import titles from './gashaTitles.zh-CN.json' with { type: 'json' }

export function translatedGashaName(source, locale = 'zh-CN') {
  return locale === 'zh-CN' && Object.hasOwn(titles, source) ? titles[source] : source || ''
}
