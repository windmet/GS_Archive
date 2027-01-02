import identity from '../data/readerIdentity.json' with { type:'json' }
import { playerEpisodeLabel } from './idolEpisodeLabel.js'
import { readerChapterLabel } from './ReaderTitle.js'

const birthdayByFile = new Map(Object.values(identity.documents).filter(row => row.birthday)
  .map(row => [row.file, identity.birthdays[row.birthday]]))

// Only project labels. Queue keys, step ranges and the controller's next target
// must remain untouched when the interface language changes.
export function playerHeadings(snapshot, continuation, target, locale, translate) {
  function labels(episode, chapter = '') {
    const file = episode?.file
    const raw = episode?.label || episode?.name || ''
    const birthday = birthdayByFile.get(file)
    if (birthday && locale === 'zh-CN') {
      const year = `第${birthday.year}年`
      const occasion = birthday.code === 'producer_birthday_common' ? '制作人生日公共篇'
        : birthday.target === 'producer' ? '制作人生日' : '偶像生日'
      const title = occasion + ' · ' + year
      return { title, badge:year, episode:title }
    }
    const extra = identity.extra[file]
    const label = extra && locale === 'zh-CN' ? translate(extra,raw) : playerEpisodeLabel(raw)
    const series = extra ? readerChapterLabel({label:chapter,title:raw},locale) : playerEpisodeLabel(chapter)
    const title = [...new Set([series,label].filter(Boolean))].join(' · ')
    return { title, badge:extra ? label : title, episode:extra ? label : raw }
  }
  const current = snapshot.entries.find(e => e.entryKey === snapshot.currentKey)
  const position = labels(current, continuation?.currentLabel)
  const next = target?.kind === 'chapter' ? target.episodes?.[0] : null
  const preview = next ? labels(next, target.label).title : ''
  return {
    position,
    nextTarget:preview ? {...target,preview} : target,
    snapshot:{ ...snapshot, entries:snapshot.entries.map(e => ({...e,label:labels(e).episode})) },
  }
}
