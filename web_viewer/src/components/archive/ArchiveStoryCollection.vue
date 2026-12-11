<template>
  <article v-if="collection" class="story-collection story-page" data-archive-scroll-container>
    <header class="collection-hero story-head">
      <div v-if="collection.visualUrl" class="collection-visual" :class="[`domain-${collection.domain}`, { 'is-group-visual': heroVisual !== collection.visualUrl }]">
        <img :src="heroVisual" :alt="collection.title" @error="heroVisualFailed = true" />
      </div>
      <ArchiveIdolAvatar v-else-if="collection.subject?.kind === 'idol'" class="collection-avatar" :idol-code="collection.subject.code" :size="72" decorative />
      <div class="collection-copy">
        <div class="collection-title-row">
          <h2 :class="{ 'birthday-title': collection.domain === 'birthday' }">{{ collectionTitle }}</h2>
          <button
            v-if="collection.domain === 'unit_story' && unitCode"
            type="button"
            class="story-more collection-unit-link"
            :data-archive-focus-id="`collection-unit:${unitCode}`"
            @click="emit('open-unit', { unit_code: unitCode })"
          >
            组合资料 <ChevronRight :size="15" aria-hidden="true" />
          </button>
        </div>
        <ul v-if="collection.domain === 'birthday'" class="story-footprint" aria-label="收录">
          <li><b>{{ collection.independentChapterCount }}</b>篇生日剧情</li>
          <li v-if="collection.sharedChapterCount">另有<b class="inline-count">{{ collection.sharedChapterCount }}</b>篇在个人剧情</li>
          <li v-if="collection.officialBirthdayLabel">生日 {{ collection.officialBirthdayLabel }}</li>
        </ul>
        <ul v-else class="story-footprint" aria-label="收录">
          <li><b>{{ collection.chapterCount }}</b>{{ chapterUnit }}</li>
          <li><b>{{ collection.episodeCount }}</b>段剧情</li>
          <li v-if="collection.playableChapterCount < collection.chapterCount">其中<b class="inline-count">{{ collection.chapterCount - collection.playableChapterCount }}</b>{{ chapterUnit }}暂未收录</li>
          <li v-if="releaseDate">{{ releaseDate }} 开放</li>
        </ul>
        <p v-if="['extra', 'unit_story'].includes(collection.domain) && collection.description" class="story-lede">{{ collection.description }}</p>
        <p v-if="collection.subject?.kind === 'shared'" class="story-note">该篇由山村贤登场引导，内容为制作人生日问候，归入公共篇。</p>
        <p v-else-if="collection.domain === 'birthday' && collection.sharedChapterCount" class="story-note">生日同期开放的个人剧情收在个人剧情页，这里只保留入口。</p>
        <div
          v-if="collection.domain === 'unit_story' && memberReferences.length"
          class="hero-members"
          role="group"
          aria-label="成员"
        >
          <ArchiveIdolReference
            v-for="reference in memberReferences"
            :key="reference.idolCode"
            :reference="reference"
            density="identity"
            @open="emit('open-idol', $event)"
          />
        </div>
        <div v-if="collection.gasha || relatedSong || collection.sourceUrl" class="collection-relations">
          <button v-if="collection.gasha" type="button" class="story-row" @click="emit('open-gasha', collection.gasha)">
            <span class="story-row-thumb"><img v-if="collection.gasha.banner_url" :src="collection.gasha.banner_url" alt="" /></span>
            <span class="story-row-copy">
              <strong>{{ gashaText(collection.gasha.display_name) }}</strong>
              <small>关联卡池 · {{ collection.gasha.derived_pickup_cards?.length || 0 }} 张新卡</small>
            </span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
          <button v-if="relatedSong" type="button" class="story-row" :data-related-song="relatedSong.code" @click="emit('open-song', relatedSong.code)">
            <span class="story-row-thumb is-jacket"><img :src="relatedSong.jacketUrl" alt="" /></span>
            <span class="story-row-copy">
              <strong>{{ relatedSong.title }}</strong>
              <small>关联歌曲 · 剧情前篇结尾进入这首歌的 Live</small>
            </span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
          <a v-if="collection.sourceUrl" class="source-link" :href="collection.sourceUrl" target="_blank" rel="noopener noreferrer external">
            <ExternalLink :size="15" />
            分类核对来源
          </a>
        </div>
      </div>
    </header>

    <section v-if="collection.domain !== 'unit_story' && memberReferences.length" class="story-section" aria-labelledby="collection-members">
      <div class="story-section-head">
        <h3 id="collection-members">成员</h3>
        <button v-if="unitCode" type="button" class="story-more" @click="emit('open-unit', { unit_code: unitCode })">组合资料 <ChevronRight :size="15" /></button>
      </div>
      <ul class="collection-members">
        <li v-for="reference in memberReferences" :key="reference.idolCode">
          <ArchiveIdolReference :reference="reference" @open="emit('open-idol', $event)" />
        </li>
      </ul>
    </section>

    <template v-if="collection.domain === 'birthday'">
      <p v-if="readingStatusNotice" class="story-note birthday-status-note" role="status">{{ readingStatusNotice }}</p>
      <p v-if="readingError" class="story-note birthday-status-note" role="status">{{ readingError }} <button class="story-more" @click="emit('retry-reading')">重试阅读目录</button></p>

      <section v-for="section in birthdaySections" :key="section.id" class="story-section birthday-section">
        <div class="story-section-head">
          <h3>{{ section.title }}</h3>
          <small>{{ section.chapters.length }} 篇</small>
        </div>

        <ul class="story-rows birthday-episode-list">
          <li
            v-for="chapter in section.chapters"
            :key="chapter.id"
            class="story-row birthday-episode-row"
            :class="{ unavailable: !chapter.exists, canonical: chapter.canonicalRelation }"
          >
            <button
              v-if="chapter.canonicalRelation"
              type="button"
              class="birthday-row-main is-canonical"
              @click="emit('open-idol-story', chapter.canonicalRelation)"
            >
              <span class="birthday-row-copy">
                <span class="birthday-row-tag">{{ birthdayChapterHeading(chapter) }}</span>
                <strong>{{ chapterLabel(chapter.canonicalRelation.sectionName) }} · 「{{ presentProducerAddressingText(sourceTitle(null, chapter.canonicalRelation.sectionTitle)) }}」</strong>
                <small class="birthday-row-meta">收录于个人剧情（{{ chapter.canonicalRelation.episodeNames.map(sourceName => presentIdolEpisodeLabel({ sourceName })).join('、') }}）</small>
              </span>
              <span class="birthday-jump-cue" aria-hidden="true">去个人剧情 <ChevronRight :size="16" /></span>
            </button>

            <template v-else>
              <button
                type="button"
                class="birthday-row-main"
                :aria-label="`阅读 ${birthdayChapterHeading(chapter)}`"
                @click="readChapter(chapter)"
              >
                <span class="birthday-row-copy">
                  <strong>{{ birthdayChapterTitle(chapter) }}<span v-if="birthdayMode(chapter)" class="birthday-mode">（{{ birthdayMode(chapter) }}）</span></strong>
                  <p
                    v-if="soleEpisode(chapter)"
                    class="birthday-opening"
                    :lang="birthdayChapterOpening(chapter).locale"
                    :class="{ 'is-pending': birthdayChapterOpening(chapter).pending }"
                  >{{ birthdayChapterOpening(chapter).text }}</p>
                  <small class="birthday-row-meta">{{ birthdayChapterMeta(chapter) }}</small>
                </span>
              </button>
              <span class="birthday-row-actions">
                <button
                  type="button"
                  class="story-icon-action"
                  :disabled="!soleEpisode(chapter)?.exists"
                  :aria-label="`播放 ${birthdayChapterHeading(chapter)}`"
                  title="播放演出"
                  @click="emit('play-episode', { chapter, episode: soleEpisode(chapter) })"
                >
                  <Play :size="17" fill="currentColor" />
                </button>
                <a
                  v-for="resource in externalResourcesForChapter(chapter.id)"
                  :key="resource.external_id"
                  class="story-icon-action"
                  :href="resource.platform.canonical_url"
                  target="_blank"
                  rel="noopener noreferrer external"
                  :aria-label="`在 Bilibili 观看 ${resource.uploader.name} 投稿的社区中文资源`"
                  :title="`社区中文 · ${resource.uploader.name}`"
                >
                  <ExternalLink :size="16" />
                </a>
              </span>
            </template>
          </li>
        </ul>
      </section>
    </template>

    <section v-else class="story-section chapter-section">
      <div class="story-section-head">
        <h3>{{ collection.domainLabel }}</h3>
        <small>{{ collection.chapterCount }} {{ chapterUnit }}</small>
      </div>

      <ol class="chapter-list" :class="{ unnumbered: singleStoryChapters }">
        <li
          v-for="(chapter, chapterIndex) in collection.chapters"
          :key="chapter.id"
          class="chapter-row"
          :class="{ expanded: expandedChapterId === chapter.id, unavailable: !chapter.exists, canonical: chapter.canonicalRelation }"
        >
          <button class="chapter-toggle" :aria-expanded="expandedChapterId === chapter.id" @click="toggleChapter(chapter)">
            <span v-if="!singleStoryChapters" class="chapter-number">{{ String(chapterIndex + 1).padStart(2, '0') }}</span>
            <span class="chapter-identity">
              <!-- Extra stories label a chapter with its own title; the translated title below says it once. -->
              <small v-if="chapter.label !== chapter.title">{{ chapterLabel(chapter.label) }}</small>
              <strong :class="{ 'is-title-pending': chapterTitlePending(chapter) }">{{ chapterTitle(chapter) }}</strong>
            </span>
            <span class="chapter-trailing">
              <span v-if="chapterCast(chapter).idols.length" class="chapter-cast-strip" :title="chapterCastTitle(chapter)" aria-hidden="true">
                <ArchiveIdolAvatar
                  v-for="reference in chapterCast(chapter).idols.slice(0, 6)"
                  :key="reference.idolCode"
                  :idol-code="reference.idolCode"
                  ring="group"
                  :size="22"
                  :gap="0"
                  decorative
                />
                <small v-if="chapterCast(chapter).idols.length > 6">+{{ chapterCast(chapter).idols.length - 6 }}</small>
              </span>
              <span class="chapter-stats">{{ chapterStats(chapter) }}</span>
            </span>
            <ChevronUp v-if="expandedChapterId === chapter.id" :size="18" aria-hidden="true" />
            <ChevronDown v-else :size="18" aria-hidden="true" />
          </button>

          <div v-if="expandedChapterId === chapter.id" class="chapter-panel">
            <div v-if="chapter.canonicalRelation" class="canonical-note">
              <p><strong>{{ chapterLabel(chapter.canonicalRelation.sectionName) }}「{{ presentProducerAddressingText(sourceTitle(null, chapter.canonicalRelation.sectionTitle)) }}」</strong>本篇就是 {{ chapter.canonicalRelation.episodeNames.map(sourceName => presentIdolEpisodeLabel({ sourceName })).join('、') }}，完整章节与连续播放在个人故事页。</p>
              <button class="story-action" @click="emit('open-idol-story', chapter.canonicalRelation)"><BookOpen :size="16" />去个人剧情阅读</button>
            </div>
            <CollectionStorySynopsis class="chapter-synopsis" :key="chapter.id" :entry="chapter.episodes.map(readingEntry).find(Boolean)" :load-document="loadReadingDocument" :fallback="chapter.synopsis" :title="chapter.synopsis?.title || chapter.title" />
            <p v-if="!chapter.exists && !chapter.synopsis" class="story-note">这一{{ chapterUnit }}暂未收录。</p>

            <div v-if="chapterCast(chapter).idols.length || chapterCast(chapter).staff.length" class="chapter-cast-block" aria-label="本话出场人物">
              <span class="chapter-cast-label">本话出场</span>
              <div class="chapter-cast-list">
                <ArchiveIdolReference
                  v-for="reference in chapterCast(chapter).idols"
                  :key="reference.idolCode"
                  :reference="reference"
                  density="identity"
                  @open="emit('open-idol', $event)"
                />
                <span v-for="npc in chapterCast(chapter).staff" :key="npc.code" class="chapter-cast-staff">{{ npc.name }}</span>
              </div>
            </div>

            <div v-if="!chapter.canonicalRelation" class="chapter-actions" aria-label="本话观看方式">
              <button class="story-action primary" @click="readChapter(chapter)"><BookOpen :size="16" />{{ soleEpisode(chapter) ? '阅读本篇' : '阅读本话' }}</button>
              <button v-if="soleEpisode(chapter)" class="story-action" :disabled="!soleEpisode(chapter).exists" @click="emit('play-episode', { chapter, episode: soleEpisode(chapter) })"><Play :size="15" fill="currentColor" />播放演出</button>
              <button v-else class="story-action" :disabled="!chapter.exists" @click="emit('play-chapter', chapter)"><Play :size="15" fill="currentColor" />连播演出</button>
              <a
                v-for="resource in externalResourcesForChapter(chapter.id)"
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
            <p v-if="readingStatusNotice" class="story-note" role="status">{{ readingStatusNotice }}</p>
            <p v-if="readingError" class="story-note" role="status">{{ readingError }} <button class="story-more" @click="emit('retry-reading')">重试阅读目录</button></p>

            <!-- A one-episode chapter is the story itself: its actions above already read and play it. -->
            <ol v-if="!chapter.canonicalRelation && !soleEpisode(chapter)" class="episode-list">
              <li v-for="episode in chapter.episodes" :key="episode.id" class="episode-entry">
                <a v-if="readingEntry(episode)" class="episode-reading-main" :href="readingHref(chapter, readingEntry(episode))" :aria-label="`阅读 ${episodeLabel(episode)}`" @click="readEpisode($event, chapter, episode)">
                  <span class="episode-copy"><strong>{{ episodeLabel(episode) }}</strong><small>{{ episode.dialogueCount }} 段对白 · {{ episode.voiceCount }} 段语音</small></span>
                </a>
                <div v-else class="episode-reading-main">
                  <span class="episode-copy"><strong>{{ episodeLabel(episode) }}</strong><small>{{ episode.exists ? '暂无文字版，可观看演出' : '暂未收录' }}</small></span>
                </div>
                <button class="story-icon-action" :disabled="!episode.exists" :aria-label="`播放 ${episodeLabel(episode)}`" :title="`播放 ${episodeLabel(episode)}`" @click.stop="emit('play-episode', { chapter, episode })"><Play :size="17" fill="currentColor" /></button>
              </li>
            </ol>
          </div>
        </li>
      </ol>
    </section>
  </article>
