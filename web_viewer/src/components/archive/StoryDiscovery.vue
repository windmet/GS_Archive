<template>
  <section class="story-discovery" aria-label="查找剧情">
    <div ref="toolbar" class="discovery-toolbar">
      <div class="discovery-primary-row">
        <GsSearchField
          class="search-input"
          :model-value="query"
          aria-label="搜索剧情标题、简介或偶像"
          placeholder="搜索剧情标题、简介或偶像…"
          clear-label="清空搜索词"
          @update:model-value="emit('update:query', $event)"
        />

        <div v-if="!foldFilters" class="toolbar-filters" role="group" aria-label="筛选条件">
          <slot name="toolbar-filters" />
          <GsCastFilter
            :model-value="state.idols"
            :idols="idolDirectory"
            :idol-name="idolName"
            :idol-search="idolSearch"
            @update:model-value="onIdolsChange"
          />
        </div>
        <button
          v-if="foldFilters"
          type="button"
          class="sheet-trigger"
          :class="{ 'is-active': activeFilterCount > 0 }"
          aria-haspopup="dialog"
          :aria-expanded="sheetOpen"
          @click="sheetOpen = true"
        >
          <SlidersHorizontal :size="16" aria-hidden="true" />
          <span>筛选</span>
          <small v-if="activeFilterCount" class="sheet-trigger-count" :aria-label="`${activeFilterCount} 项生效`">{{ activeFilterCount }}</small>
        </button>

        <div v-if="!compact" class="toolbar-display">
          <slot v-if="!foldFilters" name="toolbar-sort" />
          <GsSegmented v-model="state.view" :options="VIEW_OPTIONS" aria-label="结果视图">
            <template #default="{ option }">
              <component :is="option.icon" :size="15" aria-hidden="true" />
              <span>{{ option.label }}</span>
            </template>
          </GsSegmented>
          <span class="result-count" role="status">{{ loading ? '正在读取…' : `共 ${filtered.length} 篇` }}</span>
        </div>
      </div>

      <div v-if="!compact && activeTokens.length" class="discovery-filter-row">
        <div class="active-tokens" aria-label="已选筛选条件">
          <GsActiveToken
            v-for="token in activeTokens"
            :key="token.key"
            :prefix="token.prefix || ''"
            :label="token.label"
            :accent-color="token.idol?.color || ''"
            @remove="token.clear"
          />
          <button type="button" class="clear-all-link" @click="clear">清除全部</button>
        </div>
      </div>

      <template v-if="compact">
        <div v-if="activeTokens.length" ref="mobileRailRef" class="mobile-active-rail" aria-label="已选筛选条件">
          <GsActiveToken
            v-for="token in activeTokens"
            :key="token.key"
            :prefix="token.prefix || ''"
            :label="token.label"
            :accent-color="token.idol?.color || ''"
            @remove="token.clear"
          />
        </div>
        <div class="mobile-meta-row">
          <span class="result-count" role="status">{{ loading ? '正在读取…' : `共 ${filtered.length} 篇` }}</span>
          <button v-if="activeTokens.length" type="button" class="clear-all-link" @click="clear">清除全部</button>
        </div>
      </template>
    </div>

    <ArchiveTerminalDialog
      v-if="foldFilters"
      class="filter-sheet story-filter-sheet"
      swipe-dismiss
      :open="sheetOpen"
      title="筛选与排序"
      title-id="story-filter-sheet-title"
      @close="sheetOpen = false"
    >
      <div class="sheet-settings">
        <div class="sheet-setting-row">
          <span class="sheet-setting-label">排序</span>
          <slot name="sheet-sort" />
        </div>
        <slot name="sheet-category" />
      </div>

      <section class="sheet-cast" aria-label="登场人物">
        <GsCastFilter
          inline
          :model-value="state.idols"
          :idols="idolDirectory"
          :idol-name="idolName"
          :idol-search="idolSearch"
          @update:model-value="onIdolsChange"
        />
      </section>

      <template #footer>
        <button type="button" class="sheet-reset-btn" :disabled="!activeFilterCount" @click="clear">重置</button>
        <button type="button" class="sheet-apply-btn" @click="sheetOpen = false">{{ loading ? '查看剧情' : `查看 ${filtered.length} 篇剧情` }}</button>
      </template>
    </ArchiveTerminalDialog>

    <div v-if="loading" class="discovery-status">
      <GsLoadingIndicator variant="text" message="正在读取剧情目录…" />
    </div>
    <div v-else-if="error && !filtered.length" class="discovery-status" role="alert">
      <p>{{ error }}</p>
      <button type="button" class="retry-btn" @click="emit('retry')">重试</button>
    </div>
    <div v-else-if="compact || state.view==='list'" class="dense-results">
      <button
        v-for="{ entry, visual } in visibleRows"
        :key="entry.id"
        :data-archive-focus-id="`story:${entry.id}`"
        class="result-row"
        :class="`domain-${entry.domain}`"
        :disabled="!entry.exists&&!entry.eventRelation"
        @click="emit('select',entry)"
      >
        <span class="row-visual">
          <img v-if="visual.kind === 'cover'" :src="visual.src" alt="" width="64" height="36" loading="lazy" />
          <span v-else-if="visual.kind === 'unit'" class="row-unit-logo"><img :src="visual.src" alt="" loading="lazy" decoding="async" /></span>
          <ArchiveIdolAvatar v-else-if="visual.kind === 'idol'" :idol-code="visual.idol.id" :accent-color="visual.idol.color || ''" ring="identity" :size="compact ? 34 : 38" decorative />
          <span v-else-if="visual.icon === 'cake'" class="row-badge-icon" aria-hidden="true"><Cake :size="18" /></span>
          <span v-else-if="visual.icon === 'phone'" class="row-badge-icon" aria-hidden="true"><Phone :size="18" /></span>
          <span v-else-if="visual.icon === 'sparkles'" class="row-badge-icon" aria-hidden="true"><Sparkles :size="18" /></span>
          <BookOpen v-else :size="20" aria-hidden="true" />
        </span>
        <span class="row-copy">
          <span class="row-heading">
            <small>{{ entry.eventScopeLabel||entry.domainLabel }}</small>
            <strong :title="entry.title"><template v-for="(part,i) in titleParts(displayTitle(entry))" :key="i"><mark v-if="part.hit">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></strong>
          </span>
          <span v-if="compact" class="mobile-row-meta"><span :title="castNames(entry)">{{ mobileCast(entry) || entry.unitName || entry.sectionLabel || '' }}</span></span>
          <span v-if="description(entry)" class="row-description" :class="{ 'is-synopsis-pending': Boolean(entry.preplaySynopsis?.text) && storyText.synopsisPending() }" :title="description(entry)">{{ description(entry) }}</span>
        </span>
        <span class="row-cast" :aria-label="castNames(entry)">
          <ArchiveIdolAvatar v-for="code in cast(entry).slice(0,4)" :key="code" :idol-code="code" ring="group" :size="26" :gap="0" :alt="idolName(code)" :title="idolName(code)" />
          <small v-if="cast(entry).length>4">+{{ cast(entry).length-4 }}</small>
        </span>
        <span class="read-action" :class="{ missing: !entry.exists }">{{ entry.exists ? '' : '未收录' }}<ChevronRight v-if="entry.exists" :size="15" aria-hidden="true" /></span>
      </button>
    </div>

    <div v-else class="table-wrap">
      <table>
        <thead>
          <tr><th>章节 / 类型</th><th>标题</th><th>登场偶像</th><th>操作</th></tr>
        </thead>
        <tbody>
          <tr v-for="entry in visible" :key="entry.id">
            <td>{{ entry.domainLabel }}<small>{{ chapterLabel(entry.sectionLabel) }} {{ chapterLabel(entry.episodeLabel) }}</small></td>
            <td><button :data-archive-focus-id="`story:${entry.id}`" :disabled="!entry.exists&&!entry.eventRelation" @click="emit('select',entry)">{{ localizedTitle(entry) }}</button></td>
            <td :title="castNames(entry)">{{ castNames(entry) }}</td>
            <td><button :data-archive-focus-id="`story:${entry.id}`" :disabled="!entry.exists&&!entry.eventRelation" :aria-label="`阅读 ${localizedTitle(entry)}`" @click="emit('select',entry)"><ChevronRight :size="15" aria-hidden="true" /></button></td>
          </tr>
        </tbody>
      </table>
    </div>

    <p v-if="!loading && !error && !filtered.length" class="empty-results">没有符合条件的剧情。</p>
    <div v-if="compact && !loading && filtered.length" class="mobile-more">
      <p role="status">已显示 {{ visible.length }} / {{ filtered.length }} 篇</p>
      <button v-if="visible.length<filtered.length" @click="state.mobileLimit+=40">加载更多 · 剩余 {{ filtered.length-visible.length }} 篇</button>
      <p v-else>已显示全部结果</p>
    </div>
    <nav v-else-if="!compact && !loading && filtered.length" class="result-pagination" aria-label="检索结果分页">
      <button :disabled="page===1" @click="page--">上一页</button>
      <span>{{ page }} / {{ pages }}</span>
      <button :disabled="page===pages" @click="page++">下一页</button>
    </nav>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { BookOpen, Cake, ChevronRight, List, Phone, SlidersHorizontal, Sparkles, Table2 } from '@lucide/vue'
