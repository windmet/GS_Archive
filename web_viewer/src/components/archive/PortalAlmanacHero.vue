<template>
  <section class="almanac-hero" aria-label="315 岁时记">
    <!-- 1. Pure-white de-noised top bar & inline horizontal month scrubber -->
    <header class="almanac-top">
      <div class="almanac-head-row">
        <h2 id="portal-almanac-title" class="almanac-eyebrow">315 岁时记 · 那年今日</h2>
        <button
          type="button"
          class="almanac-today-btn"
          :class="{ 'is-current': isCurrentMonth }"
          :aria-current="isCurrentMonth ? 'date' : undefined"
          @click="!isCurrentMonth && emit('select-month', todayJst.month)"
        >
          {{ isCurrentMonth ? `今日 ${pad2(todayJst.month)}.${pad2(todayJst.day)}` : `回到今日 ${pad2(todayJst.month)}.${pad2(todayJst.day)}` }}
        </button>
      </div>

      <div class="month-scrubber-wrap">
        <div class="scrubber-fade scrubber-fade-left" :class="{ 'is-visible': canScrubLeft }">
          <button
            type="button"
            class="scrubber-step-btn"
            aria-label="向左滚动月份"
            title="向左滚动月份（也支持鼠标滚轮）"
            :tabindex="canScrubLeft ? 0 : -1"
            @click="scrollMonthRail(-1)"
          >
            <ChevronLeft :size="15" aria-hidden="true" />
          </button>
        </div>

        <div
          ref="scrubberRef"
          class="month-scrubber"
          role="tablist"
          aria-label="选择月份"
          @scroll="updateScrubberEdges"
          @wheel="onMonthWheel"
        >
          <button
            v-for="entry in monthGridItems"
            :key="entry.month"
            type="button"
            role="tab"
            class="scrub-btn"
            :class="{ 'is-active': entry.month === monthNumber }"
            :aria-selected="entry.month === monthNumber"
            :data-month="entry.month"
            @click="emit('select-month', entry.month)"
          >
            <span class="scrub-top">
              <span class="scrub-num">{{ pad2(entry.month) }}月</span>
              <span v-if="entry.month === todayJst.month" class="scrub-today-dot" aria-hidden="true"></span>
            </span>
            <span v-if="entry.birthdayColors.length" class="scrub-dots" aria-hidden="true">
              <span
                v-for="(color, idx) in entry.birthdayColors"
                :key="`${entry.month}-${idx}`"
                class="scrub-dot"
                :style="{ background: color }"
              ></span>
            </span>
          </button>
        </div>

        <div class="scrubber-fade scrubber-fade-right" :class="{ 'is-visible': canScrubRight }">
          <button
            type="button"
            class="scrubber-step-btn"
            aria-label="向右滚动月份"
            title="向右滚动月份（也支持鼠标滚轮）"
            :tabindex="canScrubRight ? 0 : -1"
            @click="scrollMonthRail(1)"
          >
            <ChevronRight :size="15" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>

    <!-- 2. Emotional hook: monthly birthdays (single brand-mint highlight reserved strictly for upcoming birthdays) -->
    <div class="almanac-birthdays">
      <div class="birthday-ribbon-head">
        <strong>本月寿星 <small v-if="almanacMonth">{{ birthdayItems.length }}</small></strong>
      </div>
      <div v-if="birthdayItems.length" ref="birthdayListRef" class="birthday-list">
        <button
          v-for="birthday in birthdayItems"
          :key="birthday.idolCode"
          type="button"
          class="birthday-chip"
          :class="{ 'is-soon': isBirthdaySoon(birthday) }"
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
      <GsLoadingIndicator v-else-if="loading || !almanacMonth" class="birthday-empty" variant="text" message="正在读取当月生日…" />
      <p v-else class="birthday-empty">这个月没有偶像过生日。</p>
    </div>

    <!-- 3. De-noised scannable feed (neutral ink tabs, full-width titles without trailing arrow glyphs) -->
    <div class="almanac-spotlight">
      <div v-if="isCurrentMonth" class="birthday-ribbon-head"><strong>历年今日进行中 <small>{{ pad2(monthNumber) }}/{{ pad2(todayJst.day) }}</small></strong></div>
      <div class="spotlight-bar">
        <div class="spotlight-tabs" role="tablist" aria-label="当月回顾分类">
          <button
            type="button"
            role="tab"
            class="spotlight-tab"
            :class="{ 'is-active': activeTab === 'all' }"
            :aria-selected="activeTab === 'all'"
            @click="activeTab = 'all'"
          >
            全部 <small v-if="almanacMonth">{{ spotlightItems.length }}</small>
          </button>
          <button
            type="button"
            role="tab"
            class="spotlight-tab"
            :class="{ 'is-active': activeTab === 'events' }"
            :aria-selected="activeTab === 'events'"
            @click="activeTab = 'events'"
          >
            活动 <small v-if="almanacMonth">{{ spotlightEvents.length }}</small>
          </button>
          <button
            v-if="showGashaTab"
            type="button"
            role="tab"
            class="spotlight-tab"
            :class="{ 'is-active': activeTab === 'gashas' }"
            :aria-selected="activeTab === 'gashas'"
            @click="activeTab = 'gashas'"
          >
            卡池 <small v-if="almanacMonth?.gashaState === 'ready'">{{ spotlightGashas.length }}</small>
          </button>
        </div>
      </div>

      <div v-if="previewItems.length" class="spotlight-list">
        <button
          v-for="item in previewItems"
          :key="`${item.kindType}:${item.id}@${item.sortAt}`"
          type="button"
          class="spotlight-card"
          :data-archive-focus-id="`portal-almanac-${item.kindType}:${item.id}@${item.sortAt}`"
          @click="openSpot(item)"
        >
          <DomainMediaPreview class="spotlight-banner" :binding="item.image" :name="item.title" />
          <span class="spotlight-copy">
            <span class="spotlight-meta">
              <span v-if="activeTab === 'all'" class="spotlight-kind">
                {{ item.kindType === 'gasha' ? '卡池' : '活动' }}
              </span>
              <span class="spotlight-year">{{ almanacEventDate(item.sortAt) }}<template v-if="isCurrentMonth && item.endAt"> – {{ almanacEventDate(item.endAt) }}</template></span>
              <span v-if="item.isReprint" class="spotlight-flag">复刻</span>
            </span>
            <strong class="spotlight-title">{{ item.title }}</strong>
          </span>
        </button>
      </div>
      <GsLoadingIndicator v-else-if="spotLoading" class="spotlight-empty" variant="text" :message="spotEmptyText" />
      <p v-else class="spotlight-empty">{{ spotEmptyText }}</p>

      <!-- 4. Single progressive disclosure exit -->
      <button
        v-if="monthItems(activeTab).length > previewItems.length"
        type="button"
        class="almanac-expand-btn"
        @click="openFullArchive"
      >
        <span>展开 {{ pad2(monthNumber) }} 月{{ activeTab === 'events' ? '活动' : activeTab === 'gashas' ? '卡池' : '全部' }}档案（共 {{ monthItems(activeTab).length }} 项）</span>
        <ChevronRight :size="14" aria-hidden="true" />
      </button>
    </div>

    <!-- Full month timeline dialog / bottom sheet -->
    <ArchiveTerminalDialog
      :class="{ 'filter-sheet': isPhone }"
      :swipe-dismiss="isPhone"
      :open="fullArchiveOpen"
      :title="`${pad2(monthNumber)}月 全部历年档案`"
      title-id="portal-almanac-full-title"
      @close="fullArchiveOpen = false"
    >
      <div class="sheet-tabs" role="tablist" aria-label="全览筛选">
        <button
          type="button"
          role="tab"
          class="spotlight-tab"
          :class="{ 'is-active': sheetTab === 'all' }"
          :aria-selected="sheetTab === 'all'"
          @click="sheetTab = 'all'"
        >
          全部 <small>{{ allItems.length }}</small>
        </button>
        <button
          type="button"
          role="tab"
          class="spotlight-tab"
          :class="{ 'is-active': sheetTab === 'events' }"
          :aria-selected="sheetTab === 'events'"
          @click="sheetTab = 'events'"
        >
          活动 <small>{{ eventItems.length }}</small>
        </button>
        <button
          v-if="showGashaTab"
          type="button"
          role="tab"
          class="spotlight-tab"
          :class="{ 'is-active': sheetTab === 'gashas' }"
          :aria-selected="sheetTab === 'gashas'"
          @click="sheetTab = 'gashas'"
        >
          卡池 <small>{{ gashaItems.length }}</small>
        </button>
      </div>
      <div v-if="sheetYearGroups.length" class="sheet-years">
        <section v-for="group in sheetYearGroups" :key="group.year" class="sheet-year-group">
          <header class="sheet-year-head">
            <strong>{{ group.year }} 年</strong>
            <span>{{ group.items.length }} 项</span>
          </header>
          <div class="sheet-year-list">
            <button
              v-for="item in group.items"
              :key="`sheet:${item.kindType}:${item.id}@${item.sortAt}`"
              type="button"
              class="spotlight-card"
              @click="openSpotFromSheet(item)"
            >
              <DomainMediaPreview class="spotlight-banner" :binding="item.image" :name="item.title" />
              <span class="spotlight-copy">
                <span class="spotlight-meta">
                  <span class="spotlight-kind">{{ item.kindType === 'gasha' ? '卡池' : '活动' }}</span>
                  <span class="spotlight-year">{{ almanacEventDate(item.sortAt) }}<template v-if="isCurrentMonth && item.endAt"> – {{ almanacEventDate(item.endAt) }}</template></span>
                  <span v-if="item.isReprint" class="spotlight-flag">复刻</span>
                </span>
                <strong class="spotlight-title">{{ item.title }}</strong>
              </span>
            </button>
          </div>
        </section>
      </div>
      <p v-else class="spotlight-empty">这个月份当前筛选下暂无记录。</p>
    </ArchiveTerminalDialog>
  </section>
