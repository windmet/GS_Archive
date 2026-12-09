<template>
  <section class="screen list-screen" data-archive-scroll-container>
    <ArchiveListHeader v-if="!embedded" :title="title" @back="emit('back')">
      <template #filters>
        <GsSearchField
          ref="searchInput"
          class="filter-input"
          :model-value="modelValue"
          placeholder="搜索卡片标题、偶像或稀有度"
          aria-label="搜索卡片"
          @update:model-value="emit('update:modelValue', $event)"
        />
      </template>
    </ArchiveListHeader>

    <div class="card-idol-heading">
      <ArchiveIdolSwitcher
        :idols="idols"
        allow-all
        :selected-idol="selectedIdol"
        @select="emit('select-idol', $event)"
      />
    </div>

    <div class="embedded-filters" aria-label="卡片目录工具栏">
      <div class="card-rarity-tabs">
        <button
          v-for="tab in rarityTabs"
          :key="tab.id"
          class="card-rarity-tab"
          :class="{ active: currentRarity === tab.id }"
          :aria-pressed="currentRarity === tab.id"
          @click="emit('select-rarity', tab.id)"
        >
          <span>{{ tab.label }}</span>
          <small>{{ tab.count }}</small>
        </button>
      </div>

      <ArchiveFilterSheet title="筛选卡片" title-id="card-filter-title" :active-count="activeFilterCount">
      <GsFilterMenu label="属性" :model-value="currentAttribute" :options="attributeOptions" neutral="all" @update:model-value="emit('select-attribute', $event)" />
      <GsFilterMenu label="资源" :model-value="currentAssetState" :options="assetMenuOptions" :neutral="assetMenuOptions[0]?.value" @update:model-value="emit('select-asset-state', $event)" />
      <GsFilterMenu label="关联" :model-value="currentRelationState" :options="relationMenuOptions" :neutral="relationMenuOptions[0]?.value" @update:model-value="emit('select-relation-state', $event)" />
      </ArchiveFilterSheet>

      <div class="card-layout-toggle" role="group" aria-label="视图模式">
        <button v-for="option in layoutOptions" :key="option.value" type="button" :aria-pressed="layout === option.value" :aria-label="option.ariaLabel" :title="option.label" @click="layout === option.value || emit('update:layout', option.value)"><component :is="option.icon" :size="18" aria-hidden="true" /></button>
      </div>
    </div>

    <div v-if="!cards.length" class="card-empty-state" role="status">
      <p class="card-empty-title">{{ hasActiveFilters ? '未找到匹配的卡片' : '暂无卡片数据' }}</p>
      <p class="card-empty-desc">
        {{ hasActiveFilters ? '当前筛选与搜索条件下没有找到卡片，可尝试调整关键词或重置筛选。' : '当前偶像暂无可展示的卡片记录。' }}
      </p>
      <button
        v-if="hasActiveFilters"
        type="button"
        class="card-empty-reset"
        @click="resetFilters"
      >
        重置筛选与搜索
      </button>
    </div>

    <div v-else class="card-archive-list" :class="`layout-${layout}`">
      <button
        v-for="card in cards"
        :key="card.resource_id"
        class="card-archive-row"
        :data-archive-focus-id="`card:${card.resource_id}`"
        @click="emit('select-card', card)"
      >
        <img
          :src="getCardIconUrl(card.resource_id, true)"
          :alt="archiveText('card', card.title, 'title') || '卡名待确认'"
          class="card-thumb"
          loading="lazy" decoding="async"
          @error="fallbackCardIcon($event, card.resource_id)"
        />
        <span class="card-rarity" :data-rarity="card.rarity">{{ card.rarity || 'CARD' }}</span>
        <span class="card-main">
          <span class="card-title" :title="archiveText('card', card.title, 'title')">{{ archiveText('card', card.title, 'title') || '卡名待确认' }}</span>
          <span class="card-owner-name">{{ idolName(card.character_id) || card.ownerReference?.displayName || '姓名待确认' }}</span>
        </span>
        <span class="card-counts">{{ cardCounts(card) }}</span>
        <ChevronRight class="card-row-arrow" :size="17" aria-hidden="true" />
      </button>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { ChevronRight, LayoutGrid, List } from '@lucide/vue'