import { useHorizontalEdgeFade } from '../../composables/useHorizontalEdgeFade.js'
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { useLocalizedStoryText } from './useReaderTitles.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { summarizeCastTokens } from '../../presentation/castFilterSelection.js'
import { storyDiscoveryState as state } from '../../data/storyDiscoveryState.js'
import { storyEventResources } from '../../data/eventResourceGraph.js'
import { storyKindAliases } from '../../core/archiveSections.js'
import { resolveStoryRowVisual } from '../../presentation/storyRowVisual.js'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import GsActiveToken from '../gs/GsActiveToken.vue'
import GsCastFilter from '../gs/GsCastFilter.vue'
import GsLoadingIndicator from '../GsLoadingIndicator.vue'
import GsSearchField from '../gs/GsSearchField.vue'
import GsSegmented from '../gs/GsSegmented.vue'
import { presentIdolEpisodeLabel } from '../../presentation/idolEpisodeLabel.js'

const VIEW_OPTIONS = [
  { value: 'list', label: '列表', ariaLabel: '列表视图', icon: List },
  { value: 'table', label: '表格', ariaLabel: '表格视图', icon: Table2 },
]

const props = defineProps({
  scopeIdol: { type: Object, default: null },
  extraBannerByFile: { type: Object, default: () => ({}) },
  externalFiltersActive: Boolean,
  activeChips: { type: Array, default: () => [] },
  query: { type: String, default: '' },
  entries: { type: Array, default: () => [] },
  idolDirectory: { type: Array, default: () => [] },
  idolName: { type: Function, default: () => '' },
  idolSearch: { type: Function, default: () => '' },
  loading: Boolean,
  error: { type: String, default: '' },
})
const emit = defineEmits(['select', 'series-change', 'update:query', 'reset-filters', 'clear-idol', 'retry'])

