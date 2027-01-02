<template>
  <section v-if="loading || error || lines.length" class="song-lyrics" :class="{ expanded, playing: player.playing }" aria-label="歌词">
    <header>
      <h3>歌词 <small v-if="lines.length" class="sec-code">LYRICS · {{ lines.length }} LINES</small></h3>
      <template v-if="synchronized">
        <button v-if="pausedFollow && !expanded" type="button" @click="pausedFollow = false">回到当前句</button>
        <small v-else :class="{ 'jump-hint': ready }">{{ ready ? '点击任意句跳播' : '等待音轨就绪' }}</small>
        <label>自动跟随 <GsSwitch v-model="follow" @update:model-value="pausedFollow = false" aria-label="自动跟随" /></label>
      </template>
    </header>
    <GsLoadingIndicator v-if="loading" variant="text" message="正在读取歌词…" />
    <ArchiveErrorNote v-else-if="error" class="song-lyrics-error">{{ error }} <button type="button" @click="load">重试</button></ArchiveErrorNote>
    <template v-else>
      <progress v-if="expanded && player.playing && ready" aria-label="播放进度" :max="player.duration" :value="player.currentTime" />
      <div ref="viewport" class="lyric-viewport" @wheel.passive="manual" @touchmove.passive="manual"
        @keydown.up="manual" @keydown.down="manual" @keydown.page-down="manual" @keydown.page-up="manual">
        <ol>
          <li v-for="line in rows" :key="line.index" :class="{ active: activeIndex === line.index, 'has-part': line.part }"
            :style="line.part ? { '--part': line.part.color } : null">
            <blockquote v-if="line.cue" class="lyric-interlude">
              <span>Center 台词</span>
              <button v-if="line.cue.enabled" :disabled="!ready" @click="player.playCue()">试听此句</button>
            </blockquote>
            <template v-else>
              <small v-if="line.part">{{ line.part.name }}</small>
              <button v-if="synchronized" lang="ja" :disabled="!ready" :aria-current="activeIndex === line.index || undefined"
                @click="jump(line)">{{ line.text }}</button>
              <span v-else lang="ja">{{ line.text }}</span>
            </template>
          </li>
        </ol>
      </div>
      <button class="expand" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? '收起歌词' : '展开全部歌词（共 ' + lines.length + ' 句）' }}
      </button>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import GsLoadingIndicator from '../GsLoadingIndicator.vue'
import GsSwitch from '../gs/GsSwitch.vue'
import ArchiveErrorNote from './ArchiveErrorNote.vue'
import { fetchSongBaseTimeline } from '../../utils/songPerformanceData.js'
import { authoredSongLyrics, activeSongLyric, sharesSongAudio, lyricStagePositions } from '../../utils/songLyrics.js'

const props = defineProps({ songCode: String, player: Object, idolDirectory: Array })
const expanded = ref(false), follow = ref(true), viewport = ref(null)
const fetched = shallowRef(null), loading = ref(false), error = ref('')
const source = computed(() => props.player.lyrics)
const code = computed(() => source.value.songCode || props.songCode)
const timeline = computed(() => source.value.sourceTimeline || fetched.value)
const lines = computed(() => authoredSongLyrics(timeline.value, code.value))
const synchronized = computed(() => lines.value.length && (source.value.stageClock || sharesSongAudio(timeline.value, code.value, source.value.audioUrl)))
const ready = computed(() => synchronized.value && source.value.ready)
const activeIndex = computed(() => ready.value ? activeSongLyric(lines.value, props.player.currentTime) : null)
const hasPartData = computed(() => props.player.mode === 'lineup' && props.player.filledCount === 5 &&
  source.value.sourceTimeline?.singerEvents?.length > 0)
function partFor(line) {
  if (!hasPartData.value) return null
  const positions = lyricStagePositions(timeline.value.singerEvents, line)
  if (!positions.length || positions.some(pos => !props.player.idolForStagePosition(pos))) return null
  const singers = new Map(positions.map(pos => [props.player.idolForStagePosition(pos), props.player.slotName(pos)]))
  return {
    name: [...singers.values()].join(' · '),
    color: singers.size === 1 ? props.idolDirectory.find(idol => singers.has(idol.id))?.color : undefined,
  }
}
const rows = computed(() => {
  const items = lines.value.map(line => ({ ...line, part: partFor(line) }))
  const cue = props.player.cue
  if (cue) items.push({ index: 'center', time: cue.time, cue })
  return items.sort((a, b) => a.time - b.time)
})

