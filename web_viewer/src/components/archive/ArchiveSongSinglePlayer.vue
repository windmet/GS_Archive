<template>
  <section class="single-song-player" aria-label="歌曲播放" :data-clock-phase="clockSnapshot.phase">
    <div v-if="cue" class="center-line-slot">
      <strong>
        <ArchiveIdolAvatar v-if="chosen" :idol-code="chosen.id" :accent-color="chosen.color" :size="36" decorative />
        Center 台词 · {{ cue.name }}
      </strong>
      <button type="button" :disabled="!chosen || !ready" @click="playCue">跳至 {{ centerLineTimes }} 试听</button>
      <button class="center-picker" type="button" @click="pickerOpen = true">切换 {{ pickerIdols.length }} 人台词</button>
      <ArchiveTerminalDialog class="song-idol-drawer" :open="pickerOpen" title="切换 Center 台词" :title-id="pickerTitle" @close="pickerOpen = false">
        <div class="cue-options">
          <button type="button" @click="select(ONESHOT_CENTER)">原曲演唱位 · {{ defaultCenterName }}</button>
          <button type="button" @click="select(ONESHOT_OFF)">关闭 · 保留留白</button>
        </div>
        <ArchiveIdolPickerPanel compact group-ring :idols="pickerIdols" :idol-name="idolName" :idol-search="idolSearch"
          :model-value="chosen?.id || ''" @update:model-value="select" />
      </ArchiveTerminalDialog>
    </div>
    <div class="player-bar">
      <audio
        ref="audioElement"
        :loop="loop" preload="metadata"
        :src="track.url"
        :aria-label="`${song.title} 完整混音`"
        @error="audioError = '暂时无法播放，请稍后重试。'"
      />
      <ArchiveMediaTransport music :playing="playing" v-model:loop="loop" :marker="cue?.time / 1000" :duration="clockSnapshot.duration" :current-time="clockSnapshot.currentTime" @toggle="togglePlayback" @restart="clock.seek(0)" @seek="clock.seek">
        <template #status><p class="single-song-now"><span>{{ playing ? '正在播放' : '当前版本' }}</span><strong>完整混音</strong></p></template>
        <template #default>
          <ArchiveSongBalance><label>音量<input type="range" min="0" max="1" step="0.01" :value="volume" @input="volume = Number($event.target.value); audioElement.volume = volume * masterVolume; centerLine.setVolume(volume * masterVolume)" /></label></ArchiveSongBalance>
        </template>
      </ArchiveMediaTransport>
      <p v-if="clockSnapshot.phase === 'waiting'" class="song-block-note" role="status">正在缓冲音频…</p>
      <ArchiveErrorNote v-if="audioError" class="single-song-error">{{ audioError }}</ArchiveErrorNote>
    </div>
  </section>
</template>

<script setup>
import { PlayerPreferencesRepository } from '../../core/story-runtime/PlayerPreferencesRepository.js'
const masterVolume = new PlayerPreferencesRepository().load().volumes.master
import ArchiveMediaTransport from './ArchiveMediaTransport.vue'
import ArchiveSongBalance from './ArchiveSongBalance.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import ArchiveIdolPickerPanel from './terminal/ArchiveIdolPickerPanel.vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import { computed, useId, onBeforeUnmount, ref, watch } from 'vue'
import ArchiveErrorNote from './ArchiveErrorNote.vue'
import { createMediaElementClock } from '../../utils/mediaElementClock.js'
import { ONESHOT_CENTER, ONESHOT_OFF, useStageOneshotVoice } from '../../composables/useStageOneshotVoice.js'
import { resolveSongCenterLine } from '../../presentation/SongPresentation.js'

const props = defineProps({
  song: { type: Object, required: true },
  idolDirectory: Array, idolName: Function, idolSearch: Function,
  track: { type: Object, required: true },
})

const loop = ref(false)
const volume = ref(1)
const songCenterLine = computed(() => resolveSongCenterLine(props.song))
const centerLine = useStageOneshotVoice({
  songCode: computed(() => songCenterLine.value ? props.song.id : ''),
  centerIdolCode: computed(() => songCenterLine.value?.defaultIdolCode || ''),
  playbackRate: ref(1),
})
centerLine.setVolume(masterVolume)
const centerLineSelection = centerLine.selection
const centerLineAvailable = centerLine.available
const defaultCenterName = computed(() => {
  const entry = songCenterLine.value?.idols.find(idol => idol.id === songCenterLine.value.defaultIdolCode)
  return entry && (props.idolName(entry.id, entry.displayName) || entry.displayName)
})
const pickerOpen = ref(false)
const pickerTitle = useId()
const pickerIdols = computed(() => (songCenterLine.value?.idols || []).map(entry =>
  props.idolDirectory.find(idol => idol.id === entry.id) || { id: entry.id, name: entry.displayName }))