const viewport = typeof window === 'undefined' ? null : window.matchMedia('(max-width: 760px)')
const compact = ref(viewport?.matches || false)
const sheetOpen = ref(false)
const toolbar = ref(null)
const mobileRailRef = ref(null)
useHorizontalEdgeFade(mobileRailRef, [() => activeTokens.value.length])
const narrow = ref(false)
const foldFilters = computed(() => compact.value || narrow.value)
let observer
const updateViewport = event => { compact.value = event.matches }
watch(foldFilters, folded => { if (!folded) sheetOpen.value = false })
onMounted(() => {
  viewport?.addEventListener('change', updateViewport)
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(([entry]) => { narrow.value = entry.contentRect.width < 880 })
  observer.observe(toolbar.value)
})
onBeforeUnmount(() => {
  viewport?.removeEventListener('change', updateViewport)
  observer?.disconnect()
})

const page = computed({
  get: () => state.page,
  set: value => { state.page = Math.max(1, Math.min(pages.value, value)) },
})
const idolById = computed(() => new Map(props.idolDirectory.map(row => [row.id, row])))
const knownIdols = computed(() => new Set(props.idolDirectory.map(row => row.id)))
const cast = entry => (storyEventResources(entry)?.storyCast || entry.characters || []).filter(code => knownIdols.value.has(code))
const castNames = entry => cast(entry).map(code => props.idolName(code)).join('、')

