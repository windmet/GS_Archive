<template>
  <!-- Personal stories use the story-family programme layout: an idol head, then one row per
       chapter that opens to its art, synopsis, watch actions, episodes and the follow-up call. -->
  <article v-if="story" class="idol-story story-page" data-archive-scroll-container :style="{ '--idol-accent': story.color }">
    <header class="story-head idol-story-head">
      <ArchiveIdolAvatar :idol-code="story.idol_code" ring="identity" :size="72" :ring-width="3" :accent-color="story.color" decorative />
      <div class="idol-story-copy">
        <h2>{{ idolName(story.idol_code, story.idol_name) }}</h2>
        <ul class="story-footprint" aria-label="收录">
          <li><b>{{ story.sectionCount }}</b>话</li>
          <li><b>{{ story.episodeCount }}</b>段剧情</li>
          <li v-if="story.communicationCount"><b>{{ story.communicationCount }}</b>通后续电话</li>
          <li>{{ story.unitName || '315 Production' }}</li>
        </ul>
      </div>
      <ArchiveIdolSwitcher :idols="idols" :selected-idol="story.idol_code" @select="emit('select-idol', $event)" />
    </header>

    <section class="story-section chapter-section" aria-label="个人剧情">
      <IdolStoryTabs v-if="story.birthdayArchive?.entryCount" active="personal" personal
        @select="emit('open-birthday', { target: $event })" />

      <!-- Each label already carries its ordinal (第1話), so rows have no 01/02 column. -->
      <ol class="chapter-list unnumbered">
        <li
          v-for="section in story.sections"
          :key="section.id"
          :ref="element => setSectionElement(element, section.id)"
          class="chapter-row"
          :class="{ expanded: isExpanded(section), unavailable: !section.playableEpisodeCount, focused: Number(section.id) === Number(focusedSectionId) }"
          :data-section-id="section.id"
        >
          <button type="button" class="chapter-toggle" :aria-expanded="isExpanded(section)" @click="toggleSection(section)">
            <span class="chapter-identity">
              <small>{{ chapterLabel(section.name) }} · {{ releaseDate(section.open_at) }}<template v-if="sectionBirthdayAligned(section)"> · <em>生日当天公开</em></template></small>
              <strong :class="{ 'is-title-pending': sectionTitlePending(section) }">{{ presentProducerAddressingText(sectionTitle(section)) }}</strong>
            </span>
            <span class="chapter-stats">{{ section.episodes.length }} 段 · {{ section.voiceCount }} 段语音</span>
            <ChevronUp v-if="isExpanded(section)" :size="18" aria-hidden="true" />
            <ChevronDown v-else :size="18" aria-hidden="true" />
          </button>

          <div v-if="isExpanded(section)" class="chapter-panel">
            <div class="chapter-lead">
            <img class="chapter-art" :src="backgroundUrl(section.background_resource_id)" alt="" loading="lazy" decoding="async" />
            <div class="chapter-lead-copy">
            <StorySynopsisQuote v-if="section.synopsis?.text" class="chapter-synopsis-text archive-note" :entries="sectionEntries(section)" :load-document="loadReadingDocument" :fallback="section.synopsis" />
            <button v-if="sectionBirthdayAligned(section) && story.birthdayArchive?.entryCount" type="button"
              class="story-more birthday-link" :data-archive-focus-id="'birthday:' + section.id"
              @click="emit('open-birthday', { target: 'idol', openAt: section.open_at })">
              <Cake :size="16" aria-hidden="true" />
              {{ section.sharedBirthdayEntries?.length ? '当年生日档案 · 开场短篇与电话' : '当年生日档案 · 祝福与组合群聊' }}
              <ChevronRight :size="16" aria-hidden="true" />
            </button>

            <div class="chapter-actions" aria-label="本话观看方式">
              <button type="button" class="story-action primary" :disabled="!firstReading(section)" @click="readSection(section)"><BookOpen :size="16" />阅读本话</button>
              <button type="button" class="story-action" :disabled="!section.episodes[0]?.exists || !section.episodes[0]?.file" @click="emit('play-section', section)"><Play :size="15" fill="currentColor" />连播演出</button>
              <a
                v-for="resource in externalResourcesForSection(section.id)"
                :key="resource.external_id"
                class="story-action"
                :href="resource.platform.canonical_url"
                target="_blank"
                rel="noopener noreferrer external"
                :title="`在 Bilibili 观看 ${resource.uploader.name} 投稿的社区中文资源`"
              >
                <ExternalLink :size="15" />社区中文 · {{ resource.uploader.name }}
              </a>
            </div>
            </div>
            </div>

            <div v-for="group in episodeGroups(section)" :key="group.title" class="episode-group">
              <h4 v-if="section.sharedBirthdayEntries?.length">{{ group.title }}</h4>
              <ol class="episode-list">
                <li v-for="episode in group.episodes" :key="episode.id" class="episode-entry" :class="{ focused: Number(episode.id) === Number(focusedEpisodeId) }">
                  <button
                    v-if="readingEntry(episode)"
                    type="button"
                    class="episode-reading-main"
                    :data-episode-id="episode.id"
                    :aria-label="`阅读 ${presentIdolEpisodeLabel({ sourceName: episode.name })}`"
                    @click="emit('read-episode', { section, episode })"
                  >
                    <span class="episode-copy"><strong>{{ presentIdolEpisodeLabel({ sourceName: episode.name }) }}</strong><small>{{ episode.dialogueCount }} 段对白 · {{ episode.voiceCount }} 段语音</small></span>
                  </button>
                  <div v-else class="episode-reading-main" :data-episode-id="episode.id">
                    <span class="episode-copy"><strong>{{ presentIdolEpisodeLabel({ sourceName: episode.name }) }}</strong><small>{{ episode.exists ? '暂无文字版，可观看演出' : '暂未收录' }}</small></span>
                  </div>
                  <button type="button" class="story-icon-action" :disabled="!episode.exists" :aria-label="`播放 ${presentIdolEpisodeLabel({ sourceName: episode.name })}`" :title="`播放 ${presentIdolEpisodeLabel({ sourceName: episode.name })}`" @click="emit('play-episode', { section, episode })">
                    <Play v-if="episode.exists" :size="17" fill="currentColor" /><FileWarning v-else :size="17" />
                  </button>
                </li>
              </ol>
            </div>

            <button v-if="section.communications.length" type="button" class="story-row follow-up-call archive-ticket" @click="emit('open-communication', section.communications[0])">
              <span class="follow-up-icon"><PhoneCall :size="18" /></span>
              <span class="story-row-copy">
                <strong>后续电话 · <span :lang="communicationTitle(section.communications[0].title).lang" :class="{ 'is-title-pending': communicationTitle(section.communications[0].title).pending }">{{ communicationTitle(section.communications[0].title).text }}</span></strong>
                <small>原作读完 {{ finalEpisodeName(section) }} 后开放</small>
              </span>
              <ChevronRight :size="18" aria-hidden="true" />
            </button>
          </div>
        </li>
      </ol>
    </section>

  </article>