import ArchiveFilterSheet from './ArchiveFilterSheet.vue'
import ArchiveListHeader from './ArchiveListHeader.vue'
import ArchiveIdolSwitcher from './ArchiveIdolSwitcher.vue'
import GsFilterMenu from '../gs/GsFilterMenu.vue'
import GsSearchField from '../gs/GsSearchField.vue'
import {archiveText} from './useArchiveCardTitle.js'
import { getCardIconUrl } from '../../utils/CardAssetResolver.js'
import { attributeLabel } from '../../presentation/AttributeLabel.js'

const props = defineProps({
  title: { type: String, default: '' },
  cards: { type: Array, default: () => [] },
  idolName: { type: Function, default: () => '' },
  rarityTabs: { type: Array, default: () => [] },
  currentRarity: { type: String, default: 'all' },
  currentAttribute: { type: String, default: 'all' },
  currentAssetState: { type: String, default: 'all' },
  currentRelationState: { type: String, default: 'all' },
  modelValue: { type: String, default: '' },
  embedded: { type: Boolean, default: false },
  layout: { type: String, default: 'compact' },
  idols: { type: Array, default: () => [] },
  selectedIdol: { type: String, default: '' },
})

const emit = defineEmits([
  'back',
  'select-card',
  'select-rarity',
  'select-attribute',
  'select-asset-state',
  'select-relation-state',
  'update:modelValue',
  'update:layout',
  'select-idol',
])

const assetStateOptions = [
  { id: 'all', label: '全部卡片' },
  { id: 'visible_icon', label: '有可显示卡图' },
  { id: 'complete_icons', label: '普通/特训图完整' },
  { id: 'has_large', label: '有大图资源' },
  { id: 'single_state', label: '单卡面系列' },
  { id: 'missing_normal', label: '异常缺普通图' },
]

const relationStateOptions = [
  { id: 'all', label: '全部关联' },
  { id: 'card_story', label: '有卡片小剧情' },
  { id: 'event_card', label: '活动关联卡' },
  { id: 'gasha_card', label: '卡池关联卡' },
  { id: 'release_series', label: '共通系列' },
  { id: 'unrelated', label: '暂无直接关联' },
]

// The filter menus take { value, label }; the two long lists keep their ids as values.
const assetMenuOptions = assetStateOptions.map(option => ({ value: option.id, label: option.label }))
const relationMenuOptions = relationStateOptions.map(option => ({ value: option.id, label: option.label }))
const attributeOptions = [{ value: 'all', label: '全部属性' }, ...['Physical', 'Intelligence', 'Mental'].map(attribute => ({ value: attribute, label: attributeLabel(attribute) }))]
const layoutOptions = [{ value: 'compact', icon: List, ariaLabel: '紧凑列表', label: '紧凑列表' }, { value: 'grid', icon: LayoutGrid, ariaLabel: '网格视图', label: '网格视图' }]

const activeFilterCount = computed(() => [props.currentAttribute, props.currentAssetState, props.currentRelationState].filter(value => value !== 'all').length)

const hasActiveFilters = computed(() => {
  return Boolean(
    (props.modelValue && props.modelValue.trim()) ||
    props.currentRarity !== 'all' ||
    props.currentAttribute !== 'all' ||
    props.currentAssetState !== 'all' ||
    props.currentRelationState !== 'all'
  )
})

const searchInput = ref(null)

function resetFilters() {
  emit('update:modelValue', '')
  emit('select-rarity', 'all')
  emit('select-attribute', 'all')
  emit('select-asset-state', 'all')
  emit('select-relation-state', 'all')
  nextTick(() => {
    if (searchInput.value) {
      searchInput.value.focus({ preventScroll: true })
      return
    }
    const fallback = document.querySelector('.card-rarity-tab.active') ||
      document.querySelector('.card-rarity-tab') ||
      document.querySelector('.card-archive-row')
    fallback?.focus?.({ preventScroll: true })
  })
}

// Counts read as words; a zero is simply left out.
function cardCounts(card) {
  const voices = card.home_voice_count ?? card.home_voice_cues?.length ?? 0
  const stories = card.scenario_count ?? card.scenario_entries?.length ?? 0
  return [voices && `${voices} 段语音`, stories && `${stories} 篇剧情`].filter(Boolean).join(' · ')
}