function mobileCast(entry) {
  const codes = cast(entry)
  const selected = code => state.idols.includes(code)
  const ordered = [...codes.filter(selected), ...codes.filter(code => !selected(code))]
  return ordered.slice(0, 2).map(code => props.idolName(code)).join('、') + (codes.length > 2 ? ` 等${codes.length}人` : '')
}

const storyText = useLocalizedStoryText()
const description = entry => {
  const excerpt = storyText.synopsis(entry.file || entry.id, entry.preplaySynopsis?.text)
  if (excerpt) return excerpt
  if (entry.domain === 'work') return ''
  return presentProducerAddressingText([
    chapterLabel(entry.sectionLabel),
    entry.episodeLabel && presentIdolEpisodeLabel({ sourceName: entry.episodeLabel }),
    entry.unitName,
  ].filter(Boolean).join(' · '))
}

function rowVisual(entry) {
  return resolveStoryRowVisual(entry, {
    idolById: idolById.value,
    extraBannerByFile: props.extraBannerByFile,
    eventCoverUrl: storyEventResources(entry)?.storyCover?.url || '',
  })
}

const lastSyncedScopeId = ref('')
watch(() => props.scopeIdol?.id || '', nextId => {
  if (nextId) {
    lastSyncedScopeId.value = nextId
    if (state.idols.length !== 1 || state.idols[0] !== nextId) state.idols = [nextId]
  } else {
    const prevId = lastSyncedScopeId.value
    lastSyncedScopeId.value = ''
    if (prevId && state.idols.length === 1 && state.idols[0] === prevId) state.idols = []
  }
}, { immediate: true })

function syncScopeAfterIdolChange() {
  if (props.scopeIdol?.id && (state.idols.length !== 1 || state.idols[0] !== props.scopeIdol.id)) {
    lastSyncedScopeId.value = ''
    emit('clear-idol')
  }
}

function onIdolsChange(nextIds) {
  state.idols = nextIds
  state.unit = ''
  syncScopeAfterIdolChange()
}

function clear() {
  lastSyncedScopeId.value = ''
  state.series = ''
  state.idols = []
  state.unit = ''
  state.language = ''
  emit('update:query', '')
  emit('series-change')
  if (props.scopeIdol?.id) emit('clear-idol')
  emit('reset-filters')
}

const activeTokens = computed(() => {
  const tokens = []
  for (const chip of props.activeChips || []) tokens.push(chip)
  for (const token of summarizeCastTokens(state.idols, props.idolDirectory, props.idolName)) {
    const removeIds = new Set(token.idolIds)
    tokens.push({
      key: token.key,
      prefix: token.prefix || '',
      label: token.label,
      idol: token.idol,
      clear: () => {
        state.idols = state.idols.filter(id => !removeIds.has(id))
        syncScopeAfterIdolChange()
      },
    })
  }
  return tokens
})

