<template>
  <section class="bauhaus-stage" :aria-label="mode === 'idol' ? `${idolName}个人档案几何导览` : '全站档案几何总览'">
    <h2 v-if="mode === 'global'" id="portal-global-mosaic-title" class="sr-only">全站档案构成</h2>

    <div class="b-mosaic">
      <!-- 1. Stories (dominant span-7 tile on desktop, span-6 on phone; interactive excerpt + clickable story spine + stacked paper edge) -->
      <div
        class="b-tile b-tile-story"
        :class="{ 'overview-stat': mode === 'idol', 'is-active': activePanel === 'story' || (mode === 'idol' && activePanel === 'events') }"
      >
        <div class="story-head-row">
          <button
            type="button"
            class="story-overview-link"
            :aria-label="mode === 'idol' ? `查看出场剧情 ${storyPrimary}` : `查看故事档案 ${storyPrimary}`"
            :data-archive-focus-id="mode === 'idol' ? 'portal-stat:stories' : 'portal-global:stories'"
            @click="emit('select-panel', 'story')"
          >
            <span class="story-title-group">
              <span class="b-tile-label">{{ mode === 'idol' ? '出场剧情' : '故事档案' }}</span>
              <strong class="b-tile-num">{{ storyPrimary }}</strong>
            </span>
            <ArrowDownRight class="b-tile-arrow" :size="15" aria-hidden="true" />
          </button>
          <button
            v-if="hasStorySnippets"
            type="button"
            class="tile-icon-btn"
            :class="{ 'is-loading': storyLoading }"
            :aria-busy="storyLoading"
            aria-label="换一条故事节选"
            title="换一条故事节选"
            @click="shuffleStorySnippet"
          >
            <RefreshCw :size="13" aria-hidden="true" :style="storyShuffleStyle" />
          </button>
        </div>

        <button
          v-if="activeStorySnippet"
          type="button"
          class="story-excerpt-box"
          :data-archive-focus-id="`portal-story-excerpt:${activeStorySnippet.id}`"
          @click="openStorySnippet(activeStorySnippet)"
        >
          <span class="story-excerpt-head">
            <span class="story-cat-pill">{{ activeStorySegment?.fullLabel || activeStorySegment?.label || '故事节选' }}</span>
            <span v-if="activeStorySegment" class="story-cat-count">{{ formatCount(activeStorySegment.count) }} 篇</span>
          </span>
          <p class="story-excerpt-text" :class="{ 'is-pending': snippetTextPending }">{{ snippetBodyText }}</p>
          <span class="story-excerpt-source" :class="{ 'is-pending': activeStorySnippet.titlePending }">— {{ snippetSourceText }}</span>
        </button>

        <div class="b-story-arc">
          <div v-if="storySegments.length" class="b-story-bar" role="group" aria-label="故事分类书脊">
            <button
              v-for="seg in storySegments"
              :key="seg.id"
              type="button"
              class="b-stacked-seg"
              :class="{ 'is-active': seg.id === activeStoryGroup }"
              :style="{ flex: seg.weight, background: seg.color }"
              :title="`${seg.fullLabel} · ${formatCount(seg.count)} 篇`"
              :aria-label="`${seg.fullLabel} ${seg.count} 篇`"
              :aria-pressed="seg.id === activeStoryGroup"
              @click="selectStoryGroup(seg.id)"
            ></button>
          </div>
          <div v-if="activeStorySegment" class="story-spine-foot">
            <span class="story-spine-active">{{ activeStorySegment.label }} · {{ formatCount(activeStorySegment.count) }}</span>
          </div>
        </div>
      </div>

      <!-- 2. Cards (span-5 on desktop, span-6 on phone; face-clear portrait + bottom frosted dock + zero-flash crossfade + network spin) -->
      <div
        class="b-tile b-tile-card"
        :class="{ 'overview-stat': mode === 'idol', 'is-active': mode === 'idol' && activePanel === 'cards' }"
        role="button"
        tabindex="0"
        :aria-label="mode === 'idol' ? `卡片 ${cardPrimary}` : `前往全站卡片图鉴 ${cardPrimary}`"
        :title="mode === 'idol' ? '查看偶像卡片' : '前往全站卡片图鉴'"
        :data-archive-focus-id="mode === 'idol' ? 'portal-stat:cards' : 'portal-global:cards'"
        @click="mode === 'idol' ? emit('select-panel', 'cards') : emit('open-directory', 'cards')"
        @keydown.enter.prevent="mode === 'idol' ? emit('select-panel', 'cards') : emit('open-directory', 'cards')"
        @keydown.space.prevent="mode === 'idol' ? emit('select-panel', 'cards') : emit('open-directory', 'cards')"
        @pointerenter="cardPaused = true"
        @pointerleave="cardPaused = false"
        @focusin="cardPaused = true"
        @focusout="cardPaused = false"
      >
        <span class="card-art-stage" aria-hidden="true">
          <img
            v-if="baseLayer.src"
            :src="baseLayer.src"
            alt=""
            decoding="async"
            class="card-art-img is-base"
          />
          <img
            v-if="incomingLayer?.src"
            :key="`${incomingLayer.id}:${incomingLayer.src}`"
            :src="incomingLayer.src"
            alt=""
            decoding="async"
            class="card-art-img is-incoming"
            :class="{ 'is-visible': incomingVisible }"
          />
        </span>

        <!-- Transparent top corner actions — center-top portrait stays 100% unobstructed -->
        <span class="card-float-head">
          <span v-if="shownRarity" class="card-rarity-chip" aria-hidden="true">{{ shownRarity }}</span>
          <span v-else></span>
          <span class="b-tile-actions">
            <button
              v-if="mode === 'global' || displayedFan.length > 1"
              type="button"
              class="shuffle-icon-btn"
              :class="{ 'is-loading': cardLoading }"
              :aria-busy="cardLoading"
              :aria-label="mode === 'global' ? '换一组随机卡面' : '切换卡面预览'"
              :title="mode === 'global' ? '换一组随机卡面' : '切换卡面预览'"
              @click.stop="cycleOrShuffleCard"
              @keydown.enter.stop
              @keydown.space.stop
            >
              <RefreshCw :size="13" aria-hidden="true" :style="{ transform: `rotate(${shuffleSpinDeg}deg)` }" />
            </button>
            <span class="card-corner-arrow" aria-hidden="true">
              <component :is="mode === 'idol' ? ArrowDownRight : ArrowUpRight" class="b-tile-arrow" :size="14" />
            </span>
          </span>
        </span>

        <!-- Bottom frosted glass dock holding card count, dots & attribute breakdown -->
        <span class="card-glass-dock">
          <span class="card-dock-row">
            <span class="card-dock-title">
              <strong class="card-dock-num">{{ cardPrimary }}</strong>
              <span class="card-dock-label">卡片</span>
            </span>
            <span v-if="displayedFan.length > 1" class="card-dots" aria-hidden="true">
              <span
                v-for="(card, index) in displayedFan"
                :key="card.id || index"
                class="card-dot"
                :class="{ 'is-current': index === safeCardIndex }"
              ></span>
            </span>
          </span>
          <span v-if="mode === 'global' && cardAttributeDots.length" class="attr-dots" aria-label="属性分布">
            <span v-for="attr in cardAttributeDots" :key="attr.id" class="attr-item" :title="attr.label">
              <i class="attr-icon" :style="{ '--attr-icon': attr.icon }" aria-hidden="true"></i>{{ formatCount(attr.count) }}
            </span>
          </span>
          <small v-else class="card-dock-meta">{{ idolCardMeta }}</small>
        </span>
      </div>

      <!-- 3. Communication (idol) / Events & Gashas (global) -->
      <button
        v-if="mode === 'idol'"
        type="button"
        class="b-tile b-tile-comm overview-stat"
        :class="{ 'is-active': activePanel === 'chat' }"
        data-archive-focus-id="portal-stat:communication"
        @click="emit('select-panel', 'chat')"
      >
        <svg class="b-comm-circles" viewBox="0 0 92 92" aria-hidden="true">
          <circle cx="52" cy="54" r="34" class="comm-circle-outer" />
          <circle cx="64" cy="64" r="18" class="comm-circle-inner" />
        </svg>
        <span class="b-tile-head">
          <span class="b-tile-label">通信</span>
          <ArrowDownRight class="b-tile-arrow" :size="15" aria-hidden="true" />
        </span>
        <span class="b-tile-metric">
          <strong class="b-tile-num">{{ formatCount(idolTile('communication')?.value) }}</strong>
          <small class="b-tile-sub b-tile-sub-avoid">{{ idolTile('communication')?.meta || '个人聊天 · 电话' }}</small>
        </span>
      </button>

      <button
        v-else
        type="button"
        class="b-tile b-tile-comm"
        :class="{ 'is-active': activePanel === 'events' }"
        data-archive-focus-id="portal-global:events"
        @click="emit('select-panel', 'events')"
      >
        <svg class="b-calendar-dots" viewBox="0 0 60 44" aria-hidden="true">
          <circle cx="8" cy="8" r="4" class="cal-dot-mint" />
          <circle cx="22" cy="8" r="4" class="cal-dot-muted" />
          <circle cx="36" cy="8" r="4" class="cal-dot-mint" />
          <circle cx="50" cy="8" r="4" class="cal-dot-slate" />
          <circle cx="8" cy="22" r="4" class="cal-dot-muted" />
          <circle cx="22" cy="22" r="4" class="cal-dot-slate" />
          <circle cx="36" cy="22" r="4" class="cal-dot-mint" />
          <circle cx="50" cy="22" r="4" class="cal-dot-muted" />
          <circle cx="8" cy="36" r="4" class="cal-dot-mint" />
          <circle cx="22" cy="36" r="4" class="cal-dot-mint" />
          <circle cx="36" cy="36" r="4" class="cal-dot-muted" />
          <circle cx="50" cy="36" r="4" class="cal-dot-deep" />
        </svg>
        <span class="b-tile-head">
          <span class="b-tile-label">活动 · 卡池</span>
          <ArrowDownRight class="b-tile-arrow" :size="15" aria-hidden="true" />
        </span>
        <span class="b-tile-metric">
          <strong class="b-tile-num">{{ formatCount(globalSummary.eventCount) }}</strong>
        </span>
      </button>

      <!-- 4. Songs (soft cool slate-mist tile + rotating vinyl disc) -->
      <button
        type="button"
        class="b-tile b-tile-song"
        :class="{ 'overview-stat': mode === 'idol', 'is-active': activePanel === 'songs' }"
        :data-archive-focus-id="mode === 'idol' ? 'portal-stat:songs' : 'portal-global:songs'"
        @click="emit('select-panel', 'songs')"
      >
        <svg class="b-vinyl-wrap" viewBox="0 0 98 98" aria-hidden="true">
          <circle cx="49" cy="49" r="44" class="vinyl-disc" />
          <circle cx="49" cy="49" r="32" class="vinyl-groove" />
          <circle cx="49" cy="49" r="18" class="vinyl-label" :class="{ 'is-idol': mode === 'idol' }" />
          <circle cx="49" cy="49" r="5" class="vinyl-spindle" />
        </svg>
        <span class="b-tile-head">
          <span class="b-tile-label">{{ mode === 'idol' ? '参与歌曲' : '歌曲与舞台' }}</span>
          <ArrowDownRight class="b-tile-arrow" :size="15" aria-hidden="true" />
        </span>
        <span class="b-tile-metric">
          <strong class="b-tile-num">{{ songPrimary }}</strong>
          <small v-if="mode === 'idol' && songMeta" class="b-tile-sub b-tile-sub-avoid">{{ songMeta }}</small>
        </span>
      </button>

      <!-- 5. Global Hub Strip (Interactions, Collections, Tools) -->
      <div
        v-if="mode === 'global' && hubChips.length"
        class="b-tile b-tile-hub"
        :class="{ 'is-active': activePanel === 'catalog' }"
        role="button"
        tabindex="0"
        aria-label="通信 · 图鉴 · 工具，点按联动展厅"
        @click="emit('select-panel', 'catalog')"
        @keydown.enter.prevent="emit('select-panel', 'catalog')"
        @keydown.space.prevent="emit('select-panel', 'catalog')"
      >
        <span class="b-tile-head">
          <span class="b-tile-label">通信 · 图鉴 · 工具</span>
          <ArrowDownRight class="b-tile-arrow" :size="15" aria-hidden="true" />
        </span>
        <div class="hub-pill-cluster">
          <button
            v-for="chip in hubChips"
            :key="chip.id"
            type="button"
            class="hub-chip"
            :data-archive-focus-id="`portal-hub:${chip.id}`"
            @click.stop="emit('navigate', chip.target)"
            @keydown.enter.stop
            @keydown.space.stop
          >
            <span>{{ chip.label }}</span>
            <small v-if="chip.count !== null">{{ formatCount(chip.count) }}</small>
            <ArrowUpRight v-else :size="13" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { usePortalDraws } from './usePortalDraws.js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowDownRight, ArrowUpRight, RefreshCw } from '@lucide/vue'