</template>

<script setup>
import { eventText } from './useArchiveEventText.js'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useHorizontalEdgeFade } from '../../composables/useHorizontalEdgeFade.js'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import DomainMediaPreview from './DomainMediaPreview.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import GsLoadingIndicator from '../GsLoadingIndicator.vue'
import periods from '../../presentation/almanacPeriods.json'
import { gashaText } from './useArchiveGashaText.js'
import { almanacRunOnDay, ALMANAC_MONTHS, almanacEventDate, almanacEventTarget, almanacGashaTarget, birthdayCollectionTarget, japanMonthDay } from '../../presentation/PortalAlmanac.js'

const props = defineProps({
  almanacMonth: { type: Object, default: null },
  almanac: { type: Object, default: null },
  almanacGashas: { type: Object, default: null },
  monthNumber: { type: Number, required: true },
  idols: { type: Array, default: () => [] },
  idolName: { type: Function, default: () => '' },
  loading: Boolean,
})
const emit = defineEmits(['step-month', 'select-month', 'open-result'])

const JST_OFFSET_SECONDS = 9 * 3600
const pad2 = value => String(value).padStart(2, '0')
const jstYear = unixSeconds => new Date((Number(unixSeconds) + JST_OFFSET_SECONDS) * 1000).getUTCFullYear()