</template>

<script setup>
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { computed, ref, watch } from 'vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import ArchiveIdolReference from './ArchiveIdolReference.vue'
import { buildIdolReference } from '../../presentation/IdolReferencePresentation.js'
import CollectionStorySynopsis from './CollectionStorySynopsis.vue'
import { BookOpen, ChevronDown, ChevronRight, ChevronUp, ExternalLink, Play } from '@lucide/vue'
import { buildPublicArchiveUrl, buildArchiveSourceQuery } from '../../core/archiveRoute.js'
import { resolveStoryText } from '../../localization/story/StoryTextResolver.js'
import { presentIdolEpisodeLabel } from '../../presentation/idolEpisodeLabel.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { storyCollectionTitle } from '../../presentation/StoryPageTitle.js'
import { flowForLocale } from '../../../shared/reading/ReadingTypography.js'
import { producerName, uiLocale } from '../../utils/LanguageStore.js'
import { useReaderDocumentOpenings, useReaderTitles, useSourceTitles } from './useReaderTitles.js'
import {gashaText} from './useArchiveGashaText.js'
import { extraStorySeriesDefinition } from '../../data/extraStoryTaxonomy.js'
import { unitStoryVisualUrl } from '../../data/storyCollections.js'
import '../../styles/archive-story.css'