const props = defineProps({
  mode: { type: String, required: true, validator: value => ['idol', 'global'].includes(value) },
  activePanel: { type: String, default: '' },
  selectedStoryGroup: { type: String, default: '' },
  idolName: { type: String, default: '' },
  idolCode: { type: String, default: '' },
  savedIdolCode: { type: String, default: '' },
  producerDisplayName: { type: String, default: '' },
  statTiles: { type: Array, default: () => [] },
  cardFan: { type: Array, default: () => [] },
  globalSummary: { type: Object, default: () => ({}) },
  previewStories: { type: Array, default: () => [] },
  presentStory: Function,
  loadStoryPreview: Function,
  storySnippets: { type: Array, default: () => [] },
})
const emit = defineEmits(['open-directory', 'open-preferred', 'open-result', 'navigate', 'save-preferred', 'edit-personal', 'select-panel', 'select-story-group'])

function formatCount(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('zh-CN') : '—'
}

const tileMap = computed(() => new Map((props.statTiles || []).map(tile => [tile.id, tile])))
const idolTile = id => tileMap.value.get(id) || null

const IDOL_PART_COLORS = ['var(--hero-ink, var(--gs-mint-ink))', 'var(--gs-mint-ink)', 'var(--gs-ink-3)', 'var(--hero-light, var(--gs-mint))']
const GLOBAL_PART_COLORS = ['var(--gs-mint-ink)', 'var(--gs-mint)', 'var(--gs-action-bg)', 'var(--gs-ink-2)', 'var(--gs-ink-3)', 'var(--gs-diff-easy)']
const IDOL_FULL_LABELS = { main: '主线剧情', event: '活动剧情', personal: '个人与生日', other: '前传与额外' }

