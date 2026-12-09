<template>
  <section class="almanac-hero" aria-label="315 岁时记">
    <span class="almanac-arc-bg" aria-hidden="true"></span>
    <header class="almanac-top">
      <div class="almanac-date-block">
        <span class="almanac-day-num">{{ dateStamp }}</span>
        <div class="almanac-date-meta">
          <h2 id="portal-almanac-title" class="almanac-eyebrow">315 岁时记 · 那年今日</h2>
          <p class="almanac-subnote">{{ dateSubnote }}</p>
        </div>
      </div>
      <div class="month-stepper" role="group" aria-label="选择月份">
        <button type="button" class="step-btn" aria-label="上个月" @click="emit('step-month', -1)">
          <ChevronLeft :size="16" aria-hidden="true" />
        </button>
        <output class="step-label" aria-live="polite">{{ monthNumber }} 月</output>
        <button type="button" class="step-btn" aria-label="下个月" @click="emit('step-month', 1)">
          <ChevronRight :size="16" aria-hidden="true" />
        </button>
      </div>
    </header>

    <div class="almanac-spotlight">
      <div class="spotlight-bar">
        <div class="spotlight-tabs" role="group" aria-label="当月回顾分类">
          <button
            type="button"
            class="spotlight-tab"
            :class="{ 'is-active': activeTab === 'events' }"
            :aria-pressed="activeTab === 'events'"
            @click="activeTab = 'events'"
          >
            历年活动 <small v-if="almanacMonth">{{ eventItems.length }}</small>
          </button>
          <button
            v-if="showGashaTab"
            type="button"
            class="spotlight-tab"
            :class="{ 'is-active': activeTab === 'gashas' }"
            :aria-pressed="activeTab === 'gashas'"
            @click="activeTab = 'gashas'"
          >
            历年卡池 <small v-if="almanacMonth?.gashaState === 'ready'">{{ gashaItems.length }}</small>
          </button>
        </div>
        <div v-if="activeItems.length > 1" class="spotlight-pager" aria-label="切换条目">
          <button type="button" class="pager-btn" aria-label="上一条回顾" @click="stepSpot(-1)">
            <ChevronLeft :size="14" aria-hidden="true" />
          </button>
          <span class="pager-count">{{ safeSpotIndex + 1 }}/{{ activeItems.length }}</span>
          <button type="button" class="pager-btn" aria-label="下一条回顾" @click="stepSpot(1)">
            <ChevronRight :size="14" aria-hidden="true" />
          </button>
        </div>
      </div>

      <button
        v-if="currentSpot"
        type="button"
        class="spotlight-card"
        :data-archive-focus-id="`portal-almanac-${activeTab === 'gashas' ? 'gasha' : 'event'}:${currentSpot.id}`"
        @click="openSpot(currentSpot)"
      >
        <DomainMediaPreview class="spotlight-banner" :binding="currentSpot.image" :name="currentSpot.title" />
        <span class="spotlight-copy">
          <span class="spotlight-meta">
            <span class="spotlight-year">{{ currentSpotDate }}</span>
            <span v-if="currentSpot.isReprint" class="spotlight-flag">复刻</span>
          </span>
          <strong class="spotlight-title">{{ currentSpot.title }}</strong>
        </span>
        <ArrowUpRight class="spotlight-arrow" :size="16" aria-hidden="true" />
      </button>
      <p v-else class="spotlight-empty" :role="spotStatusRole">{{ spotEmptyText }}</p>
    </div>

    <div class="almanac-birthdays">
      <div class="birthday-ribbon-head">
        <strong>{{ monthNumber }} 月生日偶像 <small v-if="almanacMonth">{{ birthdayItems.length }}</small></strong>
        <span v-if="birthdayItems.length">点击进入生日剧情</span>
      </div>
      <div v-if="birthdayItems.length" class="birthday-list">
        <button
          v-for="birthday in birthdayItems"
          :key="birthday.idolCode"
          type="button"
          class="birthday-chip"
          :data-archive-focus-id="`portal-birthday:${birthday.idolCode}`"
          @click="emit('open-result', { target: birthdayCollectionTarget(birthday.idolCode) })"
        >
          <ArchiveIdolAvatar
            :idol-code="birthday.idolCode"
            :accent-color="idolColor(birthday.idolCode)"
            ring="identity"
            :size="30"
            decorative
          />
          <span class="birthday-chip-copy">
            <strong>{{ resolvedIdolName(birthday.idolCode) }}</strong>
            <small :class="{ 'is-soon': isBirthdaySoon(birthday) }">{{ birthdayDateLabel(birthday) }}</small>
          </span>
        </button>
      </div>
      <p v-else class="birthday-empty">{{ loading || !almanacMonth ? '正在读取当月生日…' : '这个月没有偶像过生日。' }}</p>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowUpRight, ChevronLeft, ChevronRight } from '@lucide/vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import DomainMediaPreview from './DomainMediaPreview.vue'
