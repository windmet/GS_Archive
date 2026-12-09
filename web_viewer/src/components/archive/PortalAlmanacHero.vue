<template>
  <section class="almanac-hero" aria-label="315 岁时记">
    <span class="almanac-arc-bg" aria-hidden="true"></span>

    <!-- 1. Unified single time anchor -->
    <header class="almanac-top">
      <div class="almanac-head-row">
        <h2 id="portal-almanac-title" class="almanac-eyebrow">315 岁时记 · 那年今日</h2>
        <button
          v-if="allItems.length"
          type="button"
          class="almanac-all-link"
          @click="openFullArchive"
        >
          <span>本月全览</span>
          <ChevronRight :size="14" aria-hidden="true" />
        </button>
      </div>
      <div class="almanac-anchor-row">
        <button
          type="button"
          class="month-anchor-btn"
          aria-label="选择月份"
          @click="monthPickerOpen = true"
        >
          <span class="almanac-day-num">{{ dateStamp }}</span>
          <span class="almanac-subnote">{{ anchorSubnote }}</span>
          <ChevronDown :size="15" class="anchor-caret" aria-hidden="true" />
        </button>
        <div class="month-stepper" role="group" aria-label="切换月份">
          <button type="button" class="step-btn" aria-label="上个月" @click="emit('step-month', -1)">
            <ChevronLeft :size="16" aria-hidden="true" />
          </button>
          <button type="button" class="step-btn" aria-label="下个月" @click="emit('step-month', 1)">
            <ChevronRight :size="16" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>

    <!-- 2. Emotional hook first: monthly birthdays -->
    <div class="almanac-birthdays">
      <div class="birthday-ribbon-head">
        <strong>本月寿星 <small v-if="almanacMonth">{{ birthdayItems.length }}</small></strong>
        <span v-if="birthdayItems.length">点击看生日剧情</span>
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

    <!-- 3. Decoupled scannable archival feed -->
    <div class="almanac-spotlight">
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
            全部 <small v-if="almanacMonth">{{ allItems.length }}</small>
          </button>
          <button
            type="button"
            role="tab"
            class="spotlight-tab"
            :class="{ 'is-active': activeTab === 'events' }"
            :aria-selected="activeTab === 'events'"
            @click="activeTab = 'events'"
          >
            活动 <small v-if="almanacMonth">{{ eventItems.length }}</small>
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
            卡池 <small v-if="almanacMonth?.gashaState === 'ready'">{{ gashaItems.length }}</small>
          </button>
        </div>
      </div>

      <div v-if="previewItems.length" class="spotlight-list">
        <button
          v-for="item in previewItems"
          :key="`${item.kindType}:${item.id}`"
          type="button"
          class="spotlight-card"
          :data-archive-focus-id="`portal-almanac-${item.kindType}:${item.id}`"
          @click="openSpot(item)"
        >
          <DomainMediaPreview class="spotlight-banner" :binding="item.image" :name="item.title" />
          <span class="spotlight-copy">
            <span class="spotlight-meta">
              <span v-if="activeTab === 'all'" class="spotlight-kind" :class="`is-${item.kindType}`">
                {{ item.kindType === 'gasha' ? '卡池' : '活动' }}
              </span>
              <span class="spotlight-year">{{ almanacEventDate(item.sortAt) }}</span>
              <span v-if="item.isReprint" class="spotlight-flag">复刻</span>
            </span>
            <strong class="spotlight-title">{{ item.title }}</strong>
          </span>
          <ArrowUpRight class="spotlight-arrow" :size="15" aria-hidden="true" />
        </button>
      </div>
      <p v-else class="spotlight-empty" :role="spotStatusRole">{{ spotEmptyText }}</p>

      <!-- 4. Explicit progressive disclosure exit -->
      <button
        v-if="activeItems.length > previewItems.length"
        type="button"
        class="almanac-expand-btn"
        @click="openFullArchive"
      >
        <span>展开 {{ pad2(monthNumber) }} 月全部档案（共 {{ activeItems.length }} 项）</span>
        <ArrowUpRight :size="14" aria-hidden="true" />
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
              :key="`sheet:${item.kindType}:${item.id}`"
              type="button"
              class="spotlight-card"
              @click="openSpotFromSheet(item)"
            >
              <DomainMediaPreview class="spotlight-banner" :binding="item.image" :name="item.title" />
              <span class="spotlight-copy">
                <span class="spotlight-meta">
                  <span class="spotlight-kind" :class="`is-${item.kindType}`">{{ item.kindType === 'gasha' ? '卡池' : '活动' }}</span>
                  <span class="spotlight-year">{{ almanacEventDate(item.sortAt) }}</span>
                  <span v-if="item.isReprint" class="spotlight-flag">复刻</span>
                </span>
                <strong class="spotlight-title">{{ item.title }}</strong>
              </span>
              <ArrowUpRight class="spotlight-arrow" :size="15" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
      <p v-else class="spotlight-empty">这个月份当前筛选下暂无记录。</p>
    </ArchiveTerminalDialog>

    <!-- Month picker dialog / bottom sheet -->
    <ArchiveTerminalDialog
      :class="{ 'filter-sheet': isPhone }"
      :swipe-dismiss="isPhone"
      :open="monthPickerOpen"
      title="选择月份"
      title-id="portal-almanac-month-title"
      @close="monthPickerOpen = false"
    >
      <div class="month-grid">
        <button
          v-for="entry in monthGridItems"
          :key="entry.month"
          type="button"
          class="month-cell"
          :class="{ 'is-active': entry.month === monthNumber }"
          :aria-pressed="entry.month === monthNumber"
          @click="pickMonth(entry.month)"
        >
          <strong>{{ pad2(entry.month) }}月</strong>
          <small v-if="almanac">{{ entry.eventCount }} 活动 · {{ entry.birthdayCount }} 寿星</small>
        </button>
      </div>
    </ArchiveTerminalDialog>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight } from '@lucide/vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import DomainMediaPreview from './DomainMediaPreview.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import { ALMANAC_MONTHS, almanacEventDate, almanacEventTarget, almanacGashaTarget, birthdayCollectionTarget, japanMonthDay } from '../../presentation/PortalAlmanac.js'

