<template>
  <main v-if="manifest" class="status-screen">
    <section class="status-lab-bar" aria-label="开发快捷入口">
      <div class="status-lab-copy">
        <h2>开发工具与审计</h2>
        <p>查看资源覆盖率与译文状态，或进入 Spine 实验室调试小人骨架与动作。</p>
      </div>
      <button type="button" class="status-lab-button" @click="emit('open-spine-lab')">
        <ScanSearch :size="16" aria-hidden="true" />
        <span>打开 Spine 实验室</span>
        <ChevronRight :size="16" aria-hidden="true" />
      </button>
    </section>

    <ArchiveResourceAudit />

    <ArchiveTranslationAudit />
  </main>
</template>

<script setup>
import ArchiveResourceAudit from './ArchiveResourceAudit.vue'
import ArchiveTranslationAudit from './ArchiveTranslationAudit.vue'
import { ChevronRight, ScanSearch } from '@lucide/vue'

defineProps({
  manifest: { type: Object, default: null },
  verification: { type: Object, default: null },
  uiAssets: { type: Object, default: null },
})
const emit = defineEmits(['open-spine-lab'])
</script>

<style scoped>
.status-screen { height: 100%; padding: var(--gs-space-7); overflow-y: auto; background: var(--gs-paper); }
.status-lab-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--gs-space-4); margin-bottom: var(--gs-space-5); padding: var(--gs-space-5) var(--gs-space-6); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); }
.status-lab-copy h2 { margin: 0; font-size: var(--gs-text-section); font-weight: var(--gs-weight-semibold); color: var(--gs-ink); }
.status-lab-copy p { margin: var(--gs-space-1) 0 0; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.status-lab-button { display: inline-flex; align-items: center; gap: var(--gs-space-2); min-height: var(--gs-control-normal); padding: 0 var(--gs-space-5); border: 1px solid var(--gs-btn-primary-border); border-radius: var(--gs-radius-control); background: var(--gs-btn-primary-bg); color: var(--gs-btn-primary-ink); box-shadow: var(--gs-btn-primary-shadow); font: inherit; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); cursor: pointer; white-space: nowrap; }
@media (hover: hover) { .status-lab-button:hover { background: var(--gs-btn-primary-hover-bg); } }
.status-lab-button:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
@media (max-width: 760px) {
  .status-screen { padding: var(--gs-space-4); }
  .status-lab-bar { padding: var(--gs-space-4); }
  .status-lab-button { width: 100%; justify-content: center; min-height: var(--gs-control-touch); }
}
</style>
