<template>
  <div v-if="inline" class="stage-idol-inline">
    <button type="button" class="stage-idol-inline-main" :aria-label="idol ? `我的担当：${name}，更换担当` : '设置担当'" @click="pickerOpen = true">
      <ArchiveIdolAvatar v-if="idol" class="stage-idol-avatar" :idol-code="idol.id" :accent-color="idol.color || ''" ring="identity" :size="36" :ring-width="2" :gap="2" decorative />
      <span v-else class="stage-idol-empty" aria-hidden="true"><UserRound :size="18" /></span>
      <span class="stage-idol-copy"><strong>{{ idol ? name : '设置我的担当' }}</strong><small>{{ idol ? '我的担当 · 点击更换' : '首页与门户优先呈现' }}</small></span>
    </button>
    <label v-if="idol" class="stage-idol-inline-light">
      <span>舞台光</span>
      <GsSwitch :model-value="stageLight" aria-label="舞台光跟随担当色" @update:model-value="emit('save-startup', { stageLight: $event ? 'idol' : 'mint' })" />
    </label>
  </div>
  <div v-else ref="root" class="stage-idol" @keydown.esc="open = false">
    <button type="button" class="stage-idol-switch" :class="{ 'is-open': open }" :aria-haspopup="idol ? 'true' : 'dialog'" :aria-expanded="idol ? open : undefined" :aria-label="idol ? `我的担当：${name}，担当设置` : '设置担当'" @click="idol ? toggle() : pickerOpen = true">
      <ArchiveIdolAvatar v-if="idol" class="stage-idol-avatar" :idol-code="idol.id" :accent-color="idol.color || ''" ring="identity" :size="32" :ring-width="2" :gap="2" decorative />
      <span v-else class="stage-idol-empty" aria-hidden="true"><UserRound :size="16" /></span>
      <span class="stage-idol-copy"><strong>{{ idol ? name : '设置担当' }}</strong><small v-if="idol">我的担当</small></span>
      <ChevronsUpDown v-if="idol" class="stage-idol-caret" :size="14" aria-hidden="true" />
    </button>
    <Teleport to="body">
      <div v-if="open && idol" ref="popEl" class="stage-idol-pop" :style="popStyle" role="group" aria-label="担当设置" @keydown.esc="open = false">
        <div class="stage-idol-light"><span>舞台光 · 担当色</span><GsSwitch :model-value="stageLight" aria-label="舞台光跟随担当色" @update:model-value="emit('save-startup', { stageLight: $event ? 'idol' : 'mint' })" /></div>
        <button type="button" class="stage-idol-change" @click="pickerOpen = true; open = false">更换担当<ChevronRight :size="14" aria-hidden="true" /></button>
      </div>
    </Teleport>
  </div>
  <ArchiveTerminalDialog :open="pickerOpen" title="更换担当" title-id="stage-idol-switch-title" @close="pickerOpen = false">
    <ArchiveIdolPickerPanel :idols="idols" :idol-name="idolName" :idol-search="idolSearch" :model-value="idol?.id || ''" @update:model-value="emit('save-preferred', $event); pickerOpen = false" />
  </ArchiveTerminalDialog>