const storyPrimary = computed(() => props.mode === 'idol'
  ? formatCount(idolTile('stories')?.value)
  : formatCount(props.globalSummary.storyCount))

const storySegments = computed(() => {
  const parts = props.mode === 'idol' ? (idolTile('stories')?.parts || []) : (props.globalSummary.storyParts || [])
  const palette = props.mode === 'idol' ? IDOL_PART_COLORS : GLOBAL_PART_COLORS
  const sum = parts.reduce((acc, part) => acc + (Number(part.count) || 0), 0)
  if (!sum) return []
  return parts.map((part, index) => {
    const id = part.id || part.key || part.label
    const countVal = Number(part.count) || 0
    return {
      id,
      label: part.label,
      fullLabel: part.fullLabel || IDOL_FULL_LABELS[id] || part.label,
      count: countVal,
      weight: Math.max(12, Math.round((countVal / sum) * 100)),
      color: palette[index % palette.length],
    }
  })
})

const { globalCardFan, shuffleCards, drawnStory, storyLoading, shuffleStory } = usePortalDraws(props)
const fan = computed(() => props.mode === 'global' ? globalCardFan.value : props.cardFan)

// Interactive Story Spine & Excerpt state
const localStoryGroup = ref('')
const storySnippetIndex = ref(0)
const storyShuffleTurn = ref(0)