</template>

<script setup>
import { nextTick, onMounted, ref, watch } from 'vue'
import { BookOpen, Cake, ChevronDown, ChevronRight, ChevronUp, ExternalLink, FileWarning, PhoneCall, Play } from '@lucide/vue'
import { readyEpisodeReading } from '../../data/IdolStoryReading.js'
import { formatArchiveDate } from '../../data/idolCommunicationSelectors.js'
import { presentIdolEpisodeLabel } from '../../presentation/idolEpisodeLabel.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { communicationTitle } from './useArchiveNamedText.js'
import IdolStoryTabs from './IdolStoryTabs.vue'
import ArchiveIdolSwitcher from './ArchiveIdolSwitcher.vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import StorySynopsisQuote from './StorySynopsisQuote.vue'
import { useReaderTitles } from './useReaderTitles.js'
import '../../styles/archive-story.css'

const props = defineProps({
  story: { type: Object, default: null },
  idols: { type: Array, default: () => [] },
  readingEntries: { type: Array, default: () => [] },
  externalResources: { type: Array, default: () => [] },
  focusedSectionId: { type: [String, Number], default: '' },
  focusedEpisodeId: { type: [String, Number], default: '' },
  // The reader's-language name (App's idolDisplayName); falls back to the source name.
  idolName: { type: Function, default: (_code, sourceName) => sourceName },
  loadReadingDocument: { type: Function, default: null },
})
const emit = defineEmits(['read-episode', 'select-idol', 'play-section', 'play-episode', 'open-communication', 'open-birthday'])
const focusedSectionElement = ref(null)
const readingEntry = episode => readyEpisodeReading(props.readingEntries, episode)