function jump(line) {
  if (!ready.value) return
  const seconds = Math.max(0, line.time / 1000)
  if (props.player.playFrom) return props.player.playFrom(seconds)
  const playing = props.player.playing
  props.player.seek(seconds)
  if (!playing) props.player.toggle()
}
const pausedFollow = ref(false)
function manual() {
  if (follow.value && !expanded.value && viewport.value.scrollHeight > viewport.value.clientHeight &&
      getComputedStyle(viewport.value).overflowY === 'auto') pausedFollow.value = true
}
function centerLine() {
  const el = viewport.value
  if (!el || expanded.value || !follow.value || pausedFollow.value) return
  const current = el.querySelector('.active')
  if (!current) return
  el.scrollTo({ top: current.offsetTop + (current.offsetHeight - el.clientHeight) / 2,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}
watch([activeIndex, follow, expanded, pausedFollow], centerLine, { flush: 'post' })
watch(() => source.value.audioUrl || source.value.key, () => {
  pausedFollow.value = false
  if (viewport.value) viewport.value.scrollTop = 0
})
let generation = 0
async function load() {
  const current = ++generation
  fetched.value = null
  error.value = ''
  loading.value = true
  try {
    const next = source.value.sourceTimeline || await fetchSongBaseTimeline(code.value)
    if (current === generation) fetched.value = next
  } catch {
    if (current === generation) error.value = '歌词资料暂时无法读取。'
  } finally {
    if (current === generation) loading.value = false
  }
}
// Network access only in the browser. A supplied timeline also works during SSR.
watch([code, () => source.value.sourceTimeline], load, { immediate: typeof window !== 'undefined' })
onBeforeUnmount(() => { ++generation })
</script>

<style scoped>
.song-lyrics { overflow: clip; border-top: 1px solid var(--gs-line); padding: 0 var(--inset); }
.song-lyrics header { --gs-switch-on: var(--gs-ink-2); }
.song-lyrics header button { margin-block: -10px; font-size: var(--gs-text-meta); color: var(--gs-mint-ink); }
header, label, blockquote { display: flex; align-items: center; gap: var(--gs-space-3); flex-wrap: wrap; }
header { min-height: var(--gs-control-touch); box-sizing: border-box; padding: var(--gs-space-5) 0; border-bottom: 1px solid var(--gs-line); }
h3 { font-size: var(--gs-text-section); margin: 0 auto 0 0; }
.sec-code { margin-left: var(--gs-space-3); font-family: var(--gs-font-stage); letter-spacing: .06em; font-weight: var(--gs-weight-regular); }
small, label { font-size: var(--gs-text-meta); color: var(--gs-ink-3); }
progress { display: block; position: sticky; top: 0; z-index: 1; width: 100%; height: 5px; border: none; appearance: none; background: var(--gs-rule); }
progress::-webkit-progress-bar { background: var(--gs-rule); }
progress::-webkit-progress-value { background: var(--gs-mint); }
progress::-moz-progress-bar { background: var(--gs-mint); }
.lyric-viewport { position: relative; }
.song-lyrics:not(.expanded) .lyric-viewport { height: 320px; overflow-y: auto; mask-image: linear-gradient(var(--gs-ink) 85%, transparent); }
.song-lyrics.playing:not(.expanded) .lyric-viewport { mask-image: linear-gradient(transparent, var(--gs-ink) 13% 85%, transparent); }
ol { margin: 0; padding: var(--gs-space-5) 0 var(--gs-space-7); list-style: none; }
li { padding-inline: var(--gs-space-3); color: var(--gs-ink-2); }
button:not(.gs-switch) { background: none; color: inherit; padding: 0; border: 0; font: inherit; cursor: pointer; min-height: var(--gs-control-touch); }
button:disabled { cursor: default; }
li > :is(button, span) { display: block; width: 100%; text-align: left; white-space: pre-wrap; overflow-wrap: anywhere; padding: var(--gs-space-3) 0; line-height: 1.7; }
.has-part { border-left: 2.5px solid var(--part, var(--gs-rule)); margin-block: var(--gs-space-3); }
.active { font-weight: var(--gs-weight-semibold); color: var(--gs-ink); background: var(--gs-hover); }
.lyric-interlude { margin: var(--gs-space-2) 0; color: var(--gs-ink-3); font-size: var(--gs-text-ui); }
.lyric-interlude button { margin-left: auto; color: var(--gs-mint-ink); }
.expand { width: 100%; border-top: 1px solid var(--gs-line); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); }
button:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: -2px; }
@media (hover: hover) { button:not(.gs-switch):enabled:hover { border-color: var(--gs-rule); color: var(--gs-ink); background: var(--gs-hover); } }
@container song-detail (max-width: 679px) {
  .sec-code { display: none; }
  .song-lyrics:not(.expanded) .lyric-viewport { height: 286px; }
  .song-lyrics:not(.expanded):not(.playing) .lyric-viewport { overflow-y: hidden; }
}
@container song-detail (max-width: 480px) {
  .jump-hint { display: none; }
}
</style>