function fallbackCardIcon(event, resourceId) {
  const img = event?.target
  if (!img) return
  if (img.dataset.fallbackApplied === '1') {
    img.classList.add('card-image-missing')
    img.removeAttribute('src')
    return
  }
  img.dataset.fallbackApplied = '1'
  img.src = getCardIconUrl(resourceId, false)
}
</script>

<style scoped>
/* Card catalogue: heading, one filter bar, then hairline rows or a border-free art grid. */
.list-screen { height: 100%; padding: 0; overflow-x: hidden; overflow-y: auto; background: var(--gs-paper); color: var(--gs-ink); font-family: var(--gs-font-body); }
.card-idol-heading { display: flex; align-items: center; justify-content: flex-start; gap: var(--gs-space-6); max-width: var(--gs-content-width); margin: 0 auto; padding: var(--gs-space-6) var(--gs-space-8) var(--gs-space-3); }
.card-idol-heading :deep(.idol-switcher) { width: min(380px, 100%); }
.embedded-filters { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-3) var(--gs-space-5); max-width: var(--gs-content-width); margin: 0 auto; padding: var(--gs-space-3) var(--gs-space-8) var(--gs-space-4); background: var(--gs-paper); }
.card-rarity-tabs { display: flex; flex-wrap: wrap; gap: var(--gs-space-2); margin-right: auto; }
/* Toolbar without a rule of its own (线框减法册 C): rarity as text tabs with the mint underline, the view
   switch as two icon buttons; the list starts 16px below. */
.card-rarity-tab { display: inline-flex; align-items: baseline; gap: var(--gs-space-2); min-height: var(--gs-control-compact); padding: 0 var(--gs-space-1); border: 0; border-bottom: 2px solid transparent; border-radius: 0; background: transparent; color: var(--gs-ink-3); cursor: pointer; font: inherit; font-size: var(--gs-text-ui); }
.card-layout-toggle { display: flex; gap: var(--gs-space-1); }
.card-layout-toggle button { display: grid; place-items: center; width: var(--gs-control-compact); height: var(--gs-control-compact); padding: 0; border: 0; border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink-3); cursor: pointer; }
.card-layout-toggle button[aria-pressed='true'] { background: var(--gs-current-bg-inset); color: var(--gs-ink); }
.card-layout-toggle button:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: -2px; }
.card-rarity-tab small { color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-size: var(--gs-text-meta); }
.card-rarity-tab.active { border-bottom-color: var(--gs-mint); color: var(--gs-ink); font-weight: var(--gs-weight-semibold); }

.card-archive-list { display: grid; gap: 0 var(--gs-space-7); grid-template-columns: repeat(auto-fill, minmax(420px, 1fr)); max-width: var(--gs-content-width); margin: 0 auto; padding: var(--gs-space-3) var(--gs-space-8) var(--gs-space-9); }
.card-archive-row { display: grid; grid-template-columns: 56px 40px minmax(0, 1fr) auto; align-items: center; gap: var(--gs-space-4); width: calc(100% + 2 * var(--gs-space-2)); min-height: 72px; margin-inline: calc(-1 * var(--gs-space-2)); padding: var(--gs-space-3) var(--gs-space-2); border: 0; border-bottom: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: none; color: var(--gs-ink); font: inherit; text-align: left; cursor: pointer; }
.card-thumb { grid-column: 1; width: 56px; height: 56px; border-radius: var(--gs-radius-media); background: var(--gs-line); object-fit: cover; }
.card-thumb.card-image-missing { visibility: hidden; }
.card-rarity { grid-column: 2; color: var(--gs-ink-2); font-family: var(--gs-font-stage); font-size: var(--gs-text-subtitle); font-style: italic; font-weight: var(--gs-weight-bold); }
.card-rarity[data-rarity="SSR"] { color: var(--gs-ink); }
.card-main { grid-column: 3; display: grid; gap: var(--gs-space-1); min-width: 0; }
.card-title { overflow: hidden; font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); text-overflow: ellipsis; white-space: nowrap; }
.card-owner-name { overflow: hidden; color: var(--gs-ink-3); font-size: var(--gs-text-meta); text-overflow: ellipsis; white-space: nowrap; }
.card-counts { grid-column: 4; color: var(--gs-ink-3); font-size: var(--gs-text-meta); white-space: nowrap; }
.card-row-arrow { display: none; }

