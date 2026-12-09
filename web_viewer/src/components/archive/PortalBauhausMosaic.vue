<template>
  <section class="bauhaus-stage" :aria-label="mode === 'idol' ? `${idolName}个人档案几何导览` : '全站档案几何总览'">
    <header class="geo-head">
      <h2 v-if="mode === 'global'" id="portal-global-mosaic-title" class="geo-head-title">全站档案构成 · 几何总览</h2>
      <span v-else class="geo-head-title">{{ idolName }}个人档案 · 几何导览</span>
    </header>

    <div class="b-mosaic">
      <!-- 1. Stories (dominant span-7 tile) -->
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
          <small class="b-tile-sub">{{ storySubtitle }}</small>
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
          <small v-if="storyBreakdown" class="b-tile-sub">{{ storyBreakdown }}</small>
        </span>
      </button>

      <!-- 2. Cards (span-5 tile with real fanned card thumbnails) -->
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
      >
        <span class="b-tile-head">
          <span class="b-tile-label">卡片</span>
          <span class="b-tile-actions">
            <button
              v-if="mode === 'global'"
              type="button"
              class="shuffle-icon-btn"
              aria-label="换一组精选卡面"
              title="换一组精选卡面"
              @click.stop="emit('shuffle-cards')"
              @keydown.enter.stop
              @keydown.space.stop
            >
              <RefreshCw :size="13" aria-hidden="true" />
            </button>
            <ArrowUpRight class="b-tile-arrow" :size="15" aria-hidden="true" />
          </span>
        </span>
        <span class="b-tile-metric">
          <strong class="b-tile-num">{{ cardPrimary }}</strong>
          <span v-if="mode === 'global' && cardAttributeDots.length" class="attr-dots" aria-label="属性分布">
            <span v-for="attr in cardAttributeDots" :key="attr.id" class="attr-item">
              <i class="attr-dot" :style="{ background: attr.color }" aria-hidden="true"></i>{{ formatCount(attr.count) }}
            </span>
          </span>
          <small v-else class="b-tile-sub">{{ idolCardMeta }}</small>
        </span>
        <span class="real-card-fan" :class="{ 'is-shuffling': shuffling }" aria-hidden="true">
          <span
            v-for="(card, index) in displayedFan"
            :key="card.id || index"
            class="fan-card"
            :class="`f${index + 1}`"
          >
            <span class="fan-card-inner">
              <img
                v-if="cardSrc(card)"
                :src="cardSrc(card)"
                alt=""
                loading="lazy"
                decoding="async"
                @error="onCardArtError(card)"
              />
              <span v-if="card.rarity" class="fan-rarity">{{ card.rarity }}</span>
            </span>
          </span>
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
          <small class="b-tile-sub">{{ idolTile('communication')?.meta || '个人聊天 · 电话' }}</small>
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
          <small class="b-tile-sub">历年活动记录<br>历史卡池与报酬</small>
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
          <small class="b-tile-sub">{{ songMeta }}</small>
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
import { computed, reactive } from 'vue'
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
  return props.globalSummary.storySubline || '主线 · 活动 · 个人 · 生日'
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
const storyBreakdown = computed(() => props.mode === 'idol'
  ? (idolTile('stories')?.meta || '')
  : (props.globalSummary.storyMetaLine || ''))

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
  : '分轨试听 · 谱面 · LIVE')

const hubChips = computed(() => props.globalSummary.hubChips || [])

const displayedFan = computed(() => {
  const rows = (props.cardFan || []).slice(0, 3)
  if (rows.length) return rows
  return [{ id: 'ph-1', rarity: '' }, { id: 'ph-2', rarity: '' }, { id: 'ph-3', rarity: '' }]
})