const props = defineProps({
  almanacMonth: { type: Object, default: null },
  almanac: { type: Object, default: null },
  monthNumber: { type: Number, required: true },
  idols: { type: Array, default: () => [] },
  idolName: { type: Function, default: () => '' },
  loading: Boolean,
})
const emit = defineEmits(['step-month', 'select-month', 'open-result'])

const MONTH_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const JST_OFFSET_SECONDS = 9 * 3600
const pad2 = value => String(value).padStart(2, '0')
const jstYear = unixSeconds => new Date((Number(unixSeconds) + JST_OFFSET_SECONDS) * 1000).getUTCFullYear()

const todayJst = computed(() => japanMonthDay(Math.floor(Date.now() / 1000)))
const isCurrentMonth = computed(() => props.monthNumber === todayJst.value.month)
const monthEn = computed(() => MONTH_EN[(props.monthNumber - 1 + 12) % 12] || '')
const dateStamp = computed(() => isCurrentMonth.value ? `${pad2(todayJst.value.month)}.${pad2(todayJst.value.day)}` : `${pad2(props.monthNumber)}月`)
const anchorSubnote = computed(() => `${monthEn.value} · ${isCurrentMonth.value ? '岁时纪念' : '历年回顾'}`)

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
})
onBeforeUnmount(() => {
  if (phoneQuery && typeof phoneQuery.removeEventListener === 'function') {
    phoneQuery.removeEventListener('change', syncPhoneState)
  }
})

const activeTab = ref('all')
const sheetTab = ref('all')
const fullArchiveOpen = ref(false)
const monthPickerOpen = ref(false)

const showGashaTab = computed(() => props.almanacMonth?.gashaState !== 'unavailable')
const birthdayItems = computed(() => props.almanacMonth?.birthdays || [])
const eventItems = computed(() => (props.almanacMonth?.events || [])
  .map(item => ({ ...item, kindType: 'event', sortAt: Number(item.releaseAt) || 0 }))
  .sort((a, b) => b.sortAt - a.sortAt || String(a.id).localeCompare(String(b.id))))
const gashaItems = computed(() => (props.almanacMonth?.gashas || [])
  .map(item => ({ ...item, kindType: 'gasha', sortAt: Number(item.startAt) || 0 }))
  .sort((a, b) => b.sortAt - a.sortAt || String(a.id).localeCompare(String(b.id))))
const allItems = computed(() => [...eventItems.value, ...gashaItems.value]
  .sort((a, b) => b.sortAt - a.sortAt || (a.kindType === b.kindType ? String(a.id).localeCompare(String(b.id)) : a.kindType === 'event' ? -1 : 1)))

function itemsForTab(tab) {
  if (tab === 'events') return eventItems.value
  if (tab === 'gashas') return gashaItems.value
  return allItems.value
}
const activeItems = computed(() => itemsForTab(activeTab.value))
const previewLimit = computed(() => (isPhone.value ? 2 : 3))
const previewItems = computed(() => activeItems.value.slice(0, previewLimit.value))

const sheetYearGroups = computed(() => {
  const rows = itemsForTab(sheetTab.value)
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
  return {
    month,
    eventCount: Array.isArray(row?.events) ? row.events.length : 0,
    birthdayCount: Array.isArray(row?.birthdays) ? row.birthdays.length : 0,
  }
}))

