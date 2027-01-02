<template>
  <aside ref="rail" class="reader-toc-rail" aria-label="本话目录">
    <small v-if="railEyebrow">{{ railEyebrow }}</small>
    <h2><span :class="{ 'is-title-pending': titlePending }">{{ railTitle }}</span><small v-if="segments.length > 1">共 {{ segments.length }} 节</small></h2>
    <div v-if="$slots.context" class="toc-context"><slot name="context" /></div>
    <nav v-if="segments.length > 1" ref="episodes" class="toc-episodes" aria-label="本话 EP">
      <!-- One white chip per group; it slides to the current EP (selection rule A). -->
      <span v-if="indicator" class="toc-indicator" :class="{ 'is-ready': indicatorReady }" :style="{ transform: `translateY(${indicator.top}px)`, height: `${indicator.height}px` }" aria-hidden="true"></span>
      <button v-for="segment in segments" :key="segment.episodeKey || segment.documentId" :data-toc-key="segment.documentId || segment.episodeKey" :aria-current="(segment.documentId || segment.episodeKey) === activeDocumentId ? 'location' : undefined" :disabled="!segment.documentId && !allowUnlinked" :aria-label="`${segmentLabel(segment)}${statusLabel(segment.status) ? ` · ${statusLabel(segment.status)}` : ''}`" @click="emit('select', segment)">
        <span>{{ segmentLabel(segment) }}</span><i v-if="statusLabel(segment.status)" :class="`status-${segment.status}`" :title="statusLabel(segment.status)" aria-hidden="true"></i>
      </button>
    </nav>
    <nav v-if="chapterNavigation?.chapters.length > 1" class="toc-chapters" aria-label="其他话目">
      <button v-for="chapter in chapterNavigation.chapters" :key="chapter.id" :aria-current="chapter.id === chapterNavigation.chapterId ? 'page' : undefined" :disabled="!chapter.documentId || !chapter.storyFile" @click="emit('chapter', chapter.id)">
        <b v-if="chapter.label">{{ formatChapterBadge(chapter) }}</b><span>{{ formatChapterPreview(chapter) }}{{ chapter.documentId ? '' : '（暂无阅读正文）' }}</span>
      </button>
    </nav>
  </aside>
