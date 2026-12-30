<template>
  <div ref="strip" @scroll.passive="updateEdges" class="gs-tabs" :class="`is-${size}`" role="group" :aria-label="ariaLabel">
    <button v-for="option in options" :key="String(option.value)" type="button" class="gs-tab" :disabled="option.disabled" :aria-controls="option.controls" :data-archive-focus-id="option.focusId" :aria-pressed="option.value === modelValue"
      @click="option.value === modelValue || emit('update:modelValue', option.value)">
      <slot :option="option">{{ option.label }}<small v-if="option.count !== undefined && option.count !== null">{{ option.count }}</small></slot>
    </button>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

// Underline tabs for 3–5 categories (线框减法册 rule 2): the tab row's own bottom rule is the section's one
// rule, the current tab is ink with the mint underline. Two tiers: page 44px, panel 36px. The same idiom as
// the 图鉴 tabs; more values go to GsFilterMenu, two values to a text toggle.
const props = defineProps({
  modelValue: { type: [String, Number, Boolean], default: null },
  options: { type: Array, required: true },
  ariaLabel: { type: String, required: true },
  size: { type: String, default: 'page', validator: value => ['page', 'panel'].includes(value) },
})
const emit = defineEmits(['update:modelValue'])

// Reveal a restored selection without scrolling the catalogue or stealing keyboard focus.
const strip = ref(null)
function updateEdges() {
  const row = strip.value
  if (!row?.dataset) return
  const left = row.scrollLeft > 1
  const right = row.scrollWidth - row.clientWidth - row.scrollLeft > 1
  row.dataset.fade = left && right ? 'both' : left ? 'left' : right ? 'right' : 'none'
}
function revealTab() {
  updateEdges()
  const row = strip.value
  if (!row || row.scrollWidth <= row.clientWidth) return
  const selected = row.querySelector?.('[aria-pressed="true"]')
  if (!selected) return
  const bounds = row.getBoundingClientRect()
  const tab = selected.getBoundingClientRect()
  if (tab.left < bounds.left + 24) row.scrollLeft += tab.left - bounds.left - 24
  else if (tab.right > bounds.right - 24) row.scrollLeft += tab.right - bounds.right + 24
  updateEdges()
}
let observer
onMounted(() => {
  revealTab()
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(revealTab)
  observer.observe(strip.value)
})
watch([() => props.modelValue, () => JSON.stringify(props.options.map(({ label, count }) => [label, count]))], revealTab, { flush:'post' })
onBeforeUnmount(() => observer?.disconnect())
</script>

<style scoped>
.gs-tabs { display: flex; align-items: stretch; gap: var(--gs-space-6); box-sizing: border-box; height: 44px; min-width: 0; border-bottom: 1px solid var(--gs-line); overflow-x: auto; scrollbar-width: none; }
.gs-tabs:is([data-fade="left"], [data-fade="both"]) { --fade-left: 24px; }
.gs-tabs:is([data-fade="right"], [data-fade="both"]) { --fade-right: 24px; }
.gs-tabs:not([data-fade="none"]):not(:has(:focus-visible)) {
  -webkit-mask-image: linear-gradient(to right, transparent, black var(--fade-left, 0px), black calc(100% - var(--fade-right, 0px)), transparent);
  mask-image: linear-gradient(to right, transparent, black var(--fade-left, 0px), black calc(100% - var(--fade-right, 0px)), transparent);
}
.gs-tabs::-webkit-scrollbar { display: none; }
.gs-tabs.is-panel { gap: var(--gs-space-5); height: 36px; }
.gs-tab { display: inline-flex; flex: none; align-items: center; gap: 6px; margin-bottom: -1px; padding: 0 var(--gs-space-1); border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--gs-ink-3); font: inherit; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-medium); white-space: nowrap; cursor: pointer; }
.is-panel .gs-tab { font-size: var(--gs-text-meta); }
.gs-tab small { color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-regular); font-variant-numeric: tabular-nums; }
.gs-tab[aria-pressed='true'] { border-bottom-color: var(--gs-mint); color: var(--gs-ink); font-weight: var(--gs-weight-semibold); }
.gs-tab:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: -2px; }
@media (hover: hover) { .gs-tab:hover { color: var(--gs-ink); } }
@media (min-width: 761px) {
  .gs-tabs { flex-wrap: wrap; height: auto; min-height: 44px; overflow-x: visible; }
  .gs-tabs.is-panel { min-height: 36px; }
  .gs-tab { min-height: 44px; }
  .is-panel .gs-tab { min-height: 36px; }
}
.gs-tab:disabled { color:var(--gs-ink-3); opacity:.5; cursor:default; }
</style>
