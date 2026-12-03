<template>
  <button v-if="remaining > 0" type="button" class="archive-continuation">
    还有 {{ remaining.toLocaleString('zh-CN') }} {{ unit }} · 查看全部 <ChevronRight :size="15" aria-hidden="true" />
  </button>
</template>

<script setup>
import { ChevronRight } from '@lucide/vue'
defineProps({ remaining: { type: Number, required: true }, unit: { type: String, required: true } })
</script>

<style scoped>
.archive-continuation { display: flex; align-items: center; justify-content: center; gap: var(--gs-space-1); width: 100%; min-height: 44px; padding: var(--gs-space-2); border: 0; border-top: 1px solid var(--gs-line); background: transparent; color: var(--gs-ink-2); font: inherit; font-size: var(--gs-text-ui); cursor: pointer; }
.archive-continuation:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: -2px; }
@media (hover: hover) { .archive-continuation:hover { background: var(--gs-hover); } }
</style>
