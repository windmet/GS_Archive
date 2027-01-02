<template>
  <article ref="storyRoot" v-if="story" class="idol-story story-page" data-archive-scroll-container :style="{ '--idol-accent': story.color }">
    <ArchiveBirthdayHero
      subject-kind="idol"
      :code="story.idol_code"
      :name="idolName(story.idol_code, story.idol_name)"
      :kana="heroKana"
      :color="story.color || heroDirectoryEntry?.color || ''"
      :unit-code="heroUnitCode"
      :unit-name="story.unitName || heroDirectoryEntry?.unitName || ''"
      :birthday-label="story.birthday || ''"
      active-tab="personal"
      :show-personal-tab="Boolean(story.birthdayArchive?.entryCount)"
      :idols="idols"
      :twin-code="heroTwinCode"
      :twin-name="heroTwinName"
      @select-tab="handleTabSelect"
      @select-idol="emit('select-idol', $event)"
      @open-unit="emit('open-unit', $event)"
      @open-idol="emit('open-idol', $event)"
    />

    <section class="story-section chapter-section" aria-label="个人剧情">
      <!-- For 2+ chapters, replace heavy accordion chrome with a compact horizontal pill switcher. -->
      <div v-if="story.sections.length >= 2" class="chapter-pills" role="tablist" aria-label="选择话数">
        <button
          v-for="section in story.sections"
          :key="section.id"
          type="button"
          role="tab"
          class="chapter-pill"
          :aria-selected="String(section.id) === activeSectionId"
          @click="activeSectionId = String(section.id)"
        >
          <span class="chapter-pill-no">{{ chapterLabel(section.name) }}</span>
          <span class="chapter-pill-title" :class="{ 'is-title-pending': sectionTitlePending(section) }">{{ presentProducerAddressingText(sectionTitle(section)) }}</span>
        </button>
      </div>

      <div v-if="activeSection" :key="activeSection.id" class="active-chapter" :data-section-id="activeSection.id">
        <div class="story-section-head chapter-head">
          <div class="chapter-head-main">
            <h3 :class="{ 'is-title-pending': sectionTitlePending(activeSection) }">
              {{ chapterLabel(activeSection.name) }} · {{ presentProducerAddressingText(sectionTitle(activeSection)) }}
            </h3>
            <small class="chapter-date">{{ releaseDate(activeSection.open_at) }}</small>
          </div>
          <button
            v-if="sectionBirthdayAligned(activeSection) && story.birthdayArchive?.entryCount"
            type="button"
            class="story-more birthday-head-link"
            :data-archive-focus-id="'birthday:' + activeSection.id"
            @click="emit('open-birthday', { target: 'idol', openAt: activeSection.open_at })"
          >
            第 {{ activeYearIndex }} 年生日档案 <ChevronRight :size="15" aria-hidden="true" />
          </button>
        </div>

        <div class="chapter-lead">
          <img class="chapter-art" :src="backgroundUrl(activeSection.background_resource_id)" alt="" loading="lazy" decoding="async" />
          <div class="chapter-lead-copy">
            <StorySynopsisQuote
              v-if="activeSection.synopsis?.text"
              class="chapter-synopsis-text archive-note"
              :entries="sectionEntries(activeSection)"
              :load-document="loadReadingDocument"
              :fallback="activeSection.synopsis"
            />

            <div class="chapter-actions" aria-label="本话观看方式">
              <button type="button" class="story-action primary" :disabled="!firstReading(activeSection)" @click="readSection(activeSection)">
                <BookOpen :size="16" aria-hidden="true" />阅读本话
              </button>
              <button type="button" class="story-action" :disabled="!activeSection.episodes[0]?.exists || !activeSection.episodes[0]?.file" @click="emit('play-section', activeSection)">
                <Play :size="15" fill="currentColor" aria-hidden="true" />连播演出
              </button>
              <button
                v-if="firstMainEpisode(activeSection)"
                type="button"
                class="story-action"
                @click="emit('read-episode', { section: activeSection, episode: firstMainEpisode(activeSection) })"
              >
                从正篇读起 <ChevronRight :size="15" aria-hidden="true" />
              </button>
              <a
                v-for="resource in externalResourcesForSection(activeSection.id)"
                :key="resource.external_id"
                class="story-action"
                :href="resource.platform.canonical_url"
                target="_blank"
                rel="noopener noreferrer external"
                :title="`在 Bilibili 观看 ${resource.uploader.name} 投稿的社区中文资源`"
              >
                <ExternalLink :size="15" aria-hidden="true" />社区中文 · {{ resource.uploader.name }}
              </a>
            </div>
          </div>
        </div>

        <div v-for="(group, groupIndex) in episodeGroups(activeSection)" :key="group.title" class="episode-group">
          <div class="episode-group-head">
            <h4 v-if="activeSection.sharedBirthdayEntries?.length">{{ group.title }}</h4>
            <span v-else class="episode-group-label">剧情分段</span>
            <small v-if="groupIndex === 0" class="episode-affordance-hint">点击段名阅读文字 · 右侧播放演出</small>
          </div>
          <ol class="episode-list">
            <li
              v-for="episode in group.episodes"
              :key="episode.id"
              class="episode-entry"
              :class="{ focused: Number(episode.id) === Number(focusedEpisodeId) }"
            >
              <button
                v-if="readingEntry(episode)"
                type="button"
                class="episode-reading-main"
                :data-episode-id="episode.id"
                :aria-label="`阅读 ${presentIdolEpisodeLabel({ sourceName: episode.name })}`"
                @click="emit('read-episode', { section: activeSection, episode })"
              >
                <BookOpen :size="15" class="episode-read-icon" aria-hidden="true" />
                <span class="episode-copy">
                  <strong>{{ presentIdolEpisodeLabel({ sourceName: episode.name }) }}</strong>
                  <small>{{ episode.dialogueCount }} 段对白 · {{ episode.voiceCount }} 段语音</small>
                </span>
              </button>
              <div v-else class="episode-reading-main" :data-episode-id="episode.id">
                <BookOpen :size="15" class="episode-read-icon is-muted" aria-hidden="true" />
                <span class="episode-copy">
                  <strong>{{ presentIdolEpisodeLabel({ sourceName: episode.name }) }}</strong>
                  <small>{{ episode.exists ? '暂无文字版，可观看演出' : '暂未收录' }}</small>
                </span>
              </div>
              <button
                type="button"
                class="story-icon-action"
                :disabled="!episode.exists"
                :aria-label="`播放 ${presentIdolEpisodeLabel({ sourceName: episode.name })}`"
                :title="`播放 ${presentIdolEpisodeLabel({ sourceName: episode.name })}`"
                @click="emit('play-episode', { section: activeSection, episode })"
              >
                <Play v-if="episode.exists" :size="17" fill="currentColor" /><FileWarning v-else :size="17" />
              </button>
            </li>
          </ol>
        </div>

        <button
          v-if="activeSection.communications.length"
          type="button"
          class="follow-up-call-row"
          @click="emit('open-communication', activeSection.communications[0])"
        >
          <span class="follow-up-icon" aria-hidden="true"><PhoneCall :size="18" /></span>
          <span class="follow-up-copy">
            <strong>后续电话 · <span :lang="communicationTitle(activeSection.communications[0].title).lang" :class="{ 'is-title-pending': communicationTitle(activeSection.communications[0].title).pending }">{{ communicationTitle(activeSection.communications[0].title).text }}</span></strong>
            <small>读完 {{ finalEpisodeName(activeSection) }} 后解禁</small>
          </span>
          <ChevronRight :size="18" class="follow-up-chevron" aria-hidden="true" />
        </button>
      </div>
    </section>
  </article>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { BookOpen, ChevronRight, ExternalLink, FileWarning, PhoneCall, Play } from '@lucide/vue'