const failedUrls = reactive(new Set())
const deadUrls = reactive(new Set())
function cardSrc(card) {
  const url = card?.image?.url
  if (!url) return ''
  if (failedUrls.has(url)) {
    const full = card.image?.full
    return full && !deadUrls.has(full) ? full : ''
  }
  return url
}
function onCardArtError(card) {
  const url = card?.image?.url
  if (!url) return
  if (!failedUrls.has(url)) failedUrls.add(url)
  else if (card.image?.full) deadUrls.add(card.image.full)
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

.geo-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--gs-space-2);
}
.geo-head-title {
  margin: 0;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  letter-spacing: var(--gs-track-label);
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
  min-height: 170px;
  background: linear-gradient(155deg, var(--gs-surface) 38%, var(--hero-wash, var(--gs-mint-wash)) 100%);
}
.b-tile-story.is-global-story {
  background: linear-gradient(155deg, var(--gs-surface) 38%, var(--gs-mint-wash) 100%);
}
.b-tile-card { grid-column: span 5; min-height: 170px; }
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
.shuffle-icon-btn {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--gs-paper-2);
  color: var(--gs-ink-2);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease), transform var(--gs-current-motion);
}
.shuffle-icon-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.b-tile-arrow {
  flex: none;
  color: var(--gs-ink-3);
  transition: transform var(--gs-motion-feedback) var(--gs-motion-ease);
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

/* Real fanned card thumbnails (top-left badges never clip!) */
.real-card-fan {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 76px;
  margin-top: var(--gs-space-2);
}
.fan-card {
  position: absolute;
  bottom: 0;
  width: 50px;
  height: 66px;
  padding: var(--gs-space-1);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  box-shadow: var(--gs-shadow-1);
  overflow: hidden;
  transition: transform var(--gs-current-motion), opacity var(--gs-motion-feedback) var(--gs-motion-ease);
}
.fan-card-inner {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: var(--gs-radius-media);
  background: linear-gradient(155deg, color-mix(in srgb, var(--gs-action-bg) 28%, var(--gs-paper)), var(--hero-light, var(--gs-mint-wash)));
}
.fan-card img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
}
.fan-rarity {
  position: absolute;
  top: var(--gs-space-1);
  left: var(--gs-space-1);
  padding: 1px var(--gs-space-1);
  border-radius: var(--gs-radius-media);
  background: color-mix(in srgb, var(--gs-action-bg) 84%, transparent);
  color: var(--gs-surface);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-bold);
  line-height: 1;
}
.fan-card.f1 { left: 0; transform: rotate(-8deg) translateY(2px); z-index: 1; }
.fan-card.f2 { left: 24px; transform: rotate(0deg); z-index: 2; }
.fan-card.f3 { left: 48px; transform: rotate(8deg) translateY(3px); z-index: 3; }
.real-card-fan.is-shuffling .fan-card { transform: scale(0.92) translateY(6px); opacity: 0.55; }

.attr-dots {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-2);
  color: var(--gs-ink-3);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.attr-item { display: inline-flex; align-items: center; gap: 3px; }
.attr-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; }

/* Geometric decorations */
.b-comm-circles { position: absolute; right: -10px; bottom: -14px; width: 88px; height: 88px; pointer-events: none; }
.comm-circle-outer { fill: var(--gs-mint); opacity: 0.14; }
.comm-circle-inner { fill: var(--gs-mint-ink); opacity: 0.22; }
.b-calendar-dots { position: absolute; right: 10px; bottom: 10px; width: 56px; height: 42px; opacity: 0.65; pointer-events: none; }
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
  .b-tile-card:hover .fan-card.f1 { transform: rotate(-14deg) translate(-3px, -4px); }
  .b-tile-card:hover .fan-card.f2 { transform: rotate(0deg) translateY(-6px); }
  .b-tile-card:hover .fan-card.f3 { transform: rotate(14deg) translate(3px, -3px); }
  .b-tile-song:hover .b-vinyl-wrap { transform: rotate(28deg); }
  .shuffle-icon-btn:hover { background: var(--gs-action-bg); color: var(--gs-surface); transform: rotate(90deg); }
  .hub-chip:hover { background: var(--gs-paper-2); }
  .idol-only-btn:hover, .idol-save-btn:hover { color: var(--gs-ink); }
}

@media (max-width: 760px) {
  .b-tile { padding: var(--gs-space-3) var(--gs-space-3); }
}

@media (prefers-reduced-motion: reduce) {
  .b-tile, .b-tile-arrow, .fan-card, .b-vinyl-wrap, .shuffle-icon-btn, .hub-chip { transition: none; }
}
</style>