const todayJst = computed(() => japanMonthDay(Math.floor(Date.now() / 1000)))
const isCurrentMonth = computed(() => props.monthNumber === todayJst.value.month)

const isPhone = ref(false)
let phoneQuery = null
function syncPhoneState() {
  if (phoneQuery) isPhone.value = phoneQuery.matches
}
onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    phoneQuery = window.matchMedia('(max-width: 760px)')
    isPhone.value = phoneQuery.matches
    if (typeof phoneQuery.addEventListener === 'function') phoneQuery.addEventListener('change', syncPhoneState)
  }
  if (typeof ResizeObserver !== 'undefined' && scrubberRef.value) {
    scrubberResizeObserver = new ResizeObserver(updateScrubberEdges)
    scrubberResizeObserver.observe(scrubberRef.value)
  }
  nextTick(() => {
    scrollActiveMonthIntoView(false)
    updateScrubberEdges()
  })
})
onBeforeUnmount(() => {
  if (phoneQuery && typeof phoneQuery.removeEventListener === 'function') {
    phoneQuery.removeEventListener('change', syncPhoneState)
  }
  if (scrubberResizeObserver) {
    scrubberResizeObserver.disconnect()
    scrubberResizeObserver = null
  }
})

const scrubberRef = ref(null)
const birthdayListRef = ref(null)
useHorizontalEdgeFade(birthdayListRef, [() => props.monthNumber])
const canScrubLeft = ref(false)
const canScrubRight = ref(false)
let scrubberResizeObserver = null