const props = defineProps({
  readerSource: { type:Object, default:()=>({}) },
  collection: { type: Object, default: null },
  externalResources: { type: Array, default: () => [] },
  initialChapterId: { type: String, default: '' },
  readingEntries: { type: Array, default: () => [] },
  readingError: { type: String, default: '' },
  loadReadingDocument: Function,
  idolName: { type: Function, default: () => '' },
  members: { type: Array, default: () => [] },
  unitCode: { type: String, default: '' },
  identity: { type: Object, default: null },
  manifest: { type: Object, default: null },
})
const emit = defineEmits(['read-episode', 'retry-reading', 'play-chapter', 'play-episode', 'select-chapter', 'open-gasha', 'open-song', 'open-idol-story', 'open-idol', 'open-unit'])
const expandedChapterId = ref('')
// A unit prequel opens on the game's casual group shot; the button art stays as the fallback.
const heroVisualFailed = ref(false)
const heroVisual = computed(() => (!heroVisualFailed.value && props.collection?.domain === 'unit_story' && unitStoryVisualUrl(props.unitCode)) || props.collection?.visualUrl || '')
watch(() => [props.collection?.id, props.unitCode], () => { heroVisualFailed.value = false })
const memberReferences = computed(() => props.members.map(code =>
  buildIdolReference(code, props.identity, props.manifest, `collection:${props.collection?.id || ''}`))
  .map(reference => reference.actionable ? { ...reference, displayName: props.idolName(reference.idolCode) || reference.displayName, unitName: props.collection?.domain === 'unit_story' ? '' : reference.unitName } : reference))