const chosen = computed(() => pickerIdols.value.find(idol => idol.id === (centerLineSelection.value === ONESHOT_CENTER
  ? songCenterLine.value.defaultIdolCode : centerLineSelection.value)))
function select(code) {
  centerLineSelection.value = code
  pickerOpen.value = false
}
const cue = computed(() => centerLineAvailable.value && centerLine.triggers.value.length ? {
  time: centerLine.triggers.value[0].time_ms,
  name: chosen.value ? props.idolName(chosen.value.id, chosen.value.name) || chosen.value.name : '保留留白',
  enabled: Boolean(chosen.value),
} : null)
function playCue() {
  if (cue.value?.enabled) playFrom(Math.max(0, cue.value.time / 1000 - 0.35))
}

const centerLineTimes = computed(() => centerLine.triggers.value.map(trigger => {
  const seconds = Math.floor(trigger.time_ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}).join('、'))
// The media clock publishes at timeupdate cadence; the line is driven per frame from the element itself.
let centerLineFrame = 0
function driveCenterLine() {
  const el = audioElement.value
  if (!el || el.paused) { centerLineFrame = 0; return }
  centerLine.update(el.currentTime * 1000)
  centerLineFrame = requestAnimationFrame(driveCenterLine)
}
function bindCenterLine(element) {
  if (!element) return
  element.addEventListener('playing', () => {
    centerLine.start(element.currentTime * 1000)
    if (!centerLineFrame) centerLineFrame = requestAnimationFrame(driveCenterLine)
  })
  element.addEventListener('pause', () => centerLine.stop())
  element.addEventListener('seeking', () => centerLine.stop())
  element.addEventListener('seeked', () => { if (!element.paused) centerLine.start(element.currentTime * 1000) })
}
const emit = defineEmits(['request-play'])

async function togglePlayback() {
  const el = audioElement.value
  if (!el) return
  if (!el.paused) { el.pause(); return }
  emit('request-play')
  if (el.error) el.load()
  audioError.value = ''
  try { await el.play() } catch (error) { if (error.name !== 'AbortError') audioError.value = '暂时无法播放，请重试。' }
}
const audioError = ref('')
const audioElement = ref(null)
const clockSnapshot = ref({ phase: 'idle', currentTime: 0, duration: null, playbackRate: 1, errorCode: null })
const playing = computed(() => ['playing', 'waiting'].includes(clockSnapshot.value.phase))
const ready = computed(() => clockSnapshot.value.duration > 0 && clockSnapshot.value.phase !== 'error')
function playFrom(seconds) {
  if (!ready.value) return
  clock.seek(seconds)
  if (audioElement.value?.paused) togglePlayback()
}
defineExpose({
  pause: () => audioElement.value?.pause(), cue, playCue, playing, playFrom,
  currentTime: computed(() => clockSnapshot.value.currentTime),
  duration: computed(() => clockSnapshot.value.duration),
  lyrics: computed(() => ({ ready: ready.value, audioUrl: props.track.url })),
})
const clock = createMediaElementClock(snapshot => { clockSnapshot.value = snapshot })
watch(audioElement, element => { clock.bind(element); bindCenterLine(element); if(element) element.volume = volume.value * masterVolume }, { immediate: true })
onBeforeUnmount(() => { audioElement.value?.pause(); clock.dispose(); cancelAnimationFrame(centerLineFrame); centerLine.release() })

watch(() => props.track, () => { audioError.value = '' })
</script>


<style scoped>
.single-song-player audio { display: none; }
.single-song-now, .center-line-slot, .center-line-slot strong, .cue-options { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-3); }
.single-song-now { margin: 0; font-size: var(--gs-text-ui); }
.single-song-now span { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.center-line-slot strong { margin-right: auto; }
.center-line-slot button, .cue-options button { min-height: var(--gs-control-normal); background: var(--gs-surface); border: 0; border-radius: var(--gs-radius-control); color: var(--gs-ink); font: inherit; font-size: var(--gs-text-ui); padding: 0 var(--gs-space-3); box-shadow: var(--gs-current-shadow); cursor: pointer; }
.cue-options { padding: var(--gs-space-2) 0 var(--gs-space-5); }
.center-line-slot button:disabled { opacity: .55; cursor: default; }
@container song-detail (max-width: 519px) {
  .center-line-slot strong { width: 100%; }
  .center-line-slot button { flex: 1; padding: 0; min-height: var(--gs-control-touch); }
}
</style>
