<template>
  <section class="song-block song-version-panel" aria-label="演唱版本" :data-vocal-setting="audition.mode">
    <div class="version-header">
      <GsTabs class="version-tabs" aria-label="演唱版本" data-vocal-setting-selector
        :options="audition.modes.map(item => ({ value: item.id, label: tabNames[item.id] || item.label }))"
        :model-value="audition.mode" @update:model-value="audition.chooseMode" />
      <details class="lineup-rule mix-help" @keydown.esc.stop="$event.currentTarget.open = false">
        <summary aria-label="分轨试听说明">分轨说明</summary>
        <p>
          分轨试听与原游戏混音可能不同。
          <template v-if="audition.mode === 'lineup'">五个位置对应舞台位置，选满五位后才能试听。每位偶像的声部约 3 MB，选中后才下载。重复偶像共用声部与演唱区间。点头像可换人或移除此位置。</template>
        </p>
      </details>
    </div>

    <GsFilterMenu v-if="audition.mode === 'unit'" class="version-units" variant="row" label="演唱组合"
      :options="audition.unitOptions.map(item => ({ value: item.key, label: item.label }))"
      :model-value="currentUnitKey" @update:model-value="audition.unitKey = $event" />
    <GsChoice v-else-if="audition.mode === 'single'" class="version-choices" aria-label="收录音轨"
      :options="audition.trackOptions.map(item => ({ value: item.key, label: item.label }))"
      :model-value="currentTrackKey" @update:model-value="audition.trackKey = $event" />
    <button v-else-if="audition.mode === 'solo'" type="button" class="version-value" @click="openPicker(null)">
      <span>Solo 声部</span><strong>{{ soloDisplayName(audition.currentSoloTrack) || '选择偶像' }}</strong><ChevronRight :size="18" aria-hidden="true" />
    </button>
    <div v-else-if="audition.mode === 'lineup'" class="version-lineup">
      <GsChoice v-if="audition.arrangements.length > 1" class="version-choices" aria-label="演唱切换表"
        :options="audition.arrangements.map(item => ({ value: item.id, label: item.title }))"
        :model-value="audition.arrangementId" @update:model-value="audition.selectArrangement" />
      <fieldset class="performer-lineup">
        <legend>五个舞台位置，已选 {{ audition.filledCount }}/5</legend>
        <div
          v-for="stagePosition in audition.stagePositions"
          :key="stagePosition"
          class="performer-slot" :data-position="stagePosition"
          :class="{ active: audition.playing && audition.activeStagePositions.includes(stagePosition), filled: Boolean(audition.idolForStagePosition(stagePosition)) }"
          :data-slot-state="audition.slotState(stagePosition)"
        >
          <button
            type="button"
            class="slot-pick"
            :aria-label="`舞台位置 ${stagePosition}${stagePosition === 3 ? '，中心' : ''}：${audition.idolForStagePosition(stagePosition) ? audition.slotName(stagePosition) : '未选择'}`"
            @click="openPicker(stagePosition)"
          >
            <span class="slot-position">{{ stagePosition === 3 ? '中心' : stagePosition }}</span>
            <ArchiveIdolAvatar v-if="audition.idolForStagePosition(stagePosition)" class="slot-avatar" :idol-code="audition.idolForStagePosition(stagePosition)" :accent-color="idolColor(audition.idolForStagePosition(stagePosition))" :ring="audition.activeStagePositions.includes(stagePosition) ? 'selected' : 'identity'" :size="64" decorative />
            <span v-else class="slot-avatar slot-empty" aria-hidden="true"><Plus :size="22" /></span>
            <strong v-if="audition.idolForStagePosition(stagePosition)" :title="audition.slotName(stagePosition)">
              <span class="slot-full">{{ audition.slotName(stagePosition) }}</span>
              <span class="slot-short">{{ compactName(audition.slotName(stagePosition)) }}</span>
            </strong>
            <strong v-else>选择</strong>
            <small>{{ audition.slotStatusLabel(stagePosition) }}</small>
          </button>
        </div>
      </fieldset>
      <p class="lineup-progress" :class="{ ready: audition.lineupSession.ready && audition.armed && audition.filledCount === 5 }" role="status">
        <template v-if="audition.loadingTimeline">正在读取演唱切换表…</template>
        <template v-else-if="audition.filledCount < 5">还差 {{ 5 - audition.filledCount }} 位，选满五位后才能试听。</template>
        <template v-else-if="!audition.armed">这是你上次的编成。<button type="button" class="lineup-load" @click="audition.arm()">载入并试听 · 约 {{ audition.estimatedMegabytes }} MB</button></template>
        <template v-else-if="!audition.lineupSession.ready">正在载入 {{ audition.readyCount }}/{{ audition.trackUrls.length }} 条音轨…</template>
        <template v-else>五人已就绪，可以播放。</template>
      </p>
    </div>

    <!-- One idol picker for Solo and for every lineup position: a side drawer wide, a bottom sheet on phones. -->
    <ArchiveTerminalDialog class="song-idol-drawer" :open="pickerOpen" :title="pickerTarget ? `位置 ${pickerTarget}${pickerTarget === 3 ? '（中心）' : ''}选人` : 'Solo 声部试听'" :title-id="pickerTitleId" @close="closePicker">
      <div v-if="pickerTarget && pickedCode" class="picker-current">
        <span>当前 · {{ audition.slotName(pickerTarget) }}</span>
        <button type="button" class="remove-position" @click="removePosition">移除此位置</button>
      </div>
      <p class="idol-hint">{{ pickerTarget ? '自动跳至下一空位，×N 表示已占位数。' : '选择后立即切换' }}</p>
      <ArchiveIdolPickerPanel compact :idols="pickerIdols" :idol-name="idolName" :idol-search="idolSearch" group-ring
        :model-value="pickedCode" :counts="pickerCounts" @update:model-value="pick" />
    </ArchiveTerminalDialog>
  </section>
