<template>
  <section class="work-page story-page" data-archive-scroll-container :style="{ '--gs-idol': idol?.color || 'var(--gs-mint)' }">
    <header class="work-header story-head">
      <div class="idol-heading">
        <ArchiveIdolAvatar v-if="idol?.idol_code" :idol-code="idol.idol_code" :accent-color="idol.color" :size="56" :ring-width="3" :alt="name(idol)" />
        <div>
          <h2>{{ idol ? name(idol) : '工作剧情' }}</h2>
          <ul v-if="idol" class="story-footprint" aria-label="收录">
            <li>{{ archiveNamedText('work', idol.work_type_name, 'type') }}</li>
            <li><b>{{ idol.short_stories.length }}</b>段短剧情</li>
            <li><b>{{ idol.scene_lines.length }}</b>句场景台词</li>
            <li><b>{{ totalVoices }}</b>段语音</li>
          </ul>
        </div>
      </div>
      <ArchiveIdolSwitcher :idols="idols" :selected-idol="idol?.idol_code" @select="emit('select-idol', $event)" />
    </header>

    <div v-if="idol" class="work-body story-section">
      <nav class="story-chips" aria-label="工作内容">
        <button :aria-pressed="activeMode === 'stories'" @click="emit('update:mode', 'stories')">工作短剧情 <small>{{ idol.short_stories.length }}</small></button>
        <button :aria-pressed="activeMode === 'lines'" @click="emit('update:mode', 'lines')">场景台词 <small>{{ idol.scene_lines.length }}</small></button>
      </nav>

      <ul v-if="activeMode === 'stories'" class="story-rows work-rows">
        <!-- The row reads the story when a text version exists; the icon plays it. -->
        <li v-for="story in idol.short_stories" :key="story.id" class="story-row work-row">
          <component :is="readingByFile.has(story.compiled_file) ? 'button' : 'div'" class="work-row-main"
            v-bind="readingByFile.has(story.compiled_file) ? { type: 'button', 'aria-label': `阅读 ${workTitle(story)}`, onClick: () => emit('read', story.compiled_file) } : {}">
          <span class="story-row-thumb"><img :src="backgroundUrl(story.background_resource_id)" :alt="locationLabel(story)" loading="lazy" decoding="async" /></span>
          <span class="story-row-copy">
            <strong>{{ workTitle(story) }}</strong>
            <StoryLineText v-slot="line" :entry="readingByFile.get(story.compiled_file)" :load-document="loadReadingDocument" :source="story.dialogue_preview">
              <p class="gs-flow" :lang="line.locale" :class="{ 'is-pending': line.pending }">{{ reflowReadingText(line.text, line.locale) }}</p>
            </StoryLineText>
            <small>{{ [locationLabel(story), `${story.dialogue_count} 段对白`, `${story.voice_count} 段语音`].filter(Boolean).join(' · ') }}</small>
          </span>
          </component>
          <span class="work-actions">
            <button class="story-icon-action" :disabled="!story.compiled_exists" :aria-label="`播放 ${workTitle(story)}`" title="播放工作短剧情" @click="emit('play', story.compiled_file)"><Play :size="17" fill="currentColor" /></button>
          </span>
        </li>
      </ul>

      <ul v-else class="story-rows work-rows">
        <li v-for="line in idol.scene_lines" :key="line.id" class="story-row work-row">
          <component :is="readingByFile.has(line.compiled_file) ? 'button' : 'div'" class="work-row-main"
            v-bind="readingByFile.has(line.compiled_file) ? { type: 'button', 'aria-label': `阅读 ${locationLabel(line) || '场景台词'}`, onClick: () => emit('read', line.compiled_file) } : {}">
          <span class="story-row-thumb"><img :src="backgroundUrl(line.background_resource_id)" :alt="locationLabel(line)" loading="lazy" decoding="async" /></span>
          <span class="story-row-copy">
            <StoryLineText v-slot="preview" :entry="readingByFile.get(line.compiled_file)" :load-document="loadReadingDocument" :source="line.dialogue_preview">
              <strong class="gs-flow" :lang="preview.locale" :class="{ 'is-pending': preview.pending }">{{ reflowReadingText(preview.text, preview.locale) }}</strong>
            </StoryLineText>
            <small v-if="locationLabel(line)">{{ locationLabel(line) }}</small>
          </span>
          </component>
          <span class="work-actions">
            <button class="story-icon-action" :disabled="!line.compiled_exists" aria-label="播放场景台词" title="播放场景台词" @click="emit('play', line.compiled_file)"><Play :size="17" fill="currentColor" /></button>
          </span>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import StoryLineText from './StoryLineText.vue'