const KNOWN_STORY_STAFF = Object.freeze({
  '101ken': '山村贤',
  '102sha': '斋藤孝司',
})
const castByChapterId = computed(() => {
  const map = new Map()
  const contextId = `collection:${props.collection?.id || ''}`
  for (const chapter of props.collection?.chapters || []) {
    const rawCodes = [
      ...(chapter.story?.characters || []),
      ...chapter.episodes.flatMap(episode => episode.characters || []),
    ]
    const seen = new Set()
    const idols = []
    const staff = []
    for (const raw of rawCodes) {
      const code = String(raw || '').trim().slice(0, 6)
      if (!code || seen.has(code)) continue
      seen.add(code)
      const reference = buildIdolReference(code, props.identity, props.manifest, `${contextId}:${chapter.id}`)
      if (reference.actionable) {
        idols.push({
          ...reference,
          displayName: props.idolName(reference.idolCode) || reference.displayName,
          unitName: '',
        })
      } else if (KNOWN_STORY_STAFF[code]) {
        staff.push({ code, name: KNOWN_STORY_STAFF[code] })
      }
    }
    map.set(chapter.id, { idols, staff })
  }
  return map
})
const EMPTY_CAST = Object.freeze({ idols: [], staff: [] })
const chapterCast = chapter => castByChapterId.value.get(chapter?.id) || EMPTY_CAST
const chapterCastTitle = chapter => {
  const cast = chapterCast(chapter)
  return [...cast.idols.map(item => item.displayName), ...cast.staff.map(item => item.name)].join('、')
}
// The April Fools series link the song their story leads into (extraStoryTaxonomy.js); read models stay unchanged.
const relatedSong = computed(() => props.collection?.domain === 'extra' ? extraStorySeriesDefinition(props.collection.sectionId).song : null)
const readingByFile = computed(() => { const map = new Map(); for (const entry of props.readingEntries) { if (!entry.source_file) continue; const existing = map.get(entry.source_file); map.set(entry.source_file, existing === undefined ? entry : null) } return map })
const readingStatusNotice = ref('')
const sourceTitle = useSourceTitles()
const chapterUnit = computed(() => ({ main: '话', birthday: '篇' })[props.collection?.domain] || '章')
const collectionTitle = computed(() => storyCollectionTitle(props.collection, props.idolName))
const episodeLabel = episode => presentIdolEpisodeLabel({ sourceName: episode.label, kind:episode.kind, ordinal:episode.ordinal })
const readingEntry = episode => readingByFile.value.get(episode.file)
// Birthday and extra chapters are each one story; main, unit and personal chapters hold episodes.
const soleEpisode = chapter => chapter.episodes.length === 1 ? chapter.episodes[0] : null
const singleStoryChapters = computed(() => Boolean(props.collection?.chapters?.length) && props.collection.chapters.every(soleEpisode))
function chapterStats(chapter) {
  const episode = soleEpisode(chapter)
  if (!episode) return `${chapter.episodeCount} 段 · ${chapter.voiceCount} 段语音`
  return [episode.dialogueCount && `${episode.dialogueCount} 段对白`, episode.voiceCount && `${episode.voiceCount} 段语音`].filter(Boolean).join(' · ')
}

