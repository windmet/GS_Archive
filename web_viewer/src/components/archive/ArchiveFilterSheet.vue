<template>
  <div v-if="!compact && !forceSheet" class="filter-inline"><slot /></div>
  <template v-else>
    <button class="filter-sheet-trigger" :class="{ 'is-active': activeCount > 0 }" type="button" :aria-expanded="open" @click="open = true">
      <SlidersHorizontal :size="16" aria-hidden="true" />筛选<small v-if="activeCount">{{ activeCount }}</small>
    </button>
    <ArchiveTerminalDialog class="filter-sheet" swipe-dismiss :open="open" :title="title" :title-id="titleId" @close="open = false">
      <div class="filter-sheet-body"><slot /></div>
      <button class="filter-sheet-done" type="button" @click="open = false">完成</button>
    </ArchiveTerminalDialog>
  </template>
</template>
<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { SlidersHorizontal } from '@lucide/vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
// Phone toolbar rule: one search line plus a "筛选" button; every other filter lives in a bottom
// sheet. On wider screens the same controls sit inline, so a page writes its filters once.
const props = defineProps({ forceSheet: Boolean, title: { type: String, default: '筛选' }, titleId: { type: String, required: true }, activeCount: { type: Number, default: 0 } })
const open = ref(false)
const query = typeof window === 'undefined' ? null : window.matchMedia?.('(max-width: 760px)')
const compact = ref(Boolean(query?.matches))
const sync = event => { compact.value = event.matches }
watch(() => compact.value || props.forceSheet, visible => { if (!visible) open.value = false })
query?.addEventListener?.('change', sync)
onBeforeUnmount(() => query?.removeEventListener?.('change', sync))
</script>
<style>
.filter-inline { display: contents; }
.filter-sheet-trigger { display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center; gap: 6px; min-height: var(--gs-control-normal); padding: 0 var(--gs-space-3); border: 0; border-radius: var(--gs-radius-control); background: var(--gs-surface); box-shadow: var(--gs-current-shadow); color: var(--gs-ink-2); font: inherit; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-medium); cursor: pointer; }
.filter-sheet-trigger.is-active { background: var(--gs-surface); box-shadow: var(--gs-active-paper-shadow); color: var(--gs-ink); font-weight: var(--gs-weight-semibold); }
@media (hover: hover) { .filter-sheet-trigger:not(.is-active):hover { box-shadow: var(--gs-current-shadow-hover); color: var(--gs-ink); } }
.filter-sheet-trigger:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.filter-sheet-trigger small { display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: var(--gs-radius-pill); background: var(--gs-action-bg); color: var(--gs-action-ink); font-size: var(--gs-text-caption); }
.filter-sheet-body { display: grid; gap: var(--gs-space-5); }
.filter-sheet-body > label { display: grid !important; gap: var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.filter-sheet-body > label > span { display: inline !important; }
.filter-sheet-body select, .filter-sheet-body input:not([type="checkbox"], [type="radio"]) { width: 100% !important; max-width: none !important; min-height: var(--gs-control-touch) !important; font-size: var(--gs-text-subtitle) !important; }
.filter-sheet-done { width: 100%; min-height: var(--gs-control-touch); margin-top: var(--gs-space-6); border: 1px solid var(--gs-btn-primary-border); border-radius: var(--gs-radius-control); background: var(--gs-btn-surface-bg); color: var(--gs-btn-primary-ink); box-shadow: var(--gs-btn-primary-shadow); font: inherit; font-weight: var(--gs-weight-semibold); cursor: pointer; }
</style>