// One chapter is open at a time: the focused one (arriving from a call or the player), else the first.
const expandedSectionId = ref('')
const openSectionId = () => String(props.focusedSectionId || props.story?.sections?.[0]?.id || '')
const isExpanded = section => String(section.id) === expandedSectionId.value
function toggleSection(section) { expandedSectionId.value = isExpanded(section) ? '' : String(section.id) }
watch(() => [props.story?.idol_code, props.focusedSectionId], () => { expandedSectionId.value = openSectionId() }, { immediate: true })

// Preserve the official order and the single playback queue across the two headings.
function episodeGroups(section) {
  const files = new Set(section.sharedBirthdayEntries?.map(entry => entry.compiledFile))
  const start = section.episodes.findIndex(episode => !files.has(episode.compiled_file))
  if (start <= 0) return [{ title: '正篇', episodes: section.episodes }]
  return [
    { title: '生日短篇', episodes: section.episodes.slice(0, start) },
    { title: '正篇', episodes: section.episodes.slice(start) },
  ]
}
const firstReading = section => section.episodes.find(readingEntry)
// A chapter's title is its documents' title; birthday chapters open with small talks that may not be
// translated yet, so the first translated document names the chapter.
const displayTitle = useReaderTitles()
const sectionEntries = section => section.episodes.map(readingEntry).filter(Boolean)
function sectionTitle(section) {
  for (const entry of sectionEntries(section)) {
    const title = displayTitle(entry, section.scenario_title)
    if (title !== section.scenario_title) return title
  }
  return section.scenario_title
}
const sectionTitlePending = section => sectionEntries(section).some(entry => displayTitle.pending(entry))
function readSection(section) {
  const episode = firstReading(section)
  if (episode) emit('read-episode', { section, episode })
}

function setSectionElement(element, sectionId) {
  if (Number(sectionId) === Number(props.focusedSectionId)) focusedSectionElement.value = element
}
function revealFocusedSection() {
  nextTick(() => {
    const section = focusedSectionElement.value
    if (!section) return
    const episode = section.querySelector('.episode-entry.focused')
    if (episode) episode.scrollIntoView({ block: 'center' })
    else section.scrollIntoView({ block: 'start' })
  })
}
onMounted(revealFocusedSection)
watch(() => [props.focusedSectionId, props.focusedEpisodeId], revealFocusedSection)

