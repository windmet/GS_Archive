<template>
  <section class="bauhaus-stage" :aria-label="mode === 'idol' ? `${idolName}个人档案几何导览` : '全站档案几何总览'">
    <h2 v-if="mode === 'global'" id="portal-global-mosaic-title" class="sr-only">全站档案构成</h2>

    <div class="b-mosaic">
      <!-- 1. Stories (dominant span-7 tile on desktop, balanced span-6 on phone) -->
      <button
        type="button"
        class="b-tile b-tile-story"
        :class="{ 'is-global-story': mode === 'global', 'overview-stat': mode === 'idol' }"
        :data-archive-focus-id="mode === 'idol' ? 'portal-stat:stories' : 'portal-global:stories'"
        @click="emit('open-directory', 'stories')"
      >
        <span class="b-story-corner-circle" aria-hidden="true"></span>
        <span class="b-tile-head">
          <span class="b-tile-label">{{ mode === 'idol' ? '出场剧情' : '故事档案' }}</span>
          <ArrowUpRight class="b-tile-arrow" :size="15" aria-hidden="true" />
        </span>
        <span class="b-tile-metric">
          <strong class="b-tile-num">{{ storyPrimary }}</strong>
          <small v-if="mode === 'idol'" class="b-tile-sub">{{ storySubtitle }}</small>
        </span>
        <span class="b-story-arc">
          <span v-if="storySegments.length" class="b-story-bar" aria-hidden="true">
            <span
              v-for="seg in storySegments"
              :key="seg.label"
              class="b-stacked-seg"
              :style="{ width: seg.width, background: seg.color }"
            ></span>
          </span>
          <small v-if="storyCaption" class="b-tile-sub b-story-caption">{{ storyCaption }}</small>
        </span>
      </button>

      <!-- 2. Cards (span-5 on desktop, span-6 on phone; face-clear portrait + bottom frosted glass dock + double-buffered crossfade) -->
      <div
        class="b-tile b-tile-card"
        :class="{ 'overview-stat': mode === 'idol' }"
        role="button"
        tabindex="0"
        :aria-label="mode === 'idol' ? `卡片 ${cardPrimary}` : `全站卡片 ${cardPrimary}`"
        :data-archive-focus-id="mode === 'idol' ? 'portal-stat:cards' : 'portal-global:cards'"
        @click="emit('open-directory', 'cards')"
        @keydown.enter.prevent="emit('open-directory', 'cards')"
        @keydown.space.prevent="emit('open-directory', 'cards')"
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
              :class="{ 'is-spinning': shuffling }"
              :aria-label="mode === 'global' ? '换一组精选卡面' : '切换卡面预览'"
              :title="mode === 'global' ? '换一组精选卡面' : '切换卡面预览'"
              @click.stop="cycleOrShuffleCard"
              @keydown.enter.stop
              @keydown.space.stop
            >
              <RefreshCw :size="13" aria-hidden="true" />
            </button>
            <span class="card-corner-arrow" aria-hidden="true">
              <ArrowUpRight class="b-tile-arrow" :size="14" />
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
        data-archive-focus-id="portal-stat:communication"
        @click="emit('open-preferred', { action: 'mobile', idolCode })"
      >
        <svg class="b-comm-circles" viewBox="0 0 92 92" aria-hidden="true">
          <circle cx="52" cy="54" r="34" class="comm-circle-outer" />
          <circle cx="64" cy="64" r="18" class="comm-circle-inner" />
        </svg>
        <span class="b-tile-head">
          <span class="b-tile-label">通信</span>
          <ArrowUpRight class="b-tile-arrow" :size="15" aria-hidden="true" />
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
        data-archive-focus-id="portal-global:events"
        @click="emit('open-directory', 'events')"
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
          <ArrowUpRight class="b-tile-arrow" :size="15" aria-hidden="true" />
        </span>
        <span class="b-tile-metric">
          <strong class="b-tile-num">{{ formatCount(globalSummary.eventCount) }}</strong>
        </span>
      </button>

      <!-- 4. Songs (soft cool slate-mist tile + rotating vinyl disc) -->
      <button
        type="button"
        class="b-tile b-tile-song"
        :class="{ 'overview-stat': mode === 'idol' }"
        :data-archive-focus-id="mode === 'idol' ? 'portal-stat:songs' : 'portal-global:songs'"
        @click="emit('open-directory', 'songs')"
      >
        <svg class="b-vinyl-wrap" viewBox="0 0 98 98" aria-hidden="true">
          <circle cx="49" cy="49" r="44" class="vinyl-disc" />
          <circle cx="49" cy="49" r="32" class="vinyl-groove" />
          <circle cx="49" cy="49" r="18" class="vinyl-label" :class="{ 'is-idol': mode === 'idol' }" />
          <circle cx="49" cy="49" r="5" class="vinyl-spindle" />
        </svg>
        <span class="b-tile-head">
          <span class="b-tile-label">{{ mode === 'idol' ? '参与歌曲' : '歌曲与舞台' }}</span>
          <ArrowUpRight class="b-tile-arrow" :size="15" aria-hidden="true" />
        </span>
        <span class="b-tile-metric">
          <strong class="b-tile-num">{{ songPrimary }}</strong>
          <small v-if="mode === 'idol' && songMeta" class="b-tile-sub b-tile-sub-avoid">{{ songMeta }}</small>
        </span>
      </button>

      <!-- 5. Global Hub Strip (Interactions, Collections, Tools) -->
      <div v-if="mode === 'global' && hubChips.length" class="b-tile b-tile-hub">
        <span class="b-tile-label">通信 · 图鉴 · 工具</span>
        <div class="hub-pill-cluster">
          <button
            v-for="chip in hubChips"
            :key="chip.id"
            type="button"
            class="hub-chip"
            :data-archive-focus-id="`portal-hub:${chip.id}`"
            @click="emit('navigate', chip.target)"
          >
            <span>{{ chip.label }}</span>
            <small v-if="chip.count !== null">{{ formatCount(chip.count) }}</small>
            <ArrowUpRight v-else :size="13" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>

    <!-- Idol-only supplementary links (Profile & Work, plus Save-Preferred / Producer) -->
    <footer v-if="mode === 'idol'" class="idol-only-strip">
      <div class="idol-only-links">
        <button
          type="button"
          class="idol-only-btn"
          data-archive-focus-id="portal-preferred:profile"
          @click="emit('open-preferred', { action: 'profile', idolCode })"
        >
          <span>个人资料</span>
          <ArrowUpRight :size="13" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="idol-only-btn"
          data-archive-focus-id="portal-preferred:work"
          @click="emit('open-preferred', { action: 'work', idolCode })"
        >
          <span>工作剧情</span>
          <ArrowUpRight :size="13" aria-hidden="true" />
        </button>
      </div>
      <div class="idol-only-meta">
        <button
          v-if="idolCode && idolCode !== savedIdolCode"
          type="button"
          class="idol-save-btn"
          @click="emit('save-preferred', idolCode)"
        >
          设为我的担当
        </button>
        <button
          type="button"
          class="idol-only-btn"
          @click="emit('edit-personal')"
        >
          <span>{{ producerDisplayName }}</span>
          <ArrowUpRight :size="12" aria-hidden="true" />
        </button>
      </div>
    </footer>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowUpRight, RefreshCw } from '@lucide/vue'

