<template>
  <div class="reader-workspace reader-container" :data-theme="readerTheme">
    <ReaderWorkspaceControls :heading-context="context" :birthday="birthday" :return-label="readerContext?.returnLabel" ref="controls" :title="displayHeading" :title-pending="titlePending" :segments="segments" :document-id="documentId" :active-document-id="visibleDocumentId || documentId" :chapter-navigation="navigation" :mode="mode" allow-unlinked @back="emit('back')" @chapter="emit('chapter', $event)" @select="select" @mode="emit('mode', $event)">
      <template v-if="relatedEvent" #context><button class="reader-event-link" @click="emit('open-event')">本期活动档案 <ChevronRight :size="14" aria-hidden="true" /></button></template>
      <template #search>
        <form role="search" aria-label="篇内查找" @submit.prevent="moveMatch(1)">
          <GsSearchField inset aria-label="篇内查找" v-model="query" placeholder="查找已载入正文、全部分支或说话人" />
          <p role="status">已处理 {{ loadedCount }}/{{ chapter.segments.length }} 段（{{ readableCount }} 段可读）；{{ searchMatches.length }} 处匹配{{ loadedCount < chapter.segments.length ? '（尚未载入的段落未搜索）' : '' }}</p>
          <div class="search-actions"><button type="button" :disabled="!searchMatches.length" @click="moveMatch(-1)">上一处</button><button :disabled="!searchMatches.length">下一处</button><button type="button" @click="closeSearch">关闭查找</button></div>
        </form>
      </template>
    <section ref="root" class="story-reader" @scroll.passive="trackVisibleSegment" aria-label="整话阅读" data-testid="chapter-reader" :data-anchor-follow="anchoring" :data-scroll-input="scrollInput" :data-scroll-input-count="scrollInputCount" @wheel.passive="stopAnchoring('wheel')" @touchstart.passive="stopAnchoring('touch')" @keydown="onUserKey">
      <div class="reader-body">
        <p v-if="notice" role="alert">{{ notice }} <button @click="emit('refresh')">重新载入正文</button></p>
        <p v-if="missingAnchor" role="alert">原定位行已不存在，请确认当前正文后重新选择。</p>
        <ChapterReadingSegment v-for="(segment, index) in segments" :key="segment.episodeKey" :ref="el => sections[index] = el" :segment="segment" :birthday-year="birthday?.year" :heading-context="context" :prior-synopsis="index && context.personal && segment.documentId !== documentId ? firstSynopsis : undefined" :display-title="displayHeading" :chapter-title="chapter.title" :chapter-label="chapter.label" :source-title="!index && mode === 'bilingual' && displayHeading !== originalTitle ? originalTitle : ''" :mode="mode" :anchor="segment.documentId === documentId ? anchor : ''" :query="query" :busy="busy" :idol-directory="idolDirectory" @play="emit('play', $event)" @retry="emit('retry', $event)" @before-layout="beforeSegmentLayout" @after-layout="afterSegmentLayout" />
        <ReaderChapterEnd :reader-context="readerContext" :chapter-navigation="navigation" @chapter="emit('chapter', $event)" @back="emit('back')" />
      </div>
    </section>
    </ReaderWorkspaceControls>
  </div>
</template>
<script setup>
import { birthdayIdentity } from '../../core/ReaderIdentity.js'
import { ChevronRight } from '@lucide/vue'
import GsSearchField from '../gs/GsSearchField.vue'
import { computed, nextTick, onBeforeUnmount, onBeforeUpdate, onUpdated, ref, watch } from 'vue'
import ReaderWorkspaceControls from './ReaderWorkspaceControls.vue'
import ReaderChapterEnd from './ReaderChapterEnd.vue'
import { uiLocale } from '../../utils/LanguageStore.js'
import { readerChapterLabel, readerSegmentLabel } from '../../presentation/ReaderTitle.js'
import { useReaderHeading } from './useReaderHeading.js'
import { useReaderTitles } from './useReaderTitles.js'
import { visibleReaderDocument } from '../../presentation/ReaderControls.js'
import ChapterReadingSegment from './ChapterReadingSegment.vue'
import { readerTheme } from '../../presentation/ReaderTheme.js'
import '../../presentation/reader-theme.css'
const props = defineProps({ idolNameFromSource:Function, readerContext:Object, relatedEvent:String,chapter: Object, chapterNavigation: {type:Object,default:null}, documentId: String, anchor: String, mode: String, notice: String, busy: Boolean, idolDirectory:{type:Array,default:()=>[]} })
const emit = defineEmits(['open-event','chapter', 'select', 'mode', 'back', 'retry', 'play', 'locate', 'refresh'])
const root = ref(null), sections = ref([]), query = ref(''), controls = ref(null), visibleDocumentId = ref(props.documentId)
const loadedCount = computed(() => props.chapter.segments.filter(segment => !['idle','loading'].includes(segment.status)).length)
const readableCount = computed(() => props.chapter.segments.filter(segment => segment.status === 'ready').length)
const searchMatches = computed(() => sections.value.flatMap(section => section?.matches(query.value) || []))
const focused = computed(() => props.chapter.segments.find(segment => segment.documentId === props.documentId))
// Seasonal campaigns group several independently titled stories by participant.
const headingEntry = computed(() => {
  const entry = focused.value?.entry
  if (entry?.domain !== 'seasonal') return entry
  return props.chapter.segments.find(segment => segment.documentId === visibleDocumentId.value)?.entry || entry
})
const { title, titlePending, originalTitle, context } = useReaderHeading(headingEntry,
  computed(() => headingEntry.value?.domain === 'seasonal' ? headingEntry.value.title : props.chapter.title), computed(() => props.chapter.segments.map(segment => segment.entry)), props)