function backgroundUrl(id) { return id ? `/assets/bg/${id}.png` : '/assets/stories/story_background.png' }
function releaseDate(value) { return formatArchiveDate(value) || '开放日未记录' }
function sectionBirthdayAligned(section) {
  const match = String(props.story?.birthday || '').match(/(\d{1,2})月(\d{1,2})日/)
  if (!match || Number(section?.open_at || 0) < 946684800) return false
  const date = new Date(Number(section.open_at) * 1000)
  const parts = new Intl.DateTimeFormat('en-US', {
    month: 'numeric', day: 'numeric', timeZone: 'Asia/Tokyo',
  }).formatToParts(date)
  const month = Number(parts.find(part => part.type === 'month')?.value || 0)
  const day = Number(parts.find(part => part.type === 'day')?.value || 0)
  return month === Number(match[1]) && day === Number(match[2])
}
function finalEpisodeName(section) {
  const target = section.communications[0]?.release_condition?.param_a
  const sourceName = section.episodes.find(episode => Number(episode.id) === Number(target))?.name
  return sourceName ? presentIdolEpisodeLabel({ sourceName }) : '最终分段'
}
function externalResourcesForSection(sectionId) {
  return props.externalResources
    .filter(entry => Number(entry.sectionId) === Number(sectionId))
    .map(entry => entry.resource)
}
</script>

<style scoped>
.is-title-pending { visibility: hidden; }
/* Rows, actions and footprint come from archive-story.css; only the idol head, the chapter art
   and the follow-up call are particular to this page. Inside an open chapter the synopsis rule is the only vertical line. */
.idol-story-head { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--gs-space-6); }
.story-page .chapter-section { padding-top: 0; }
.idol-story-copy { min-width: 0; }
.idol-story-copy h2 { overflow-wrap: anywhere; }
.chapter-identity small em { color: var(--idol-accent, var(--gs-mint-ink)); font-style: normal; font-weight: var(--gs-weight-semibold); }
/* Text and actions first; the chapter's background is a picture beside them, not a banner. */
.chapter-lead { display: grid; grid-template-columns: minmax(0, 1fr) 260px; align-items: start; gap: var(--gs-space-6); margin: var(--gs-space-1) 0 var(--gs-space-2); }
.chapter-lead-copy { grid-column: 1; grid-row: 1; min-width: 0; }
.chapter-art { grid-column: 2; grid-row: 1; display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: var(--gs-radius-media); background: var(--gs-rule); }
/* The synopsis is a quotation on the paper: a 2px rule in the idol's colour, no tinted box. */
.chapter-synopsis-text { max-width: 46em; margin: 0 0 var(--gs-space-4); color: var(--gs-ink-2); font-size: var(--gs-text-body); line-height: 1.85; white-space: pre-line; }
.story-page .birthday-link { margin-bottom: var(--gs-space-3); min-height: var(--gs-control-touch); white-space: normal; text-align: left; }
.episode-group h4 { margin: var(--gs-space-5) 0 var(--gs-space-2); font-size: var(--gs-text-ui); color: var(--gs-ink-2); }
.episode-entry.focused { background: var(--gs-current-bg-inset); }
.episode-entry.focused .episode-copy strong { color: var(--gs-mint-ink); }
button.episode-reading-main { border: 0; background: none; cursor: pointer; font: inherit; text-align: left; }
@media (hover: hover) { .episode-entry:hover { background: var(--gs-hover); } }
.story-page .follow-up-call.archive-ticket { --thumb: 40px; width: 100%; margin: var(--gs-space-4) 0 0; border: 0; padding-inline: 12px; column-gap: 20px; }
.follow-up-icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--gs-current-bg); box-shadow: var(--gs-current-shadow); color: var(--gs-mint-ink); }
.story-section > .story-row { --thumb: 40px; border-top: 1px solid var(--gs-line); }
@container story-page (max-width: 760px) {
  .idol-story-head { grid-template-columns: auto minmax(0, 1fr); gap: var(--gs-space-4); }
  .idol-switcher { grid-column: 1 / -1; min-width: 0; }
  .chapter-lead { grid-template-columns: minmax(0, 1fr); gap: var(--gs-space-4); }
  .chapter-art { grid-column: 1; grid-row: 1; max-height: 180px; }
  .chapter-lead-copy { grid-row: 2; }
}
</style>
