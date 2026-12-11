<template>
  <ChapterStoryReader v-if="chapter" :related-event="relatedEvent" @open-event="emit('open-event')" :chapter="chapter" :chapter-navigation="chapterNavigation" @chapter="emit('chapter', $event)" :document-id="documentId" :mode="mode" :anchor="anchor" :notice="notice" :busy="busy" :idol-directory="idolDirectory" @select="emit('select', $event)" @mode="emit('mode', $event)" @back="emit('back')" @retry="emit('retry-segment', $event)" @play="emit('play-segment', $event)" @locate="emit('locate-segment', $event)" @refresh="emit('refresh')" />
  <div v-else class="reader-workspace reader-container" :data-theme="readerTheme">
    <ReaderWorkspaceControls ref="controls" :title="title" :title-pending="titlePending" :subtitle="episodeLabel" :segments="segmentEntries.map(entry => ({documentId:entry.document_id,label:entry.episode_label,status:entry.status}))" :document-id="documentId" :active-document-id="documentId" :chapter-navigation="chapterNavigation" :mode="mode" :searchable="state.status === 'ready'" @back="emit('back')" @chapter="emit('chapter', $event)" @select="emit('select', $event.documentId)" @mode="emit('mode', $event)">
      <template v-if="relatedEvent" #context><button class="reader-event-link" @click="emit('open-event')">查看本期活动档案 →</button></template>
      <template #search>
        <form id="reader-search" class="reader-search" role="search" aria-label="篇内查找" @submit.prevent="moveMatch(1)" @keydown.esc.prevent="closeSearch">
          <label>篇内查找<input v-model="searchQuery" type="search" placeholder="查找本段正文、全部分支或说话人" /></label>
          <div class="reader-search-actions">
            <span role="status">{{ searchQuery.trim() ? (searchMatches.length ? `${matchIndex >= 0 ? `${matchIndex + 1} / ` : ''}${searchMatches.length} 处匹配` : '未找到匹配内容') : '仅查找当前分段' }}</span>
            <button type="button" :disabled="!searchMatches.length" @click="moveMatch(-1)">上一处</button>
            <button type="submit" :disabled="!searchMatches.length">下一处</button>
            <button type="button" @click="closeSearch">关闭查找</button>
          </div>
        </form>
      </template>
      <section ref="readerRoot" class="story-reader" :aria-busy="busy" aria-label="剧情阅读" @keydown="controls?.onReaderKey($event)">
        <div class="reader-body">
        <!-- One compact EP head: label and source title on the left, play on the right. -->
        <header class="reader-episode-head">
          <div><p class="reader-subtitle">{{ episodeLabel }}</p><p v-if="title !== originalTitle" class="reader-source-title" lang="ja">{{ originalTitle }}</p></div>
          <button v-if="state.status === 'ready'" class="reader-full-play" :disabled="busy" @click="emit('play-document')">{{ busy ? '正在准备演出…' : '播放完整剧情' }}</button>
        </header>
        <!-- The 原 / 译 switch already says which text is shown; only exceptions get a line here. -->
        <p v-if="state.status === 'ready' && mode !== 'original' && (translationStatus || localization.retryAvailable.value || localization.entityDiagnostics.value.some(item => item.code === 'entity_translation_invalid'))" class="reader-notice" role="status">
          {{ translationStatus }}
          <span v-if="localization.entityDiagnostics.value.some(item => item.code === 'entity_translation_invalid')">部分姓名译文暂时无法载入，保留原名。</span>
          <button v-if="localization.retryAvailable.value" :disabled="localization.loading.value" @click="localization.retryTranslation()">重试译文</button>
        </p>
        <p v-if="notice" ref="playbackNotice" tabindex="-1" class="reader-notice" role="alert">{{ notice }} <button class="reader-play" :disabled="busy" @click="emit('refresh')">重新载入正文</button></p>
        <div v-if="state.status === 'loading'" class="reader-loading" role="status">正在载入正文…<div class="reader-loading-lines" aria-hidden="true"><i></i><i></i><i></i></div></div>
        <div v-else-if="state.status === 'error'" class="reader-feedback" role="alert"><h2>正文暂时无法载入</h2><p>请重试，或选择其他分段。</p><button @click="emit('retry')">重试</button><details><summary>加载详情</summary><p>{{ state.error }}</p></details></div>
        <p v-else-if="state.status === 'not-generated'" role="status">这个分段尚未生成阅读正文，请选择已有分段。</p>
        <p v-else-if="state.status === 'empty'" role="status">这个分段没有可显示的正文。</p>
        <div v-else-if="state.status === 'unsupported'" class="reader-feedback" role="status"><h2>这个分段暂不支持完整阅读</h2><p>部分分支或来源字段无法可靠还原，正文尚未开放。</p><details><summary>分支与来源说明</summary><ul><li v-for="(control, i) in state.document.controls" :key="i">选项：<span v-for="(option, j) in choiceRows(control)" :key="j">{{ presentProducerAddressingText(option.source_text) }}{{ j < choiceRows(control).length - 1 ? ' ／ ' : '' }}</span></li></ul><p>选项目标已保留，分支结束位置未确认。</p></details></div>
        <template v-else-if="state.status === 'ready'">
          <p v-if="missingAnchor" class="reader-notice" role="status">原定位行已不存在，现显示本篇正文。</p>

          <div v-if="translationPending" class="reader-loading" role="status">正在载入译文…<div class="reader-loading-lines" aria-hidden="true"><i></i><i></i><i></i></div></div>
          <ReadingTranscriptSection v-else :rows="presentedRows" :mode="mode" :anchor="anchor" :idol-directory="idolDirectory" :search-match-ids="searchMatchIds" />
          <!-- One EP at a time (phones): the end of each EP leads straight into the next, so reading
               continues down the page instead of back up to the EP switcher. -->
          <ReaderChapterEnd v-if="previousSegmentEntry || nextSegmentEntry || chapterNavigation || segmentEntries.length > 0"
            :chapter-navigation="chapterNavigation"
            :previous-segment="previousSegmentEntry && { documentId: previousSegmentEntry.document_id, label: presentIdolEpisodeLabel({ sourceName: previousSegmentEntry.episode_label, format: 'reader' }) }"
            :next-segment="nextSegmentEntry && { documentId: nextSegmentEntry.document_id, label: presentIdolEpisodeLabel({ sourceName: nextSegmentEntry.episode_label, format: 'reader' }) }"
            :has-directory="segmentEntries.length > 0 || (chapterNavigation?.chapters?.length || 0) > 1"
            @chapter="emit('chapter', $event)" @segment="emit('select', $event)" @open-directory="controls?.openDirectory()" />
        </template>
        </div>
      </section>
    </ReaderWorkspaceControls>
  </div>