function updateScrubberEdges() {
  const el = scrubberRef.value
  if (!el) {
    canScrubLeft.value = false
    canScrubRight.value = false
    return
  }
  canScrubLeft.value = el.scrollLeft > 4
  canScrubRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
}

function scrollMonthRail(direction) {
  const el = scrubberRef.value
  if (!el) return
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  el.scrollBy({ left: direction * 210, behavior: reduced ? 'auto' : 'smooth' })
}

function onMonthWheel(event) {
  const el = scrubberRef.value
  if (!el) return
  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
    event.preventDefault()
    el.scrollLeft += event.deltaY
  }
}

function scrollActiveMonthIntoView(smooth = true) {
  const el = scrubberRef.value
  if (!el || typeof window === 'undefined') return
  const target = el.querySelector(`[data-month="${props.monthNumber}"]`)
  if (!target || typeof target.scrollIntoView !== 'function') return
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ inline: 'center', block: 'nearest', container: 'nearest', behavior: smooth && !reduced ? 'smooth' : 'auto' })
  setTimeout(updateScrubberEdges, 140)
}
watch(() => props.monthNumber, () => {
  nextTick(() => scrollActiveMonthIntoView(true))
})

const activeTab = ref('all')
const sheetTab = ref('all')
const fullArchiveOpen = ref(false)

const showGashaTab = computed(() => props.almanacMonth?.gashaState !== 'unavailable')
const birthdayItems = computed(() => props.almanacMonth?.birthdays || [])
// Include earlier openings that still ran on this date in a historical year.
function collectRuns(kindType) {
  const isEvent = kindType === 'event'
  const months = isEvent ? props.almanac?.months : props.almanacGashas?.months
  return Object.entries(months || {}).flatMap(([month, value]) => {
    const rows = isEvent ? value.events : value
    return rows.flatMap(item => {
      const sortAt = isEvent ? item.releaseAt : item.startAt
      const endAt = periods[`${kindType}:${item.id}@${sortAt}`]
      const onDay = isCurrentMonth.value && almanacRunOnDay(sortAt, endAt, props.monthNumber, todayJst.value.day)
      if (!onDay && Number(month) !== props.monthNumber) return []
      return [{ ...item, title: isEvent ? eventText(item.title, isPhone.value) : gashaText(item.title), kindType, sortAt, endAt, onDay }]
    })
  }).sort(compareRuns)
}
function compareRuns(a, b) {
  return b.sortAt - a.sortAt || a.kindType.localeCompare(b.kindType) || String(a.id).localeCompare(String(b.id))
}
const eventItems = computed(() => collectRuns('event'))
const gashaItems = computed(() => collectRuns('gasha'))
const allItems = computed(() => [...eventItems.value, ...gashaItems.value].sort(compareRuns))
function monthItems(tab) {
  return tab === 'events' ? eventItems.value : tab === 'gashas' ? gashaItems.value : allItems.value
}
const spotlightItems = computed(() => isCurrentMonth.value ? allItems.value.filter(row => row.onDay) : allItems.value)
const spotlightEvents = computed(() => spotlightItems.value.filter(row => row.kindType === 'event'))
const spotlightGashas = computed(() => spotlightItems.value.filter(row => row.kindType === 'gasha'))
const previewItems = computed(() => {
  const rows = activeTab.value === 'events' ? spotlightEvents.value : activeTab.value === 'gashas' ? spotlightGashas.value : spotlightItems.value
  return isCurrentMonth.value ? rows : rows.slice(0, 2)
})