.card-empty-state { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--gs-space-3); max-width: var(--gs-content-width); margin: 0 auto; padding: var(--gs-space-9) var(--gs-space-8); text-align: center; }
.card-empty-title { margin: 0; color: var(--gs-ink); font-size: var(--gs-text-subtitle); font-weight: var(--gs-weight-bold); }
.card-empty-desc { max-width: 420px; margin: 0; color: var(--gs-ink-3); font-size: var(--gs-text-ui); line-height: 1.5; }
.card-empty-reset { display: inline-flex; align-items: center; justify-content: center; min-height: var(--gs-control-normal); margin-top: var(--gs-space-2); padding: 0 var(--gs-space-5); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-pill); background: var(--gs-surface); color: var(--gs-ink); font: inherit; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); cursor: pointer; }
.card-empty-reset:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

/* Grid: the card icon carries the tile; no frame around it. */
.card-archive-list.layout-grid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--gs-space-6) var(--gs-space-5); padding-top: var(--gs-space-5); }
.layout-grid .card-archive-row { display: flex; flex-direction: column; align-items: stretch; gap: var(--gs-space-2); width: calc(100% + 2 * var(--gs-space-2)); min-height: 0; margin: calc(-1 * var(--gs-space-2)); padding: var(--gs-space-2); border: 0; }
.layout-grid .card-thumb { grid-column: auto; width: 100%; height: auto; aspect-ratio: 1; }
.layout-grid .card-thumb.card-image-missing { visibility: hidden; }
.layout-grid .card-rarity { grid-column: auto; font-size: var(--gs-text-ui); }
.layout-grid .card-main { grid-column: auto; }
.layout-grid .card-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; line-height: 1.35; word-break: break-all; }
.layout-grid .card-counts { grid-column: auto; }
@media (hover: hover) {
  .card-empty-reset:hover { border-color: var(--gs-rule); background: var(--gs-hover); color: var(--gs-ink); }
  .card-archive-row:hover { background: var(--gs-hover); }
  .card-rarity-tab:hover:not(.active) { border-color: var(--gs-ink-3); }
}
.card-archive-row:focus-visible, .card-rarity-tab:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

@media (max-width: 760px) {
  .card-empty-state { padding: var(--gs-space-8) var(--gs-space-5); }
  .card-empty-reset { min-height: var(--gs-control-touch); }
  .card-idol-heading { padding: var(--gs-space-3) var(--gs-space-5); }
  .card-idol-heading :deep(.idol-switcher) { width: 100%; }
  .embedded-filters { gap: var(--gs-space-3); padding: var(--gs-space-2) var(--gs-space-5) var(--gs-space-3); }
  .card-rarity-tabs { flex: 1 0 100%; flex-wrap: nowrap; margin: 0; overflow-x: auto; scrollbar-width: none; }
  .embedded-filters :deep(.filter-sheet-trigger) { margin-right: auto; }
  .card-rarity-tabs::-webkit-scrollbar { display: none; }
  .card-rarity-tab { flex: 0 0 auto; min-height: var(--gs-control-touch); align-items: center; white-space: nowrap; }
  .card-layout-toggle button { width: var(--gs-control-touch); height: var(--gs-control-touch); }
  .card-archive-list { grid-template-columns: minmax(0, 1fr); padding: var(--gs-space-2) var(--gs-space-5) calc(var(--gs-space-8) + env(safe-area-inset-bottom)); }
  .card-archive-row { grid-template-columns: 56px minmax(0, 1fr) 18px; grid-template-rows: auto auto; gap: var(--gs-space-1) var(--gs-space-4); }
  .card-thumb { grid-column: 1; grid-row: 1 / 3; align-self: center; }
  .card-rarity { display: none; }
  .card-main { grid-column: 2; grid-row: 1; align-self: end; }
  .card-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; line-height: 1.35; word-break: break-all; }
  .card-counts { grid-column: 2; grid-row: 2; }
  .card-row-arrow { display: block; grid-column: 3; grid-row: 1 / 3; align-self: center; color: var(--gs-ink-3); }
  .card-archive-list.layout-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gs-space-5) var(--gs-space-4); }
  .layout-grid .card-thumb { grid-column: auto; grid-row: auto; align-self: stretch; }
  .layout-grid .card-rarity { display: inline; }
  .layout-grid .card-main { grid-column: auto; grid-row: auto; align-self: stretch; }
  .layout-grid .card-counts { grid-column: auto; grid-row: auto; }
  .layout-grid .card-row-arrow { display: none; }
}
</style>