import { almanacEventDate, almanacEventTarget, almanacGashaTarget, birthdayCollectionTarget, japanMonthDay } from '../../presentation/PortalAlmanac.js'

const props = defineProps({
  almanacMonth: { type: Object, default: null },
  monthNumber: { type: Number, required: true },
  idols: { type: Array, default: () => [] },
  idolName: { type: Function, default: () => '' },
  loading: Boolean,
})
const emit = defineEmits(['step-month', 'open-result'])

const pad2 = value => String(value).padStart(2, '0')
const todayJst = computed(() => japanMonthDay(Math.floor(Date.now() / 1000)))
const isCurrentMonth = computed(() => props.monthNumber === todayJst.value.month)
const dateStamp = computed(() => isCurrentMonth.value ? `${pad2(todayJst.value.month)}.${pad2(todayJst.value.day)}` : `${pad2(props.monthNumber)}月`)
const dateSubnote = computed(() => isCurrentMonth.value ? `今日 · ${props.monthNumber} 月岁时纪念` : `历年 ${props.monthNumber} 月活动与寿星`)

const activeTab = ref('events')
const spotIndex = ref(0)

const eventItems = computed(() => props.almanacMonth?.events || [])
const gashaItems = computed(() => props.almanacMonth?.gashas || [])
const birthdayItems = computed(() => props.almanacMonth?.birthdays || [])
const showGashaTab = computed(() => props.almanacMonth?.gashaState !== 'unavailable')
const activeItems = computed(() => activeTab.value === 'gashas' ? gashaItems.value : eventItems.value)
const safeSpotIndex = computed(() => activeItems.value.length ? spotIndex.value % activeItems.value.length : 0)
const currentSpot = computed(() => activeItems.value[safeSpotIndex.value] || null)
const currentSpotDate = computed(() => {
  if (!currentSpot.value) return ''
  const timestamp = activeTab.value === 'gashas' ? currentSpot.value.startAt : currentSpot.value.releaseAt
  return almanacEventDate(timestamp)
})
const spotStatusRole = computed(() => (props.loading || !props.almanacMonth || (activeTab.value === 'gashas' && props.almanacMonth?.gashaState === 'loading')) ? 'status' : undefined)
const spotEmptyText = computed(() => {
  if (props.loading || !props.almanacMonth) return '正在读取当月开幕记录…'
  if (activeTab.value === 'gashas') return props.almanacMonth.gashaState === 'loading' ? '正在读取卡池…' : '这个月还没有开过卡池。'
  return '这个月还没有开过活动。'
})

watch([() => props.monthNumber, activeTab], () => { spotIndex.value = 0 })
watch(showGashaTab, allowed => { if (!allowed && activeTab.value === 'gashas') activeTab.value = 'events' })