const props = defineProps({
  mode: { type: String, required: true, validator: value => ['idol', 'global'].includes(value) },
  idolName: { type: String, default: '' },
  idolCode: { type: String, default: '' },
  savedIdolCode: { type: String, default: '' },
  producerDisplayName: { type: String, default: '' },
  statTiles: { type: Array, default: () => [] },
  cardFan: { type: Array, default: () => [] },
  globalSummary: { type: Object, default: () => ({}) },
  shuffling: Boolean,
})
const emit = defineEmits(['open-directory', 'open-preferred', 'navigate', 'shuffle-cards', 'save-preferred', 'edit-personal'])

function formatCount(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('zh-CN') : '—'
}

const tileMap = computed(() => new Map((props.statTiles || []).map(tile => [tile.id, tile])))
const idolTile = id => tileMap.value.get(id) || null

const IDOL_PART_COLORS = ['var(--hero-ink, var(--gs-mint-ink))', 'var(--gs-mint-ink)', 'var(--gs-ink-3)', 'var(--hero-light, var(--gs-mint))']
const GLOBAL_PART_COLORS = ['var(--gs-mint-ink)', 'var(--gs-mint)', 'var(--gs-action-bg)', 'var(--gs-ink-2)', 'var(--gs-ink-3)', 'var(--gs-diff-easy)']