import { readyEpisodeReading } from '../../data/IdolStoryReading.js'
import { formatArchiveDate } from '../../data/idolCommunicationSelectors.js'
import { presentIdolEpisodeLabel } from '../../presentation/idolEpisodeLabel.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { communicationTitle } from './useArchiveNamedText.js'
import ArchiveBirthdayHero from './ArchiveBirthdayHero.vue'
import StorySynopsisQuote from './StorySynopsisQuote.vue'
import { useReaderTitles } from './useReaderTitles.js'
import '../../styles/archive-story.css'

const props = defineProps({
  story: { type: Object, default: null },
  idols: { type: Array, default: () => [] },
  idolDirectory: { type: Array, default: () => [] },
  readingEntries: { type: Array, default: () => [] },
  externalResources: { type: Array, default: () => [] },
  focusedSectionId: { type: [String, Number], default: '' },
  focusedEpisodeId: { type: [String, Number], default: '' },
  idolName: { type: Function, default: (_code, sourceName) => sourceName },
  loadReadingDocument: { type: Function, default: null },
})
const emit = defineEmits(['read-episode', 'select-idol', 'play-section', 'play-episode', 'open-communication', 'open-birthday', 'open-unit', 'open-idol'])

const storyRoot = ref(null)
const readingEntry = episode => readyEpisodeReading(props.readingEntries, episode)