function stepSpot(delta) {
  if (!activeItems.value.length) return
  spotIndex.value = (safeSpotIndex.value + delta + activeItems.value.length) % activeItems.value.length
}

function openSpot(item) {
  const target = activeTab.value === 'gashas' ? almanacGashaTarget(item.id) : almanacEventTarget(item.id)
  emit('open-result', { target })
}

const idolById = computed(() => new Map((props.idols || []).map(row => [row.id, row])))
const idolColor = code => idolById.value.get(code)?.color || ''
const resolvedIdolName = code => props.idolName(code, idolById.value.get(code)?.name) || idolById.value.get(code)?.name || code

function isBirthdaySoon(birthday) {
  if (!isCurrentMonth.value) return false
  const diff = birthday.day - todayJst.value.day
  return diff >= 0 && diff <= 7
}

function birthdayDateLabel(birthday) {
  const base = `${birthday.month}/${pad2(birthday.day)}`
  if (!isCurrentMonth.value) return base
  const diff = birthday.day - todayJst.value.day
  if (diff === 0) return `${base} · 今天`
  if (diff > 0 && diff <= 7) return `${base} · ${diff}天后`
  return base
}
</script>

<style scoped>
.almanac-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--gs-space-4);
  min-width: 0;
  padding: var(--gs-space-5);
  border-radius: var(--gs-radius-panel);
  background: linear-gradient(155deg, var(--gs-surface) 42%, var(--gs-mint-wash) 100%);
  box-shadow: var(--gs-current-shadow);
  overflow: hidden;
}
.almanac-hero *, .almanac-hero *::before, .almanac-hero *::after { box-sizing: border-box; }
.almanac-arc-bg {
  position: absolute;
  top: -36px;
  right: -36px;
  width: 136px;
  height: 136px;
  border-radius: 50%;
  border: 20px solid color-mix(in srgb, var(--gs-mint) 12%, transparent);
  pointer-events: none;
}

.almanac-top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--gs-space-3);
}
.almanac-date-block {
  display: flex;
  align-items: baseline;
  gap: var(--gs-space-3);
  min-width: 0;
}
.almanac-day-num {
  flex: none;
  color: var(--gs-ink);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-display);
  font-weight: var(--gs-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: 0.95;
  letter-spacing: -0.02em;
}
.almanac-date-meta {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-1);
  min-width: 0;
}
.almanac-eyebrow {
  margin: 0;
  color: var(--gs-mint-ink);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-bold);
  line-height: 1.3;
}
.almanac-subnote {
  margin: 0;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.month-stepper {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-1);
  padding: var(--gs-space-1);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  box-shadow: inset 0 0 0 1px var(--gs-line);
}
.step-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--gs-radius-media);
  background: transparent;
  color: var(--gs-ink-2);
  cursor: pointer;
}
.step-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.step-label {
  min-width: 40px;
  color: var(--gs-ink);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-bold);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.almanac-spotlight {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-3);
  padding: var(--gs-space-3) var(--gs-space-4);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
}
.spotlight-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-3);
}
.spotlight-tabs {
  display: inline-flex;
  gap: var(--gs-space-1);
  padding: var(--gs-space-1);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper-2);
}
.spotlight-tab {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: 26px;
  padding: 0 var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-media);
  background: transparent;
  color: var(--gs-ink-3);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
  white-space: nowrap;
}
.spotlight-tab small { font-family: var(--gs-font-stage); font-weight: var(--gs-weight-regular); font-variant-numeric: tabular-nums; }
.spotlight-tab.is-active {
  background: var(--gs-surface);
  color: var(--gs-ink);
  box-shadow: var(--gs-shadow-1);
}
.spotlight-tab:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.spotlight-pager {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-2);
  color: var(--gs-ink-3);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-variant-numeric: tabular-nums;
}
.pager-btn {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--gs-radius-media);
  background: var(--gs-surface);
  color: var(--gs-ink-2);
  box-shadow: var(--gs-shadow-1);
  cursor: pointer;
}
.pager-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

