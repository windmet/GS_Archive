import identity from '../data/readerIdentity.json' with { type:'json' }

export function birthdayIdentity(chapter) {
  return identity.birthdays[chapter?.id] ?? null
}

export function sameBirthdayTrack(a, b) {
  const left = birthdayIdentity(a), right = birthdayIdentity(b)
  return Boolean(!a?.canonicalRelation && !b?.canonicalRelation && left?.code && left.code === right?.code && left.target === right.target)
}

// Explicit selection (including a search hit) updates the reader's own location.
// Keep an unrelated caller's sourceRoute intact. Scrolling alone never rewrites it.
export function readerLocation(documentId) {
  const row = identity.documents[documentId]
  if (row?.birthday) return { storyType:'birthday', storySection:identity.birthdays[row.birthday].code, story:row.file }
  if (row?.idol) return { storyType:'idol_story', idol:row.idol, storySection:row.section, episode:row.episode, story:row.file }
  return null
}
