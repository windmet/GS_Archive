import { isWorkPlaceholder } from '../../presentation/ReadingFrontMatter.js'
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { readerHeadingOwner, readerDocumentOpening, readerEventEpisodeLabel, readerOpening, readerStoryFileBinding, readerStoryTitle, readerTitle, readerTitleShardKey } from '../../presentation/ReaderTitle.js'
import { uiLocale } from '../../utils/LanguageStore.js'
import translationRelease from '../../../config/translation-release.json' with {type:'json'}
import { createReaderTitleRepository } from '../../data/ReaderTitleRepository.js'
import { createBoundedTextTransport } from '../../utils/BoundedTextTransport.js'
import { archiveLineText, archiveNamedText, loadArchiveNames } from './useArchiveNamedText.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { extraStoryGuideFor } from '../../presentation/extraStoryGuide.js'
import { flowForLocale } from '../../../shared/reading/ReadingTypography.js'
const index = shallowRef(null)
// Load state shared by every consumer: a title waits for its translation only while the index or
// its shard is on the way; once either fails, the source title stands.
const indexState = shallowRef('idle')
const shardFailures = shallowRef(new Set())
const url = `/translations/zh-CN/reader-titles.json?rev=${translationRelease.release}`
const repository = createReaderTitleRepository({ url })
const synopses = shallowRef(null)
const synopsesState = shallowRef('idle')
const synopsesUrl = `/translations/zh-CN/story-synopses.json?rev=${translationRelease.release}`
const synopsesTransport = createBoundedTextTransport({ maxBytes: 128 * 1024, cacheBytes: 128 * 1024, maxEntries: 2 })
export function useReaderTitles() {
  return useTitleIndex((entry, source) => readerTitle(index.value, entry, source, uiLocale.value), true)
}
// A document's translated opening line (work rows), or null where the shard carries none.
export function useReaderOpenings() {
  return useTitleIndex((entry, source) => readerOpening(index.value, entry, source, uiLocale.value), true)
}
export function useReaderDocumentOpenings() {
  return useTitleIndex(entry => readerDocumentOpening(index.value, entry, uiLocale.value), true)
}
// Story file + source title, for pages that do not load reading entries (the portal).
export function useStoryTitles() {
  return useTitleIndex((storyFile, source) => readerStoryTitle(index.value, storyFile, source, uiLocale.value))
}
const EXTRA_FILE_SERIES = Object.freeze([
  [/^5_00_.*_22/u, '601'],
  [/^5_03_/u, '602'],
  [/^5_04_/u, '603'],
  [/^5_05_001_/u, '604'],
  [/^5_06_/u, '605'],
  [/^5_05_002_/u, '606'],
  [/^5_05_003_/u, '607'],
  [/^5_00_.*_23/u, '608'],
  [/^5_05_004_/u, '609'],
])
// Complete localization helper for search/discovery/portal story rows across all 8 domains:
// combines reader-titles shards (work/birthday/extra/event), card-lines (`call-title`), work
// profile titles, extra series guides, and P-name placeholder resolution.
export function useLocalizedStoryText() {
  const owner = new AbortController()
  const requested = new Set()
  onScopeDispose(() => owner.abort())
  void loadArchiveNames('profiles').catch(() => {})
  let wanted = false
  const loadIndex = async () => {
    if (uiLocale.value !== 'zh-CN' || owner.signal.aborted) return
    if (indexState.value !== 'ready') indexState.value = 'loading'
    try {
      const parsed = await repository.loadIndex({ signal: owner.signal })
      if (!owner.signal.aborted) { index.value = parsed; indexState.value = 'ready' }
    } catch (error) {
      if (error?.name !== 'AbortError') indexState.value = 'failed'
    }
  }
  const want = () => { if (!wanted) { wanted = true; queueMicrotask(loadIndex) } }
  let wantedSynopses = false
  const loadSynopses = async () => {
    if (uiLocale.value !== 'zh-CN' || owner.signal.aborted || typeof fetch === 'undefined') return
    if (synopsesState.value === 'ready') return
    synopsesState.value = 'loading'
    try {
      const parsed = JSON.parse(await synopsesTransport.load(synopsesUrl, { signal: owner.signal }))
      if (!owner.signal.aborted && parsed?.schema_version === 1 && parsed?.synopses && typeof parsed.synopses === 'object') {
        synopses.value = parsed.synopses
        synopsesState.value = 'ready'
      } else if (!owner.signal.aborted) {
        synopsesState.value = 'failed'
      }
    } catch (error) {
      if (error?.name !== 'AbortError') synopsesState.value = 'failed'
    }
  }
  const wantSynopses = () => { if (!wantedSynopses) { wantedSynopses = true; queueMicrotask(loadSynopses) } }
  watch(uiLocale, () => {
    if (wanted) loadIndex()
    if (wantedSynopses) loadSynopses()
  })
  const requestShard = docId => {
    if (uiLocale.value !== 'zh-CN' || owner.signal.aborted || !docId) return
    const key = readerTitleShardKey(docId)
    if (requested.has(key) || (indexState.value === 'ready' && !repository.needsDocument(docId))) return
    requested.add(key)
    queueMicrotask(() => {
      if (owner.signal.aborted) return
      repository.loadDocument(docId, { signal: owner.signal }).then(parsed => {
        if (!owner.signal.aborted) index.value = parsed
      }).catch(error => {
        if (error?.name !== 'AbortError') shardFailures.value = new Set([...shardFailures.value, key])
      })
    })
  }
  const title = (storyFile, source, domain = '') => {
    const raw = typeof source === 'string' ? source : ''
    if (!raw) return ''
    const jaMode = uiLocale.value === 'ja-JP'
    if (domain === 'card_scenarios') {
      const line = archiveLineText('card-lines', [['call-title', 'title']], raw, uiLocale.value)
      return line.text
    }
    want()
    const currentIndex = index.value
    const resolved = !jaMode ? readerStoryFileBinding(currentIndex, storyFile, raw, uiLocale.value, { preferOpening: domain === 'birthday' || domain === 'work' }) : null
    if (resolved?.text) {
      return presentProducerAddressingText(resolved.text, 'zh-CN')
    }
    if (!jaMode) {
      const storyId = String(storyFile || '').replace(/\.json$/, '')
      if (storyId && (!domain || ['work', 'extra', 'birthday'].includes(domain))) requestShard(storyId)
      if (domain === 'work') {
        const workTranslated = archiveNamedText('work', raw, 'title')
        if (workTranslated && workTranslated !== raw) return presentProducerAddressingText(workTranslated, 'zh-CN')
      }
    }
    return presentProducerAddressingText(raw, 'ja')
  }
  const subtitle = ({ file = '', domain = '', episodeLabel = '', rawSubtitle = '', protagonistName = '', domainLabel = '' } = {}) => {
    const label = domainLabel || ''
    if (domain === 'card_scenarios') return [label || '电话通信', protagonistName].filter(Boolean).join(' · ')
    if (domain === 'work') return [label || '工作剧情', protagonistName].filter(Boolean).join(' · ')
    if (domain === 'extra') {
      const match = EXTRA_FILE_SERIES.find(([pattern]) => pattern.test(String(file || '')))
      const category = match ? extraStoryGuideFor(match[1]).categoryLabel : ''
      return [label || '额外剧情', category].filter(Boolean).join(' · ')
    }
    if (domain === 'event') {
      want()
      const storyId = String(file || '').replace(/\.json$/, '')
      if (uiLocale.value === 'zh-CN' && storyId) requestShard(`${storyId}_a`)
      const ep = episodeLabel || ''
      const translatedEp = uiLocale.value === 'zh-CN' ? readerEventEpisodeLabel(index.value, file, ep, uiLocale.value) : ep
      const shownEp = translatedEp ? presentProducerAddressingText(chapterLabel(translatedEp), uiLocale.value === 'zh-CN' && translatedEp !== ep ? 'zh-CN' : 'ja') : ''
      return [label || '活动剧情', shownEp].filter(Boolean).join(' · ')
    }
    const detail = chapterLabel(episodeLabel || rawSubtitle || '')
    const parts = [label, detail].filter(Boolean).join(' · ')
    return presentProducerAddressingText(parts, uiLocale.value === 'ja-JP' ? 'ja' : 'zh-CN')
  }
  const synopsis = (storyFile, fallbackSource = '') => {
    const fallback = typeof fallbackSource === 'string' ? fallbackSource : ''
    if (!fallback || isWorkPlaceholder(storyFile, fallback)) return ''
    if (uiLocale.value === 'ja-JP') return presentProducerAddressingText(fallback, 'ja')
    wantSynopses()
    const storyId = String(storyFile || '').replace(/\.json$/, '')
    const translated = storyId && synopses.value ? synopses.value[storyId] : ''
    if (translated) return flowForLocale(presentProducerAddressingText(translated, 'zh-CN'), 'zh-CN')
    return presentProducerAddressingText(fallback, 'ja')
  }
  const synopsisPending = () => uiLocale.value === 'zh-CN' && synopsesState.value === 'loading'
  const pending = () => uiLocale.value === 'zh-CN' && indexState.value === 'loading'
  return { title, subtitle, synopsis, synopsisPending, pending }
}
// Source title alone, for references that carry neither document nor story file (a call's unlock
// condition names a personal story chapter). Used only when every published translation of that
// source title agrees.
export function useSourceTitles() {
  return useTitleIndex((_entry, source) => {
    if (uiLocale.value !== 'zh-CN' || !source) return source
    const texts = new Set((index.value?.titles || []).filter(title => title.source === source).map(title => title.text))
    return texts.size === 1 ? [...texts][0] : source
  })
}
function useTitleIndex(lookup, documents = false) {
  const owner = new AbortController()
  const requested = new Set()
  onScopeDispose(() => owner.abort())
  async function loadIndex() {
    if (uiLocale.value !== 'zh-CN' || owner.signal.aborted) return
    if (indexState.value !== 'ready') indexState.value = 'loading'
    try {
      const parsed = await repository.loadIndex({ signal: owner.signal })
      if (!owner.signal.aborted) { index.value = parsed; indexState.value = 'ready' }
    } catch (error) {
      // Titles are optional; a later consumer can retry a failed request.
      if (error?.name !== 'AbortError') indexState.value = 'failed'
    }
  }
  // The index is fetched for the first title actually asked for, not when the consumer is set up: a
  // page may never show one (the all-idols Portal). Requested after that render, which must not write state.
  let wanted = false
  const want = () => { if (!wanted) { wanted = true; queueMicrotask(loadIndex) } }
  watch(uiLocale, () => { if (wanted) loadIndex() })
  const display = (entry, source) => {
    want()
    const id = entry?.document_id, key = id && readerTitleShardKey(id)
    if (documents && uiLocale.value === 'zh-CN' && !owner.signal.aborted && repository.needsDocument(id) && !requested.has(key)) {
      requested.add(key)
      repository.loadDocument(id, { signal: owner.signal }).then(parsed => {
        if (!owner.signal.aborted) index.value = parsed
      }).catch(error => {
        // Optional metadata: retain source titles; another consumer may retry.
        if (error?.name !== 'AbortError') shardFailures.value = new Set([...shardFailures.value, key])
      })
    }
    return lookup(entry, source)
  }
  // True while this title may still change from the source to its translation.
  display.pending = entry => {
    if (uiLocale.value !== 'zh-CN') return false
    want()
    if (indexState.value !== 'ready') return indexState.value !== 'failed'
    void index.value
    const id = documents ? entry?.document_id : ''
    return Boolean(id) && repository.needsDocument(id) && !shardFailures.value.has(readerTitleShardKey(id))
  }
  return display
}
export function useReaderTitle(entry, source, directory, mode) {
  const display = useReaderTitles()
  const owner = computed(() => directory ? readerHeadingOwner(entry.value, directory.value) : entry.value)
  const title = computed(() => {
    if (!mode) return display(owner.value, source.value)
    if (mode.value === 'original' || uiLocale.value === 'ja-JP') return presentProducerAddressingText(source.value, 'ja')
    const text = display(owner.value, source.value)
    return presentProducerAddressingText(text, 'zh-CN')
  })
  title.pending = computed(() => mode?.value !== 'original' && display.pending(owner.value))
  return title
}
// Route preparation: load the index and the shards holding these documents' titles before a page
// is shown, so its first paint already carries the translations (see StoryTextReadiness).
export async function prepareReaderTitles(documentIds = [], { signal } = {}) {
  if (uiLocale.value !== 'zh-CN') return
  if (indexState.value !== 'ready') indexState.value = 'loading'
  try {
    await repository.loadIndex({ signal })
    const byShard = new Map()
    for (const id of documentIds) if (id && repository.needsDocument(id)) byShard.set(readerTitleShardKey(id), id)
    const results = await Promise.allSettled([...byShard.values()].map(id => repository.loadDocument(id, { signal })))
    results.forEach((result, i) => {
      if (result.status === 'rejected' && result.reason?.name !== 'AbortError')
        shardFailures.value = new Set([...shardFailures.value, readerTitleShardKey([...byShard.values()][i])])
    })
    index.value = await repository.loadIndex({ signal })
    indexState.value = 'ready'
  } catch (error) {
    if (error?.name !== 'AbortError') indexState.value = 'failed'
  }
}
