<template>
  <div class="reader-story-navigation" :class="{ 'has-both': segments.length > 1 && chapterNavigation?.chapters.length > 1 }">
    <section v-if="segments.length > 1" class="directory-section">
      <h3 v-if="chapterNavigation?.chapters.length > 1" class="directory-heading">本话 EP</h3>
      <nav aria-label="本话阅读目录" class="reader-episode-directory">
        <button v-for="segment in segments" :key="segment.episodeKey || segment.documentId" :aria-label="`${presentIdolEpisodeLabel({ sourceName: segment.label })}${statusLabel(segment.status) ? ` · ${statusLabel(segment.status)}` : ''}`" :title="statusLabel(segment.status) || undefined" :aria-current="(segment.documentId || segment.episodeKey) === documentId ? 'location' : undefined" :disabled="!segment.documentId && !allowUnlinked" @click="emit('select', segment)">
          <span>{{ presentIdolEpisodeLabel({ sourceName: segment.label, format:'reader' }) }}</span><i v-if="segment.status !== 'ready'" :class="`status-${segment.status}`" aria-hidden="true"></i>
        </button>
      </nav>
    </section>
    <details v-if="chapterNavigation?.chapters.length > 1" :open="expandChapters || Boolean(segments.length)" class="reader-chapter-picker" :class="{'expanded-chapters': expandChapters || Boolean(segments.length)}">
      <summary>切换话目</summary>
      <nav aria-label="其他话目" class="reader-chapter-list">
        <button v-for="chapter in chapterNavigation.chapters" :key="chapter.id" :data-chapter-id="chapter.id" :aria-current="chapter.id === chapterNavigation.chapterId ? 'page' : undefined" :disabled="!chapter.documentId || !chapter.storyFile" @click="emit('chapter', chapter.id)">{{ chapter.label ? chapterLabel(chapter.label) + ' · ' : '' }}{{ presentProducerAddressingText(displayTitle({document_id:chapter.documentId,sha256:chapter.revision},chapter.title)) }}{{ chapter.documentId ? '' : '（暂无阅读正文）' }}</button>
      </nav>
    </details>
  </div>
</template>
<script setup>
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { presentIdolEpisodeLabel } from '../../presentation/idolEpisodeLabel.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { useReaderTitles } from './useReaderTitles.js'
const displayTitle = useReaderTitles()
defineProps({ segments:{type:Array,default:()=>[]}, documentId:String, chapterNavigation:{type:Object,default:null}, allowUnlinked:Boolean, expandChapters:Boolean })
const emit = defineEmits(['select','chapter'])
function statusLabel(status) { return ({idle:'待载入',loading:'载入中',error:'载入失败',unsupported:'暂不支持',empty:'无正文','not-generated':'未生成'})[status] || '' }
</script>
<style scoped>
.reader-story-navigation { margin:12px 0; display:grid; gap:var(--gs-space-5); }
.directory-heading { margin:0; color:var(--reader-text-sub); font-size:var(--gs-text-caption); font-weight:var(--gs-weight-semibold); }
.reader-chapter-picker { margin-top:20px; color:var(--reader-text-sub); font-size:14px; }
.expanded-chapters { margin-top:0; }
.expanded-chapters > summary { display:none; }
.has-both .expanded-chapters { padding-top:var(--gs-space-4); border-top:1px solid var(--reader-border); }
.has-both .expanded-chapters > summary { display:block; list-style:none; cursor:default; padding:0; min-height:auto; font-size:var(--gs-text-caption); font-weight:var(--gs-weight-semibold); color:var(--reader-text-sub); pointer-events:none; }
.has-both .expanded-chapters > summary::-webkit-details-marker { display:none; }
summary { cursor:pointer; padding:12px 0; min-height:20px; }
.reader-chapter-list { display:grid; gap:6px; margin-top:8px; }
.reader-chapter-list button { text-align:left; padding:10px 12px; overflow-wrap:anywhere; }
.reader-episode-directory { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,76px),1fr)); gap:8px; margin-top:var(--gs-space-3); }
.reader-story-navigation:not(.has-both) .reader-episode-directory { margin-top:16px; }
button { min-width:0; overflow-wrap:anywhere; position:relative; min-height:44px; padding:8px 4px; border:1px solid var(--reader-border); border-radius:var(--gs-radius-control); background:var(--reader-bg-page); color:var(--reader-text-main); font:inherit; font-size:14px; font-variant-numeric:tabular-nums; cursor:pointer; }
button[aria-current] { border-color:var(--gs-selected-line); background:var(--gs-selected-bg); color:var(--gs-selected-ink); font-weight:var(--gs-weight-semibold); }
button:disabled { opacity:.5; cursor:default; }
button:focus-visible,select:focus-visible { outline:2px solid var(--reader-accent-text); outline-offset:3px; }
i { position:absolute; width:5px; height:5px; top:5px; right:5px; border-radius:50%; background:var(--reader-text-sub); }
.status-error { background:#ba6659; }

@media(max-width:760px) { .reader-episode-directory { grid-template-columns:repeat(auto-fit,minmax(min(100%,60px),1fr)); gap:6px; } button { font-size:13px; } }
</style>