const activeFilterCount = computed(() => activeTokens.value.length)
const localizedTitle = entry => storyText.title(entry.file||entry.id, entry.title, entry.domain)
const filtered = computed(() => props.entries.filter(entry => {
  const codes = cast(entry)
  if (state.idols.length && !state.idols.some(code => codes.includes(code) || entry.characters?.includes(code))) return false
  const text = [entry.title, localizedTitle(entry), entry.preplaySynopsis?.text || '', description(entry), ...storyKindAliases(entry.domain), ...codes.map(code => props.idolSearch(code))].join(' ').toLowerCase()
  return text.includes(props.query.trim().toLowerCase())
}))

const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / 40)))
const visible = computed(() => compact.value ? filtered.value.slice(0, state.mobileLimit) : filtered.value.slice((page.value - 1) * 40, page.value * 40))
const visibleRows = computed(() => visible.value.map(entry => ({ entry, visual: rowVisual(entry) })))

// Retain loaded rows/page across Reader round trips; reset only when the result
// identity or actual filter choices change, not when a component is remounted.
watch(() => JSON.stringify([state.idols, props.query, filtered.value.map(entry => entry.id)]), key => {
  if (key !== state.resultKey) { state.page = 1; state.mobileLimit = 40; state.resultKey = key }
}, { immediate: true })

function displayTitle(entry) {
  const title = localizedTitle(entry)
  return compact.value && entry.domain === 'event' ? title.replace(/^GROWING (SIGN@L|SELECTION)\s*-\s*/, '').replace(/-$/, '') : title
}

function titleParts(title) {
  const query = props.query.trim()
  if (!query) return [{ text: title, hit: false }]
  const parts = []
  const lower = title.toLowerCase()
  const needle = query.toLowerCase()
  let start = 0
  let index
  while ((index = lower.indexOf(needle, start)) !== -1) {
    parts.push({ text: title.slice(start, index), hit: false }, { text: title.slice(index, index + query.length), hit: true })
    start = index + query.length
  }
  parts.push({ text: title.slice(start), hit: false })
  return parts
}
</script>

<style scoped>
.story-discovery {
  container: story-discovery / inline-size;
  background: var(--gs-paper);
  font-size: var(--gs-text-body);
  font-weight: var(--gs-weight-regular);
}
.discovery-toolbar {
  position: sticky;
  top: 44px;
  z-index: 5;
  display: grid;
  gap: var(--gs-space-3);
  padding: var(--gs-space-4) var(--gs-space-7);
  background: color-mix(in srgb, var(--gs-paper) 88%, transparent);
  backdrop-filter: blur(12px) saturate(140%);
  border-bottom: 1px solid var(--gs-line);
}
.discovery-primary-row {
  display: flex;
  align-items: center;
  gap: var(--gs-space-3);
}
.search-input {
  flex: 1 1 0;
  min-width: 0;
}
.toolbar-display {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-3);
}
.toolbar-display :deep(.gs-filter-trigger) {
  min-height: var(--gs-control-normal);
}
.discovery-filter-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--gs-space-2) var(--gs-space-3);
}
.toolbar-filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--gs-space-2);
}
.active-tokens {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--gs-space-2);
  min-width: 0;
}
.mobile-active-rail {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: var(--gs-space-2);
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  padding-block: 6px;
  margin-block: -4px;
}
.mobile-active-rail:is([data-fade="left"], [data-fade="both"]) { --fade-left: 24px; }
.mobile-active-rail:is([data-fade="right"], [data-fade="both"]) { --fade-right: 24px; }
.mobile-active-rail:not([data-fade="none"]):not(:has(:focus-visible)) {
  -webkit-mask-image: linear-gradient(to right, transparent, black var(--fade-left, 0px), black calc(100% - var(--fade-right, 0px)), transparent);
  mask-image: linear-gradient(to right, transparent, black var(--fade-left, 0px), black calc(100% - var(--fade-right, 0px)), transparent);
}
.mobile-active-rail::-webkit-scrollbar {
  display: none;
}
.mobile-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 24px;
}
.clear-all-link {
  position: relative;
  min-height: 28px;
  padding: 0 var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-caption);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
