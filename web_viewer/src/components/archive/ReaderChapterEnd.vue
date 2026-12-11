<template>
  <aside class="reader-chapter-end" :aria-label="nextSegment ? '本 EP 末尾' : '本话末尾'">
    <p>{{ nextSegment ? '已到本 EP 末尾' : '已到本话末尾' }}</p>
    <button v-if="nextSegment" class="end-primary" @click="emit('segment', nextSegment.documentId)"><span>继续阅读</span><strong>{{ nextSegment.label }}</strong><ChevronRight :size="18" aria-hidden="true" /></button>
    <button v-else-if="nextChapter" class="end-primary" @click="emit('chapter', nextChapter.id)"><span>进入{{ chapterLabel(nextChapter.label) }}</span><strong>{{ presentProducerAddressingText(displayTitle({document_id:nextChapter.documentId,sha256:nextChapter.revision},nextChapter.title)) }}</strong><ChevronRight :size="18" aria-hidden="true" /></button>
    <span v-else class="end-note">已是最后一话，可通过目录重温其他章节。</span>
    <div v-if="previousAction || hasDirectory" class="end-secondary-actions">
      <button v-if="previousAction" type="button" class="end-secondary" @click="previousAction.kind === 'segment' ? emit('segment', previousAction.id) : emit('chapter', previousAction.id)">
        <ChevronLeft :size="15" aria-hidden="true" /><span>{{ previousAction.label }}</span>
      </button>
      <button v-if="hasDirectory" type="button" class="end-secondary" @click="emit('open-directory')">
        <ListOrdered :size="15" aria-hidden="true" /><span>打开目录</span>
      </button>
    </div>
  </aside>
</template>
<script setup>
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { computed } from 'vue'
import { ChevronLeft, ChevronRight, ListOrdered } from '@lucide/vue'
import { readerChapterNeighbour } from '../../presentation/ReaderControls.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { useReaderTitles } from './useReaderTitles.js'
const displayTitle = useReaderTitles()
const props = defineProps({ chapterNavigation: Object, nextSegment: { type: Object, default: null }, previousSegment: { type: Object, default: null }, hasDirectory: Boolean })
const emit = defineEmits(['chapter', 'segment', 'open-directory'])
const nextChapter = computed(() => readerChapterNeighbour(props.chapterNavigation, 1))
const previousChapter = computed(() => readerChapterNeighbour(props.chapterNavigation, -1))
const previousAction = computed(() => {
  if (props.previousSegment) return { kind: 'segment', id: props.previousSegment.documentId, label: `上一 EP · ${props.previousSegment.label}` }
  if (previousChapter.value) return { kind: 'chapter', id: previousChapter.value.id, label: `上一话 · ${chapterLabel(previousChapter.value.label)}` }
  return null
})
</script>
<style scoped>
.reader-chapter-end { margin-top:32px; padding:24px 0 var(--gs-space-8); border-top:1px solid var(--reader-border); text-align:center; }
p,.end-note { color:var(--reader-text-sub); font-size:var(--gs-text-meta); }
.end-primary { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:4px 16px; width:min(100%,440px); margin:12px auto 0; min-height:64px; padding:12px 18px; border:1px solid var(--reader-border); border-radius:var(--gs-radius-panel); color:var(--reader-accent-text); background:var(--reader-bg-card); font:inherit; cursor:pointer; text-align:left; }
.end-primary span { font-size:var(--gs-text-meta); }
.end-primary strong { grid-row:2; font-size:var(--gs-text-subtitle); font-weight:var(--gs-weight-semibold); overflow-wrap:anywhere; }
.end-primary svg { grid-row:1 / 3; grid-column:2; }
.end-secondary-actions { display:flex; flex-wrap:wrap; justify-content:center; gap:var(--gs-space-3) var(--gs-space-5); margin-top:var(--gs-space-4); }
.end-secondary { display:inline-flex; align-items:center; gap:var(--gs-space-1); min-height:var(--gs-control-touch); padding:0 var(--gs-space-3); border:0; border-radius:var(--gs-radius-control); background:transparent; color:var(--reader-text-sub); font:inherit; font-size:var(--gs-text-meta); cursor:pointer; }
@media (hover: hover) {
  .end-primary:hover { background:var(--gs-hover); }
  .end-secondary:hover { color:var(--reader-text-main); background:var(--gs-hover); }
}
button:focus-visible { outline:2px solid var(--reader-accent); outline-offset:3px; }
</style>
