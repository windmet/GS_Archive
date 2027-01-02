<template>
  <section :id="`reading-document-${segment.documentId || segment.episodeKey}`" class="chapter-reading-segment" :data-document-id="segment.documentId" :data-revision="segment.entry?.sha256" :data-source-file="segment.source_file" :data-text-catalog="segment.document?.text_catalog_id" tabindex="-1">
    <header><h2 v-if="headingText">{{ headingText }}<small v-if="showInlineContext" class="segment-context">{{ sectionContext }}</small></h2><button v-if="segment.status === 'ready'" :disabled="busy" @click="emit('play', { documentId: segment.documentId, rowId: anchor })"><Play :size="13" fill="currentColor" aria-hidden="true" /><span>{{ uiText('reader.playSegment') }}</span></button></header>
    <template v-if="segment.status === 'ready'">
      <!-- The 原 / 译 switch already says which text is shown; only exceptions get a line here. -->
      <p v-if="mode !== 'original' && !translationPending && (translationNotice || entityTrouble || localization.retryAvailable.value)" role="status" class="segment-notice">{{ translationNotice }} <span v-if="entityTrouble">部分姓名译文暂时无法载入，保留原名。</span> <button v-if="localization.retryAvailable.value" :disabled="localization.loading.value" @click="localization.retryTranslation()">重试译文</button></p>
      <div v-if="translationPending" class="segment-placeholder" aria-busy="true"><p>正在载入本段译文…</p></div>
      <ReadingTranscriptSection v-else :rows="presentedRows" :mode="mode" :anchor="anchor" :idol-directory="idolDirectory" :search-match-ids="new Set(matches(query).map(item => item.rowId))" />
    </template>
    <div v-else class="segment-placeholder" :aria-busy="segment.status === 'loading'">
      <p v-if="segment.status === 'idle' || segment.status === 'loading'" role="status">正在载入本段正文…</p>
      <template v-else-if="segment.status === 'error'"><p role="alert">本段正文暂时无法载入，其他分段仍可阅读。</p><button @click="emit('retry', segment.documentId)">重试本段</button><details><summary>加载详情</summary>{{ segment.error }}</details></template>
      <p v-else-if="segment.status === 'unsupported'">本段暂不支持完整阅读，分支或来源尚未可靠还原。</p>
      <p v-else-if="segment.status === 'empty'">本段没有可显示正文。</p>
      <p v-else>本段尚未生成阅读正文。</p>
    </div>
  </section>
</template>
<script setup>
import { Play } from '@lucide/vue'
import { computed, onBeforeUpdate, onUpdated } from 'vue'
import ReadingTranscriptSection from './ReadingTranscriptSection.vue'
import { useReadingPresentation } from './useReadingPresentation.js'
import { presentIdolEpisodeLabel } from '../../presentation/idolEpisodeLabel.js'
import { resolveUiText as uiText } from '../../localization/ui/UiTextResolver.js'
const props = defineProps({ headingContext:Object, priorSynopsis:String, birthdayYear:String, segment: Object, chapterTitle:String, displayTitle:String, chapterLabel:String, sourceTitle:String, mode: String, anchor: String, query: String, busy: Boolean, idolDirectory:{type:Array,default:()=>[]} })
const emit = defineEmits(['play', 'retry', 'before-layout', 'after-layout'])
const label = computed(() => presentIdolEpisodeLabel({ sourceName: props.segment.label, format:'reader' }))
const sectionContext = computed(() => props.headingContext?.event || props.headingContext?.personal ? '' : props.headingContext?.label)
const birthdayCall = computed(() => props.birthdayYear && rows.value.length > 0 &&
  rows.value.every(item => item.row.presentation === 'call'))
const headingText = computed(() => birthdayCall.value ? props.birthdayYear + ' · 电话通信' : props.birthdayYear || label.value || sectionContext.value || props.sourceTitle)
const showInlineContext = computed(() => !props.birthdayYear && Boolean(label.value && sectionContext.value))
const document = computed(() => props.segment.status === 'ready' ? props.segment.document : null)
const { localization, presentedRows: rows, translationPending } = useReadingPresentation(document, computed(() => props.mode))
const translationNotice = computed(() => localization.loading.value ? '正在读取本段译文…' :
  presentedRows.value.some(item => item.row.kind !== 'stamp' && item.view.translation.fallbackUsed) ? '本段部分台词暂无可用译文，保留原文。' : '')
const entityTrouble = computed(() => localization.entityDiagnostics.value.some(item => item.code === 'entity_translation_invalid'))
const normalize = value => String(value || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase()
// Keep the original row and anchor. A later scene with the same name is still a real heading.
const presentedRows = computed(() => {
  const headings = new Set([props.displayTitle, props.chapterTitle, props.chapterLabel, props.segment.label, label.value, props.segment.entry?.title].filter(Boolean).map(normalize))
  return rows.value.map(item => {
    if (item.row.kind === 'synopsis' && props.priorSynopsis && item.row.source_text === props.priorSynopsis &&
        item.row.anchor.row_id !== props.anchor) return { ...item, mergedTitle:true }
    if (props.headingContext?.call || birthdayCall.value) return { ...item, phoneHeading:true }
    return item.frontMatter && item.row.kind === 'title' && [item.row.source_text, item.view.primary.text, item.view.secondary?.text].some(text => headings.has(normalize(text)))
      ? { ...item, mergedTitle:true } : item
  })
})
function matches(query) {
  const text = normalize(query)
  return text && document.value ? presentedRows.value.filter(item => !item.mergedTitle &&
    [item.view.primary.text, item.view.secondary?.text, item.view.speaker.display].some(value => normalize(value).includes(text)))
    .map(item => ({ documentId: props.segment.documentId, rowId: item.row.anchor.row_id, revision: props.segment.entry.sha256 })) : []
}
const presentationLoading = computed(() => localization.loading.value)
onBeforeUpdate(() => emit('before-layout', props.segment.documentId))
onUpdated(() => emit('after-layout', props.segment.documentId))
defineExpose({ matches, presentationLoading })
</script>
<style scoped>
.chapter-reading-segment { outline:none; margin:0; overflow-anchor:auto; }
header { display:flex; align-items:center; gap:12px; min-height:48px; padding-bottom:6px; border-bottom:1px solid var(--reader-border); }
h2 { margin:0; overflow-wrap:anywhere; text-wrap:balance; font-size:var(--gs-text-ui); color:var(--reader-text-main); }
.segment-context { display:inline-block; margin-inline-start: var(--gs-space-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); color: var(--reader-text-sub); }
button { display:inline-flex; align-items:center; gap:6px; flex:none; margin-left:auto; min-height:36px; padding:0 12px; border:1px solid var(--reader-border); border-radius:var(--gs-radius-control); background:var(--reader-bg-card); color:var(--reader-text-main); font:inherit; font-size:var(--gs-text-ui); font-weight:var(--gs-weight-medium); cursor:pointer; white-space:nowrap; }
@media (hover: hover) { button:not(:disabled):hover { background:var(--gs-hover); border-color:var(--gs-rule); } }
button:disabled { opacity:.5; cursor:wait; }
.segment-placeholder { min-height:240px; padding:20px; background:var(--reader-bg-card); color:var(--reader-text-sub); }
.segment-notice { color:var(--reader-text-sub); font-size:14px; }
</style>