</template>

<script setup>
import { ChevronRight, Plus } from '@lucide/vue'
import { computed, ref, useId } from 'vue'
import GsChoice from '../gs/GsChoice.vue'
import GsFilterMenu from '../gs/GsFilterMenu.vue'
import GsTabs from '../gs/GsTabs.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import ArchiveIdolPickerPanel from './terminal/ArchiveIdolPickerPanel.vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'

// Only shorten names that exceed one mobile slot. Never cut an unknown name by character count.
const shortNames = new Map([
  ['御手洗翔太', '翔太'], ['伊集院北斗', '北斗'], ['伊濑谷四季', '四季'], ['东云庄一郎', '庄一郎'],
  ['圆城寺道流', '道流'], ['九十九一希', '一希'], ['葛之叶雨彦', '雨彦'], ['古论克里斯', '克里斯'],
  ['花园百百人', '百百人'], ['阿斯兰·别西卜II世', '阿斯兰'],
])
function compactName(name) {
  const compact = name.replace(/\s/g, '')
  if (compact.length <= 4) return compact
  return shortNames.get(compact) || name.split(/[=＝]/)[0].trim().split(/\s+/).at(-1)
}
const tabNames = { all_stars: '全员', unit: '组合', lineup: '自由编成', solo: 'Solo', single: '音轨' }
const props = defineProps({
  audition: { type: Object, required: true },
  idolDirectory: { type: Array, default: () => [] },
  idolName: { type: Function, default: () => '' },
  idolSearch: { type: Function, default: () => '' },
})
const currentUnitKey = computed(() => props.audition.unitKey || props.audition.unitOptions[0]?.key)
const currentTrackKey = computed(() => props.audition.trackKey || props.audition.trackOptions[0]?.key)
const directory = computed(() => new Map(props.idolDirectory.map(idol => [idol.id, idol])))
function soloDisplayName(entry) { return (entry?.idol_code && props.idolName(entry.idol_code, entry.displayName)) || entry?.displayName || '' }

const idolColor = code => directory.value.get(code)?.color || ''
// The site's one idol picker, limited to the idols with a collected vocal for this song.
const pickerIdols = computed(() => props.audition.soloEntries.map(entry => directory.value.get(entry.idol_code)
  || { id: entry.idol_code, name: entry.displayName || entry.idol_code, unitCode: '', unitName: '' }))