const heroDirectoryEntry = computed(() => {
  const code = props.story?.idol_code
  return code ? props.idolDirectory.find(row => row.id === code) || null : null
})
const heroKana = computed(() => heroDirectoryEntry.value?.kana || '')
const heroUnitCode = computed(() => props.story?.unitCode || heroDirectoryEntry.value?.unitCode || '')
const heroTwinCode = computed(() => {
  const code = props.story?.idol_code
  if (code === '012yus') return '013kys'
  if (code === '013kys') return '012yus'
  return ''
})
const heroTwinName = computed(() => {
  if (!heroTwinCode.value) return ''
  return props.idolName(heroTwinCode.value) || (heroTwinCode.value === '013kys' ? '苍井享介' : '苍井悠介')
})

function handleTabSelect(target) {
  if (target === 'idol') emit('open-birthday', { target: 'idol' })
}

const activeSectionId = ref('')
watch(() => [props.story?.idol_code, props.focusedSectionId], () => {
  const fallback = props.story?.sections?.[0]?.id
  activeSectionId.value = String(props.focusedSectionId || fallback || '')
}, { immediate: true })

const activeSection = computed(() =>
  props.story?.sections?.find(section => String(section.id) === activeSectionId.value)
  || props.story?.sections?.[0]
  || null,
)

const activeYearIndex = computed(() => {
  const idx = (props.story?.sections || []).findIndex(section => String(section.id) === String(activeSection.value?.id))
  return idx >= 0 ? idx + 1 : 1
})

function episodeGroups(section) {
  const files = new Set(section.sharedBirthdayEntries?.map(entry => entry.compiledFile))
  const start = section.episodes.findIndex(episode => !files.has(episode.compiled_file))
  if (start <= 0) return [{ title: '正篇', episodes: section.episodes }]
  return [
    { title: '开场短篇', episodes: section.episodes.slice(0, start) },
    { title: '正篇', episodes: section.episodes.slice(start) },
  ]
}

function firstMainEpisode(section) {
  if (!section?.sharedBirthdayEntries?.length) return null
  const groups = episodeGroups(section)
  const main = groups[1]?.episodes?.[0]
  return main && readingEntry(main) ? main : null
}

const firstReading = section => section.episodes.find(readingEntry)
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

function revealFocusedEpisode() {
  if (!props.focusedEpisodeId) return
  nextTick(() => {
    const el = storyRoot.value?.querySelector('.episode-entry.focused')
    el?.scrollIntoView({ block: 'center' })
  })
}
onMounted(revealFocusedEpisode)
watch(() => [props.focusedSectionId, props.focusedEpisodeId], revealFocusedEpisode)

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
.story-page .chapter-section { padding-top: 0; }

/* Horizontal pill switcher for 2+ chapters (replaces heavy accordion). */
.chapter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: var(--gs-space-2);
  margin-bottom: var(--gs-space-5);
}

.chapter-pill {
  display: inline-flex;
  align-items: baseline;
  gap: var(--gs-space-2);
  min-width: 0;
  max-width: 100%;
  min-height: var(--gs-control-normal);
  padding: 0 var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
}

.chapter-pill-no {
  flex: none;
  font-weight: var(--gs-weight-semibold);
}