const storyPrimary = computed(() => props.mode === 'idol'
  ? formatCount(idolTile('stories')?.value)
  : formatCount(props.globalSummary.storyCount))
const storySubtitle = computed(() => {
  if (props.mode === 'idol') {
    const total = idolTile('stories')?.total
    return total ? `全站 ${formatCount(total)} 篇中出场` : '全站收录故事中出场'
  }
  return ''
})
const storySegments = computed(() => {
  const parts = props.mode === 'idol' ? (idolTile('stories')?.parts || []) : (props.globalSummary.storyParts || [])
  const palette = props.mode === 'idol' ? IDOL_PART_COLORS : GLOBAL_PART_COLORS
  const sum = parts.reduce((acc, part) => acc + (Number(part.count) || 0), 0)
  if (!sum) return []
  return parts.map((part, index) => ({
    label: part.label,
    width: `${((Number(part.count) || 0) / sum * 100).toFixed(1)}%`,
    color: palette[index % palette.length],
  }))
})
const storyCaption = computed(() => props.mode === 'idol'
  ? (idolTile('stories')?.meta || '')
  : '主线 · 活动 · 前传 · 个人 · 生日')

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
  const rows = (props.cardFan || []).slice(0, 3)
  if (rows.length) return rows
  return [{ id: 'ph-1', rarity: '' }, { id: 'ph-2', rarity: '' }, { id: 'ph-3', rarity: '' }]
})

const activeCardIndex = ref(0)
const safeCardIndex = computed(() => displayedFan.value.length ? activeCardIndex.value % displayedFan.value.length : 0)
const activeCard = computed(() => displayedFan.value[safeCardIndex.value] || null)
const cardPaused = ref(false)
let cycleTimer = 0

// Double-buffered preloaded crossfade layers so shuffling/cycling never flashes white or blank.
const baseLayer = ref({ src: '', rarity: '', id: '' })
const incomingLayer = ref(null)
const incomingVisible = ref(false)
const shownRarity = computed(() => (incomingVisible.value && incomingLayer.value?.rarity) || activeCard.value?.rarity || baseLayer.value.rarity || '')

let transitionToken = 0
let commitTimer = 0
let raf1 = 0
let raf2 = 0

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
  if (fallback && fallback !== primary) {
    try { return await loadSingleUrl(fallback) } catch {}
  }
  return ''
}

function warmCardQueue(cards) {
  if (typeof Image === 'undefined') return
  for (const card of cards) preloadCardImage(card).catch(() => {})
}

async function transitionToCard(card) {
  const token = ++transitionToken
  const primary = card?.image?.url || card?.image?.full || ''
  if (!primary) return

  if (!baseLayer.value.src) {
    baseLayer.value = { src: primary, rarity: card.rarity || '', id: card.id || '' }
    warmCardQueue(displayedFan.value)
    return
  }

  const resolvedUrl = await preloadCardImage(card)
  if (!resolvedUrl || token !== transitionToken) return
  if (resolvedUrl === baseLayer.value.src && !incomingLayer.value) {
    baseLayer.value = { ...baseLayer.value, rarity: card.rarity || '' }
    return
  }

  clearTransitionTimers()
  incomingLayer.value = { src: resolvedUrl, rarity: card.rarity || '', id: card.id || '' }
  incomingVisible.value = false

  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced || typeof requestAnimationFrame !== 'function') {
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

watch(() => (props.cardFan || []).map(row => row?.id || '').join(','), () => {
  activeCardIndex.value = 0
  warmCardQueue(displayedFan.value)
}, { immediate: true })

watch(activeCard, card => {
  transitionToCard(card)
}, { immediate: true })

onMounted(() => {
  if (typeof window !== 'undefined' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    cycleTimer = window.setInterval(() => {
      if (!cardPaused.value && displayedFan.value.length > 1) {
        activeCardIndex.value = (safeCardIndex.value + 1) % displayedFan.value.length
      }
    }, 4500)
  }
})
onBeforeUnmount(() => {
  if (cycleTimer) clearInterval(cycleTimer)
  clearTransitionTimers()
})

function cycleOrShuffleCard() {
  if (props.mode === 'global') {
    emit('shuffle-cards')
    return
  }
  if (displayedFan.value.length > 1) {
    activeCardIndex.value = (safeCardIndex.value + 1) % displayedFan.value.length
  }
}
</script>

<style scoped>
.bauhaus-stage {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-3);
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
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: var(--gs-space-3);
}
.b-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  padding: var(--gs-space-4);
  overflow: hidden;
  border: 0;
  border-radius: var(--gs-radius-panel);
  background: var(--gs-surface);
  box-shadow: var(--gs-current-shadow);
  color: var(--gs-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform var(--gs-current-motion), box-shadow var(--gs-motion-feedback) var(--gs-motion-ease);
}
.b-tile:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