</template>
<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { chapterLabel as presentChapter } from '../../presentation/chapterLabel.js'
import { presentIdolEpisodeLabel } from '../../presentation/idolEpisodeLabel.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { useReaderTitles } from './useReaderTitles.js'
// The wide-screen reader's resident directory: this chapter's EPs, then the other chapters.
// Narrower readers reach the same lists through the directory sheet (ReaderStoryNavigation).
const props = defineProps({ title:String, titlePending:Boolean, birthday:Object, chapterLabel:String, segments:{type:Array,default:()=>[]}, activeDocumentId:String, chapterNavigation:{type:Object,default:null}, allowUnlinked:Boolean })
const emit = defineEmits(['select','chapter'])
const displayTitle = useReaderTitles()
const railEyebrow = computed(() => props.birthday ? props.birthday.eventLabel : props.chapterLabel)
const railTitle = computed(() => props.birthday ? (props.birthday.kind === 'shared' ? '公共篇' : props.birthday.name) : (props.title || '剧情阅读'))
function formatChapterBadge(chapter) {
  if (props.birthday) return chapter.label.match(/第[0-9０-９]+年/u)?.[0] || presentChapter(chapter.label)
  return presentChapter(chapter.label)
}
function formatChapterPreview(chapter) {
  const text = presentProducerAddressingText(displayTitle({ document_id: chapter.documentId, sha256: chapter.revision }, chapter.title))
  if (props.birthday && text) return `「${text}」`
  return text
}
const rail = ref(null), episodes = ref(null), indicator = ref(null), indicatorReady = ref(false)
const segmentLabel = segment => presentIdolEpisodeLabel({sourceName:segment.label,format:'reader'})
function statusLabel(status) { return ({loading:'载入中',error:'载入失败',unsupported:'暂不支持',empty:'无正文','not-generated':'未生成'})[status] || '' }
async function placeIndicator() {
  await nextTick()
  const episode = episodes.value?.querySelector('[aria-current]')
  indicator.value = episode ? { top: episode.offsetTop, height: episode.offsetHeight } : null
  const current = episode || rail.value?.querySelector('.toc-chapters [aria-current]')
  if (!current) return
  // Keep the current EP in view inside the rail only; scrollIntoView would also move the reader.
  const box = rail.value
  if (box) {
    const top = current.getBoundingClientRect().top - box.getBoundingClientRect().top
    if (top < 0 || top + current.offsetHeight > box.clientHeight) box.scrollTop += top - 80
  }
  if (!indicatorReady.value) requestAnimationFrame(() => { indicatorReady.value = true })
}
watch(() => [props.activeDocumentId, props.segments.length, props.chapterNavigation?.chapterId, props.titlePending], placeIndicator)
onMounted(placeIndicator)
</script>
<style scoped>
.is-title-pending { visibility:hidden; }
.reader-toc-rail { box-sizing:border-box; width:212px; flex:none; overflow-y:auto; overscroll-behavior:contain; scrollbar-width:thin; padding:18px 12px; border-right:1px solid var(--reader-border); background:var(--reader-bg-page); color:var(--reader-text-main); --reader-hover:color-mix(in oklab, var(--reader-text-main) 6%, transparent); }
small { display:block; color:var(--reader-text-sub); font-size:var(--gs-text-meta); }
h2 { display:flex; justify-content:space-between; align-items:baseline; gap:8px; margin:2px 0 14px; font-size:var(--gs-text-body); font-weight:var(--gs-weight-bold); line-height:1.45; overflow-wrap:anywhere; }
nav { position:relative; display:grid; gap:2px; }
button { position:relative; z-index:1; display:flex; align-items:center; gap:10px; min-height:40px; padding:0 10px; border:0; border-radius:var(--gs-radius-control); background:transparent; color:var(--reader-text-sub); font:inherit; font-size:var(--gs-text-ui); text-align:left; cursor:pointer; }
@media (hover:hover) { button:hover:not(:disabled):not([aria-current]) { background:var(--reader-hover); } }
button[aria-current] { color:var(--reader-text-main); }
button:disabled { opacity:.45; cursor:default; }
button:focus-visible { outline:2px solid var(--reader-accent-text); outline-offset:-2px; }
.toc-episodes button { font-variant-numeric:tabular-nums; }
.toc-indicator { position:absolute; top:0; left:0; right:0; border-radius:var(--gs-radius-control); background:var(--reader-bg-card); box-shadow:0 1px 2px rgb(19 33 58 / 12%); }
.toc-indicator.is-ready { transition:transform var(--gs-current-motion), height var(--gs-current-motion); }
i { width:5px; height:5px; margin-inline-start:auto; border-radius:50%; background:var(--reader-text-sub); }
.status-error { background:var(--gs-critical); }
.toc-chapters { grid-template-columns:minmax(0,1fr); }
.toc-episodes + .toc-chapters { margin-top:18px; padding-top:12px; border-top:1px solid var(--reader-border); }
.toc-chapters button { display:grid; grid-template-columns:minmax(0,1fr); gap:3px; padding-block:9px; line-height:1.5; min-width:0; color:var(--reader-text-main); }
.toc-chapters b { color:var(--reader-text-sub); overflow-wrap:anywhere; font-size:var(--gs-text-meta); font-weight:var(--gs-weight-semibold); font-variant-numeric:tabular-nums; }
.toc-chapters span { min-width:0; overflow-wrap:anywhere; }
.toc-chapters button[aria-current] { background:var(--reader-bg-card); box-shadow:0 1px 2px rgb(19 33 58 / 12%); font-weight:var(--gs-weight-semibold); }
@media (prefers-reduced-motion: reduce) { .toc-indicator.is-ready { transition:none; } }
h2 small { flex:none; font-weight:var(--gs-weight-medium); }
.toc-episodes button[aria-current] { font-weight:var(--gs-weight-semibold); }
.toc-context { margin:0 0 var(--gs-space-3); }
.toc-context :deep(.reader-event-link) { width:100%; justify-content:space-between; }
</style>