// null picks a Solo; a number is the stage position being filled.
const pickerOpen = ref(false), pickerTarget = ref(null)
const pickerTitleId = useId()
function openPicker(stagePosition) {
  pickerTarget.value = stagePosition
  pickerOpen.value = true
}
function closePicker() {
  pickerOpen.value = false
  pickerTarget.value = null
}
// Filling a position: the idol already there is the current choice, and ×N counts the positions each idol holds.
const pickedCode = computed(() => pickerTarget.value ? props.audition.idolForStagePosition(pickerTarget.value) : props.audition.idolCode)
const pickerCounts = computed(() => {
  if (!pickerTarget.value) return {}
  const counts = {}
  for (const code of props.audition.stageLineup) if (code) counts[code] = (counts[code] || 0) + 1
  return counts
})
function removePosition() {
  const position = pickerTarget.value
  if (!position || !pickedCode.value) return
  closePicker()
  return props.audition.assignStagePosition(position, '')
}
async function pick(code) {
  const position = pickerTarget.value
  if (!position) {
    props.audition.selectSolo(code)
    closePicker()
    return
  }
  const next = props.audition.nextEmptyStagePosition(position) || 0
  // Advance before awaiting, so the dialog title follows the reader's next pick immediately.
  if (next && next !== position) pickerTarget.value = next
  else closePicker()
  await props.audition.assignStagePosition(position, code)
}
</script>

<style scoped>
/* The version panel: on the paper under the head; tabs, then the mode's own choice. */
.song-version-panel { container: song-version / inline-size; min-width: 0; }
.version-units { margin-top: var(--gs-space-3); }
.version-choices { display: flex; justify-content: flex-start; }
.version-choices :deep(button) { max-width: 100%; white-space: normal; text-align: left; overflow-wrap: anywhere; }
.version-tabs:is([data-fade="left"], [data-fade="both"]) { --fade-left: 28px; }
.version-tabs:is([data-fade="right"], [data-fade="both"]) { --fade-right: 28px; }
.picker-current { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-3); margin-bottom: var(--gs-space-3); color: var(--gs-ink); font-size: var(--gs-text-ui); overflow-wrap: anywhere; }
.remove-position { flex: none; min-height: var(--gs-control-touch); padding-inline: var(--gs-space-3); border: 0; border-radius: var(--gs-radius-control); background: var(--gs-paper); color: var(--gs-critical); font: inherit; cursor: pointer; }
@media (hover: hover) { .remove-position:hover { background: var(--gs-hover); } }

/* A value row: what is chosen, and the way to change it. */
.version-value { display: flex; align-items: center; gap: var(--gs-space-4); width: 100%; min-height: var(--gs-control-touch); margin-top: var(--gs-space-4); padding: var(--gs-space-2) 0; border: 0; border-bottom: 1px solid var(--gs-line); background: none; color: var(--gs-ink); font: inherit; text-align: left; cursor: pointer; }
.version-value span { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.version-value strong { flex: 1; min-width: 0; font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); overflow-wrap: anywhere; }
.version-value svg { flex: none; color: var(--gs-ink-3); }

