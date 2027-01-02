<template>
  <aside class="reader-chapter-end" aria-label="本话末尾">
    <span class="end-note">{{ note }}</span>
    <div class="end-actions" :class="{ 'is-single': !previousChapter }">
      <button v-if="previousChapter" class="end-previous" @click="emit('chapter', previousChapter.id)"><ChevronLeft :size="16" aria-hidden="true" /><span>上一{{ unit }}</span></button>
      <button v-if="nextChapter" class="end-primary" :aria-label="fullAction" :title="fullAction" @click="emit('chapter', nextChapter.id)">
        <span>下一{{ unit }} · {{ visibleTarget }}</span>
        <ChevronRight :size="16" aria-hidden="true" />
      </button>
      <button v-else class="end-return" @click="emit('back')">{{ readerContext?.returnLabel || '返回来源页' }}</button>
    </div>
  </aside>
</template>
<script setup>
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { readerChapterNeighbour } from '../../presentation/ReaderControls.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { useReaderTitles } from './useReaderTitles.js'
const displayTitle = useReaderTitles()
const props = defineProps({ readerContext:Object, chapterNavigation:Object })
const emit = defineEmits(['chapter', 'back'])
const unit = computed(() => props.readerContext?.domain === 'seasonal_campaign' ? '篇' : '话')
const nextChapter = computed(() => readerChapterNeighbour(props.chapterNavigation, 1))
const previousChapter = computed(() => readerChapterNeighbour(props.chapterNavigation, -1))
const note = computed(() => {
  const nav = props.chapterNavigation
  const index = nav?.chapters?.findIndex(item => item.id === nav.chapterId) ?? -1
  if (index < 0 || nav.chapters.length === 1) return '本篇 完'
  if (!nextChapter.value && index < nav.chapters.length - 1) return '下一' + unit.value + '暂无正文'
  const label = chapterLabel(nav.chapters[index].label)
  if (props.readerContext?.domain === 'birthday') return (label.match(/第[0-9０-９]+年/u)?.[0] || '本篇') + ' 完'
  return (unit.value === '篇' ? '本篇' : label || '本话') + ' 完'
})
const nextLabel = computed(() => chapterLabel(nextChapter.value?.label || ''))
const nextTitle = computed(() => {
  const next = nextChapter.value
  return next ? presentProducerAddressingText(displayTitle({document_id:next.documentId,sha256:next.revision},next.title)) : ''
})
const showTitle = computed(() => nextTitle.value && nextTitle.value !== nextLabel.value && props.readerContext?.domain !== 'birthday')
const fullTarget = computed(() => [...new Set([nextLabel.value, nextTitle.value].filter(Boolean))].join(' '))
const visibleTarget = computed(() => showTitle.value || !nextLabel.value ? fullTarget.value : nextLabel.value)
const fullAction = computed(() => '下一' + unit.value + ' · ' + fullTarget.value)
</script>
<style scoped>
.reader-chapter-end { display:grid; gap:var(--gs-space-3); border-top:1px solid var(--reader-border); margin-top:var(--gs-space-5); padding-top:var(--gs-space-4); }
.end-note { text-align:center; color:var(--reader-text-sub); font-size:var(--gs-text-meta); overflow-wrap:anywhere; }
.end-actions { display:grid; grid-template-columns:minmax(108px, auto) minmax(0, 1fr); align-items:stretch; gap:var(--gs-space-3); }
.end-actions.is-single { grid-template-columns:minmax(0, 1fr); }
button { display:flex; align-items:center; justify-content:center; gap:var(--gs-space-1); min-width:0; min-height:var(--gs-control-touch); padding:0 var(--gs-space-3); border:1px solid var(--reader-border); border-radius:var(--gs-radius-control); background:var(--reader-bg-page); color:var(--reader-text-main); font:inherit; font-size:var(--gs-text-ui); cursor:pointer; }
button:focus-visible { outline:2px solid var(--reader-accent-text); outline-offset:2px; }
.end-primary { background:var(--gs-action-bg); color:var(--gs-action-ink); border:0; font-weight:var(--gs-weight-semibold); }
.end-return { background:var(--gs-action-bg); color:var(--gs-action-ink); border:0; font-weight:var(--gs-weight-semibold); }
.end-primary span, .end-previous span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.end-primary svg, .end-previous svg { flex:none; }
@media (hover:hover) { button:hover { box-shadow:var(--gs-current-shadow); } }
@media(max-width:760px) {
  .end-actions { grid-template-columns:minmax(92px, auto) minmax(0, 1fr); gap:var(--gs-space-2); }
  .end-actions.is-single { grid-template-columns:minmax(0, 1fr); }
  button { min-height:48px; padding-inline:var(--gs-space-2); }
}
</style>
