// Neighbours are formal adjacent members, never guessed file suffixes or skipped gaps.
export function readerChapterNeighbour(navigation, direction) {
  const chapters = navigation?.chapters || []
  const index = chapters.findIndex(chapter => chapter.id === navigation?.chapterId)
  const target = index < 0 ? null : chapters[index + direction]
  return target?.documentId && target.storyFile ? target : null
}

export function readerSegmentNeighbour(segments, documentId, direction, allowUnlinked = false) {
  const index = segments.findIndex(segment => (segment.documentId || segment.episodeKey) === documentId)
  const target = index < 0 ? null : segments[index + direction]
  return target && (target.documentId || allowUnlinked) ? target : null
}

// Track the segment actually being read without changing the route/selected branch.
export function visibleReaderDocument(rectangles, viewportTop, fallback) {
  const threshold = viewportTop + 32
  const visible = rectangles.filter(item => item.bottom > threshold)
  return visible.find(item => item.top <= threshold)?.documentId || visible[0]?.documentId || fallback
}

// Count comparable segments only. The scroll track still covers the whole chapter.
export function readerPosition(segments, index) {
  if (index < 0 || !segments[index] || segments.length < 2) return ''
  const kind = segment => {
    if (segment.entry?.domain === 'idol_story' && segment.entry.logical_id) return segment.entry.logical_id
    const source = segment.entry?.episode_label || segment.label || ''
    if (/^(?:プロローグ|PROLOGUE|序章)$/iu.test(source)) return 'intro'
    if (/^(?:スモールトーク|SMALL TALK)\s*\d+$/u.test(source)) return 'talk'
    if (/^(?:エピソード|EP(?:ISODE)?)\s*\d+$/u.test(source)) return 'episode'
    return 'other'
  }
  const active = kind(segments[index])
  if (active === 'intro') return ''
  const group = segments.filter(segment => kind(segment) === active)
  return group.length > 1 ? `${group.indexOf(segments[index]) + 1} / ${group.length}` : ''
}