const sheetYearGroups = computed(() => {
  const rows = monthItems(sheetTab.value)
  const grouped = new Map()
  for (const item of rows) {
    const year = jstYear(item.sortAt)
    if (!grouped.has(year)) grouped.set(year, [])
    grouped.get(year).push(item)
  }
  return [...grouped.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, items]) => ({ year, items }))
})

const monthGridItems = computed(() => ALMANAC_MONTHS.map(month => {
  const row = props.almanac?.months?.[month]
  const eventsCount = Array.isArray(row?.events) ? row.events.length : 0
  const gashasCount = Array.isArray(props.almanacGashas?.months?.[month]) ? props.almanacGashas.months[month].length : 0
  const archiveCount = eventsCount + gashasCount
  const birthdayColors = (Array.isArray(row?.birthdays) ? row.birthdays : [])
    .map(b => idolColor(b.idolCode))
    .filter(Boolean)
  return {
    month,
    eventCount: eventsCount,
    archiveCount,
    birthdayCount: Array.isArray(row?.birthdays) ? row.birthdays.length : 0,
    birthdayColors,
  }
}))

const spotLoading = computed(() => props.loading || !props.almanacMonth || (activeTab.value !== 'events' && props.almanacMonth?.gashaState === 'loading'))
const spotEmptyText = computed(() => {
  if (props.loading || !props.almanacMonth) return '正在读取当月开幕记录…'
  if (isCurrentMonth.value) {
    if (activeTab.value !== 'events' && props.almanacMonth.gashaState === 'loading') return '正在读取卡池…'
    return '历年这一天没有收录到进行中的' + ({ all: '活动或卡池', events: '活动', gashas: '卡池' })[activeTab.value] + '。'
  }
  if (activeTab.value === 'gashas') return props.almanacMonth.gashaState === 'loading' ? '正在读取卡池…' : '这个月还没有开过卡池。'
  if (activeTab.value === 'events') return '这个月还没有开过活动。'
  return '这个月还没有档案记录。'
})

watch(showGashaTab, allowed => {
  if (!allowed && activeTab.value === 'gashas') activeTab.value = 'all'
  if (!allowed && sheetTab.value === 'gashas') sheetTab.value = 'all'
})

function openFullArchive() {
  sheetTab.value = activeTab.value
  fullArchiveOpen.value = true
}
function openSpot(item) {
  const target = item.kindType === 'gasha' ? almanacGashaTarget(item.id) : almanacEventTarget(item.id)
  emit('open-result', { target })
}
function openSpotFromSheet(item) {
  fullArchiveOpen.value = false
  openSpot(item)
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
  gap: var(--gs-space-3);
  min-width: 0;
  padding: var(--gs-space-5);
  border-radius: var(--gs-radius-panel);
  background: var(--gs-surface);
  box-shadow: var(--gs-current-shadow);
  overflow: hidden;
}
.almanac-hero *, .almanac-hero *::before, .almanac-hero *::after { box-sizing: border-box; }

.almanac-top {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-3);
}
.almanac-head-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-1) var(--gs-space-2);
  min-width: 0;
}
.almanac-eyebrow {
  margin: 0;
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-bold);
  line-height: 1.3;
  white-space: nowrap;
}
.almanac-today-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  min-height: 28px;
  padding: 0 var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-mint-ink);
  font: inherit;
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.almanac-today-btn.is-current {
  background: transparent;
  color: var(--gs-ink-3);
  cursor: default;
}
.almanac-today-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

