const HASH = /^sha256:[a-f0-9]{64}$/
export const READER_TITLE_BYTE_BUDGET = 128 * 1024
export const READER_TITLE_SHARD_COUNT = 16
export function readerTitleShardKey(id) {
  let hash = 2166136261
  for (const char of String(id)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash >>> 0) % READER_TITLE_SHARD_COUNT).toString(16).padStart(2, '0')
}
export function validateReaderTitles(value) {
  if (![1, 2].includes(value?.schema_version) || value.locale !== 'zh-CN' || !Array.isArray(value.titles) || !value.documents || typeof value.documents !== 'object' || Array.isArray(value.documents)) throw Error('Invalid Reader title index')
  if (value.schema_version === 2) {
    if (!value.shards || Object.keys(value.shards).length !== READER_TITLE_SHARD_COUNT) throw Error('Invalid Reader title shards')
    for (let n = 0; n < READER_TITLE_SHARD_COUNT; n++) {
      const key = n.toString(16).padStart(2, '0'), shard = value.shards[key]
      if (shard?.file !== `reader-titles/${key}.json` || !HASH.test(shard.sha256) || !Number.isInteger(shard.bytes) || shard.bytes <= 0 || shard.bytes >= READER_TITLE_BYTE_BUDGET) throw Error('Invalid Reader title shard binding')
    }
  }
  const validTitle = title => title && typeof title.source === 'string' && title.source && typeof title.text === 'string' && title.text && HASH.test(title.source_hash) && title.unit_id?.startsWith('story-text:v1:')
  for (const title of value.titles) if (!validTitle(title)) throw Error('Invalid Reader title binding')
  // A binding names a shared title (index into titles) or carries a title that names only its own
  // document (record), kept in the document's shard so the root index stays small. It may also carry
  // the document's opening line (work rows show it outside the Reader), or only that.
  for (const [id, record] of Object.entries(value.documents)) {
    const metadata = record?.record, seasonal = metadata && typeof metadata.source === 'string' && metadata.source
      && typeof metadata.text === 'string' && metadata.text && HASH.test(metadata.source_hash)
      && metadata.unit_id === `metadata:v1:seasonal-title:title:${metadata.source_hash.slice(7)}`
    const shared = Number.isInteger(record?.title) && value.titles[record.title], own = metadata !== undefined && (validTitle(metadata) || seasonal)
    const opening = record?.opening
    if (opening !== undefined && !validTitle(opening)) throw Error('Invalid Reader document opening binding')
    if (!/^[A-Za-z0-9_-]+$/.test(id) || !HASH.test(record?.revision) || (shared && own) || (!shared && !own && !opening)) throw Error('Invalid Reader document title binding')
  }
  return value
}
export function validateReaderTitleShard(value, index, key) {
  if (value?.schema_version !== 1 || value.locale !== index.locale || value.key !== key || !index.shards?.[key]) throw Error('Invalid Reader title shard')
  validateReaderTitles({ schema_version: 1, locale: index.locale, titles: index.titles, documents: value.documents })
  if (Object.keys(value.documents).some(id => readerTitleShardKey(id) !== key)) throw Error('Misrouted Reader title binding')
  return value
}
// Pages without reading entries (the portal) know only the story file. A title unit names its
// story (story-text:v1:<story>:...), so the story id plus the exact source title still binds it.
export function readerStoryTitle(index, storyFile, source, locale = 'zh-CN') {
  if (locale === 'ja-JP' || !index || !source) return source
  const story = String(storyFile || '').replace(/\.json$/, '')
  const title = story && index.titles.find(row => row.source === source && row.unit_id.startsWith(`story-text:v1:${story}:`))
  return title?.text || source
}
// Story lists that also carry loaded shards (search, story discovery) can resolve document-bound
// titles (`record`, `title`) and translated opening lines (`opening`, for work/birthday entries).
export function readerStoryFileBinding(index, storyFile, source, locale = 'zh-CN', { preferOpening = false } = {}) {
  if (locale === 'ja-JP' || !index) return null
  const shared = source ? readerStoryTitle(index, storyFile, source, locale) : ''
  if (source && shared && shared !== source) return { text: shared, kind: 'title' }
  const storyId = String(storyFile || '').replace(/\.json$/, '')
  const binding = storyId ? index.documents?.[storyId] : null
  if (!binding) return null
  if (binding.record?.text && (!preferOpening || !source || binding.record.source === source)) {
    return { text: binding.record.text, kind: 'record' }
  }
  const indexedTitle = Number.isInteger(binding.title) ? index.titles?.[binding.title] : null
  if (indexedTitle?.text && (!source || indexedTitle.source === source)) {
    return { text: indexedTitle.text, kind: 'title' }
  }
  if (binding.opening?.text) {
    const firstLine = String(binding.opening.text).split(/\r?\n/u)[0].trim() || binding.opening.text
    return { text: firstLine, kind: 'opening' }
  }
  return null
}
export function readerEventEpisodeLabel(index, storyFile, source, locale = 'zh-CN') {
  if (locale === 'ja-JP' || !index || !source) return source
  const storyId = String(storyFile || '').replace(/\.json$/, '')
  const binding = storyId ? index.documents?.[`${storyId}_a`] : null
  if (binding?.record?.text && (!source || binding.record.source === source)) return binding.record.text
  return source
}
// A document's opening line outside the Reader (a work row): its translation binding (overlay text as
// written, for resolveStoryText) when it is for this document revision and the same source line, else
// null so the caller can fall back.
const compact = value => String(value || '').replace(/[\s　]/gu, '')
export function readerOpening(index, entry, source, locale = 'zh-CN') {
  if (locale === 'ja-JP' || !entry?.sha256 || !source) return null
  const binding = index?.documents?.[entry?.document_id]
  const opening = binding?.revision === entry?.sha256 ? binding.opening : null
  return opening && compact(opening.source) === compact(source) ? opening : null
}
// A document's full opening binding verified strictly by revision (for collections like birthday
// where the catalog title is truncated to its first line and does not carry the full opening).
export function readerDocumentOpening(index, entry, locale = 'zh-CN') {
  if (locale === 'ja-JP' || !entry?.document_id || !entry.sha256) return null
  const binding = index?.documents?.[entry.document_id]
  return binding?.revision === entry?.sha256 ? (binding.opening || null) : null
}
export function readerTitle(index, entry, source, locale = 'zh-CN') {
  if (locale === 'ja-JP') return source
  const binding = index?.documents?.[entry?.document_id]
  const title = binding && (binding.record || index.titles[binding.title])
  // Birthday and phone documents have no title command. Their first line is the heading.
  // Work scenes can have a workflow marker instead. Match before expanding producer slots.
  if (!title || (title.source === 'お仕事開始' && entry?.document_id?.startsWith('1_5_') && source !== title.source)) {
    const opening = readerDocumentOpening(index, entry, locale)
    return opening && opening.source.split('\n')[0] === source ? opening.text.split('\n')[0] : source
  }
  if (title?.unit_id?.startsWith('metadata:v1:seasonal-title:title:')) {
    // Directory and chapter-picker projections carry only document_id + sha256.
    // Exact source + revision still bind them; full manifest callers also check title/domain.
    return (!entry?.domain || entry.domain === 'seasonal') && binding.revision === entry?.sha256
      && (!entry.title || title.source === entry.title) && title.source === source ? title.text : source
  }
  // The bound title row names the document; a caller passing the document's own manifest title (some
  // documents carry a synopsis line there) gets that title too.
  return binding?.revision === entry?.sha256 && title && (title.source === source || (entry?.title && source === entry.title)) ? title.text : source
}