.result-count {
  margin-left: auto;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-medium);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.sheet-trigger {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: var(--gs-control-touch);
  padding: 0 var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  box-shadow: var(--gs-current-shadow);
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-medium);
  cursor: pointer;
}
.sheet-trigger.is-active {
  background: var(--gs-surface);
  box-shadow: var(--gs-active-paper-shadow);
  color: var(--gs-ink);
  font-weight: var(--gs-weight-semibold);
}
.sheet-trigger-count {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 50%;
  background: var(--gs-action-bg);
  color: var(--gs-action-ink);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-caption);
  font-weight: var(--gs-weight-semibold);
  font-variant-numeric: tabular-nums;
}

.sheet-settings {
  display: grid;
}
.sheet-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-3);
  min-height: var(--gs-control-touch);
  border-bottom: 1px solid var(--gs-line);
}
.sheet-setting-label {
  flex: none;
  color: var(--gs-ink-2);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-medium);
}
.sheet-setting-row :deep(.gs-choice button:last-child) {
  padding-right: 0;
}
.sheet-settings > :deep(.gs-filter-menu) {
  border-bottom: 1px solid var(--gs-line);
}
.sheet-settings :deep(.is-row .gs-filter-trigger) {
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: var(--gs-space-1);
  padding: 0;
}
.sheet-settings :deep(.is-row .gs-filter-label) {
  color: var(--gs-ink-2);
  font-weight: var(--gs-weight-medium);
}
.sheet-settings :deep(.is-row .gs-filter-value) {
  text-align: right;
}
.sheet-cast {
  margin-top: var(--gs-space-5);
}
.sheet-reset-btn {
  min-height: var(--gs-control-touch);
  padding: 0 var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-medium);
  white-space: nowrap;
  cursor: pointer;
}
.sheet-reset-btn:disabled {
  opacity: .45;
  cursor: default;
}
.sheet-apply-btn {
  flex: 1;
  min-height: var(--gs-control-touch);
  padding: 0 var(--gs-space-4);
  border: 1px solid var(--gs-btn-primary-border);
  border-radius: var(--gs-radius-control);
  background: var(--gs-btn-surface-bg);
  color: var(--gs-btn-primary-ink);
  box-shadow: var(--gs-btn-primary-shadow);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}