const snippetsByGroup = computed(() => {
  const map = new Map()
  for (const snippet of props.storySnippets || []) {
    if (!snippet) continue
    const key = snippet.group || 'other'
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(snippet)
  }
  return map
})

const hasStorySnippets = computed(() => props.mode === 'global' ? Boolean(drawnStory.value) : props.storySnippets.length > 0)

watch([() => props.idolCode, () => props.mode], () => {
  localStoryGroup.value = ''
  storySnippetIndex.value = 0
})

watch(() => props.selectedStoryGroup, value => {
  if (value && value !== 'all') {
    localStoryGroup.value = value
    storySnippetIndex.value = 0
  }
})

const activeStoryGroup = computed(() => {
  const segs = storySegments.value
  if (props.mode === 'global') return activeStorySnippet.value?.group || ''
  const controlled = props.selectedStoryGroup && props.selectedStoryGroup !== 'all' ? props.selectedStoryGroup : ''
  const target = controlled || localStoryGroup.value
  if (target && segs.some(seg => seg.id === target)) return target
  const preferred = segs.find(seg => seg.id === 'event' && (snippetsByGroup.value.get('event') || []).length)
  if (preferred) return preferred.id
  const withSnippets = segs.find(seg => (snippetsByGroup.value.get(seg.id) || []).length)
  return withSnippets?.id || segs[0]?.id || ''
})

const activeStorySegment = computed(() => storySegments.value.find(seg => seg.id === activeStoryGroup.value) || storySegments.value[0] || null)

const activeGroupSnippets = computed(() => {
  const list = snippetsByGroup.value.get(activeStoryGroup.value) || []
  return list.length ? list : (props.storySnippets || [])
})

const activeStorySnippet = computed(() => {
  if (props.mode === 'global') return drawnStory.value ? props.presentStory(drawnStory.value) : null
  const list = activeGroupSnippets.value
  if (!list.length) return null
  return list[storySnippetIndex.value % list.length] || list[0]
})

const snippetBodyText = computed(() => {
  const s = activeStorySnippet.value
  if (!s) return ''
  if (s.excerpt) return `「${s.excerpt}」`
  if (s.castLabel) return `「${s.title}」（${s.castLabel}）`
  return `「${s.title}」`
})
const snippetSourceText = computed(() => {
  const s = activeStorySnippet.value
  if (!s) return ''
  return s.excerpt ? s.title : (s.subtitle || '点击阅读剧情')
})
const snippetTextPending = computed(() => {
  const s = activeStorySnippet.value
  if (!s) return false
  return s.excerpt ? s.excerptPending : s.titlePending
})
const storySpinDeg = ref(0)
let storySpinLastTs = 0
let storySpinRaf = 0

function stopStorySpin() {
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(storySpinRaf)
  storySpinRaf = 0
  storySpinLastTs = 0
}

function stepStorySpin(ts) {
  if (!storyLoading.value || isReducedMotion()) {
    stopStorySpin()
    return
  }
  const dt = storySpinLastTs ? Math.min(48, ts - storySpinLastTs) : 16
  storySpinLastTs = ts
  storySpinDeg.value = (storySpinDeg.value + (dt / 1000) * 360) % 36000
  storySpinRaf = requestAnimationFrame(stepStorySpin)
}

watch(storyLoading, loading => {
  if (loading && !isReducedMotion() && typeof requestAnimationFrame === 'function') {
    stopStorySpin()
    storySpinRaf = requestAnimationFrame(stepStorySpin)
  } else {
    stopStorySpin()
  }
})

const storyShuffleStyle = computed(() => {
  const deg = storyLoading.value ? storySpinDeg.value : storyShuffleTurn.value * 180
  return deg ? { transform: `rotate(${deg}deg)` } : undefined
})

function selectStoryGroup(groupId) {
  localStoryGroup.value = groupId
  storySnippetIndex.value = 0
  if (props.mode === 'global') shuffleStory(groupId)
  else emit('select-story-group', groupId)
}

function shuffleStorySnippet() {
  storyShuffleTurn.value += 1
  if (props.mode === 'global') return shuffleStory()
  const list = activeGroupSnippets.value
  if (!list.length) return
  if (storySnippetIndex.value + 1 < list.length) {
    storySnippetIndex.value += 1
    return
  }
  const availableGroups = storySegments.value.filter(seg => (snippetsByGroup.value.get(seg.id) || []).length > 0)
  if (availableGroups.length > 1) {
    const idx = availableGroups.findIndex(seg => seg.id === activeStoryGroup.value)
    const nextGroup = availableGroups[(idx + 1) % availableGroups.length].id
    localStoryGroup.value = nextGroup
    emit('select-story-group', nextGroup)
  }
  storySnippetIndex.value = 0
}

function openStorySnippet(snippet) {
  if (snippet?.target) emit('open-result', { target: snippet.target })
  else emit('open-directory', 'stories')
}