/* Five-slot lineup: a slot is the place on stage — number, face, name, what it is doing. */
.performer-lineup { min-width: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--gs-space-3); margin: var(--gs-space-4) 0 0; padding: 0; border: 0; }
.performer-lineup legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.version-header { position: relative; display: flex; align-items: center; gap: var(--gs-space-4); border-bottom: 1px solid var(--gs-line); }
.version-tabs { flex: 1; border-bottom: 0; }
.version-tabs :deep(.gs-tab) { margin-bottom: 0; }
.slot-short { display: none; }
.mix-help { margin-left: auto; }
.lineup-rule summary { display: grid; place-items: center; min-height: var(--gs-control-normal); font-size: var(--gs-text-meta); white-space: nowrap; color: var(--gs-ink-3); list-style: none; cursor: pointer; }
.lineup-rule summary::-webkit-details-marker { display: none; }
.lineup-rule p { position: absolute; top: 0; left: 0; z-index: 3; width: min(320px, 100%); box-sizing: border-box; margin: var(--gs-space-1) 0 0; padding: var(--gs-space-3) var(--gs-space-4); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); box-shadow: var(--gs-shadow-float); color: var(--gs-ink-2); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-regular); line-height: 1.6; }
.mix-help p { top: 100%; left: auto; right: 0; }
.performer-slot { min-width: 0; align-self: end; }
[data-position="3"] .slot-position { color: var(--gs-mint-ink); font-weight: var(--gs-weight-bold); }
[data-position="3"] .slot-avatar { --idol-avatar-override-size: 68px; }
[data-position="3"] .slot-empty { width: 68px; height: 68px; }
.slot-pick { display: grid; justify-items: center; gap: var(--gs-space-1); width: 100%; min-width: 0; padding: var(--gs-space-3) var(--gs-space-1) var(--gs-space-2); border: 0; background: none; color: var(--gs-ink); font: inherit; text-align: center; cursor: pointer; }
.slot-position { color: var(--gs-ink-3); font-size: var(--gs-text-caption); font-variant-numeric: tabular-nums; }
.slot-empty { width: 64px; height: 64px; border-radius: 50%; }
.slot-empty { display: grid; place-items: center; box-sizing: border-box; border: 1.5px dashed var(--gs-ink-3); background: none; color: var(--gs-ink-3); }
.slot-pick strong { max-width: 100%; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.performer-slot:not(.filled) .slot-pick strong { color: var(--gs-mint-ink); }
.slot-pick small { max-width: 100%; overflow: hidden; color: var(--gs-ink-3); font-size: var(--gs-text-caption); text-overflow: ellipsis; white-space: nowrap; }
/* Reserve the live singing label so changes of singer never move the transport. */
.performer-slot[data-slot-state=ready] .slot-pick small { visibility: hidden; }
.performer-slot.active[data-slot-state=ready] .slot-pick small { visibility: visible; color: var(--gs-mint-ink); }
.lineup-progress.ready { display: none; }
.performer-slot[data-slot-state=error] .slot-pick small { color: var(--gs-critical); }
.performer-slot[data-slot-state=loading] .slot-avatar { opacity: .55; }
.lineup-progress { margin: var(--gs-space-3) 0 0; color: var(--gs-ink-2); font-size: var(--gs-text-ui); }
.lineup-load { margin-left: var(--gs-space-2); min-height: var(--gs-control-normal); padding: 0 var(--gs-space-4); border: 1px solid var(--gs-btn-primary-border); border-radius: var(--gs-radius-control); background: var(--gs-btn-primary-bg); color: var(--gs-btn-primary-ink); box-shadow: var(--gs-btn-primary-shadow); font: inherit; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); cursor: pointer; }
@media (hover: hover) { .lineup-load:not(:disabled):hover { background: var(--gs-btn-primary-hover-bg); } }
@media (hover: hover) { .slot-pick:hover strong { color: var(--gs-mint-ink); } }

@media (width < 768px) {
  .version-tabs { gap: clamp(10px, 5cqi, 24px); }
  .version-tabs :deep(.gs-tab) { padding-inline: 0; font-size: var(--gs-text-meta); }
  .mix-help p { width: min(320px, 100%); }
  .version-units { margin-top: var(--gs-space-1); }
  .version-choices { display: grid; justify-content: stretch; }
  .version-choices :deep(.gs-choice-divider) { display: none; }
  .version-choices :deep(button) { min-height: var(--gs-control-normal); padding: var(--gs-space-2) 0; }
  .version-choices :deep(button[aria-pressed="true"]) { color: var(--gs-mint-ink); }
  .performer-lineup { gap: var(--gs-space-1); margin-top: var(--gs-space-2); }
  [data-position="3"] .slot-avatar { --idol-avatar-override-size: 44px; }
  [data-position="3"] .slot-empty { width: 44px; height: 44px; }
  .slot-pick { gap: 4px; padding: 4px 0; }
  .slot-avatar { --idol-avatar-override-size: 40px; }
  .slot-empty { width: 40px; height: 40px; }
  .slot-position { display: flex; align-items: center; gap: 2px; height: 16px; }
  .slot-pick small, .slot-full { display: none; }
  .slot-short { display: block; }
  .slot-pick strong { font-size: var(--gs-text-meta); white-space: normal; overflow-wrap: anywhere; }
  .lineup-progress { font-size: var(--gs-text-meta); }
}
.song-version-panel :is(button, summary):focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
</style>