</template>

<script setup>
import ReaderWorkspaceControls from './ReaderWorkspaceControls.vue'
import ReaderChapterEnd from './ReaderChapterEnd.vue'
import ReadingTranscriptSection from './ReadingTranscriptSection.vue'
import ChapterStoryReader from './ChapterStoryReader.vue'
import { readerTheme } from '../../presentation/ReaderTheme.js'
import { useReaderTitle } from './useReaderTitles.js'
import '../../presentation/reader-theme.css'
import { useReadingPresentation } from './useReadingPresentation.js'
import { computed, nextTick, ref, watch } from 'vue'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { presentIdolEpisodeLabel } from '../../presentation/idolEpisodeLabel.js'
import { readingDirectoryEntries } from '../../data/ReadingDirectory.js'

const props = defineProps({ relatedEvent:String,state: { type: Object, required: true }, chapter: { type: Object, default: null }, chapterNavigation: { type: Object, default: null }, documentId: String, mode: String, anchor: String, notice: String, busy: Boolean, idolDirectory:{type:Array,default:()=>[]} })
const emit = defineEmits(['open-event','chapter', 'select', 'mode', 'back', 'retry', 'play-document', 'refresh', 'locate', 'retry-segment', 'play-segment', 'locate-segment'])
const searchQuery = ref('')
const controls = ref(null)
function closeSearch() { searchQuery.value = ''; controls.value?.closePanel() }
const readerRoot = ref(null)
const playbackNotice = ref(null)
const document = computed(() => props.state.document)
const focusedEntry = computed(() => props.state.entries.find(entry => entry.document_id === props.documentId))
const segmentEntries = computed(() => {
  const entry = props.state.entries.find(candidate => candidate.document_id === props.documentId) ||
    (document.value && { logical_id: document.value.logical_id })
  return entry ? readingDirectoryEntries(props.state.entries, entry) : []
})
const previousSegmentEntry = computed(() => {
  const index = segmentEntries.value.findIndex(entry => entry.document_id === props.documentId)
  return index > 0 ? segmentEntries.value[index - 1] || null : null
})
const nextSegmentEntry = computed(() => {
  const index = segmentEntries.value.findIndex(entry => entry.document_id === props.documentId)
  return index >= 0 ? segmentEntries.value[index + 1] || null : null
})
const { localization, sourceTitle, presentedRows, translationPending } = useReadingPresentation(document, computed(() => props.mode))
const originalTitle = computed(() => presentProducerAddressingText(document.value ? sourceTitle.value : focusedEntry.value?.title || props.chapterNavigation?.chapters.find(chapter => chapter.id === props.chapterNavigation.chapterId)?.title))
const title = useReaderTitle(focusedEntry,originalTitle)
const titlePending = title.pending
const episodeLabel = computed(() => presentIdolEpisodeLabel({ sourceName: document.value?.presentation?.episode_label || focusedEntry.value?.episode_label }))
const fallbackCount = computed(() => presentedRows.value.filter(item => !item.mergedTitle && item.row.kind !== 'stamp' && item.view.translation.fallbackUsed).length)
const translationLoadFailed = computed(() => localization.diagnostics.value?.code === 'translation_invalid')
const translationStatus = computed(() => {
  if (localization.loading.value) return '正在读取译文…'
  if (translationLoadFailed.value) return '译文暂时无法载入，当前显示原文。'
  if (fallbackCount.value) return `${fallbackCount.value} 处暂无可用译文，已显示原文。`
  return ''
})
const searchText = text => String(text || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase()
const searchMatches = computed(() => {
  const query = searchText(searchQuery.value)
  if (!query || props.state.status !== 'ready') return []
  return presentedRows.value.filter(item => !item.mergedTitle && [item.view.primary.text, item.view.secondary?.text, item.view.speaker.display]
    .some(text => searchText(text).includes(query)))
})
const searchMatchIds = computed(() => new Set(searchMatches.value.map(item => item.row.anchor.row_id)))
const matchIndex = computed(() => searchMatches.value.findIndex(item => item.row.anchor.row_id === props.anchor))
async function moveMatch(direction) {
  const count = searchMatches.value.length
  if (!count) return
  const index = matchIndex.value < 0 ? (direction > 0 ? 0 : count - 1) : (matchIndex.value + direction + count) % count
  const rowId = searchMatches.value[index].row.anchor.row_id
  const alreadyLocated = props.anchor === rowId
  controls.value?.closePanel({restoreFocus:false})
  await nextTick()
  emit('locate', rowId)
  if (alreadyLocated) {
    const node = readerRoot.value?.querySelector(`[id="reading-${rowId}"]`)
    node?.focus({preventScroll:true}); node?.scrollIntoView({block:'start'})
  }
}
watch(() => props.documentId, () => { searchQuery.value = ''; controls.value?.closePanel({restoreFocus:false}) })
const missingAnchor = computed(() => props.anchor && !document.value?.rows.some(r => r.anchor.row_id === props.anchor))
const choiceRows = control => document.value.rows.filter(r => r.kind === 'choice' && r.anchor.step_index === control.step_index)
watch(() => [props.state.status, props.documentId, props.anchor, props.notice, localization.loading.value], async () => {
  await nextTick()
  if (props.chapter) return
  if (props.notice && playbackNotice.value) {
    playbackNotice.value.focus({ preventScroll: true })
    playbackNotice.value.scrollIntoView({ block: 'start' })
    return
  }
  if (props.state.status !== 'ready') return
  // Locate a translated row after its final text height is known. The source
  // fallback still locates normally when a request fails and loading ends.
  if (props.anchor && props.mode !== 'original' && localization.loading.value) return
  const target = props.anchor && readerRoot.value?.querySelector(`[id="reading-${props.anchor}"]`)
  if (target) {
    if (target.classList.contains('merged-title')) { readerRoot.value?.scrollTo({top:0}); controls.value?.focusHeading(); return }
    const visibleTarget = target.closest('.reader-row') || target
    visibleTarget?.focus({ preventScroll: true })
    visibleTarget?.scrollIntoView({ block: 'start' })
  }
  else { readerRoot.value?.scrollTo({ top: 0 }); controls.value?.focusHeading() }
}, { immediate: true })
</script>

<style scoped>
.reader-search { margin: 20px 0; padding: 16px; background: var(--reader-bg-card); border: 1px solid var(--reader-border); border-radius: 12px; }
.reader-search label { display: flex; align-items: center; gap: 12px; font-size: 14px; white-space: nowrap; }
.reader-search input { min-width: 0; width: 100%; min-height: 44px; padding: 8px; background:var(--reader-bg-card); color:var(--reader-text-main); font: inherit; border: 1px solid var(--reader-border); border-radius: 6px; }
.reader-search-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; font-size: 13px; }
.reader-search-actions span { margin-right: auto; }
.reader-search-actions button:disabled { opacity: .45; cursor: default; }
.reader-notice[role="alert"] { scroll-margin-top: 20px; padding: 12px; border: 1px solid var(--reader-border); border-radius: 8px; outline: none; }
.reader-play { min-height: 44px; padding: 8px 12px; margin-top: 8px; border: 1px solid var(--reader-border); border-radius: 8px; background: var(--reader-bg-card); color: var(--reader-accent-text); font: inherit; font-size: 13px; cursor: pointer; }
.reader-play:disabled { opacity: .5; cursor: wait; }
.reader-play:focus-visible { outline: 2px solid var(--reader-accent-text); outline-offset: 3px; }
.story-reader { flex:1; min-height:0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--reader-border) transparent; background: var(--reader-bg-page); color: var(--reader-text-main); font-family: var(--gs-font-body); }
button { font: inherit; font-size: 15px; color: inherit; cursor: pointer; }
button { min-height: 44px; border: 0; background: none; color: var(--reader-accent-text); }
button:focus-visible { outline: 3px solid var(--reader-accent-text); outline-offset: 3px; }
.reader-body { max-width: var(--gs-reading-width); margin: 0 auto; padding: 28px max(24px, var(--archive-safe-right)) 60px max(24px, var(--archive-safe-left)); }
.reader-episode-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 8px; border-bottom: 1px solid var(--reader-border); }
.reader-episode-head > div { min-width: 0; }
.reader-subtitle { font-size: 14px; font-weight: 600; color: var(--reader-text-main); margin: 0; }
.reader-source-title { font-size:13px; color:var(--reader-text-sub); margin:2px 0 0; }
.reader-full-play { flex: none; min-height: 40px; padding: 6px 14px; border: 1px solid var(--reader-border); border-radius: var(--gs-radius-control); background: var(--reader-bg-card); color: var(--reader-text-main); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-medium); }
@media (hover: hover) { .reader-full-play:not(:disabled):hover { border-color: var(--gs-rule); } }
.reader-full-play:disabled { opacity: .5; cursor: wait; }
.reader-notice, .reader-feedback { font-size: 14px; line-height: 1.8; color: var(--reader-text-sub); }
.reader-feedback h2 { font-size: 18px; color: var(--reader-text-main); }
.reader-feedback details { margin-top: 18px; overflow-wrap: anywhere; }
.reader-feedback summary { cursor: pointer; }
@media (max-width:760px) { .reader-search { padding:12px; } .reader-search label { display:block; white-space:normal; } .reader-search input { box-sizing:border-box; margin-top:8px; } .reader-body { padding:16px 14px calc(100px + env(safe-area-inset-bottom,0px)); } }
.reader-loading { margin-block:18px; min-height:200px; color:var(--reader-text-sub); font-size:13px; animation:reader-loading-reveal 1ms 180ms both; /* pending delay is 180ms here, not --gs-pending-delay (140ms): keep until a feel check */ }
.reader-loading-lines { display:grid; gap:16px; margin-top:24px; }
.reader-loading-lines i { height:12px; background:var(--reader-border); border-radius:6px; opacity:.45; }
.reader-loading-lines i:last-child { width:65%; }
@keyframes reader-loading-reveal { from { opacity:0; } to { opacity:1; } }
/* iOS zooms the page when a focused input is under 16px; iPad is wider than the phone tier, so this follows the pointer. */
@media (pointer: coarse) { .reader-search input { font-size: var(--gs-text-subtitle); } }
</style>