/* Horizontal 12-month scrubber with desktop mouse stepper + fade edges */
.month-scrubber-wrap {
  position: relative;
}
.scrubber-fade {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 38px;
  z-index: 2;
  display: flex;
  align-items: center;
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--gs-motion-feedback) var(--gs-motion-ease);
}
.scrubber-fade.is-visible {
  opacity: 1;
}
.scrubber-fade-left {
  left: 0;
  justify-content: flex-start;
  background: linear-gradient(90deg, var(--gs-surface) 55%, transparent 100%);
}
.scrubber-fade-right {
  right: 0;
  justify-content: flex-end;
  background: linear-gradient(270deg, var(--gs-surface) 55%, transparent 100%);
}
.scrubber-step-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--gs-line);
  border-radius: 50%;
  background: var(--gs-surface);
  color: var(--gs-ink);
  box-shadow: var(--gs-shadow-1);
  pointer-events: none;
  cursor: pointer;
  transition: border-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.scrubber-fade.is-visible .scrubber-step-btn {
  pointer-events: auto;
}
.scrubber-step-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
@media (hover: hover) and (pointer: fine) {
  .scrubber-step-btn:hover {
    border-color: var(--gs-rule);
    color: var(--gs-ink);
    background: var(--gs-hover);
  }
}
.month-scrubber {
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  overflow-x: auto;
  padding: 2px 1px;
  scrollbar-width: none;
}
.month-scrubber::-webkit-scrollbar { display: none; }
.scrub-btn {
  display: inline-flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 54px;
  padding: var(--gs-space-2) var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-ink-2);
  font: inherit;
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.scrub-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.scrub-top {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
}
.scrub-num {
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
  white-space: nowrap;
}
.scrub-today-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--gs-mint);
}
.scrub-dots {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.scrub-dot {
  flex: none;
  width: 5px;
  height: 5px;
  border-radius: 50%;
}
.scrub-btn.is-active {
  background: var(--gs-action-bg);
  color: var(--gs-action-ink);
}
.scrub-btn.is-active .scrub-dot {
  box-shadow: 0 0 0 1px color-mix(in oklab, var(--gs-action-ink) 35%, transparent);
}

/* Emotional hook: birthdays (only upcoming birthday wears mint focus accent) */
.almanac-birthdays {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-2);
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
.birthday-ribbon-head strong { color: var(--gs-ink); font-weight: var(--gs-weight-semibold); }
.birthday-ribbon-head small { margin-left: var(--gs-space-1); color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-weight: var(--gs-weight-regular); }
.birthday-list {
  display: flex;
  gap: var(--gs-space-2);
  overflow-x: auto;
  padding: 2px 0;
  scrollbar-width: none;
}
.birthday-list:is([data-fade="left"], [data-fade="both"]) { --fade-left: 24px; }
.birthday-list:is([data-fade="right"], [data-fade="both"]) { --fade-right: 24px; }
.birthday-list:not([data-fade="none"]):not(:has(:focus-visible)) {
  -webkit-mask-image: linear-gradient(to right, transparent, black var(--fade-left, 0px), black calc(100% - var(--fade-right, 0px)), transparent);
  mask-image: linear-gradient(to right, transparent, black var(--fade-left, 0px), black calc(100% - var(--fade-right, 0px)), transparent);
}
.birthday-list::-webkit-scrollbar { display: none; }
.birthday-chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-2);
  min-height: 38px;
  padding: var(--gs-space-1) var(--gs-space-3) var(--gs-space-1) var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-ink);
  font: inherit;
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.birthday-chip.is-soon {
  background: var(--gs-mint-wash);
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

/* Scannable feed */
.almanac-spotlight {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-2);
  padding-top: var(--gs-space-3);
  border-top: 1px solid var(--gs-line);
}
.spotlight-bar, .sheet-tabs {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--gs-space-3);
  border-bottom: 1px solid var(--gs-line);
}
.sheet-tabs {
  justify-content: flex-start;
  gap: var(--gs-space-4);
  margin-bottom: var(--gs-space-4);
}
.spotlight-tabs {
  display: inline-flex;
  gap: var(--gs-space-4);
}
.spotlight-tab {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: 28px;
  margin-bottom: -1px;
  padding: 0 var(--gs-space-1) var(--gs-space-2);
  border: 0;
  border-bottom: 2px solid transparent;
  border-radius: 0;
  background: transparent;
  color: var(--gs-ink-3);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--gs-motion-feedback) var(--gs-motion-ease), border-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.spotlight-tab small { color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-weight: var(--gs-weight-regular); font-variant-numeric: tabular-nums; }