function readingHref(chapter, entry) {
  const source = { ...props.readerSource, story: chapter.story?.file || chapter.file || '' }
  const url = buildPublicArchiveUrl('http://localhost/', { ...source, view:'reader', reading:entry.document_id, readingScope:'chapter', sourceRoute:buildArchiveSourceQuery(source) })
  return url.pathname + url.search
}
function readEpisode(event, chapter, episode) {
  if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  event.preventDefault(); emit('read-episode', { chapter, documentId:readingEntry(episode).document_id })
}
function readChapter(chapter) {
  const entry = chapter.episodes.map(readingEntry).find(Boolean)
  if (entry) emit('read-episode', { chapter, documentId:entry.document_id })
  else readingStatusNotice.value = chapter.exists ? `这一${chapterUnit.value}暂无文字版，可以观看演出。` : `这一${chapterUnit.value}暂未收录。`
}
const displayTitle = useReaderTitles()
const documentOpening = useReaderDocumentOpenings()
function chapterTitle(chapter) { return presentProducerAddressingText(displayTitle(chapter.episodes.map(readingEntry).find(Boolean),chapter.title)) }
function chapterTitlePending(chapter) { return displayTitle.pending(chapter.episodes.map(readingEntry).find(Boolean)) }
function birthdayChapterOpening(chapter) {
  const episode = soleEpisode(chapter)
  const entry = episode && readingEntry(episode)
  if (uiLocale.value === 'zh-CN' && entry) {
    const binding = documentOpening(entry)
    if (binding) {
      const view = resolveStoryText({
        source: binding.source,
        textRef: binding,
        overlayEntry: binding,
        preferences: {
          story_content_mode: 'translation',
          story_translation_locale: 'zh-CN',
          producer_name: producerName.value,
        },
      })
      if (view?.translation.available && view.primary.text) {
        return {
          text: flowForLocale(presentProducerAddressingText(view.primary.text, 'zh-CN'), 'zh-CN'),
          locale: 'zh-CN',
          pending: false,
        }
      }
    }
    if (documentOpening.pending(entry)) {
      return { text: presentProducerAddressingText(chapter.title, 'ja'), locale: 'ja-JP', pending: true }
    }
  }
  return { text: presentProducerAddressingText(chapter.title, 'ja'), locale: 'ja-JP', pending: false }
}

