<template>
  <section class="almanac-hero" aria-label="315 岁时记">
    <!-- 1. Pure-white de-noised top bar & inline horizontal month scrubber -->
    <header class="almanac-top">
      <div class="almanac-head-row">
        <div class="almanac-head-title">
          <h2 id="portal-almanac-title" class="almanac-eyebrow">315 岁时记 · 那年今日</h2>
          <span class="almanac-today-tag">今日 {{ pad2(todayJst.month) }}.{{ pad2(todayJst.day) }}</span>
        </div>
        <button
          type="button"
          class="almanac-season-btn"
          aria-label="打开四季岁时年历"
          @click="monthPickerOpen = true"
        >
          <Calendar :size="14" aria-hidden="true" />
          <span>四季年历</span>
        </button>
      </div>

      <div ref="scrubberRef" class="month-scrubber" role="tablist" aria-label="选择月份">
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
          <span class="scrub-dots" aria-hidden="true">
            <span v-for="d in entry.dotCount" :key="d" class="scrub-dot"></span>
          </span>
        </button>
      </div>
    </header>

    <!-- 2. Emotional hook: monthly birthdays (single brand-mint highlight reserved strictly for upcoming birthdays) -->
    <div class="almanac-birthdays">
      <div class="birthday-ribbon-head">
        <strong>本月寿星 <small v-if="almanacMonth">{{ birthdayItems.length }}</small></strong>
        <span v-if="birthdayItems.length">高亮为近期寿星</span>
      </div>
      <div v-if="birthdayItems.length" class="birthday-list">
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
      <p v-else class="birthday-empty">{{ loading || !almanacMonth ? '正在读取当月生日…' : '这个月没有偶像过生日。' }}</p>
    </div>

    <!-- 3. De-noised scannable feed (neutral ink tabs, full-width titles without trailing arrow glyphs) -->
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
        <span v-if="previewItems.length" class="spotlight-hint">精选 {{ previewItems.length }} 条</span>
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
              <span v-if="activeTab === 'all'" class="spotlight-kind">
                {{ item.kindType === 'gasha' ? '卡池' : '活动' }}
              </span>
              <span class="spotlight-year">{{ almanacEventDate(item.sortAt) }}</span>
              <span v-if="item.isReprint" class="spotlight-flag">复刻</span>
            </span>
            <strong class="spotlight-title">{{ item.title }}</strong>
          </span>
        </button>
      </div>
      <p v-else class="spotlight-empty" :role="spotStatusRole">{{ spotEmptyText }}</p>

      <!-- 4. Single progressive disclosure exit -->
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
                  <span class="spotlight-kind">{{ item.kindType === 'gasha' ? '卡池' : '活动' }}</span>
                  <span class="spotlight-year">{{ almanacEventDate(item.sortAt) }}</span>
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

    <!-- Four-Season Almanac Dialog / Bottom Sheet (Tier 2) -->
    <ArchiveTerminalDialog
      :class="{ 'filter-sheet': isPhone }"
      :swipe-dismiss="isPhone"
      :open="monthPickerOpen"
      title="四季岁时年历"
      title-id="portal-almanac-month-title"
      @close="monthPickerOpen = false"
    >
      <div class="season-sections">
        <section v-for="season in seasonGroups" :key="season.id" class="season-group">
          <header class="season-head">
            <span class="season-dot" :style="{ background: season.color }" aria-hidden="true"></span>
            <strong>{{ season.label }}</strong>
          </header>
          <div class="season-grid">
            <button
              v-for="entry in season.months"
              :key="entry.month"
              type="button"
              class="month-cell"
              :class="{ 'is-active': entry.month === monthNumber }"
              :aria-pressed="entry.month === monthNumber"
              @click="pickMonth(entry.month)"
            >
              <span class="month-cell-head">
                <strong>{{ pad2(entry.month) }}月</strong>
                <span v-if="entry.month === todayJst.month" class="scrub-today-dot" aria-hidden="true"></span>
              </span>
              <span v-if="almanac" class="month-cell-meta">
                <span>{{ entry.archiveCount }} 档案</span>
                <span>{{ entry.birthdayCount }} 寿</span>
              </span>
            </button>
          </div>
        </section>
      </div>
    </ArchiveTerminalDialog>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowUpRight, Calendar } from '@lucide/vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import DomainMediaPreview from './DomainMediaPreview.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import { ALMANAC_MONTHS, almanacEventDate, almanacEventTarget, almanacGashaTarget, birthdayCollectionTarget, japanMonthDay } from '../../presentation/PortalAlmanac.js'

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
  nextTick(() => scrollActiveMonthIntoView(false))
})
onBeforeUnmount(() => {
  if (phoneQuery && typeof phoneQuery.removeEventListener === 'function') {
    phoneQuery.removeEventListener('change', syncPhoneState)
  }
})