const spotStatusRole = computed(() => (props.loading || !props.almanacMonth || (activeTab.value === 'gashas' && props.almanacMonth?.gashaState === 'loading')) ? 'status' : undefined)
const spotEmptyText = computed(() => {
  if (props.loading || !props.almanacMonth) return '正在读取当月开幕记录…'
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
function pickMonth(month) {
  monthPickerOpen.value = false
  emit('select-month', month)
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
  flex-direction: column;
  gap: var(--gs-space-2);
}
.almanac-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-2);
  min-width: 0;
}
.almanac-eyebrow {
  margin: 0;
  color: var(--gs-mint-ink);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-bold);
  line-height: 1.3;
  white-space: nowrap;
}
.almanac-all-link {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
  min-height: 26px;
  padding: 0 var(--gs-space-1);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-mint-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.almanac-all-link:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

.almanac-anchor-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-2);
  min-width: 0;
}
.month-anchor-btn {
  display: inline-flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: var(--gs-space-1) var(--gs-space-2);
  min-width: 0;
  padding: 2px var(--gs-space-1);
  margin-left: calc(-1 * var(--gs-space-1));
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.month-anchor-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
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
.almanac-subnote {
  color: var(--gs-ink-3);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  line-height: 1.3;
  white-space: nowrap;
}
.anchor-caret {
  align-self: center;
  color: var(--gs-ink-3);
}
.month-stepper {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-1);
}
.step-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-2);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.step-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

/* Emotional hook: birthdays */
.almanac-birthdays {
  position: relative;
  z-index: 2;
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
.birthday-ribbon-head strong { color: var(--gs-ink-2); font-weight: var(--gs-weight-semibold); }
.birthday-ribbon-head small { margin-left: var(--gs-space-1); color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-weight: var(--gs-weight-regular); }
.birthday-list {
  display: flex;
  gap: var(--gs-space-2);
  overflow-x: auto;
  padding: 2px 0;
  scrollbar-width: none;
}
.birthday-list::-webkit-scrollbar { display: none; }
.birthday-chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-2);
  min-height: 38px;
  padding: var(--gs-space-1) var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink);
  font: inherit;
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease);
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
  position: relative;
  z-index: 2;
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
  grid-template-columns: 84px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--gs-space-3);
  width: 100%;
  min-height: 48px;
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
  width: 84px;
  height: 46px;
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
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-bold);
  line-height: 1.2;
}
.spotlight-kind.is-event { color: var(--gs-mint-ink); }
.spotlight-kind.is-gasha { color: var(--gs-ink-2); }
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
}
.spotlight-arrow {
  flex: none;
  color: var(--gs-ink-3);
  transition: transform var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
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
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-mint-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), border-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.almanac-expand-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

/* Sheet timeline & month picker */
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
  color: var(--gs-mint-ink);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-bold);
}

.month-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--gs-space-3);
}
.month-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--gs-space-1);
  padding: var(--gs-space-3);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), border-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.month-cell strong { font-family: var(--gs-font-stage); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-bold); }
.month-cell small { color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-variant-numeric: tabular-nums; }
.month-cell.is-active { border-color: var(--gs-mint); background: var(--gs-mint-wash); }
.month-cell.is-active strong { color: var(--gs-mint-ink); }
.month-cell:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

@media (hover: hover) {
  .almanac-all-link:hover, .month-anchor-btn:hover, .step-btn:hover, .birthday-chip:hover { background: var(--gs-hover); }
  .step-btn:hover { color: var(--gs-ink); }
  .spotlight-tab:not(.is-active):hover { color: var(--gs-ink); }
  .spotlight-card:hover .spotlight-title { color: var(--gs-mint-ink); }
  .spotlight-card:hover .spotlight-arrow { color: var(--gs-mint-ink); transform: translate(2px, -2px); }
  .almanac-expand-btn:hover { background: var(--gs-mint-wash); border-color: var(--gs-mint); }
  .month-cell:not(.is-active):hover { border-color: var(--gs-rule); background: var(--gs-hover); }
}

@media (max-width: 760px) {
  .almanac-hero { padding: var(--gs-space-4); }
  .almanac-day-num { font-size: var(--gs-text-title); }
  .spotlight-card { grid-template-columns: 78px minmax(0, 1fr) auto; }
  .spotlight-banner { width: 78px; height: 44px; }
  .month-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--gs-space-2); }
  .month-cell { padding: var(--gs-space-3) var(--gs-space-2); }
  .month-cell small { white-space: nowrap; }
}

@media (prefers-reduced-motion: reduce) {
  .almanac-all-link, .month-anchor-btn, .step-btn, .birthday-chip, .spotlight-tab, .spotlight-arrow, .almanac-expand-btn, .month-cell { transition: none; }
}
</style>