.chapter-pill-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chapter-pill[aria-selected='true'] {
  border-color: transparent;
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
  font-weight: var(--gs-weight-semibold);
}

@media (hover: hover) {
  .chapter-pill:not([aria-selected='true']):hover {
    background: var(--gs-hover);
    color: var(--gs-ink);
  }
}

.chapter-head {
  align-items: baseline;
  flex-wrap: wrap;
  gap: var(--gs-space-2) var(--gs-space-4);
}

.chapter-head-main {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--gs-space-2) var(--gs-space-3);
  min-width: 0;
}

.chapter-date {
  color: var(--gs-ink-3);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.birthday-head-link {
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
}

.chapter-lead {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  align-items: start;
  gap: var(--gs-space-6);
  margin: var(--gs-space-3) 0 var(--gs-space-4);
}

.chapter-lead-copy {
  grid-column: 1;
  grid-row: 1;
  min-width: 0;
}

.chapter-art {
  grid-column: 2;
  grid-row: 1;
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: var(--gs-radius-media);
  background: var(--gs-rule);
}

.chapter-synopsis-text {
  max-width: 46em;
  margin: 0 0 var(--gs-space-4);
  color: var(--gs-ink-2);
  font-size: var(--gs-text-body);
  line-height: 1.85;
  white-space: pre-line;
}

.episode-group + .episode-group {
  margin-top: var(--gs-space-4);
}

.episode-group-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--gs-space-3);
  margin: var(--gs-space-4) 0 var(--gs-space-2);
}

.episode-group-head h4,
.episode-group-label {
  margin: 0;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  color: var(--gs-ink-2);
}

.episode-affordance-hint {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}

.episode-reading-main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--gs-space-3);
  min-width: 0;
  min-height: var(--gs-control-touch);
  padding: var(--gs-space-3) var(--gs-space-2);
  margin-left: calc(-1 * var(--gs-space-2));
  border: 0;
  border-radius: var(--gs-radius-control);
  background: none;
  color: inherit;
  cursor: pointer;
  font: inherit;
  text-align: left;
}

.episode-read-icon {
  flex: none;
  color: var(--gs-ink-3);
}

.episode-read-icon.is-muted {
  opacity: 0.45;
}

.episode-entry.focused {
  background: var(--gs-current-bg-inset);
}

.episode-entry.focused .episode-copy strong {
  color: var(--gs-mint-ink);
}

@media (hover: hover) {
  .episode-entry:hover {
    background: var(--gs-hover);
  }
}

/* Flat hairline follow-up call row (replaces .archive-ticket notched card). */
.follow-up-call-row {
  display: flex;
  align-items: center;
  gap: var(--gs-space-3);
  width: calc(100% + 2 * var(--gs-space-2));
  min-height: 56px;
  margin: var(--gs-space-5) calc(-1 * var(--gs-space-2)) 0;
  padding: var(--gs-space-3) var(--gs-space-2);
  border: 0;
  border-top: 1px solid var(--gs-line);
  border-bottom: 1px solid var(--gs-line);
  border-radius: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease);
}

.follow-up-icon {
  display: grid;
  flex: 0 0 22px;
  place-items: center;
  width: 22px;
  color: var(--gs-ink-3);
}

.follow-up-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.follow-up-copy strong {
  font-size: var(--gs-text-body);
  font-weight: var(--gs-weight-semibold);
  overflow-wrap: anywhere;
}

.follow-up-copy small {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}

.follow-up-chevron {
  flex: none;
  color: var(--gs-ink-3);
}

@media (hover: hover) {
  .follow-up-call-row:hover {
    background: var(--gs-hover);
  }
}

@container story-page (max-width: 680px) {
  .chapter-lead {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gs-space-4);
  }

  .chapter-art {
    grid-column: 1;
    grid-row: 1;
    max-height: 180px;
  }

  .chapter-lead-copy {
    grid-row: 2;
  }

  .chapter-synopsis-text.archive-note {
    padding-left: 36px;
  }

  .episode-affordance-hint {
    display: none;
  }

  .chapter-pill {
    flex: 1 1 140px;
    min-height: var(--gs-control-touch);
    padding-inline: var(--gs-space-3);
  }
}
</style>