.spotlight-card {
  display: grid;
  grid-template-columns: 116px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--gs-space-3);
  width: 100%;
  min-height: 64px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.spotlight-card:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.spotlight-banner {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 116px;
  height: 63px;
  margin: 0;
  overflow: hidden;
  border-radius: var(--gs-radius-media);
  background: var(--gs-paper-2);
}
.spotlight-banner :deep(img) { display: block; width: 100%; height: 100%; margin: 0; object-fit: cover; }
.spotlight-banner :deep(figcaption), .spotlight-banner :deep(.domain-resource-empty span) { display: none; }
.spotlight-copy {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-1);
  min-width: 0;
}
.spotlight-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--gs-space-2);
}
.spotlight-year {
  padding: var(--gs-space-1) var(--gs-space-2);
  border-radius: var(--gs-radius-media);
  background: var(--gs-mint-wash);
  color: var(--gs-mint-ink);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-bold);
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.spotlight-flag {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}
.spotlight-title {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: var(--gs-ink);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  line-height: 1.4;
}
.spotlight-arrow { flex: none; color: var(--gs-ink-3); }
.spotlight-empty, .birthday-empty {
  margin: 0;
  padding: var(--gs-space-3) 0;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}

.almanac-birthdays {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-3);
  padding-top: var(--gs-space-3);
  border-top: 1px solid var(--gs-line);
}
.birthday-ribbon-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-2);
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}
.birthday-ribbon-head strong { color: var(--gs-ink-2); font-weight: var(--gs-weight-semibold); }
.birthday-ribbon-head small { margin-left: var(--gs-space-1); color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-weight: var(--gs-weight-regular); }
.birthday-list {
  display: flex;
  gap: var(--gs-space-3);
  overflow-x: auto;
  padding: 2px 1px;
  scrollbar-width: none;
}
.birthday-list::-webkit-scrollbar { display: none; }
.birthday-chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-2);
  min-height: 40px;
  padding: var(--gs-space-1) var(--gs-space-4) var(--gs-space-1) var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  box-shadow: var(--gs-shadow-1);
  color: var(--gs-ink);
  font: inherit;
  cursor: pointer;
  transition: transform var(--gs-motion-feedback) var(--gs-motion-ease);
}
.birthday-chip:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.birthday-chip-copy {
  display: flex;
  flex-direction: column;
  text-align: left;
  line-height: 1.25;
}
.birthday-chip-copy strong { color: var(--gs-ink); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-semibold); white-space: nowrap; }
.birthday-chip-copy small { color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-size: var(--gs-text-meta); font-variant-numeric: tabular-nums; white-space: nowrap; }
.birthday-chip-copy small.is-soon { color: var(--gs-mint-ink); font-weight: var(--gs-weight-bold); }

@media (hover: hover) {
  .step-btn:hover, .pager-btn:hover { background: var(--gs-surface); color: var(--gs-ink); }
  .spotlight-tab:not(.is-active):hover { color: var(--gs-ink); }
  .spotlight-card:hover .spotlight-title, .spotlight-card:hover .spotlight-arrow { color: var(--gs-mint-ink); }
  .birthday-chip:hover { transform: translateY(-1px); box-shadow: var(--gs-current-shadow-hover); }
}

@media (max-width: 760px) {
  .almanac-hero { padding: var(--gs-space-4); }
  .almanac-day-num { font-size: var(--gs-text-title); }
  .almanac-eyebrow { white-space: nowrap; }
  .almanac-subnote { white-space: normal; }
  .almanac-spotlight { padding: var(--gs-space-3); }
  .spotlight-card { grid-template-columns: 102px minmax(0, 1fr) auto; }
  .spotlight-banner { width: 102px; height: 55px; }
}

@media (prefers-reduced-motion: reduce) {
  .birthday-chip { transition: none; }
}
</style>