function isProducerBirthdayChapter(chapter) {
  const resourceId = String(chapter?.episodes?.[0]?.resourceId || '')
  if (resourceId.startsWith('1_8_')) return true
  return String(chapter?.label || '').includes('制作人生日')
}
const idolBirthdayChapters = computed(() =>
  props.collection?.domain === 'birthday'
    ? (props.collection.chapters || []).filter(chapter => !isProducerBirthdayChapter(chapter))
    : [],
)
const producerBirthdayChapters = computed(() =>
  props.collection?.domain === 'birthday'
    ? (props.collection.chapters || []).filter(chapter => isProducerBirthdayChapter(chapter))
    : [],
)
const birthdaySubjectName = computed(() => {
  const subject = props.collection?.subject
  if (!subject) return ''
  if (subject.kind === 'idol') return props.idolName(subject.code) || subject.displayName || subject.code
  return subject.displayName || subject.code
})
const birthdaySections = computed(() => {
  if (props.collection?.domain !== 'birthday') return []
  const sections = []
  if (idolBirthdayChapters.value.length) {
    sections.push({
      id: 'idol',
      title: birthdaySubjectName.value ? `${birthdaySubjectName.value}的生日` : '偶像生日',
      chapters: idolBirthdayChapters.value,
    })
  }
  if (producerBirthdayChapters.value.length) {
    sections.push({
      id: 'producer',
      title: props.collection?.subject?.kind === 'shared' ? '制作人生日公共篇' : '致制作人的生日问候',
      chapters: producerBirthdayChapters.value,
    })
  }
  return sections
})
function birthdayChapterHeading(chapter) {
  const mode = birthdayMode(chapter)
  return birthdayChapterTitle(chapter) + (mode ? `（${mode}）` : '')
}
function birthdayMode(chapter) {
  if (chapter.canonicalRelation || (props.collection?.subject?.kind !== 'shared' && !isProducerBirthdayChapter(chapter))) return ''
  const episode = soleEpisode(chapter)
  return episode && !episode.voiceCount ? '手机消息' : '全语音'
}
function birthdayChapterTitle(chapter) {
  const label = String(chapter?.label || '')
  const year = label.includes('第2年') ? 2 : label.includes('第1年') ? 1 : 0
  if (chapter.canonicalRelation) {
    return year ? `第 ${year} 年 · 偶像生日（个人剧情共享）` : '偶像生日（个人剧情共享）'
  }
  if (props.collection?.subject?.kind === 'shared') {
    return year ? `第 ${year} 年 · 制作人生日公共篇` : '制作人生日公共篇'
  }
  if (isProducerBirthdayChapter(chapter)) {
    return year ? `第 ${year} 年 · 制作人生日问候` : '制作人生日问候'
  }
  return year ? `第 ${year} 年 · 偶像生日祝福` : chapterLabel(chapter.label)
}
function birthdayChapterMeta(chapter) {
  const episode = soleEpisode(chapter)
  if (!episode) return chapterStats(chapter)
  const parts = []
  if (episode.dialogueCount) parts.push(`${episode.dialogueCount} 段对白`)
  if (episode.voiceCount) parts.push(`${episode.voiceCount} 段语音`)
  else if (isProducerBirthdayChapter(chapter)) parts.push('手机消息 · 无语音')
  const subjectCode = props.collection?.subject?.code
  const cast = chapterCast(chapter)
  const otherNames = [
    ...cast.idols.filter(item => item.idolCode !== subjectCode).map(item => item.displayName),
    ...cast.staff.filter(item => item.code !== subjectCode).map(item => item.name),
  ]
  if (otherNames.length) parts.push(`出场：${otherNames.join('、')}`)
  return parts.join(' · ')
}