.dense-results {
  display: grid;
  padding: var(--gs-space-2) var(--gs-space-7);
}
.result-row {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) 112px 48px;
  align-items: center;
  gap: var(--gs-space-4);
  min-height: 76px;
  margin-inline: calc(-1 * var(--gs-space-2));
  padding: var(--gs-space-3) var(--gs-space-2);
  border: 0;
  border-bottom: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: none;
  text-align: left;
  color: var(--gs-ink);
  cursor: pointer;
}
.result-row:disabled {
  opacity: .6;
  cursor: default;
}
.row-visual {
  display: grid;
  place-items: center;
  color: var(--gs-ink-3);
}
.row-visual > img {
  width: 64px;
  height: 36px;
  object-fit: cover;
  border-radius: var(--gs-radius-media);
}
.row-unit-logo {
  display: grid;
  place-items: center;
  width: 64px;
  height: 36px;
  padding: var(--gs-space-1) var(--gs-space-2);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-media);
  background: var(--gs-surface);
  box-sizing: border-box;
}
.row-unit-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.row-badge-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border: 1px solid var(--gs-line);
  border-radius: 50%;
  background: var(--gs-surface);
  color: var(--gs-ink-2);
}
.row-copy {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-2);
  min-width: 0;
}
.row-heading {
  display: flex;
  align-items: center;
  gap: var(--gs-space-3);
  min-width: 0;
}
.row-heading small {
  font-size: var(--gs-text-caption);
  color: var(--gs-ink-3);
  white-space: nowrap;
  font-weight: var(--gs-weight-medium);
}
.row-heading strong {
  font-size: var(--gs-text-ui);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: var(--gs-weight-bold);
}
.row-description {
  font-size: var(--gs-text-caption);
  color: var(--gs-ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: var(--gs-weight-regular);
}
.row-description.is-synopsis-pending {
  visibility: hidden;
}
.row-cast {
  display: flex;
  align-items: center;
}
.row-cast > .idol-avatar-shell {
  border-radius: 50%;
  box-shadow: 0 0 0 1.5px var(--gs-paper);
}
.row-cast > .idol-avatar-shell + .idol-avatar-shell {
  margin-left: -6px;
}
.row-cast small {
  font-size: var(--gs-text-caption);
  color: var(--gs-ink-3);
  margin-left: 3px;
}
.read-action {
  font-size: var(--gs-text-meta);
  color: var(--gs-ink-3);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
  font-weight: var(--gs-weight-regular);
}
.row-copy mark {
  color: var(--gs-mint-ink);
  background: var(--gs-hover);
}
.table-wrap {
  overflow-x: auto;
  margin: var(--gs-space-4) var(--gs-space-7);
}
table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  background: var(--gs-surface);
  font-size: var(--gs-text-meta);
  color: var(--gs-ink);
  min-width: 680px;
}
th {
  text-align: left;
  background: none;
  border-bottom-color: var(--gs-rule);
  font-size: var(--gs-text-caption);
  color: var(--gs-ink-3);
  font-weight: var(--gs-weight-semibold);
}
th, td {
  height: 44px;
  padding: 6px var(--gs-space-4);
  border-bottom: 1px solid var(--gs-line);
}
th:first-child { width: 18%; }
th:nth-child(2) { width: 44%; }
th:nth-child(3) { width: 30%; }
th:last-child { width: 38px; }
td {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
td small {
  display: block;
  font-size: var(--gs-text-caption);
  color: var(--gs-ink-3);
}
td button {
  width: 100%;
  border: 0;
  background: transparent;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--gs-mint-ink);
  font: inherit;
  cursor: pointer;
}
.result-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--gs-space-5);
  padding: var(--gs-space-4) 0 var(--gs-space-7);
  font-size: var(--gs-text-meta);
  color: var(--gs-ink-3);
}
.result-pagination button {
  min-height: var(--gs-control-normal);
  padding: 0 var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
.result-pagination button:disabled {
  opacity: .4;
  cursor: default;
}
.empty-results {
  padding: var(--gs-space-8);
  text-align: center;
  font-size: var(--gs-text-ui);
  color: var(--gs-ink-3);
}
.discovery-status {
  display: grid;
  justify-items: center;
  gap: var(--gs-space-3);
  padding: var(--gs-space-8) var(--gs-space-5);
  text-align: center;
  font-size: var(--gs-text-ui);
  color: var(--gs-ink-3);
}
.discovery-status p {
  margin: 0;
}
.retry-btn {
  min-height: var(--gs-control-normal);
  padding: 0 var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
.mobile-row-meta {
  display: none;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-medium);
  line-height: 1.4;
}

.story-discovery button:focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}

@media (hover: hover) {
  .result-row:hover:not(:disabled) {
    background: var(--gs-hover);
  }
  .result-row:hover:not(:disabled) .read-action {
    color: var(--gs-ink);
  }
  .clear-all-link:hover,
  .sheet-reset-btn:not(:disabled):hover {
    background: var(--gs-hover);
  }
  .sheet-trigger:not(.is-active):hover {
    box-shadow: var(--gs-current-shadow-hover);
    color: var(--gs-ink);
  }
  .sheet-apply-btn:hover {
    background: var(--gs-btn-surface-hover-bg);
  }
  .result-pagination button:not(:disabled):hover,
  .retry-btn:hover {
    background: var(--gs-hover);
  }
}

@media (prefers-reduced-transparency: reduce) {
  .discovery-toolbar {
    background: var(--gs-paper);
    backdrop-filter: none;
  }
}