import { computed } from 'vue'
import { reflowReadingText } from '../../../shared/reading/ReadingTypography.js'
import { archiveNamedText, loadArchiveNames } from './useArchiveNamedText.js'
import ArchiveIdolSwitcher from './ArchiveIdolSwitcher.vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { Play } from '@lucide/vue'
import '../../styles/archive-story.css'

const props = defineProps({ idol: { type: Object, default: null }, idols: { type: Array, default: () => [] },
  readingEntries: { type: Array, default: () => [] }, initialFile: { type: String, default: '' },
  mode: { type: String, default: 'stories' },
  idolName: { type: Function, default: () => '' }, loadReadingDocument: { type: Function, default: null } })
const emit = defineEmits(['read', 'select-idol', 'play', 'update:mode'])
const readingByFile = computed(() => new Map(props.readingEntries.filter(entry => entry.status === 'ready').map(entry => [entry.source_file, entry])))
const activeMode = computed(() => (props.mode === 'lines' || props.idol?.scene_lines.some(line => line.compiled_file === props.initialFile))
  ? 'lines' : 'stories')
const totalVoices = computed(() => [...(props.idol?.short_stories || []), ...(props.idol?.scene_lines || [])].reduce((sum, item) => sum + (item.voice_count || 0), 0))

function name(entry) { return props.idolName(entry.idol_code) || entry.display_name }
// Work labels (type and short-story titles) come from the profile overlay.
void loadArchiveNames('profiles').catch(() => {})
function workTitle(story) { return presentProducerAddressingText(archiveNamedText('work', story.title, 'title')) }
function backgroundUrl(id) { return id ? `/assets/bg/${id}.png` : '' }
// An unnamed location simply goes unmentioned.
// Locations are background names, already translated with the photo/background overlay.
void loadArchiveNames('photos').catch(() => {})
function locationLabel(entry) { return entry.background_name ? archiveNamedText('background', entry.background_name) : '' }
</script>

<style scoped>
/* A preview line waiting for its translation keeps its place but stays hidden. */
.is-pending { visibility: hidden; }
.work-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--gs-space-5); }
.idol-heading { display: flex; align-items: center; gap: var(--gs-space-5); min-width: 0; }
.idol-heading h2 { font-size: var(--gs-text-section); }
.work-body { padding-top: 0; }
.story-rows.work-rows { grid-template-columns: repeat(auto-fill, minmax(440px, 1fr)); }
.story-row.work-row { --thumb: 96px; display: flex; align-items: center; gap: var(--gs-space-3); cursor: default; }
.work-row-main { display: grid; flex: 1; grid-template-columns: var(--thumb) minmax(0, 1fr); align-items: center; gap: var(--gs-space-4); min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; }
button.work-row-main { cursor: pointer; }
@media (hover: hover) {
  .story-row.work-row:hover { background: var(--gs-hover); }
  .work-row-main:hover .story-row-thumb img { transform: scale(1.02); }
}
@container story-page (max-width: 760px) {
  .idol-switcher { width: 100%; }
}
.story-row.work-row .story-row-thumb { aspect-ratio: 4 / 3; }
.work-row .story-row-copy .gs-flow { display: block; overflow: visible; -webkit-line-clamp: unset; }
.work-actions { display: flex; align-items: center; gap: var(--gs-space-2); }

@container story-page (max-width: 560px) {
  .story-rows.work-rows { grid-template-columns: 1fr; }
  .story-row.work-row { --thumb: 64px; }
  .work-row-main { align-items: start; }
}
</style>