const releaseDate = computed(() => {
  const timestamp = Number(props.collection?.releaseAt || 0)
  if (timestamp < 1577836800) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Tokyo',
  }).format(new Date(timestamp * 1000))
})

watch(() => [props.collection?.id, props.initialChapterId], () => {
  readingStatusNotice.value = ''
  const initialChapter = props.collection?.chapters?.find(chapter =>
    chapter.id === props.initialChapterId && chapter.exists,
  )
  expandedChapterId.value = initialChapter?.id ||
    props.collection?.chapters?.find(chapter => chapter.exists)?.id ||
    props.collection?.chapters?.[0]?.id || ''
}, { immediate: true })

function toggleChapter(chapter) {
  readingStatusNotice.value = ''
  const nextChapterId = expandedChapterId.value === chapter.id ? '' : chapter.id
  expandedChapterId.value = nextChapterId
  if (nextChapterId) emit('select-chapter', chapter)
}

function externalResourcesForChapter(chapterId) {
  return props.externalResources
    .filter(entry => entry.chapterId === chapterId)
    .map(entry => entry.resource)
}
</script>

<style scoped>
/* A title still waiting for its translation keeps its place but stays hidden (no Japanese flash). */
.is-title-pending { visibility:hidden; }
.collection-hero { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: center; gap: var(--gs-space-8); }
.collection-hero:not(:has(.collection-visual, .collection-avatar)) { grid-template-columns: minmax(0, 1fr); }
.collection-hero:has(.collection-avatar) { grid-template-columns: auto minmax(0, 1fr); gap: var(--gs-space-6); }
.collection-visual { overflow: hidden; border-radius: var(--gs-radius-media); }
.collection-visual.domain-unit_story { padding: 0; border: 0; background: none; box-shadow: none; }
.collection-visual img { display: block; width: 100%; height: auto; }
/* The group shot is full-body on a transparent ground: contained, standing on the hero's base line, with
   the same flat lower-right shadow as the idol and unit heroes. */
.collection-visual.is-group-visual { overflow: visible; }
.collection-visual.is-group-visual img { width: auto; max-width: 100%; height: 300px; margin-inline: auto; object-fit: contain; object-position: center bottom; filter: drop-shadow(6px 4px 0 color-mix(in oklab, var(--gs-ink) 12%, transparent)); }
.collection-copy { min-width: 0; }
.collection-title-row { display: flex; align-items: baseline; justify-content: space-between; gap: var(--gs-space-4); flex-wrap: wrap; }
.collection-copy h2 { overflow-wrap: anywhere; }
.hero-members { display: flex; flex-wrap: wrap; gap: var(--gs-space-2) var(--gs-space-3); margin-top: var(--gs-space-4); }
.hero-members :deep(.idol-reference-arrow),
.chapter-cast-list :deep(.idol-reference-arrow) { display: none; }
.chapter-trailing { display: inline-flex; align-items: center; gap: var(--gs-space-4); min-width: 0; }
.chapter-cast-strip { display: inline-flex; align-items: center; flex: none; }
.chapter-cast-strip > :deep(.idol-avatar-shell) { border-radius: 50%; box-shadow: 0 0 0 1.5px var(--gs-paper); }
.chapter-cast-strip > :deep(.idol-avatar-shell + .idol-avatar-shell) { margin-left: -4px; }
.chapter-cast-strip > small { margin-left: 5px; color: var(--gs-ink-3); font-size: var(--gs-text-caption); font-variant-numeric: tabular-nums; }
.chapter-cast-block { display: grid; gap: var(--gs-space-2); margin: 0 0 var(--gs-space-4); }
.chapter-cast-label { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.chapter-cast-list { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-1) var(--gs-space-2); }
.chapter-cast-list :deep(.archive-idol-reference.density-identity) { min-height: 36px; padding: 2px 8px 2px 2px; font-size: var(--gs-text-ui); }
.chapter-cast-list :deep(.archive-idol-reference.density-identity .idol-avatar-shell) { --idol-avatar-override-size: 28px; }
.chapter-cast-staff { padding: 2px var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-meta); line-height: 1.6; }
@container story-page (max-width: 680px) {
  .chapter-cast-strip { display: none; }
}
@container story-page (max-width: 560px) {
  .chapter-trailing { display: none; }
}
.story-footprint .inline-count { margin-inline: var(--gs-space-2); }
.collection-copy .story-note { margin-top: var(--gs-space-4); }
.collection-relations { display: grid; justify-items: start; gap: var(--gs-space-2); margin-top: var(--gs-space-4); }
.collection-relations .story-row { --thumb: 96px; max-width: 480px; border-top: 1px solid var(--gs-line); }
.source-link { display: inline-flex; align-items: center; gap: 6px; min-height: var(--gs-control-compact); color: var(--gs-mint-ink); font-size: var(--gs-text-meta); text-decoration: none; }