// Only entries in the same published story and with the same manifest title
// share a heading. Event prologues own the translated title of the full story.
export function readerHeadingOwner(entry, entries) {
  if (!entry?.logical_id || !['event', 'main', 'idol_story'].includes(entry.domain)) return entry
  return entries.find(other => other?.logical_id === entry.logical_id && other.domain === entry.domain &&
    other.title === entry.title && other.status === 'ready') || entry
}

const extraHeadings = new Map([
  ['謹賀新年', '新年贺词'],
  ['22/4エイプリルフールOP', '2022 年愚人节特别篇 · 前篇'],
  ['22/4エイプリルフールED', '2022 年愚人节特别篇 · 后篇'],
  ['23/4エイプリルフールOP', '2023 年愚人节特别篇 · 前篇'],
  ['23/4エイプリルフールED', '2023 年愚人节特别篇 · 后篇'],
  ['22/3プロミ連動', '2022 年 3 月 ProMi 联动'],
])

export function readerChapterLabel(chapter, locale) {
  if (locale !== 'zh-CN') return chapter.label
  if (chapter.label && chapter.label === chapter.title) return ''
  return extraHeadings.get(chapter.label) || chapter.label
}

export function readerSegmentLabel(segment, translatedTitle, locale, idolName = source => source) {
  const { entry, label } = segment
  if (locale !== 'zh-CN') return label
  if (entry?.domain === 'birthday') {
    if (label === 'プロデューサー 誕生日エピソード') return '制作人生日问候'
    if (label?.endsWith(' 誕生日エピソード')) return idolName(label.slice(0, -' 誕生日エピソード'.length)) + ' · 生日祝福'
  }
  if (entry?.domain === 'extra' && label) return translatedTitle(entry, label)
  return label
}