const cardPrimary = computed(() => props.mode === 'idol'
  ? formatCount(idolTile('cards')?.value)
  : formatCount(props.globalSummary.cardTotal))
const idolCardMeta = computed(() => idolTile('cards')?.meta || 'SSR · SR · R')
const cardAttributeDots = computed(() => props.globalSummary.cardAttributes || [])

const songPrimary = computed(() => props.mode === 'idol'
  ? formatCount(idolTile('songs')?.value)
  : formatCount(props.globalSummary.songCount))
const songMeta = computed(() => props.mode === 'idol'
  ? (idolTile('songs')?.meta || '组合曲 · 特别编成')
  : '')

const hubChips = computed(() => props.globalSummary.hubChips || [])

const displayedFan = computed(() => {
  const rows = fan.value.slice(0, 3)
  if (rows.length) return rows
  return [{ id: 'ph-1', rarity: '' }, { id: 'ph-2', rarity: '' }, { id: 'ph-3', rarity: '' }]
})

const activeCardIndex = ref(0)
const safeCardIndex = computed(() => displayedFan.value.length ? activeCardIndex.value % displayedFan.value.length : 0)
const activeCard = computed(() => displayedFan.value[safeCardIndex.value] || null)
const cardPaused = ref(false)
let cycleTimer = 0

// Double-buffered preloaded crossfade layers + network-bound shuffle spinner
const baseLayer = ref({ src: '', rarity: '', id: '' })
const incomingLayer = ref(null)
const incomingVisible = ref(false)
const shownRarity = computed(() => (incomingVisible.value && incomingLayer.value?.rarity) || activeCard.value?.rarity || baseLayer.value.rarity || '')

const cardLoading = ref(false)
const shuffleSpinDeg = ref(0)
let manualShufflePending = false
let spinStartAt = 0
let spinLastTs = 0
let spinRaf = 0
let spinStopTimer = 0
let spinSafetyTimer = 0

let transitionToken = 0
let commitTimer = 0
let raf1 = 0
let raf2 = 0

function isReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function stopShuffleSpinImmediate() {
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(spinRaf)
  clearTimeout(spinStopTimer)
  clearTimeout(spinSafetyTimer)
  cardLoading.value = false
  manualShufflePending = false
}

function stepShuffleSpin(ts) {
  if (!cardLoading.value || isReducedMotion()) return
  const dt = spinLastTs ? Math.min(48, ts - spinLastTs) : 16
  spinLastTs = ts
  shuffleSpinDeg.value = (shuffleSpinDeg.value + (dt / 1000) * 360) % 36000
  spinRaf = requestAnimationFrame(stepShuffleSpin)
}

function startShuffleSpin() {
  clearTimeout(spinStopTimer)
  clearTimeout(spinSafetyTimer)
  cardLoading.value = true
  spinStartAt = Date.now()
  spinLastTs = 0
  spinSafetyTimer = setTimeout(stopShuffleSpinImmediate, 8000)
  if (!isReducedMotion() && typeof requestAnimationFrame === 'function') {
    cancelAnimationFrame(spinRaf)
    spinRaf = requestAnimationFrame(stepShuffleSpin)
  }
}

function finishShuffleSpin() {
  if (!cardLoading.value) return
  const elapsed = Date.now() - spinStartAt
  const remaining = Math.max(0, 260 - elapsed)
  clearTimeout(spinStopTimer)
  spinStopTimer = setTimeout(stopShuffleSpinImmediate, remaining)
}

function clearTransitionTimers() {
  clearTimeout(commitTimer)
  if (typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(raf1)
    cancelAnimationFrame(raf2)
  }
}

function loadSingleUrl(url) {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      resolve(url)
      return
    }
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (typeof img.decode === 'function') img.decode().catch(() => {}).finally(() => resolve(url))
      else resolve(url)
    }
    img.onerror = () => reject(new Error('load error'))
    img.src = url
  })
}

async function preloadCardImage(card) {
  const primary = card?.image?.url || ''
  const fallback = card?.image?.full || ''
  if (!primary && !fallback) return ''
  if (primary) {
    try { return await loadSingleUrl(primary) } catch {}
  }
  if (typeof document !== 'undefined' && !document.hidden && fallback && fallback !== primary) {
    try { return await loadSingleUrl(fallback) } catch {}
  }
  return ''
}

// Share pending decodes with the transition. Keep only this hand, not every image ever drawn.
const warmed = new Map()
function warmCardQueue() {
  if (typeof Image === 'undefined' || document.hidden) return
  for (const card of displayedFan.value) {
    if (card.image?.url && !warmed.has(card.id)) warmed.set(card.id, preloadCardImage(card))
  }
}