.canonical-note { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--gs-space-4); margin: var(--gs-space-2) 0 var(--gs-space-4); }
.canonical-note p { flex: 1 1 320px; margin: 0; color: var(--gs-ink-2); font-size: var(--gs-text-ui); line-height: 1.7; }
.canonical-note strong { display: block; color: var(--gs-ink); }
/* The synopsis is a quotation on the paper: a 2px stage-light rule, no tinted box. */
.chapter-row .chapter-synopsis { --reader-bg-card: transparent; --reader-accent: var(--gs-mint); --reader-text-main: var(--gs-ink-2); margin: var(--gs-space-2) 0 var(--gs-space-4); padding: var(--gs-space-1) 0 var(--gs-space-1) var(--gs-space-5); border-left-width: 2px; border-radius: 0; }
.chapter-row .chapter-synopsis :deep(.synopsis-heading), .chapter-row .chapter-synopsis :deep(strong) { display: none; }
.chapter-row .chapter-synopsis :deep(p) { font-size: var(--gs-text-body); }

/* Birthday editorial flat list (distinct sections for Idol Birthday vs Producer Birthday) */
.birthday-status-note { padding-inline: max(var(--gs-space-7), calc((100% - var(--gs-content-width)) / 2)); margin-bottom: var(--gs-space-3); }
.story-rows.birthday-episode-list { grid-template-columns: minmax(0, 1fr); }
.story-row.birthday-episode-row { display: flex; align-items: center; gap: var(--gs-space-3); cursor: default; }
.birthday-row-main { display: flex; flex: 1; align-items: center; justify-content: space-between; gap: var(--gs-space-4); width: 100%; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.birthday-row-copy { display: flex; flex: 1; flex-direction: column; gap: var(--gs-space-1); min-width: 0; }
.birthday-row-copy strong { font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); line-height: 1.45; }
.story-row.birthday-episode-row.unavailable .birthday-row-copy strong { color: var(--gs-ink-3); }
.birthday-row-tag { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.birthday-title { word-break: keep-all; overflow-wrap: anywhere; }
.birthday-mode { display: inline-block; white-space: nowrap; }
.birthday-opening { margin: 0; color: var(--gs-ink-2); font-size: var(--gs-text-ui); line-height: 1.55; overflow-wrap: anywhere; text-wrap: pretty; }
.birthday-opening.is-pending { visibility: hidden; }
.birthday-row-meta { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.birthday-jump-cue { display: inline-flex; flex: none; align-items: center; gap: var(--gs-space-1); color: var(--gs-mint-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-medium); white-space: nowrap; }
.birthday-row-actions { display: flex; flex: none; align-items: center; gap: var(--gs-space-2); }
@media (hover: hover) {
  .birthday-row-main:hover strong { color: var(--gs-mint-ink); }
}
@container story-page (max-width: 560px) {
  .birthday-status-note { padding-inline: var(--gs-space-5); }
  .story-row.birthday-episode-row { align-items: flex-start; }
  .birthday-row-main.is-canonical { flex-direction: column; align-items: flex-start; gap: var(--gs-space-2); }
}
@container story-page (max-width: 760px) {
  .collection-hero { grid-template-columns: minmax(0, 1fr); gap: var(--gs-space-5); }
  .collection-hero:has(.collection-avatar) { grid-template-columns: auto minmax(0, 1fr); }
  .collection-visual.is-group-visual img { height: 240px; }
}
.collection-members { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); column-gap: var(--gs-space-6); margin: 0; padding: 0; list-style: none; }
</style>
