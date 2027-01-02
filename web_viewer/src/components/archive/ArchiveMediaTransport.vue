<template>
  <!-- Music: one row — play, the progress with its times, restart, then the console's own extra (volume). -->
  <div v-if="music" class="media-transport media-transport-music" role="group" :aria-label="label">
    <button class="media-music-toggle" type="button" :disabled="!ready" :aria-label="playing ? '暂停' : '播放'" :title="playing ? '暂停' : '播放'" @click="$emit('toggle')"><Pause v-if="playing" :size="22" fill="currentColor" aria-hidden="true" /><Play v-else class="media-toggle-play" :size="22" fill="currentColor" aria-hidden="true" /></button>
    <div class="media-now"><slot name="status" />
      <span class="media-music-time">{{ time(currentTime) }} / {{ knownDuration ? time(duration) : '待播放' }}</span>
    </div>
    <div class="media-music-progress" :style="{ '--progress': (knownDuration ? currentTime / duration * 100 : 0) + '%' }">
      <input type="range" min="0" :max="knownDuration ? duration : 1" step="0.01" :value="currentTime" :disabled="!ready || !knownDuration" aria-label="播放进度" @input="$emit('seek', Number($event.target.value))" />
      <i v-if="knownDuration && marker > 0" class="cue" :style="{ left: (100 * marker / duration) + '%' }" aria-hidden="true" />
    </div>
    <button class="media-music-restart" type="button" :disabled="!ready || !knownDuration" aria-label="回到开头" title="回到开头" @click="$emit('restart')"><RotateCcw :size="18" aria-hidden="true" /></button>
    <button class="media-music-restart loop" type="button" aria-label="单曲循环" title="单曲循环" :aria-pressed="loop" @click="$emit('update:loop', !loop)"><Repeat :size="18" aria-hidden="true" /></button>
    <div v-if="$slots.default" class="media-music-extra"><slot /></div>
    <span v-if="loading" class="media-music-status" role="status">正在准备音频…</span>
  </div>
  <div v-else class="media-transport" :class="{ 'is-compact': compact }" role="group" :aria-label="label">
    <button class="media-toggle" type="button" :disabled="!ready" :aria-label="playing ? '暂停' : '播放'" :title="playing ? '暂停' : '播放'" @click="$emit('toggle')"><Pause v-if="playing" :size="14" fill="currentColor" aria-hidden="true" /><Play v-else class="media-toggle-play" :size="14" fill="currentColor" aria-hidden="true" /></button>
    <button v-if="!compact" class="media-restart" type="button" :disabled="!ready || !knownDuration" aria-label="回到开头" title="回到开头" @click="$emit('restart')"><RotateCcw :size="15" aria-hidden="true" /></button>
    <input v-if="!compact" type="range" min="0" :max="knownDuration ? duration : 1" step="0.01" :value="currentTime" :disabled="!ready || !knownDuration" aria-label="播放进度" @input="$emit('seek', Number($event.target.value))" />
    <span v-if="!compact" class="media-time">{{ time(currentTime) }} / {{ knownDuration ? time(duration) : '待播放' }}</span>
    <span v-else-if="knownDuration" class="media-time">{{ time(playing ? currentTime : duration) }}</span>
    <span v-if="loading" role="status">正在准备音频…</span>
    <slot />
  </div>