async function transitionToCard(card) {
  const token = ++transitionToken
  const primary = card?.image?.url || card?.image?.full || ''
  if (!primary) {
    if (manualShufflePending) finishShuffleSpin()
    return
  }

  if (typeof document === 'undefined' || document.hidden) return
  const resolvedUrl = await (warmed.get(card.id) || preloadCardImage(card))
  if (token !== transitionToken || document.hidden) return
  if (manualShufflePending) finishShuffleSpin()
  if (!resolvedUrl) return
  if (!baseLayer.value.src || (resolvedUrl === baseLayer.value.src && !incomingLayer.value)) {
    baseLayer.value = { src: resolvedUrl, rarity: card.rarity || '', id: card.id || '' }
    return
  }

  clearTransitionTimers()
  incomingLayer.value = { src: resolvedUrl, rarity: card.rarity || '', id: card.id || '' }
  incomingVisible.value = false

  if (isReducedMotion() || typeof requestAnimationFrame !== 'function') {
    baseLayer.value = incomingLayer.value
    await nextTick()
    if (token === transitionToken) {
      incomingLayer.value = null
      incomingVisible.value = false
    }
    return
  }

  raf1 = requestAnimationFrame(() => {
    raf2 = requestAnimationFrame(() => {
      if (token !== transitionToken) return
      incomingVisible.value = true
      commitTimer = setTimeout(async () => {
        if (token !== transitionToken || !incomingLayer.value) return
        baseLayer.value = incomingLayer.value
        await nextTick()
        if (token === transitionToken) {
          incomingLayer.value = null
          incomingVisible.value = false
        }
      }, 500)
    })
  })
}

watch(() => fan.value.map(row => row?.id || '').join(','), () => {
  activeCardIndex.value = 0
  warmed.clear()
  warmCardQueue()
}, { immediate: true })

watch(activeCard, card => {
  transitionToCard(card)
}, { immediate: true })

function syncVisibility() {
  clearInterval(cycleTimer)
  if (document.hidden) {
    stopShuffleSpinImmediate()
    stopStorySpin()
    return
  }
  warmCardQueue()
  if (activeCard.value?.id !== baseLayer.value.id) transitionToCard(activeCard.value)
  if (!isReducedMotion()) {
    cycleTimer = window.setInterval(() => {
      if (!cardPaused.value && !cardLoading.value && displayedFan.value.length > 1) {
        activeCardIndex.value = (safeCardIndex.value + 1) % displayedFan.value.length
      }
    }, 4500)
  }
}
onMounted(() => {
  document.addEventListener('visibilitychange', syncVisibility)
  syncVisibility()
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', syncVisibility)
  transitionToken++
  warmed.clear()
  if (cycleTimer) clearInterval(cycleTimer)
  clearTransitionTimers()
  stopShuffleSpinImmediate()
  stopStorySpin()
})

function cycleOrShuffleCard() {
  if (cardLoading.value || document.hidden || !fan.value.length) return
  manualShufflePending = true
  startShuffleSpin()
  if (props.mode === 'global') {
    shuffleCards()
    return
  }
  if (displayedFan.value.length > 1) {
    activeCardIndex.value = (safeCardIndex.value + 1) % displayedFan.value.length
  } else {
    finishShuffleSpin()
  }
}
</script>

<style scoped>
.bauhaus-stage {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-3);
  height: 100%;
  min-width: 0;
}
.bauhaus-stage *, .bauhaus-stage *::before, .bauhaus-stage *::after { box-sizing: border-box; }

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  border: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

.b-mosaic {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: var(--gs-space-3);
}
.b-tile {
  position: relative;
  container: tile / inline-size;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: space-between;
  min-width: 0;
  padding: var(--gs-space-4);
  overflow: hidden;
  border: 1px solid transparent;
  border-radius: var(--gs-radius-panel);
  background: var(--gs-surface);
  box-shadow: var(--gs-current-shadow);
  color: var(--gs-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform var(--gs-current-motion), border-color var(--gs-motion-feedback) var(--gs-motion-ease), box-shadow var(--gs-motion-feedback) var(--gs-motion-ease);
}
.b-tile.is-active {
  border-color: color-mix(in srgb, var(--gs-mint) 75%, transparent);
  box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--gs-mint) 28%, transparent), var(--gs-current-shadow);
}
.b-tile:not(.b-tile-story):active:not(:has(button:active)) {
  transform: scale(0.988);
  filter: none;
  box-shadow: var(--gs-current-shadow);
}
.b-tile:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

/* Story Archive: pure white editorial surface + subtle stacked paper page edge */
.b-tile-story {
  cursor: default;
  grid-column: span 7;
  min-height: 212px;
  gap: var(--gs-space-2);
  background: var(--gs-surface);
  box-shadow: var(--gs-current-shadow), 0 4px 0 -2px var(--gs-paper-2), 0 5px 0 -2px var(--gs-line);
}
.story-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--gs-space-2);
  width: 100%;
}
.story-overview-link {
  display: flex;
  align-items: flex-start;
  gap: var(--gs-space-2);
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.story-title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.tile-icon-btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--gs-paper);
  color: var(--gs-ink-2);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease), box-shadow var(--gs-motion-feedback) var(--gs-motion-ease);
}
.tile-icon-btn::after, .shuffle-icon-btn::after {
  content: "";
  position: absolute;
  inset: -10px;
}
.tile-icon-btn.is-loading {
  color: var(--gs-mint-ink);
  box-shadow: 0 0 0 1.5px var(--gs-mint);
}
.tile-icon-btn :deep(svg) { transition: transform var(--gs-current-motion); }
.story-overview-link:focus-visible, .tile-icon-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

