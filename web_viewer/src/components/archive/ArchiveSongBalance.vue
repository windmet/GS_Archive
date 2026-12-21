<template>
  <details ref="root" @keydown.esc.stop="dismiss" @focusout="closeOnBlur" class="song-balance" :open="open" @toggle="open = $event.target.open">
    <summary :aria-label="label" :title="label">
      <slot name="icon"><component :is="layered ? SlidersHorizontal : Volume2" :size="18" aria-hidden="true" /></slot>
    </summary>
    <!-- Rendered only while open: a shut <details> still lays its content out, so the layer would sit on the lyrics rule. -->
    <div v-if="open" class="song-balance-panel">
      <slot>
        <div class="balance-heading">
          <strong>{{ label }}</strong>
          <button type="button" :aria-disabled="atDefault" @click="reset">重置</button>
        </div>
        <label v-for="channel in channels" :key="channel.key">
          {{ channel.name }} <span>{{ percent(channel.value) }}</span>
          <input type="range" min="0" max="1" step="0.01" :aria-label="channel.name" :aria-valuetext="percent(channel.value)"
            :value="channel.value" @input="emit(channel.key, Number($event.target.value))" />
        </label>
      </slot>
    </div>
  </details>
</template>

<script setup>
import { SlidersHorizontal, Volume2 } from '@lucide/vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'

// The console's volume: one slider for a single track, vocal and backing for stems; a small layer, not a row.
const props = defineProps({ layered: Boolean, toolLabel: String, solo: Boolean, volume: Number, vocal: Number, backing: Number })
const emit = defineEmits(['update:volume', 'update:vocal', 'update:backing'])
const channels = computed(() => props.layered ? [
  { name: props.solo ? 'Solo 音量' : '演唱音量', key: 'update:vocal', value: props.vocal },
  { name: '伴奏音量', key: 'update:backing', value: props.backing },
] : [{ name: '音量', key: 'update:volume', value: props.volume }])
const percent = value => Math.round(value * 100) + '%'
const atDefault = computed(() => channels.value.every(channel => channel.value === 1))
function reset() {
  if (!atDefault.value) for (const channel of channels.value) emit(channel.key, 1)
}
const label = computed(() => props.toolLabel || (props.layered ? '音轨平衡' : '音量'))
const root = ref(null), open = ref(false)
function dismiss() {
  open.value = false
  root.value.querySelector('summary').focus()
}
function closeOnBlur(event) {
  if (event.relatedTarget && !root.value.contains(event.relatedTarget)) open.value = false
}
function closeOutside(event) { if (root.value && !root.value.contains(event.target)) open.value = false }
watch(open, value => {
  if (value) document.addEventListener('pointerdown', closeOutside)
  else document.removeEventListener('pointerdown', closeOutside)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeOutside))
</script>

<style scoped>
.song-balance { position: relative; }
.song-balance summary { display: grid; place-items: center; width: var(--gs-control-touch); height: var(--gs-control-touch); border-radius: var(--gs-radius-pill); color: var(--gs-ink-2); list-style: none; cursor: pointer; }
.song-balance summary::-webkit-details-marker { display: none; }
@media (hover: hover) { .song-balance summary:hover { background: var(--gs-hover); color: var(--gs-ink); } }
.song-balance[open] summary { color: var(--gs-mint-ink); }
.song-balance summary:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.song-balance-panel { position: absolute; top: 100%; right: 0; z-index: 4; display: grid; gap: var(--gs-space-4); box-sizing: border-box; width: min(220px, 74cqi); margin-top: var(--gs-space-1); padding: var(--gs-space-4); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); box-shadow: var(--gs-shadow-float), var(--gs-current-shadow); }
.balance-heading, .song-balance-panel label { display: grid; align-items: center; grid-template-columns: 1fr auto; gap: var(--gs-space-2); font-size: var(--gs-text-ui); color: var(--gs-ink-2); }
.balance-heading button { min-height: var(--gs-control-compact); border: 0; background: none; font: inherit; color: var(--gs-mint-ink); cursor: pointer; }
.balance-heading button[aria-disabled=true] { color: var(--gs-ink-3); cursor: default; }
.song-balance-panel span { font-variant-numeric: tabular-nums; }
.song-balance-panel input { grid-column: 1 / -1; width: 100%; min-width: 0; margin: 0; accent-color: var(--gs-mint); }
.song-balance-panel :is(input, button):focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); }
</style>