const scrubberRef = ref(null)
function scrollActiveMonthIntoView(smooth = true) {
  const el = scrubberRef.value
  if (!el || typeof window === 'undefined') return
  const target = el.querySelector(`[data-month="${props.monthNumber}"]`)
  if (!target || typeof target.scrollIntoView !== 'function') return
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ inline: 'center', block: 'nearest', behavior: smooth && !reduced ? 'smooth' : 'auto' })
}
watch(() => props.monthNumber, () => {
  nextTick(() => scrollActiveMonthIntoView(true))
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
  const eventsCount = Array.isArray(row?.events) ? row.events.length : 0
  const gashasCount = Array.isArray(props.almanacGashas?.months?.[month]) ? props.almanacGashas.months[month].length : 0
  const archiveCount = eventsCount + gashasCount
  return {
    month,
    eventCount: eventsCount,
    archiveCount,
    birthdayCount: Array.isArray(row?.birthdays) ? row.birthdays.length : 0,
    dotCount: archiveCount > 0 ? Math.min(3, Math.max(1, Math.ceil(archiveCount / 5))) : 1,
  }
}))

const SEASON_DEFS = Object.freeze([
  { id: 'spring', label: '春 · SPRING', color: 'var(--gs-diff-easy)', months: [3, 4, 5] },
  { id: 'summer', label: '夏 · SUMMER', color: 'var(--gs-diff-normal)', months: [6, 7, 8] },
  { id: 'autumn', label: '秋 · AUTUMN', color: 'var(--gs-diff-hard)', months: [9, 10, 11] },
  { id: 'winter', label: '冬 · WINTER', color: 'var(--gs-mint)', months: [12, 1, 2] },
])
const monthItemByNumber = computed(() => new Map(monthGridItems.value.map(item => [item.month, item])))
const seasonGroups = computed(() => SEASON_DEFS.map(def => ({
  ...def,
  months: def.months.map(month => monthItemByNumber.value.get(month)).filter(Boolean),
})))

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
.almanac-head-title {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-2);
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
.almanac-today-tag {
  flex: none;
  padding: 1px var(--gs-space-2);
  border-radius: var(--gs-radius-media);
  background: var(--gs-paper);
  color: var(--gs-ink-3);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.almanac-season-btn {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: 28px;
  padding: 0 var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.almanac-season-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

/* Horizontal 12-month scrubber */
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
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.36;
}
.scrub-btn.is-active {
  background: var(--gs-action-bg);
  color: var(--gs-action-ink);
}
.scrub-btn.is-active .scrub-dot { opacity: 0.72; }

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
  border-bottom-color: var(--gs-action-bg);
  color: var(--gs-ink);
}
.spotlight-tab:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.spotlight-hint {
  padding-bottom: var(--gs-space-2);
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  white-space: nowrap;
}

.spotlight-list, .sheet-year-list {
  display: flex;
  flex-direction: column;
}
.spotlight-card {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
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
  width: 80px;
  height: 44px;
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
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.almanac-expand-btn:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

/* Sheet timeline & Four-Season Almanac */
.sheet-years, .season-sections {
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

.season-group {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-2);
}
.season-head {
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  color: var(--gs-ink-2);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-bold);
  letter-spacing: var(--gs-track-label);
}
.season-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.season-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--gs-space-2);
}
.month-cell {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-2);
  padding: var(--gs-space-3) var(--gs-space-3);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), border-color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.month-cell-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-1);
}
.month-cell strong {
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-bold);
}
.month-cell-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-1);
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.month-cell.is-active {
  border-color: var(--gs-action-bg);
  background: var(--gs-action-bg);
  color: var(--gs-action-ink);
}
.month-cell.is-active .month-cell-meta { color: var(--gs-action-ink); opacity: 0.82; }
.month-cell:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

@media (hover: hover) {
  .almanac-season-btn:hover, .scrub-btn:not(.is-active):hover, .birthday-chip:not(.is-soon):hover, .almanac-expand-btn:hover { background: var(--gs-hover); }
  .almanac-season-btn:hover, .spotlight-tab:not(.is-active):hover { color: var(--gs-ink); }
  .spotlight-card:hover .spotlight-title { color: var(--gs-mint-ink); }
  .month-cell:not(.is-active):hover { border-color: var(--gs-rule); background: var(--gs-hover); }
}

@media (max-width: 760px) {
  .almanac-hero { padding: var(--gs-space-4); }
  .spotlight-card { grid-template-columns: 74px minmax(0, 1fr); }
  .spotlight-banner { width: 74px; height: 42px; }
  .month-cell { padding: var(--gs-space-2) var(--gs-space-2); }
}

@media (prefers-reduced-motion: reduce) {
  .almanac-season-btn, .scrub-btn, .birthday-chip, .spotlight-tab, .spotlight-title, .almanac-expand-btn, .month-cell { transition: none; }
}
</style>
