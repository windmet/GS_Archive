<template>
  <aside class="reader-chapter-end" aria-label="本话末尾">
    <button v-if="relatedEvent" class="end-event" @click="emit('open-event')">本期活动档案 ↗</button>
    <button v-if="previousChapter" class="end-previous" @click="emit('chapter', previousChapter.id)"><ChevronLeft :size="16" />上一话</button>
    <span class="end-note">{{ currentLabel || '本话' }} 完</span>
    <button v-if="nextChapter" class="end-primary" @click="emit('chapter', nextChapter.id)">
      <span>下一话 · {{ chapterLabel(nextChapter.label) }} {{ presentProducerAddressingText(displayTitle({document_id:nextChapter.documentId,sha256:nextChapter.revision},nextChapter.title)) }}</span>
      <ChevronRight :size="16" />
    </button>
    <button v-else class="end-return" @click="emit('back')">返回{{ chapterNavigation?.chapters?.length > 1 ? '剧情合集' : '来源目录' }}</button>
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
const props = defineProps({ relatedEvent:String, chapterNavigation: Object })
const emit = defineEmits(['chapter', 'back', 'open-event'])
const currentLabel = computed(() => chapterLabel(props.chapterNavigation?.chapters?.find(item => item.id === props.chapterNavigation.chapterId)?.label || ''))
const nextChapter = computed(() => readerChapterNeighbour(props.chapterNavigation, 1))
const previousChapter = computed(() => readerChapterNeighbour(props.chapterNavigation, -1))
</script>
<style scoped>
.reader-chapter-end { display:flex; align-items:center; gap:12px; border-top:1px solid var(--reader-border); margin-top:20px; padding-top:16px; }
button { display:flex; align-items:center; justify-content:center; gap:6px; min-width:0; min-height:44px; padding:0 16px; border:0; border-radius:var(--gs-radius-control); background:var(--gs-paper-2); color:var(--gs-ink); font:inherit; font-size:var(--gs-text-body); cursor:pointer; }
button:focus-visible { outline:2px solid var(--gs-mint); outline-offset:2px; }
.end-previous { flex:none; }
.end-event { background:transparent; color:var(--reader-text-sub); }
.end-primary,.end-return { margin-left:auto; }
.end-primary { background:var(--gs-action-bg); color:var(--gs-action-ink); }
.end-primary span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.end-note { display:none; }
@media (hover:hover) { button:hover { box-shadow:var(--gs-current-shadow); } }
@media(max-width:760px) {
  .reader-chapter-end { flex-direction:column; }
  .end-previous { display:none; }
  .end-note { order:-1; display:block; color:var(--reader-text-sub); font-size:var(--gs-text-ui); }
  button { width:100%; min-height:48px; }
}
</style>
