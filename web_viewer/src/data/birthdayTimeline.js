import { birthdayIdentity } from '../core/ReaderIdentity.js'
// Join only the active subject's published leaves. Never pick a chat by month/day alone.
export function isProducerBirthdayChapter(chapter) {
  return birthdayIdentity(chapter)?.target === 'producer'
}

export function birthdayConnections(collection, page, unitBundles) {
  const code = collection.subject.code
  if (page?.idol_code !== code) return {}
  const chats = unitBundles.flatMap(bundle => bundle.exists ? bundle.scenarios : [])
  const result = {}
  for (const chapter of collection.chapters) {
    if (isProducerBirthdayChapter(chapter)) continue
    const section = page.sections.find(item => item.open_at === chapter.releaseAt)
    if (!section) continue
    const shared = chapter.canonicalRelation
    if (shared && (shared.idolCode !== code || shared.sectionId !== section.id)) continue
    const episodes = section.episodes
    const introCount = chapter.canonicalRelation?.episodeNames?.length || 0
    const main = (introCount > 0 ? episodes[introCount] : null) ||
      episodes.find(item => item.compiled_file !== chapter.file)
    if (!main) continue
    const relation = { idolCode: code, sectionId: section.id, episodeId: main.id }
    const call = section.communications.find(item => item.kind === 'idol_phone' &&
      item.idol_code === code && item.term.start_at === section.open_at &&
      item.release_condition.type === 203 && item.release_condition.param_a === episodes.at(-1).id)
    // W share the surviving July 7 script. The second scenario has no independent compiled file.
    const twins = page.idol_id === 12 || page.idol_id === 13
    const resource = '8_2_2_' + String(twins ? 12 : page.idol_id).padStart(3, '0')
    const chat = chats.find(item => item.kind === 'unit_talk' && item.release_condition.type === 1 &&
      item.term.start_at === section.open_at && item.term.end_at - item.term.start_at === 86400 &&
      item.compiled_file?.endsWith('_' + resource + '.json'))
    result[chapter.id] = {
      section, relation, call, twins, unit: page.unitName,
      chat: chat ? { ...chat, idol_code: code } : null,
    }
  }
  return result
}