</template>
<script setup>
import { computed } from 'vue'
import { Repeat, Play, Pause, RotateCcw } from '@lucide/vue'
const props = defineProps({ marker: Number, loop: Boolean, music: { type: Boolean, default: false }, compact: Boolean, playing: Boolean, ready: { type: Boolean, default: true }, loading: Boolean, currentTime: { type: Number, default: 0 }, duration: Number, label: { type: String, default: '音频播放' } })
defineEmits(['update:loop', 'toggle', 'restart', 'seek'])
const knownDuration = computed(() => Number.isFinite(props.duration) && props.duration > 0)
const time = value => { const n = Math.floor(Math.max(0, Number(value) || 0)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` }
</script>
<style scoped>
/* One transport for music and voice: on the paper, ink controls, stage light only for progress. */
.media-transport { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-3); min-width: 0; padding: var(--gs-space-4) 0; color: var(--gs-ink-2); font-size: var(--gs-text-ui); }
button { min-height: var(--gs-control-touch); padding: 0 var(--gs-space-4); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); color: var(--gs-ink); font: inherit; cursor: pointer; }
/* Voice rows repeat down a page, so play is a quiet ringed triangle, not a filled block. */
.media-toggle, .media-restart { display: grid; flex: none; place-items: center; box-sizing: border-box; width: var(--gs-control-normal); height: var(--gs-control-normal); min-height: var(--gs-control-normal); padding: 0; border-radius: var(--gs-radius-pill); transition: background var(--gs-motion-feedback), border-color var(--gs-motion-feedback); }
.media-toggle { border-color: var(--gs-rule); background: transparent; color: var(--gs-mint-ink); }
.media-toggle-play { margin-left: 2px; }
.media-restart { border-color: transparent; background: transparent; color: var(--gs-ink-3); }
@media (hover: hover) {
  .media-toggle:not(:disabled):hover { border-color: var(--gs-rule); background: var(--gs-hover); color: var(--gs-ink); }
  .media-restart:not(:disabled):hover { background: var(--gs-hover); color: var(--gs-ink-2); }
}
button:disabled, input:disabled { opacity: .45; cursor: default; }
input { flex: 1 1 80px; min-width: 80px; min-height: var(--gs-control-touch); accent-color: var(--gs-mint); }
button:focus-visible, input:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
@media (max-width: 760px), (pointer: coarse) { .media-toggle, .media-restart { width: var(--gs-control-touch); height: var(--gs-control-touch); min-height: var(--gs-control-touch); } }
.media-transport.is-compact { flex-wrap: nowrap; padding: 0; }
.media-time { color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-variant-numeric: tabular-nums; white-space: nowrap; }
.media-transport-music { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto auto; align-items: center; column-gap: var(--gs-space-3); font-family: var(--gs-font-body); }
.media-now { grid-column: 2; grid-row: 1; display: flex; align-items: baseline; justify-content: space-between; gap: var(--gs-space-2); }
.media-now :slotted(p) { min-width: 0; }
.media-music-progress { grid-column: 2; grid-row: 2; min-width: 0; position: relative; }
.media-music-toggle, .media-music-restart, .media-music-extra { grid-row: 1 / 3; }
.media-music-toggle { display: grid; flex: none; place-items: center; box-sizing: border-box; width: 48px; height: 48px; min-height: 48px; padding: 0; border-radius: var(--gs-radius-pill); }
.media-music-progress input { display: block; box-sizing: border-box; width: 100%; min-width: 0; min-height: 28px; margin: 0; padding: 0; }
.media-music-time { display: flex; justify-content: space-between; gap: var(--gs-space-3); color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-size: var(--gs-text-meta); font-variant-numeric: tabular-nums; white-space: nowrap; }
.media-music-restart { display: grid; flex: none; place-items: center; box-sizing: border-box; width: var(--gs-control-touch); height: var(--gs-control-touch); padding: 0; border-color: transparent; border-radius: var(--gs-radius-pill); background: transparent; color: var(--gs-ink-3); }
@media (hover: hover) { .media-music-restart:not(:disabled):hover { background: var(--gs-hover); color: var(--gs-ink-2); } }
.media-music-extra { flex: none; }
.media-music-status { flex-basis: 100%; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.media-music-progress input {
  appearance: none;
  background: linear-gradient(to right, var(--gs-mint) var(--progress), var(--gs-rule) var(--progress)) center / 100% 4px no-repeat;
  cursor: pointer;
}
.media-music-progress input::-webkit-slider-thumb { appearance: none; width: 13px; height: 13px; border-radius: 50%; background: var(--gs-mint); }
.media-music-progress input::-moz-range-thumb { width: 13px; height: 13px; border: none; border-radius: 50%; background: var(--gs-mint); }
.cue { position: absolute; top: 3px; width: 3px; height: 9px; background: var(--gs-play-ink); pointer-events: none; }
.loop[aria-pressed=true], .media-music-toggle { background: var(--gs-play-bg); color: var(--gs-play-ink); border: 0; }
@container song-detail (max-width: 679px) {
  .media-transport-music { gap: 2px; }
  .media-now { grid-column: 1 / -1; }
  .media-music-toggle, .media-music-restart, .media-music-extra { grid-row: 2; }
  .media-music-restart { width: 34px; }
  .media-music-toggle { width: 40px; height: 40px; min-height: 40px; margin-right: 6px; }
}
</style>