.story-excerpt-box {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--gs-space-1);
  width: 100%;
  min-width: 0;
  padding: var(--gs-space-2) var(--gs-space-3);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), border-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.story-excerpt-box:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.story-excerpt-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-2);
  width: 100%;
  min-width: 0;
}
.story-cat-pill {
  padding: 1px var(--gs-space-1);
  border-radius: var(--gs-radius-media);
  background: var(--gs-mint-wash);
  color: var(--gs-mint-ink);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-bold);
  line-height: 1.25;
}
.story-cat-count {
  color: var(--gs-ink-3);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.story-excerpt-text {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin: 0;
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-medium);
  line-height: 1.45;
}
.story-excerpt-text.is-pending, .story-excerpt-source.is-pending { opacity: 0.35; }
.story-excerpt-source {
  display: block;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.b-story-arc {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-1);
  margin-top: auto;
}
.b-story-bar {
  display: flex;
  align-items: center;
  gap: var(--gs-space-1);
  height: 10px;
}
.b-stacked-seg {
  position: relative;
  min-width: 10px;
  height: 7px;
  padding: 0;
  border: 0;
  border-radius: var(--gs-radius-media);
  opacity: 0.38;
  cursor: pointer;
  transition: opacity var(--gs-motion-feedback) var(--gs-motion-ease), transform var(--gs-motion-feedback) var(--gs-motion-ease);
}
.b-stacked-seg::after {
  content: "";
  position: absolute;
  inset: -14px 0;
}
.b-stacked-seg.is-active {
  opacity: 1;
  transform: scaleY(1.25);
}
.b-stacked-seg:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.story-spine-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--gs-space-2);
  font-size: var(--gs-text-meta);
  line-height: 1.2;
}
.story-spine-active {
  color: var(--gs-ink);
  font-weight: var(--gs-weight-semibold);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Cards tile */
.b-tile-card {
  grid-column: span 5;
  min-height: 212px;
  padding: 0;
}
.b-tile-comm { grid-column: span 6; min-height: 122px; }
/* Soft cool slate-mist surface: light & glare-free, keeping ink legibility at high contrast. */
.b-tile-song {
  grid-column: span 6;
  min-height: 122px;
  background: linear-gradient(
    155deg,
    color-mix(in srgb, var(--gs-action-bg) 9%, var(--gs-surface)) 0%,
    color-mix(in srgb, var(--gs-action-bg) 17%, var(--gs-surface)) 100%
  );
  color: var(--gs-ink);
}
.b-tile-hub {
  grid-column: span 12;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-3);
  padding: var(--gs-space-3) var(--gs-space-4);
  cursor: pointer;
}

.b-tile-head {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-2);
  width: 100%;
}
.b-tile-label {
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  white-space: nowrap;
}
.b-tile-actions {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-1);
}
.shuffle-icon-btn, .card-corner-arrow {
  position: relative;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: color-mix(in srgb, var(--gs-surface) 84%, transparent);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  color: var(--gs-ink-2);
}
.card-corner-arrow { pointer-events: none; }
.shuffle-icon-btn {
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease), box-shadow var(--gs-motion-feedback) var(--gs-motion-ease);
}
.shuffle-icon-btn.is-loading {
  color: var(--gs-mint-ink);
  box-shadow: 0 0 0 1.5px var(--gs-mint);
}
.shuffle-icon-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.b-tile-arrow {
  flex: none;
  color: var(--gs-ink-3);
  transition: transform var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
}

.b-tile-metric {
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-1);
  width: 100%;
  min-width: 0;
  margin-top: var(--gs-space-1);
}
.b-tile-num {
  color: var(--gs-ink);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-title);
  font-weight: var(--gs-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.b-tile-sub {
  display: block;
  width: 100%;
  min-width: 0;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.b-tile-sub-avoid {
  padding-right: 48px;
}

/* Face-safe full-bleed card art + zero-flash double-buffered dissolve + bottom frosted glass dock */
.card-art-stage {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  background: var(--gs-paper-2);
  pointer-events: none;
}
.card-art-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 14%;
}
.card-art-img.is-base {
  z-index: 0;
  opacity: 1;
  transition: transform var(--gs-current-motion);
}
.card-art-img.is-incoming {
  z-index: 1;
  opacity: 0;
  transition: opacity calc(var(--gs-motion-sheet) * 2) var(--gs-ease-out), transform var(--gs-current-motion);
}
.card-art-img.is-incoming.is-visible { opacity: 1; }

.card-float-head {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-2);
  padding: var(--gs-space-2) var(--gs-space-3);
}
.card-rarity-chip {
  padding: 2px var(--gs-space-2);
  border-radius: var(--gs-radius-media);
  background: color-mix(in srgb, var(--gs-surface) 84%, transparent);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  color: var(--gs-ink);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-bold);
  line-height: 1.2;
}
.card-glass-dock {
  position: relative;
  z-index: 3;
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-1);
  padding: var(--gs-space-2) var(--gs-space-3) var(--gs-space-3);
  background: color-mix(in srgb, var(--gs-surface) 84%, transparent);
  backdrop-filter: blur(12px) saturate(140%);
  -webkit-backdrop-filter: blur(12px) saturate(140%);
  border-top: 1px solid color-mix(in srgb, var(--gs-surface) 62%, transparent);
}
.card-dock-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--gs-space-2);
}
.card-dock-title {
  display: inline-flex;
  align-items: baseline;
  gap: var(--gs-space-1);
}
.card-dock-num {
  color: var(--gs-ink);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-subtitle);
  font-weight: var(--gs-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}