@container story-discovery (max-width: 900px) {
  .result-row {
    grid-template-columns: 48px minmax(0, 1fr) 28px;
    gap: var(--gs-space-3);
    min-height: 82px;
  }
  .row-visual > img {
    width: 48px;
    height: 30px;
  }
  .row-unit-logo {
    width: 48px;
    height: 30px;
    padding: var(--gs-space-1);
  }
  .row-badge-icon {
    width: 34px;
    height: 34px;
  }
  .row-cast {
    grid-column: 2;
    grid-row: 2;
  }
  .read-action {
    grid-column: 3;
    grid-row: 1 / 3;
    font-size: var(--gs-text-meta);
    font-weight: var(--gs-weight-semibold);
  }
  .row-description {
    display: none;
  }
}

@media (max-width: 760px) {
  .discovery-toolbar {
    top: 44px;
    gap: var(--gs-space-2);
    padding: var(--gs-space-3) var(--gs-space-4);
  }
  .discovery-primary-row {
    gap: var(--gs-space-3);
  }
  .search-input {
    flex: 1 1 auto;
  }
  .mobile-meta-row .result-count {
    margin-left: 0;
    font-size: var(--gs-text-caption);
  }
  .clear-all-link {
    min-height: 24px;
  }
  .clear-all-link::after {
    content: "";
    position: absolute;
    inset: -10px -8px;
  }
  .sheet-setting-row :deep(.gs-choice button) {
    padding: 0 var(--gs-space-2);
  }
  .dense-results {
    padding: 0 var(--gs-space-5);
  }
  .result-row {
    grid-template-columns: 56px minmax(0, 1fr) 16px;
    gap: var(--gs-space-4);
    min-height: 64px;
    padding: var(--gs-space-3) 0;
  }
  .row-cast,
  .row-description {
    display: none;
  }
  .row-visual > img {
    width: 56px;
    height: 32px;
  }
  .row-unit-logo {
    width: 56px;
    height: 32px;
    padding: var(--gs-space-1);
  }
  .row-badge-icon {
    width: 34px;
    height: 34px;
  }
  .row-copy {
    grid-column: 2;
    grid-row: 1;
    gap: var(--gs-space-2);
  }
  .row-heading {
    display: flex;
    gap: 6px;
  }
  .row-heading small {
    display: inline;
    font-size: var(--gs-text-caption);
    flex: none;
    margin: 0;
    max-width: 70px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: var(--gs-weight-semibold);
  }
  .row-heading strong {
    display: block;
    font-size: var(--gs-text-body);
    font-weight: var(--gs-weight-bold);
  }
  .mobile-row-meta {
    display: flex;
    gap: var(--gs-space-3);
    align-items: center;
    color: var(--gs-ink-3);
    font-size: var(--gs-text-meta);
    line-height: 1.4;
    min-width: 0;
    font-weight: var(--gs-weight-medium);
  }
  .mobile-row-meta > span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    flex: 1;
    min-width: 0;
  }
  .read-action {
    grid-column: 3;
    grid-row: 1;
    font-size: 0;
    color: var(--gs-ink-3);
  }
  .read-action svg {
    width: 16px;
  }
  .mobile-more {
    display: grid;
    gap: var(--gs-space-3);
    padding: var(--gs-space-4) var(--gs-space-4) var(--gs-space-7);
    text-align: center;
  }
  .mobile-more p {
    margin: 0;
    color: var(--gs-ink-3);
    font-size: var(--gs-text-caption);
  }
  .mobile-more button {
    min-height: var(--gs-control-touch);
    background: var(--gs-surface);
    color: var(--gs-mint-ink);
    border: 1px solid var(--gs-line);
    border-radius: var(--gs-radius-field);
    font: inherit;
    font-size: var(--gs-text-ui);
    cursor: pointer;
    font-weight: var(--gs-weight-semibold);
  }
  .result-pagination button,
  td button {
    min-height: var(--gs-control-touch);
  }
}
</style>
