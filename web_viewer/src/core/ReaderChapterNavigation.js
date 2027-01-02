import { birthdayIdentity, sameBirthdayTrack } from './ReaderIdentity.js'
// Only formal membership in the current collection can unlock cross-chapter navigation.
export function readerChapterNavigation(collection, entries, documentId, chapterFile = '') {
  const focused = entries.filter(entry => entry.document_id === documentId)
  if (focused.length !== 1) return null
  const formal = (collection?.chapters || []).filter(chapter => !chapter.canonicalRelation)
  const owners = formal.filter(chapter => chapter.episodes?.some(episode => episode.file === focused[0].source_file))
  if (owners.length !== 1) return null
  const fileOf = chapter => chapter.story?.file || chapter.file || ''
  if (chapterFile && fileOf(owners[0]) !== chapterFile) return null
  // Producer birthday greetings and idol birthday wishes are separate tracks; never cross-jump at chapter end.
  const scoped = collection?.domain === 'birthday'
    ? formal.filter(chapter => chapter === owners[0] || sameBirthdayTrack(chapter, owners[0]))
    : formal
  return { chapterId: owners[0].id, chapters: scoped.map(chapter => {
    const first = (chapter.episodes || []).map(episode => {
      const matches = entries.filter(entry => entry.source_file === episode.file)
      return matches.length === 1 && matches[0].status === 'ready' ? matches[0] : null
    }).find(Boolean)
    const identity = collection.domain === 'birthday' && birthdayIdentity(chapter)
    return { ...(identity ? { yearLabel:`第${identity.year}年` } : {}), id: chapter.id, label: chapter.label, title: chapter.title,
      storyFile: fileOf(chapter), documentId: first?.document_id || '', revision:first?.sha256 || '' }
  }) }
}

// Formal episode-to-episode chapter navigation for an idol's personal story (e.g. 第1话 ⇄ 第2话).
export function idolStoryChapterNavigation(detail, documentId) {
  const sections = detail?.view?.page?.sections || []
  const entries = detail?.view?.readingEntries || []
  if (sections.length < 2) return null
  const focused = entries.filter(entry => entry.document_id === documentId)
  if (focused.length !== 1) return null
  const epFile = episode => episode?.file || episode?.compiled_file || ''
  const owners = sections.filter(section => section.episodes?.some(episode => epFile(episode) === focused[0].source_file))
  if (owners.length !== 1) return null
  return { chapterId: String(owners[0].id), chapters: sections.map(section => {
    const first = (section.episodes || []).map(episode => {
      const file = epFile(episode)
      const matches = entries.filter(entry => entry.source_file === file)
      return matches.length === 1 && matches[0].status === 'ready' ? matches[0] : null
    }).find(Boolean)
    return {
      id: String(section.id),
      label: section.name,
      title: section.scenario_title,
      storyFile: first?.source_file || epFile(section.episodes?.[0]),
      documentId: first?.document_id || '',
      revision: first?.sha256 || '',
    }
  }) }
}
