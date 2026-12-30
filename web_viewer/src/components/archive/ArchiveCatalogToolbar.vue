<template>
  <div ref="root" class="catalog-tools">
    <div v-if="$slots.tabs || $slots.scope" class="catalog-tabs">
      <slot name="tabs" />
      <slot name="scope" />
    </div>
    <div class="catalog-controls" role="group" :aria-label="title">
      <GsSearchField ref="search" :model-value="modelValue" :placeholder="placeholder" :aria-label="searchLabel || placeholder"
        @update:model-value="emit('update:modelValue', $event)" />
      <ArchiveFilterSheet v-if="$slots.default" :title="title" :title-id="filterId" :force-sheet="narrow" :active-count="activeCount ?? tokens.length">
        <slot />
      </ArchiveFilterSheet>
      <slot name="info" />
      <span v-if="count != null || status" class="catalog-count" role="status">{{ status || `${count} 条` }}</span>
    </div>
    <div v-if="tokens.length" class="catalog-tokens" aria-label="已选筛选条件" role="group">
      <GsActiveToken v-for="token in tokens" :key="token.key" :label="token.label" @remove="token.clear()" />
      <button v-if="tokens.length > 1" class="catalog-clear" type="button" @click="clearAll ? clearAll() : tokens.forEach(token => token.clear())">清除全部</button>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'
import GsSearchField from '../gs/GsSearchField.vue'
import GsActiveToken from '../gs/GsActiveToken.vue'
import ArchiveFilterSheet from './ArchiveFilterSheet.vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
  searchLabel: String,
  placeholder: { type: String, required: true },
  title: { type: String, default: '筛选' },
  count: Number,
  status: String,
  activeCount: Number,
  clearAll: Function,
  tokens: { type: Array, default: () => [] },
  inlineWidth: { type: Number, default: 560 },
})
const emit = defineEmits(['update:modelValue'])
const filterId = useId()
const root = ref(null)
const search = ref(null)
const narrow = ref(false)
let observer
// The desktop rail can leave less space than a phone in landscape.
onMounted(() => {
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(([entry]) => { narrow.value = entry.contentRect.width < props.inlineWidth })
  observer.observe(root.value)
})
onBeforeUnmount(() => observer?.disconnect())
defineExpose({ focus: options => search.value?.focus(options) })
</script>

<style scoped>
.catalog-tools {
  box-sizing: border-box;
  max-width: var(--gs-content-width);
  margin-inline: auto;
  padding-inline: var(--gs-space-7);
  min-width: 0;
}
.catalog-tabs { min-width: 0; display: flex; align-items: center; gap: var(--gs-space-3); }
.catalog-tabs :deep(.gs-tabs) { flex: 1; }
.catalog-tabs :deep(.catalog-idol-scope) { padding: 0; border: 0; background: transparent; }
.catalog-tools:has(.gs-tabs.is-panel) .catalog-controls { padding-block: var(--gs-space-1) 0; margin-bottom: var(--gs-space-3); }
.catalog-tools:has(.gs-tabs.is-panel) .catalog-tabs :deep(.gs-tabs) { height: var(--gs-control-normal); }
.catalog-controls, .catalog-tokens { display: flex; align-items: center; gap: var(--gs-space-3); min-width: 0; }
.catalog-controls { padding-block: var(--gs-space-3); }
.catalog-controls :deep(.gs-search-field) { flex: 1 1 0; min-width: 0; }
.catalog-count { flex: none; font-size: var(--gs-text-meta); font-variant-numeric: tabular-nums; color: var(--gs-ink-3); }
.catalog-tokens { overflow-x: auto; padding: var(--gs-space-1) var(--gs-space-1) var(--gs-space-3); }
.catalog-tokens > * { flex: none; }
.catalog-clear { color: var(--gs-ink-2); font: inherit; font-size: var(--gs-text-meta); background: none; border: 0; cursor: pointer; }
@media (max-width: 760px) {
  .catalog-tools { padding-inline: var(--gs-space-5); }
  .catalog-controls { flex-wrap: wrap; row-gap: var(--gs-space-2); }
  .catalog-count { flex-basis: 100%; }
  .catalog-tabs { display: block; }
  .catalog-tabs :deep(.catalog-scope-label) { display: none; }
  .catalog-tabs :deep(.catalog-idol-scope) { flex-wrap: nowrap; }
  .catalog-tools:has(.gs-tabs.is-panel) .catalog-controls { padding-block: var(--gs-space-3); margin-bottom: 0; }
  .catalog-tools:has(.gs-tabs.is-panel) .catalog-tabs :deep(.gs-tabs) { height: var(--gs-control-touch); }
  .catalog-controls :deep(.filter-sheet-trigger) { min-height: var(--gs-control-touch); }
  .catalog-tokens > button { min-height: var(--gs-control-touch); }
}
</style>