.b-tile-story {
  grid-column: span 7;
  min-height: 184px;
  background: linear-gradient(155deg, var(--gs-surface) 38%, var(--hero-wash, var(--gs-mint-wash)) 100%);
}
.b-tile-story.is-global-story {
  background: linear-gradient(155deg, var(--gs-surface) 38%, var(--gs-mint-wash) 100%);
}
.b-tile-card {
  grid-column: span 5;
  min-height: 184px;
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
  cursor: default;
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
.shuffle-icon-btn {
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease), transform var(--gs-current-motion);
}
.shuffle-icon-btn.is-spinning { transform: rotate(180deg); }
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
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  line-height: 1.35;
}
.b-tile-sub-avoid {
  max-width: calc(100% - 62px);
}
.b-story-caption {
  line-height: 1.35;
}

/* Story geometric ring + stacked bar */
.b-story-corner-circle {
  position: absolute;
  right: -24px;
  bottom: -24px;
  width: 92px;
  height: 92px;
  border-radius: 50%;
  border: 13px solid color-mix(in srgb, var(--hero-light, var(--gs-mint)) 32%, transparent);
  pointer-events: none;
}
.is-global-story .b-story-corner-circle {
  border-color: color-mix(in srgb, var(--gs-mint) 22%, transparent);
}
.b-story-arc {
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-2);
  margin-top: var(--gs-space-3);
}
.b-story-bar {
  display: flex;
  gap: var(--gs-space-1);
  height: 8px;
  overflow: hidden;
  border-radius: var(--gs-radius-media);
  background: color-mix(in srgb, var(--gs-action-bg) 8%, transparent);
}
.b-stacked-seg { height: 100%; border-radius: var(--gs-radius-media); }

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

/* Quiet idol-only strip */
.idol-only-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-3);
  padding: var(--gs-space-1) var(--gs-space-1) 0;
}
.idol-only-links, .idol-only-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--gs-space-4);
}
.idol-only-btn, .idol-save-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: var(--gs-control-compact);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-medium);
  cursor: pointer;
}
.idol-save-btn {
  color: var(--gs-ink);
  font-weight: var(--gs-weight-semibold);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.idol-only-btn:focus-visible, .idol-save-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

@media (hover: hover) {
  .b-tile:not(.b-tile-hub):hover { transform: translateY(-2px); box-shadow: var(--gs-current-shadow-hover); }
  .b-tile:not(.b-tile-hub):hover .b-tile-arrow { transform: translate(2px, -2px); color: var(--gs-ink); }
  .b-tile-card:hover .card-art-img { transform: scale(1.03); }
  .b-tile-song:hover .b-vinyl-wrap { transform: rotate(28deg); }
  .shuffle-icon-btn:hover { background: var(--gs-action-bg); color: var(--gs-surface); transform: rotate(90deg); }
  .hub-chip:hover { background: var(--gs-paper-2); }
  .idol-only-btn:hover, .idol-save-btn:hover { color: var(--gs-ink); }
}

@media (max-width: 760px) {
  .b-tile { padding: var(--gs-space-3) var(--gs-space-3); }
  .b-tile-card { padding: 0; }
  .b-tile-story, .b-tile-card { grid-column: span 6; min-height: 184px; }
  .b-tile-comm, .b-tile-song { min-height: 108px; }
  .attr-dots { gap: var(--gs-space-1); }
  .attr-icon { width: 13px; height: 13px; }
}

@media (prefers-reduced-motion: reduce) {
  .b-tile, .b-tile-arrow, .card-art-img, .card-dot, .b-vinyl-wrap, .shuffle-icon-btn, .hub-chip { transition: none; }
}
</style>