const display = useReaderTitles()
const locale = computed(() => props.mode === 'original' ? 'ja-JP' : uiLocale.value)
const segments = computed(() => props.chapter.segments.map(segment => {
  const label = readerSegmentLabel(segment, display, locale.value, props.idolNameFromSource)
  if (segment.entry?.domain !== 'extra' || segment.label !== props.chapter.title) return { ...segment, label }
  const series = readerChapterLabel(props.chapter, locale.value)
  return { ...segment, label: series && series !== segment.label ? series : '特别篇' }
}))
// Some personal chapters contain SMALL TALK followed by EPs from a second
// file. Keep its introduction on direct entry, but avoid repeating it in flow.
const firstSynopsis = computed(() => props.chapter.segments[0]?.document?.rows
  .find(row => row.kind === 'synopsis')?.source_text)
const navigation = computed(() => props.chapterNavigation && ({
  ...props.chapterNavigation,
  chapters: props.chapterNavigation.chapters.map(chapter => ({
    ...chapter, label: readerChapterLabel(chapter, locale.value),
  })),
}))
// Scheme A (identity-first) for birthday stories: stable person + occasion + year in the header,
// while the opening line stays as a memory preview inside the chapter list.
const birthday = computed(() => {
  const subject = props.readerContext?.birthdaySubject
  if (!subject || focused.value?.entry?.domain !== 'birthday') return null
  const identity = birthdayIdentity({id:props.chapter.chapterId})
  if (!identity || identity.code !== subject.code) return null
  const year = `第${identity.year}年`
  const isShared = subject.kind === 'shared'
  const isProducer = identity.target === 'producer'
  const eventLabel = isShared ? '制作人生日公共篇' : isProducer ? '制作人生日' : '偶像生日'
  const name = isShared ? '公共篇'
    : props.idolNameFromSource?.(subject.displayName) || subject.displayName
  return {
    kind: isShared ? 'shared' : isProducer ? 'producer' : 'idol',
    eventLabel,
    year,
    name,
    opening: title.value,
  }
})
const displayHeading = computed(() => {
  if (!birthday.value || props.mode === 'original') return title.value
  if (birthday.value.kind === 'shared') {
    return [birthday.value.eventLabel, birthday.value.year].filter(Boolean).join(' · ')
  }
  return `${birthday.value.name} · ${birthday.value.eventLabel}${birthday.value.year ? ' ' + birthday.value.year : ''}`
})
const missingAnchor = computed(() => focused.value?.status === 'ready' && props.anchor && !focused.value.document.rows.some(row => row.anchor.row_id === props.anchor))
function select(segment) {
  scrollInput.value = ''
  if (segment.documentId) emit('select', segment.documentId)
  if (!segment.documentId || (segment.documentId === props.documentId && !props.anchor)) {
    const node = root.value?.querySelector('[id="reading-document-' + (segment.documentId || segment.episodeKey) + '"]')
    node?.focus({ preventScroll:true })
    node?.scrollIntoView({ block:'start', behavior:'instant' })
  }
}
async function moveMatch(direction) {
  const list = searchMatches.value
  if (!list.length) return
  const current = list.findIndex(item => item.documentId === props.documentId && item.rowId === props.anchor)
  const match = list[(current < 0 ? direction > 0 ? 0 : list.length - 1 : (current + direction + list.length) % list.length)]
  const alreadyLocated = match.documentId === props.documentId && match.rowId === props.anchor
  controls.value?.closePanel({restoreFocus:false})
  await nextTick()
  emit('locate', match)
  if (alreadyLocated) { const node = target(); node?.focus({preventScroll:true}); node?.scrollIntoView({block:'start'}) }
}
function closeSearch() { query.value = ''; controls.value?.closePanel() }
let scrollFrame = 0
function trackVisibleSegment() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    if (!root.value) return
    const rectangles = [...root.value.querySelectorAll('.chapter-reading-segment')].map(node => ({documentId:node.dataset.documentId || node.id.slice('reading-document-'.length),top:node.getBoundingClientRect().top,bottom:node.getBoundingClientRect().bottom}))
    visibleDocumentId.value = visibleReaderDocument(rectangles, root.value.getBoundingClientRect().top, props.documentId)
  })
}
watch(() => props.documentId, id => { visibleDocumentId.value = id })
watch(() => props.chapter.chapterId, () => { query.value = ''; positioned = ''; controls.value?.closePanel({restoreFocus:false}) })
onBeforeUnmount(() => cancelAnimationFrame(scrollFrame))
let positioned = '', beforeTop = null
const anchoring = ref(false), scrollInput = ref(''), scrollInputCount = ref(0)
function target() {
  const node = root.value?.querySelector(`[id="${props.anchor && !missingAnchor.value ? 'reading-'+props.anchor : 'reading-document-'+props.documentId}"]`)
  return node?.closest('.reader-row') || node
}
function stopAnchoring(kind) { anchoring.value = false; scrollInput.value = kind; scrollInputCount.value++ }
function onUserKey(event) { controls.value?.onReaderKey(event); if (['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key) && !event.target.closest('input,select')) stopAnchoring('key') }
watch(() => [props.documentId, props.anchor, focused.value?.status], async () => {
  if (focused.value?.status !== 'ready' && focused.value?.status !== 'error' && focused.value?.status !== 'unsupported') return
  const key = `${props.documentId}:${props.anchor || ''}`
  if (positioned === key) return
  await nextTick()
  const node = target()
  if (!node) return
  positioned = key; anchoring.value = true; scrollInput.value = ''
  node.focus({ preventScroll:true }); node.scrollIntoView({ block:'start', behavior:'instant' })
}, { immediate:true })
const segmentTops = new Map()
function finishAnchoring() {
  if (loadedCount.value === props.chapter.segments.length && sections.value.length === props.chapter.segments.length && sections.value.every(section => section && !section.presentationLoading)) anchoring.value = false
}
function beforeSegmentLayout(id) { segmentTops.set(id, anchoring.value ? target()?.getBoundingClientRect().top ?? null : null) }
function afterSegmentLayout(id) {
  const top = segmentTops.get(id)
  segmentTops.delete(id)
  if (anchoring.value && top != null && target() && root.value) root.value.scrollTop += target().getBoundingClientRect().top - top
  finishAnchoring()
}
onBeforeUpdate(() => { beforeTop = anchoring.value ? target()?.getBoundingClientRect().top ?? null : null })
onUpdated(() => {
  if (anchoring.value && beforeTop !== null && target() && root.value) root.value.scrollTop += target().getBoundingClientRect().top - beforeTop
  finishAnchoring()
  beforeTop = null
})
</script>
<style scoped>
.story-reader { flex:1; min-height:0; overflow-y:auto; overflow-x:hidden; background:var(--reader-bg-page); color:var(--reader-text-main); font-family:var(--gs-font-body); }
.reader-body { max-width:var(--gs-reading-width); margin:0 auto; padding:0 max(24px,var(--archive-safe-right)) 60px max(24px,var(--archive-safe-left)); }
button { min-height:44px; padding:8px 14px; border:1px solid var(--reader-border); border-radius:6px; background:var(--reader-bg-card); color:var(--reader-accent-text); font:inherit; cursor:pointer; }
button[aria-current],button[aria-pressed=true] { background:var(--reader-active); color:var(--reader-on-accent); }
button:disabled { opacity:.5; cursor:default; }
input { box-sizing:border-box; min-height:44px; width:min(250px,100%); border:1px solid var(--reader-border); border-radius:6px; padding:8px; background:var(--reader-bg-card); color:var(--reader-text-main); font:inherit; }
label { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.search-actions { display:flex; flex-wrap:wrap; gap:8px; }
form { padding:16px; background:var(--reader-bg-card); border:1px solid var(--reader-border); border-radius:12px; }
button:focus-visible,input:focus-visible { outline:2px solid var(--reader-accent-text); outline-offset:3px; }
@media(max-width:760px) { .reader-body { padding:0 14px calc(96px + env(safe-area-inset-bottom,0px)); } }
</style>