.spotlight-tab.is-active {
  border-bottom-color: var(--gs-mint);
  color: var(--gs-ink);
}
.spotlight-tab:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

.spotlight-list, .sheet-year-list {
  display: flex;
  flex-direction: column;
}
.spotlight-card {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: var(--gs-space-3);
  width: 100%;
  min-height: 52px;
  padding: var(--gs-space-2) 0;
  border: 0;
  border-bottom: 1px solid var(--gs-line);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.spotlight-card:last-child { border-bottom: 0; }
.spotlight-card:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.spotlight-banner {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 52px;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: hidden;
  border-radius: var(--gs-radius-media);
  background: var(--gs-paper-2);
}
.spotlight-banner :deep(img) { display: block; width: 100%; height: 100%; min-height: 0; max-height: none; margin: 0; object-fit: contain; }
.spotlight-banner :deep(figcaption), .spotlight-banner :deep(.domain-resource-empty span) { display: none; }
.spotlight-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.spotlight-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--gs-space-2);
}
.spotlight-kind {
  padding: 0 var(--gs-space-1);
  border-radius: var(--gs-radius-media);
  background: var(--gs-paper);
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  line-height: 1.3;
}
.spotlight-year {
  color: var(--gs-ink-3);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  line-height: 1.2;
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
  line-height: 1.35;
  transition: color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.spotlight-empty, .birthday-empty {
  margin: 0;
  padding: var(--gs-space-3) 0;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}

.almanac-expand-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--gs-space-1);
  width: 100%;
  min-height: 36px;
  margin-top: auto;
  padding: 0 var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-ease-out), transform var(--gs-motion-feedback) var(--gs-ease-out);
}
.almanac-expand-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.scrub-btn:active:not(:disabled),
.scrubber-step-btn:active:not(:disabled),
.spotlight-tab:active:not(:disabled),
.birthday-chip:active:not(:disabled),
.almanac-expand-btn:active:not(:disabled) {
  transform: scale(0.97);
  filter: none;
}
.spotlight-card:active:not(:disabled) {
  transform: scale(0.988);
  filter: none;
}

/* Sheet timeline */
.sheet-years {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-5);
}
.sheet-year-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-3);
  padding-bottom: var(--gs-space-2);
  border-bottom: 1px solid var(--gs-line);
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}
.sheet-year-head strong {
  color: var(--gs-ink);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-bold);
}

@media (hover: hover) {
  .almanac-today-btn:not(.is-current):hover, .scrub-btn:not(.is-active):hover, .birthday-chip:not(.is-soon):hover, .almanac-expand-btn:hover { background: var(--gs-hover); }
  .spotlight-tab:not(.is-active):hover { color: var(--gs-ink); }
  .spotlight-card:hover .spotlight-title { color: var(--gs-ink); }
}

@media (max-width: 760px) {
  .almanac-hero { padding: var(--gs-space-4); }
  .spotlight-card { grid-template-columns: 88px minmax(0, 1fr); }
  .spotlight-banner { width: 88px; height: 48px; }
}

@media (max-width: 760px), (pointer: coarse) {
  .almanac-today-btn, .spotlight-tab { min-height: var(--gs-control-touch); }
}

@media (prefers-reduced-motion: reduce) {
  .almanac-today-btn, .scrub-btn, .scrubber-step-btn, .birthday-chip, .spotlight-tab, .spotlight-title, .spotlight-card, .almanac-expand-btn { transition: none; }
  .scrub-btn:active, .scrubber-step-btn:active, .spotlight-tab:active, .birthday-chip:active, .almanac-expand-btn:active, .spotlight-card:active { transform: none; }
}
</style>