</template>
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronRight, ChevronsUpDown, UserRound } from '@lucide/vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import ArchiveIdolPickerPanel from './terminal/ArchiveIdolPickerPanel.vue'
import GsSwitch from '../gs/GsSwitch.vue'
// The 担当 in the sidebar is also its switch: a one-line row on the paper. Opened, it lifts to a white slice with two
// choices underneath (stage light on/off, change 担当). The avatar wears the unified identity ring.
const props = defineProps({
  idol: { type: Object, default: null }, name: { type: String, default: '' }, stageLight: Boolean, inline: Boolean,
  idols: { type: Array, default: () => [] }, idolName: { type: Function, default: () => '' }, idolSearch: { type: Function, default: () => '' },
})
const emit = defineEmits(['save-preferred', 'save-startup'])
const open = ref(false), pickerOpen = ref(false), root = ref(null), popEl = ref(null), popStyle = ref({})
// The sidebar scrolls and clips, so the pop-up is fixed to the window: under the row, or beside it on the 58px rail.
function toggle() {
  open.value = !open.value
  if (!open.value) return
  const rect = root.value.getBoundingClientRect()
  const rail = Boolean(root.value.closest('.is-rail'))
  popStyle.value = rail
    ? { top: `${rect.top}px`, left: `${rect.right + 8}px`, width: '220px' }
    : { top: `${rect.bottom + 4}px`, left: `${rect.left}px`, width: `${rect.width}px` }
}
function closeOnScroll(event) { if (open.value && !root.value?.contains(event.target) && !popEl.value?.contains(event.target)) open.value = false }
function outside(event) { if (open.value && !root.value?.contains(event.target) && !popEl.value?.contains(event.target)) open.value = false }
function onDocumentKey(event) { if (open.value && event.key === 'Escape') open.value = false }
onMounted(() => { document.addEventListener('pointerdown', outside); document.addEventListener('scroll', closeOnScroll, true); document.addEventListener('keydown', onDocumentKey) })
onBeforeUnmount(() => { document.removeEventListener('pointerdown', outside); document.removeEventListener('scroll', closeOnScroll, true); document.removeEventListener('keydown', onDocumentKey) })
</script>
<style scoped>
.stage-idol-inline { display: flex; align-items: center; gap: var(--gs-space-3); padding: var(--gs-space-2) var(--gs-space-3); border-radius: var(--gs-radius-control); background: var(--gs-paper); }
.stage-idol-inline-main { display: flex; flex: 1; align-items: center; gap: var(--gs-space-3); min-width: 0; min-height: var(--gs-control-touch); padding: 0; border: 0; background: transparent; color: var(--gs-ink); font: inherit; text-align: left; cursor: pointer; }
.stage-idol-inline-light { display: inline-flex; flex: none; align-items: center; gap: var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-meta); white-space: nowrap; }
.stage-idol { position: relative; margin: 0 var(--gs-space-3) var(--gs-space-4); }
.stage-idol-switch { display: flex; align-items: center; gap: var(--gs-space-3); box-sizing: border-box; width: 100%; height: var(--archive-identity-row, 52px); padding: 0 var(--gs-space-3) 0 5px; border: 0; border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink-2); font: inherit; text-align: left; cursor: pointer; }
.stage-idol-switch.is-open { background: var(--gs-current-bg); box-shadow: var(--gs-current-shadow); }
.stage-idol-avatar { flex: none; }
.stage-idol-empty { display: grid; flex: none; place-items: center; width: 28px; height: 28px; border: 1px dashed var(--gs-ink-3); border-radius: 50%; color: var(--gs-ink-3); }
.stage-idol-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.stage-idol-copy strong { overflow: hidden; color: var(--gs-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); text-overflow: ellipsis; white-space: nowrap; }
.stage-idol-copy small { color: var(--gs-ink-3); font-size: var(--gs-text-meta); line-height: 1.1; white-space: nowrap; }
.stage-idol-caret { flex: none; margin-left: auto; color: var(--gs-ink-3); }
.stage-idol-switch:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: -2px; }
@media (hover: hover) { .stage-idol-switch:not(.is-open):hover { background: var(--gs-hover); } }
.stage-idol-pop { position: fixed; z-index: 1200; box-sizing: border-box; padding: var(--gs-space-2); border-radius: var(--gs-radius-panel); background: var(--gs-surface); box-shadow: var(--gs-shadow-console); font-family: var(--gs-font-body); }
.stage-idol-light { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-3); min-height: var(--gs-row); padding: 0 var(--gs-space-3); color: var(--gs-ink-2); font-size: var(--gs-text-ui); }
.stage-idol-change { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: var(--gs-row); padding: 0 var(--gs-space-3); border: 0; border-top: 1px solid var(--gs-line); background: transparent; color: var(--gs-ink); font: inherit; font-size: var(--gs-text-ui); cursor: pointer; }
@media (hover: hover) { .stage-idol-change:hover { background: var(--gs-hover); } }
.stage-idol-change:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: -2px; }
/* Short windows: one line, name only (the row's label keeps 我的担当). */
@media (max-height: 720px) { .stage-idol-copy small { display: none; } }
</style>