.card-dock-label {
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
}
.card-dock-meta {
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  line-height: 1.3;
}
.card-dots {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
}
.card-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--gs-action-bg) 28%, transparent);
  transition: width var(--gs-motion-feedback) var(--gs-motion-ease), background-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.card-dot.is-current {
  width: 14px;
  border-radius: var(--gs-radius-media);
  background: var(--gs-mint);
}

.attr-dots {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--gs-space-1) var(--gs-space-2);
  color: var(--gs-ink-2);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.attr-item { display: inline-flex; align-items: center; gap: 3px; }
.attr-icon {
  display: inline-block;
  flex: none;
  width: 14px;
  height: 14px;
  background: var(--attr-icon) center / contain no-repeat;
}

/* Geometric decorations */
.b-comm-circles { position: absolute; right: -16px; bottom: -20px; width: 88px; height: 88px; pointer-events: none; }
.comm-circle-outer { fill: var(--gs-mint); opacity: 0.14; }
.comm-circle-inner { fill: var(--gs-mint-ink); opacity: 0.22; }
.b-calendar-dots { position: absolute; right: 12px; bottom: 12px; width: 56px; height: 42px; opacity: 0.65; pointer-events: none; }
.cal-dot-mint { fill: var(--gs-mint); opacity: 0.55; }
.cal-dot-deep { fill: var(--gs-mint-ink); opacity: 0.7; }
.cal-dot-slate { fill: var(--gs-action-bg); opacity: 0.45; }
.cal-dot-muted { fill: var(--gs-rule); }

.b-vinyl-wrap {
  position: absolute;
  right: -18px;
  bottom: -22px;
  width: 96px;
  height: 96px;
  pointer-events: none;
  transition: transform var(--gs-current-motion);
}
.vinyl-disc { fill: color-mix(in srgb, var(--gs-action-bg) 22%, transparent); }
.vinyl-groove { fill: none; stroke: color-mix(in srgb, var(--gs-action-bg) 34%, transparent); stroke-width: 1.2; stroke-dasharray: 18 8; }
.vinyl-label { fill: var(--gs-mint); opacity: 0.85; }
.vinyl-label.is-idol { fill: var(--hero-light, var(--gs-mint)); }
.vinyl-spindle { fill: var(--gs-surface); }

@container tile (max-width: 190px) {
  .b-tile-sub-avoid { padding-right: 34px; }
  .b-comm-circles { width: 72px; height: 72px; }
  .b-vinyl-wrap { width: 78px; height: 78px; }
}

/* Hub strip */
.hub-pill-cluster { display: flex; flex-wrap: wrap; gap: var(--gs-space-2); }
.hub-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: 28px;
  padding: 0 var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.hub-chip small { color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-weight: var(--gs-weight-regular); font-variant-numeric: tabular-nums; }
.hub-chip:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.tile-icon-btn:active:not(:disabled),
.shuffle-icon-btn:active:not(:disabled),
.hub-chip:active:not(:disabled) {
  transform: scale(0.96);
  filter: none;
}

@media (hover: hover) and (pointer: fine) {
  .b-tile:not(.b-tile-story):hover { transform: translateY(-2px); box-shadow: var(--gs-current-shadow-hover); }
  .story-overview-link:hover .b-tile-arrow, .b-tile:not(.b-tile-story):hover .b-tile-arrow { transform: translate(2px, -2px); color: var(--gs-ink); }
  .tile-icon-btn:hover { background: var(--gs-action-bg); color: var(--gs-surface); }
  .story-excerpt-box:hover { border-color: var(--gs-rule); background: var(--gs-paper-2); }
  .b-stacked-seg:not(.is-active):hover { opacity: 0.78; }
  .b-tile-card:hover .card-art-img { transform: scale(1.03); }
  .b-tile-song:hover .b-vinyl-wrap { transform: rotate(28deg); }
  .shuffle-icon-btn:hover { background: var(--gs-action-bg); color: var(--gs-surface); }
  .hub-chip:hover { background: var(--gs-paper-2); }
}

@media (max-width: 760px) {
  .b-tile { padding: var(--gs-space-3) var(--gs-space-3); }
  .b-tile-card { padding: 0; }
  .b-tile-story, .b-tile-card { grid-column: span 6; min-height: 222px; }
  .story-excerpt-box { padding: var(--gs-space-2); }
  .story-excerpt-text { -webkit-line-clamp: 3; }
  .b-tile-comm, .b-tile-song { min-height: 108px; }
  .attr-dots { gap: var(--gs-space-1); }
  .attr-icon { width: 13px; height: 13px; }
}

@media (pointer: coarse) {
  .b-stacked-seg::after { inset: -18px 0; }
  .hub-chip { min-height: var(--gs-control-touch); }
}

@media (prefers-reduced-motion: reduce) {
  .b-tile, .b-tile-arrow, .tile-icon-btn, .tile-icon-btn :deep(svg), .story-excerpt-box, .b-stacked-seg, .card-art-img, .card-dot, .b-vinyl-wrap, .shuffle-icon-btn, .hub-chip { transition: none; }
  .b-tile:active, .tile-icon-btn:active, .shuffle-icon-btn:active, .hub-chip:active { transform: none; }
}
</style>
