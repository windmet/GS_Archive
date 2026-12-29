<template>
  <div class="spine-lab">
    <header class="lab-header">
      <ArchiveBackAction class="back-button" :label="backLabel" icon-only @back="emit('back')" />
      <div class="lab-title">
        <h1>Spine 实验室</h1>
        <p>{{ headerSubtitle }}</p>
      </div>
      <div class="lab-mode-tabs" role="tablist" aria-label="实验室模式">
        <button
          type="button"
          role="tab"
          :aria-selected="labMode === 'portrait'"
          @click="switchMode('portrait')"
        >
          正比立绘
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="labMode === 'chibi'"
          @click="switchMode('chibi')"
        >
          舞台小人
        </button>
      </div>
      <button class="stage-link" type="button" aria-label="多人舞台" title="多人舞台" @click="emit('open-stage')">
        <UsersRound :size="19" aria-hidden="true" />
      </button>
      <ArchiveLanguageSwitch on-dark />
    </header>

    <div class="lab-body">
      <SpinePortraitLab
        v-if="labMode === 'portrait'"
        :idols="idols"
        :idol-name="idolName"
        :idol-search="idolSearch"
      />

      <main v-else class="chibi-workspace">
        <section class="stage-shell" aria-label="舞台小人预览">
          <div class="stage-backdrop" aria-hidden="true"></div>
          <div ref="canvasRef" class="stage-canvas"></div>

          <div v-if="loading" class="stage-state stage-state--loading">
            <GsLoadingIndicator :message="statusText" tone="dark" />
          </div>
          <div v-else-if="errorText" class="stage-state error-state">
            <CircleAlert :size="26" aria-hidden="true" />
            <strong>暂时无法显示舞台小人</strong>
            <span>{{ errorText }}</span>
          </div>

          <div class="transport" :class="{ disabled: !runtimeReady }">
            <button type="button" aria-label="上一个动作" @click="stepMotion(-1)">
              <SkipBack :size="18" aria-hidden="true" />
            </button>
            <button class="primary-transport" type="button" :aria-label="transportPaused ? '播放' : '暂停'" @click="togglePlayback">
              <Play v-if="transportPaused" :size="20" fill="currentColor" aria-hidden="true" />
              <Pause v-else :size="20" fill="currentColor" aria-hidden="true" />
            </button>
            <button type="button" aria-label="下一个动作" @click="stepMotion(1)">
              <SkipForward :size="18" aria-hidden="true" />
            </button>
            <div class="transport-divider" aria-hidden="true"></div>
            <div class="transport-motion">
              <span>{{ selectedMotion?.label || '—' }}</span>
              <small v-if="selectedMotion">{{ selectedMotion.name }} · #{{ selectedMotion.id }}</small>
            </div>
          </div>
        </section>

        <aside
          class="inspector"
          aria-label="舞台小人控制台"
          :data-runtime-diagnostics="runtimeDiagnostics ? JSON.stringify(runtimeDiagnostics) : ''"
          :data-audio-ready="audioReady"
          :data-audio-file="selectedSongAudio?.file || ''"
          :data-song-motions-ready="songMotionsReady"
        >
          <div class="inspector-scroll">
            <section class="control-section selection-section">
              <div class="picker-row">
                <span class="field-label">角色</span>
                <ArchivePersonPicker
                  :idols="chibiPickerIdols"
                  :model-value="selectedCharacterId"
                  :idol-name="chibiPickerName"
                  :idol-search="chibiPickerSearch"
                  label="角色"
                  @update:model-value="selectChibiCharacter"
                />
              </div>
              <GsFilterMenu
                :model-value="selectedCostumeId"
                label="服装"
                variant="row"
                :options="costumeOptions"
                @update:model-value="selectChibiCostume"
              />
              <GsFilterMenu
                :model-value="selectedPackId"
                label="动作库"
                variant="row"
                :options="packOptions"
                @update:model-value="selectChibiPack"
              />
            </section>

            <section class="control-section motion-section">
              <div class="section-heading">
                <div>
                  <h2>动作列表</h2>
                  <span>{{ !manifest ? (loading ? '正在读取动作库…' : '动作库载入失败') : motions.length ? `${filteredMotions.length} / ${motions.length} 个动作` : '没有可用动作' }}</span>
                </div>
                <button class="text-button" type="button" @click="replayMotion">
                  <RotateCcw :size="15" aria-hidden="true" />重播
                </button>
              </div>
              <input
                v-model="motionFilter"
                type="search"
                class="panel-search"
                placeholder="筛选动作名或编号…"
                aria-label="筛选小人动作"
              />
              <div class="motion-list" role="listbox" aria-label="舞台小人动作列表">
                <button
                  v-for="motion in filteredMotions"
                  :key="motion.id"
                  type="button"
                  role="option"
                  class="motion-option"
                  :aria-selected="motion.id === selectedMotionId"
                  @click="chooseMotion(motion.id)"
                >
                  <code>{{ String(motion.id).padStart(2, '0') }}</code>
                  <span>{{ motion.label }}</span>
                  <small>{{ motion.name }}</small>
                </button>
              </div>
            </section>

            <section v-if="selectedSong" class="control-section choreography-section">
              <div class="section-heading">
                <div>
                  <h2>歌曲编排</h2>
                  <span>{{ selectedSong.events.length }} 条动作 · {{ selectedSong.singerEvents?.length || 0 }} 次演唱切换</span>
                </div>
              </div>
              <div
                class="singer-status"
                :class="{ singing: selectedPositionIsSinging }"
                :data-current-singers="currentSingerPositions.join(',')"
                :data-selected-singing="selectedPositionIsSinging"
                :data-lip-value="lipSyncState.value.toFixed(3)"
                :data-mouth-attachment="lipSyncState.attachment || ''"
                :data-mouth-scale="lipSyncState.scale.toFixed(3)"
              >
                <Mic2 :size="16" aria-hidden="true" />
                <div>
                  <span>当前演唱</span>
                  <strong>{{ currentSingerLabel }}</strong>
                </div>
                <small>{{ selectedPositionIsSinging ? `${selectedPosition} 号位正在演唱` : `${selectedPosition} 号位伴舞中` }}</small>
              </div>
              <div v-if="maintainer" class="lip-sync-status">
                <span>官方口型曲线</span>
                <strong>{{ selectedSong.lipSync ? `${selectedSong.lipSync.frames} 帧 · 60 Hz` : '无对应数据' }}</strong>
                <small>{{ lipSyncState.attachment || 'mouth_close' }} · {{ lipSyncState.value.toFixed(3) }} · ×{{ lipSyncState.scale.toFixed(2) }}</small>
              </div>
              <div class="lip-sync-status song-audio-status">
                <span>歌曲音频</span>
                <strong>{{ selectedSongAudio ? (audioReady ? (maintainer ? '已加载 · 音频主时钟' : '音频已就绪') : '正在加载') : '无对应音频' }}</strong>
                <small v-if="selectedSongAudio">{{ formatTime(selectedSongAudio.duration) }}</small>
              </div>
              <ArchiveErrorNote v-if="audioError" tag="small" class="audio-error">{{ audioError }}</ArchiveErrorNote>
              <GsFilterMenu
                :model-value="selectedPosition"
                label="站位"
                variant="row"
                :options="positionOptions"
                @update:model-value="selectChibiPosition"
              />
              <label class="timeline-control">
                <input
                  v-model.number="choreographyTime"
                  type="range"
                  min="0"
                  :max="choreographyDuration"
                  step="100"
                  @change="seekChoreography"
                />
                <span>{{ formatTime(choreographyTime) }} / {{ formatTime(choreographyDuration) }}</span>
              </label>
              <button class="choreography-play" type="button" :disabled="songMotionsLoading" @click="toggleChoreography">
                <Pause v-if="choreographyPlaying" :size="18" fill="currentColor" aria-hidden="true" />
                <Play v-else :size="18" fill="currentColor" aria-hidden="true" />
                {{ songMotionsLoading ? '正在预载歌曲动作…' : (choreographyPlaying ? '暂停编排' : '播放编排') }}
              </button>
            </section>

            <section class="control-section playback-section">
              <h2>播放控制</h2>
              <div class="playback-buttons">
                <button type="button" aria-label="重播当前动作" @click="replayMotion">
                  <RotateCcw :size="18" aria-hidden="true" />
                </button>
                <button class="wide-play" type="button" @click="togglePlayback">
                  <Play v-if="paused" :size="18" fill="currentColor" aria-hidden="true" />
                  <Pause v-else :size="18" fill="currentColor" aria-hidden="true" />
                  {{ paused ? '继续播放' : '暂停' }}
                </button>
              </div>
              <label class="range-control">
                <span>速度</span>
                <input v-model.number="playbackSpeed" type="range" min="0.25" max="2" step="0.05" @input="applyPlaybackSpeed" />
                <output>{{ playbackSpeed.toFixed(2) }}×</output>
              </label>
              <label class="range-control">
                <span>缩放</span>
                <input v-model.number="modelScale" type="range" min="0.08" max="0.8" step="0.01" @input="applyModelScale" />
                <output>{{ modelScale.toFixed(2) }}</output>
              </label>
            </section>

            <section v-if="maintainer" class="resource-section">
              <h2>当前资源</h2>
              <dl>
                <div><dt>角色</dt><dd>{{ selectedCharacter?.id || '—' }}</dd></div>
                <div><dt>体型骨架</dt><dd>body-{{ selectedCharacter?.bodyType || '—' }}.skel</dd></div>
                <div><dt>动作片段</dt><dd>{{ resolvedMotionFile }}</dd></div>
                <div><dt>服装图集</dt><dd>{{ selectedCostume?.atlas || '—' }}</dd></div>
                <div v-if="selectedSongAudio"><dt>歌曲音频</dt><dd>{{ selectedSongAudio.file }}</dd></div>
              </dl>
            </section>
          </div>
        </aside>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, markRaw, nextTick, onBeforeUnmount, ref } from 'vue'
import * as PIXI from 'pixi.js'
import { CircleAlert, Mic2, Pause, Play, RotateCcw, SkipBack, SkipForward, UsersRound } from '@lucide/vue'
import ArchiveLanguageSwitch from './archive/ArchiveLanguageSwitch.vue'
import ArchiveErrorNote from './archive/ArchiveErrorNote.vue'
import ArchiveBackAction from './archive/ArchiveBackAction.vue'
import ArchivePersonPicker from './archive/ArchivePersonPicker.vue'
import GsFilterMenu from './gs/GsFilterMenu.vue'
import GsLoadingIndicator from './GsLoadingIndicator.vue'
import SpinePortraitLab from './archive/SpinePortraitLab.vue'
import { useDeveloperMode } from '../core/maintainerMode.js'
import {
  applyLiveChibiLipSync,
  createLiveChibi,
  destroyLiveChibi,
  fetchLiveChibiChoreography,
  fetchLiveChibiLipSync,
  fetchLiveChibiManifest,
  fetchLiveChibiMusicIndex,
  injectLiveChibiMotion,
  playLiveChibiMotion,
} from '../utils/liveChibiSpine.js'
import { getSongUrl } from '../utils/AssetResolver.js'
import { stageCostumeLabel as sourceStageCostumeLabel } from '../presentation/ChibiPanelPresentation.js'
import { archiveText } from './archive/useArchiveCostumeText.js'

const props = defineProps({
  backLabel: { type: String, default: '返回资料馆' },
  idols: { type: Array, default: () => [] },
  idolName: { type: Function, default: (_id, fallback) => fallback || '' },
  idolSearch: { type: Function, default: () => '' },
})
const emit = defineEmits(['back', 'open-stage'])

const labMode = ref('portrait')
const maintainer = useDeveloperMode()

function spineIdolName(character) {
  return character ? props.idolName(character.id, character.name) || character.name || '姓名待确认' : ''
}
function spineCostumeLabel(costume) {
  return archiveText('costume', sourceStageCostumeLabel(costume))
}

const canvasRef = ref(null)
const manifest = ref(null)
const choreography = ref(null)
const musicIndex = ref(null)
const selectedCharacterId = ref('')
const selectedCostumeId = ref('')
const selectedPackId = ref('common')
const selectedMotionId = ref(12)
const motionFilter = ref('')
const loading = ref(true)
const statusText = ref('正在准备舞台…')
const errorText = ref('')
const paused = ref(false)
const playbackSpeed = ref(1)
const modelScale = ref(0.28)
const runtimeReady = ref(false)
const runtimeDiagnostics = ref(null)
const selectedPosition = ref(3)
const choreographyTime = ref(0)
const choreographyPlaying = ref(false)
const lipSyncState = ref({ value: 0, singing: false, attachment: 'mouth_close', scale: 1 })
const audioReady = ref(false)
const audioError = ref('')
const songMotionsReady = ref(false)
const songMotionsLoading = ref(false)

let app = null
let runtime = null
let resizeObserver = null
let loadSequence = 0
let motionSequence = 0
let choreographyFrame = 0
let choreographyStartedAt = 0
let choreographyStartOffset = 0
let choreographyEventIndex = 0
let lipSyncCurve = null
let lipSyncLoadSequence = 0
let songAudio = null

const characters = computed(() => manifest.value?.characters || [])
const selectedCharacter = computed(() => characters.value.find((item) => item.id === selectedCharacterId.value))
const idolMetaMap = computed(() => new Map((props.idols || []).map((row) => [row.id, row])))
const chibiPickerIdols = computed(() =>
  characters.value.map((char) => {
    const meta = idolMetaMap.value.get(char.id)
    return {
      id: char.id,
      name: char.name || meta?.name || char.id,
      color: meta?.color || '',
      unitCode: meta?.unitCode || '',
      unitName: meta?.unitName || '',
      kana: meta?.kana || '',
    }
  }),
)
const chibiPickerName = (code) => {
  const char = characters.value.find((item) => item.id === code)
  return spineIdolName(char) || props.idolName(code, code)
}
const chibiPickerSearch = (code) => {
  const char = characters.value.find((item) => item.id === code)
  return [chibiPickerName(code), char?.name, props.idolSearch(code)].filter(Boolean).join(' ')
}

const choreographyBodyTypes = computed(() => choreography.value?.bodyTypes || (choreography.value?.bodyType ? [choreography.value.bodyType] : []))
const choreographySupportsCharacter = computed(() => choreographyBodyTypes.value.includes(selectedCharacter.value?.bodyType))
const motionPacks = computed(() => [
  ...(manifest.value?.motionPacks || []),
  ...((choreographySupportsCharacter.value ? choreography.value?.songs : []) || []).map((song) => ({
    id: `song:${song.id}`,
    label: `歌曲 · ${song.title}`,
  })),
])
const packOptions = computed(() => motionPacks.value.map((pack) => ({ value: pack.id, label: pack.label })))
const costumes = computed(() => selectedCharacter.value?.costumes || [])
const costumeOptions = computed(() => costumes.value.map((costume) => ({ value: costume.id, label: spineCostumeLabel(costume) })))
const selectedCostume = computed(() => costumes.value.find((item) => item.id === selectedCostumeId.value))
const selectedPack = computed(() => motionPacks.value.find((item) => item.id === selectedPackId.value))
const selectedSong = computed(() => {
  if (!choreographySupportsCharacter.value) return null
  if (!selectedPackId.value.startsWith('song:')) return null
  const songId = selectedPackId.value.slice(5)
  return choreography.value?.songs.find((song) => song.id === songId) || null
})
const positionOptions = computed(() =>
  (selectedSong.value?.positions || []).map((position) => ({ value: position, label: `${position} 号位` })),
)
const selectedSongAudio = computed(() => (selectedSong.value ? musicIndex.value?.songs?.[selectedSong.value.id] || null : null))
const choreographyDuration = computed(() =>
  Math.max(selectedSong.value?.duration || 0, selectedSong.value?.lipSync?.duration || 0, selectedSongAudio.value?.duration || 0),
)
const choreographyMotionMap = computed(() => new Map((choreography.value?.motionCatalog || []).map((motion) => [motion.id, motion])))
const motions = computed(() =>
  selectedSong.value
    ? selectedSong.value.motionIds.map((id) => choreographyMotionMap.value.get(id)).filter(Boolean)
    : selectedPack.value?.motions || [],
)
const filteredMotions = computed(() => {
  const q = motionFilter.value.trim().toLowerCase()
  if (!q) return motions.value
  return motions.value.filter(
    (m) => String(m.id).includes(q) || (m.label || '').toLowerCase().includes(q) || (m.name || '').toLowerCase().includes(q),
  )
})
const selectedMotion = computed(() => motions.value.find((item) => item.id === selectedMotionId.value))
const resolvedMotionFile = computed(() => selectedMotion.value?.file?.replace('{bodyType}', String(selectedCharacter.value?.bodyType || '—')) || '—')
const transportPaused = computed(() => (selectedSong.value ? !choreographyPlaying.value : paused.value))
const selectedTimelineEvents = computed(() =>
  (selectedSong.value?.events || []).filter((event) => (event.stagePosition ?? event.position) === selectedPosition.value),
)
const currentSingerEvent = computed(() =>
  [...(selectedSong.value?.singerEvents || [])].reverse().find((event) => event.time <= choreographyTime.value),
)
const currentSingerPositions = computed(() => currentSingerEvent.value?.stagePositions || currentSingerEvent.value?.singers || [])
const selectedPositionIsSinging = computed(() => currentSingerPositions.value.includes(selectedPosition.value))
const currentSingerLabel = computed(() =>
  currentSingerPositions.value.length ? currentSingerPositions.value.map((position) => `${position} 号位`).join('、') : '无人',
)

const headerSubtitle = computed(() =>
  labMode.value === 'portrait'
    ? '正比立绘全量动作与表情轨道调试'
    : [selectedCharacter.value ? spineIdolName(selectedCharacter.value) : '', selectedCostume.value ? spineCostumeLabel(selectedCostume.value) : '', selectedMotion.value?.label || ''].filter(Boolean).join(' · ') || '舞台小人动作调试',
)

async function switchMode(nextMode) {
  if (nextMode === labMode.value) return
  if (labMode.value === 'chibi') {
    destroyChibiResources()
  }
  labMode.value = nextMode
  if (nextMode === 'chibi') {
    await nextTick()
    await initChibiMode()
  }
}

async function initChibiMode() {
  createPixiApp()
  loading.value = true
  errorText.value = ''
  statusText.value = '正在准备舞台…'
  try {
    if (!manifest.value) manifest.value = await fetchLiveChibiManifest()
    if (!choreography.value && manifest.value.choreography?.index) {
      choreography.value = await fetchLiveChibiChoreography(manifest.value.choreography.index)
    }
    if (!musicIndex.value) musicIndex.value = await fetchLiveChibiMusicIndex()
    if (!selectedCharacterId.value) {
      const initialCharacter = characters.value[0]
      selectedCharacterId.value = initialCharacter?.id || ''
      selectedCostumeId.value = initialCharacter?.defaultCostume || initialCharacter?.costumes?.[0]?.id || ''
      selectDefaultMotion(false)
    }
    await loadSelectedCharacter()
  } catch (error) {
    loading.value = false
    errorText.value = error.message
    console.error('[ChibiLab]', error)
  }
}

function destroyChibiResources() {
  loadSequence += 1
  lipSyncLoadSequence += 1
  stopChoreography()
  if (songAudio) {
    songAudio.pause()
    songAudio.removeAttribute('src')
    songAudio.load()
    songAudio = null
  }
  resizeObserver?.disconnect()
  resizeObserver = null
  destroyLiveChibi(runtime)
  runtime = null
  app?.destroy(true)
  app = null
}

onBeforeUnmount(() => {
  destroyChibiResources()
})

function createPixiApp() {
  const host = canvasRef.value
  if (!host) return
  app = markRaw(new PIXI.Application({
    width: Math.max(1, host.clientWidth),
    height: Math.max(1, host.clientHeight),
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
  }))
  host.appendChild(app.view)
  resizeObserver = new ResizeObserver(() => resizeStage())
  resizeObserver.observe(host)
}

function selectChibiCharacter(id) {
  if (!id || id === selectedCharacterId.value) return
  selectedCharacterId.value = id
  void loadSelectedCharacter()
}
function selectChibiCostume(id) {
  if (!id || id === selectedCostumeId.value) return
  selectedCostumeId.value = id
  void loadSelectedCharacter()
}
function selectChibiPack(id) {
  if (!id || id === selectedPackId.value) return
  selectedPackId.value = id
  selectDefaultMotion()
}
function selectChibiPosition(pos) {
  selectedPosition.value = pos
  seekChoreography()
}
function chooseMotion(id) {
  selectedMotionId.value = id
  void playSelectedMotion()
}

async function loadSelectedCharacter() {
  const character = selectedCharacter.value
  if (!character) return
  if (selectedPackId.value.startsWith('song:') && !choreographySupportsCharacter.value) {
    selectedPackId.value = 'common'
    selectDefaultMotion(false)
  }
  if (!costumes.value.some((item) => item.id === selectedCostumeId.value)) {
    selectedCostumeId.value = character.defaultCostume || costumes.value[0]?.id || ''
  }
  const costume = selectedCostume.value
  if (!costume) return

  const sequence = ++loadSequence
  motionSequence += 1
  loading.value = true
  runtimeReady.value = false
  songMotionsReady.value = false
  runtimeDiagnostics.value = null
  errorText.value = ''
  statusText.value = `正在组合 ${spineIdolName(character)} 的骨架与服装…`
  destroyLiveChibi(runtime)
  runtime = null

  try {
    const nextRuntime = await createLiveChibi(character, costume)
    if (sequence !== loadSequence || !app) {
      destroyLiveChibi(nextRuntime)
      return
    }
    runtime = markRaw({ ...nextRuntime, loadedMotions: new Map() })
    runtimeDiagnostics.value = nextRuntime.diagnostics
    app.stage.addChild(runtime.spine)
    resizeStage(true)
    loading.value = false
    runtimeReady.value = true
    await playSelectedMotion({ reset: true })
    applyCurrentLipSync()
  } catch (error) {
    loading.value = false
    errorText.value = error.message
    console.error('[ChibiLab] character load failed', error)
  }
}

function resizeStage(resetScale = false) {
  if (!app || !canvasRef.value) return
  const width = Math.max(1, canvasRef.value.clientWidth)
  const height = Math.max(1, canvasRef.value.clientHeight)
  app.renderer.resize(width, height)
  if (!runtime?.spine) return
  runtime.spine.x = width * 0.5
  runtime.spine.y = height * 0.87
  if (resetScale) {
    const dataWidth = Math.max(runtime.skeletonData.width, 1)
    const dataHeight = Math.max(runtime.skeletonData.height, 1)
    const fitScale = Math.min((width * 0.52) / dataWidth, (height * 0.68) / dataHeight)
    modelScale.value = selectedCharacter.value?.previewScale || fitScale
  }
  runtime.spine.scale.set(modelScale.value)
}

function selectDefaultMotion(play = true) {
  stopChoreography(true)
  songMotionsReady.value = false
  loadSelectedSongLipSync()
  loadSelectedSongAudio()
  if (selectedSong.value) {
    if (!selectedSong.value.positions.includes(selectedPosition.value)) {
      selectedPosition.value = selectedSong.value.positions[0] || 3
    }
    const initialEvent = [...selectedTimelineEvents.value].reverse().find((event) => event.time <= 0) || selectedTimelineEvents.value[0]
    selectedMotionId.value = initialEvent?.motion || motions.value[0]?.id || 0
    if (play && initialEvent) {
      playSelectedMotion({ speedScale: initialEvent.speed / 1000, mode: initialEvent.mode, pauseTime: initialEvent.pauseTime, reset: true })
    }
    return
  }
  const requestedMotionId = Number(new URLSearchParams(window.location.search).get('motion'))
  const preferred = motions.value.find((item) => item.id === requestedMotionId) || motions.value.find((item) => item.name === 'wait') || motions.value[0]
  selectedMotionId.value = preferred?.id || 0
  if (play) playSelectedMotion({ reset: true })
}

async function preloadSelectedSongMotions() {
  if (!runtime || !selectedSong.value) return false
  if (songMotionsReady.value) return true
  const targetRuntime = runtime
  const targetSongId = selectedSong.value.id
  songMotionsLoading.value = true
  try {
    await Promise.all(motions.value.map((motion) => injectLiveChibiMotion(targetRuntime, motion)))
    if (runtime !== targetRuntime || selectedSong.value?.id !== targetSongId) return false
    songMotionsReady.value = true
    return true
  } catch (error) {
    audioError.value = `歌曲动作预载失败：${error.message}`
    return false
  } finally {
    if (runtime === targetRuntime) songMotionsLoading.value = false
  }
}

function loadSelectedSongAudio() {
  if (songAudio) {
    songAudio.pause()
    songAudio.removeAttribute('src')
    songAudio.load()
  }
  songAudio = null
  audioReady.value = false
  audioError.value = ''
  const audioEntry = selectedSongAudio.value
  if (!audioEntry?.file) return

  const audio = new Audio(getSongUrl(audioEntry.songCode, `/assets/live-chibi/${audioEntry.file}`))
  audio.preload = 'auto'
  audio.playbackRate = playbackSpeed.value
  audio.addEventListener('canplay', () => {
    if (songAudio === audio) audioReady.value = true
  })
  audio.addEventListener('error', () => {
    if (songAudio !== audio) return
    audioReady.value = false
    audioError.value = '歌曲音频加载失败'
  })
  songAudio = audio
  audio.load()
}

async function loadSelectedSongLipSync() {
  const song = selectedSong.value
  const sequence = ++lipSyncLoadSequence
  lipSyncCurve = null
  applyCurrentLipSync()
  if (!song?.lipSync?.file) return
  try {
    const curve = await fetchLiveChibiLipSync(song.lipSync.file)
    if (sequence !== lipSyncLoadSequence || selectedSong.value?.id !== song.id) return
    lipSyncCurve = curve
    applyCurrentLipSync()
  } catch (error) {
    if (sequence !== lipSyncLoadSequence) return
    console.warn('[ChibiLab] lip-sync load failed', error)
  }
}

function applyCurrentLipSync() {
  lipSyncState.value = applyLiveChibiLipSync(runtime, lipSyncCurve, choreographyTime.value, selectedPositionIsSinging.value)
}

async function playSelectedMotion({ speedScale = 1, mode = 2, pauseTime = 0, reset = true, seekOffset = 0 } = {}) {
  if (!runtime || !selectedMotion.value) return
  const motion = selectedMotion.value
  const sequence = ++motionSequence
  const motionRuntime = runtime
  statusText.value = `正在载入动作 ${motion.label}…`
  try {
    const animationNames = await injectLiveChibiMotion(motionRuntime, motion)
    if (sequence !== motionSequence || runtime !== motionRuntime) return
    motionRuntime.currentAnimations = animationNames
    motionRuntime.motionSpeedScale = speedScale
    paused.value = false
    const playback = playLiveChibiMotion(motionRuntime, animationNames, { mode, reset })
    if (seekOffset > 0) motionRuntime.spine.update((seekOffset / 1000) * speedScale)
    const visualBounds = motionRuntime.spine.getLocalBounds()
    runtimeDiagnostics.value = {
      ...motionRuntime.diagnostics,
      motion: motion.id,
      choreographyMode: mode,
      pauseTime,
      seekOffset,
      playback,
      visualBounds: { x: visualBounds.x, y: visualBounds.y, width: visualBounds.width, height: visualBounds.height },
      previewScale: modelScale.value,
      renderedHeight: visualBounds.height * modelScale.value,
    }
    applyPlaybackSpeed()
  } catch (error) {
    errorText.value = `动作 ${motion.id} 加载失败：${error.message}`
    console.error('[ChibiLab] motion load failed', error)
  }
}

function replayMotion() {
  if (!runtime?.currentAnimations) return
  paused.value = false
  playLiveChibiMotion(runtime, runtime.currentAnimations, { reset: true })
  applyPlaybackSpeed()
}

function togglePlayback() {
  if (selectedSong.value) {
    toggleChoreography()
    return
  }
  if (!runtime) return
  paused.value = !paused.value
  runtime.spine.state.timeScale = paused.value ? 0 : playbackSpeed.value
}

function applyPlaybackSpeed() {
  if (runtime && !paused.value) {
    runtime.spine.state.timeScale = playbackSpeed.value * (runtime.motionSpeedScale || 1)
  }
  if (songAudio) songAudio.playbackRate = playbackSpeed.value
}

function applyModelScale() {
  runtime?.spine?.scale.set(modelScale.value)
}

function stepMotion(direction) {
  stopChoreography()
  if (!motions.value.length) return
  const currentIndex = Math.max(0, motions.value.findIndex((item) => item.id === selectedMotionId.value))
  const nextIndex = (currentIndex + direction + motions.value.length) % motions.value.length
  selectedMotionId.value = motions.value[nextIndex].id
  playSelectedMotion()
}

function formatTime(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

function playChoreographyEvent(event, { reset = false, seekTime = null } = {}) {
  const motion = choreographyMotionMap.value.get(event.motion)
  if (!motion) return
  selectedMotionId.value = motion.id
  return playSelectedMotion({
    speedScale: event.speed / 1000,
    mode: event.mode,
    pauseTime: event.pauseTime,
    reset,
    seekOffset: seekTime === null ? 0 : Math.max(0, seekTime - event.time),
  })
}

function seekChoreography() {
  stopChoreography()
  if (songAudio) songAudio.currentTime = choreographyTime.value / 1000
  const event = [...selectedTimelineEvents.value].reverse().find((item) => item.time <= choreographyTime.value)
  if (event) playChoreographyEvent(event, { reset: true, seekTime: choreographyTime.value })
  applyCurrentLipSync()
}

async function toggleChoreography() {
  if (choreographyPlaying.value) {
    stopChoreography()
    return
  }
  const events = selectedTimelineEvents.value
  if (!events.length || !selectedSong.value) return
  if (!(await preloadSelectedSongMotions())) return
  if (choreographyTime.value >= choreographyDuration.value) choreographyTime.value = 0

  choreographyEventIndex = events.findIndex((event) => event.time > choreographyTime.value)
  if (choreographyEventIndex < 0) choreographyEventIndex = events.length
  const currentEvent = events[Math.max(0, choreographyEventIndex - 1)]
  if (currentEvent && currentEvent.time <= choreographyTime.value) {
    await playChoreographyEvent(currentEvent, { reset: true, seekTime: choreographyTime.value })
  }

  choreographyStartOffset = choreographyTime.value
  choreographyStartedAt = performance.now()
  if (songAudio && selectedSongAudio.value) {
    songAudio.currentTime = choreographyTime.value / 1000
    songAudio.playbackRate = playbackSpeed.value
    try {
      await songAudio.play()
      audioError.value = ''
    } catch (error) {
      audioError.value = `歌曲音频无法播放：${error.message}`
      return
    }
  }
  choreographyPlaying.value = true
  choreographyFrame = requestAnimationFrame(updateChoreography)
}

function updateChoreography(now) {
  if (!choreographyPlaying.value || !selectedSong.value) return
  const events = selectedTimelineEvents.value
  choreographyTime.value = Math.min(
    choreographyDuration.value,
    songAudio && !songAudio.paused ? songAudio.currentTime * 1000 : choreographyStartOffset + (now - choreographyStartedAt) * playbackSpeed.value,
  )
  while (choreographyEventIndex < events.length && events[choreographyEventIndex].time <= choreographyTime.value) {
    playChoreographyEvent(events[choreographyEventIndex])
    choreographyEventIndex += 1
  }
  applyCurrentLipSync()
  if (choreographyTime.value >= choreographyDuration.value) {
    stopChoreography()
    return
  }
  choreographyFrame = requestAnimationFrame(updateChoreography)
}

function stopChoreography(reset = false) {
  if (choreographyFrame) cancelAnimationFrame(choreographyFrame)
  choreographyFrame = 0
  choreographyPlaying.value = false
  songAudio?.pause()
  if (reset) {
    choreographyTime.value = 0
    if (songAudio) songAudio.currentTime = 0
  }
}
</script>

<style scoped>
.spine-lab {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  grid-template-rows: 56px minmax(0, 1fr);
  background: var(--gs-chrome);
  color: var(--gs-ink);
  font-family: var(--gs-font-body);
}
.lab-header {
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  padding: 0 var(--gs-space-3);
  background: var(--gs-chrome);
  color: var(--gs-chrome-ink);
  min-width: 0;
}
.lab-title {
  flex: 1;
  min-width: 0;
}
.lab-header h1 {
  margin: 0;
  color: var(--gs-surface);
  font-size: var(--gs-text-subtitle);
  font-weight: var(--gs-weight-semibold);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lab-title p {
  margin: 0;
  overflow: hidden;
  color: var(--gs-chrome-ink);
  font-size: var(--gs-text-caption);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lab-mode-tabs {
  display: inline-flex;
  flex: none;
  gap: 2px;
  padding: 3px;
  border-radius: var(--gs-radius-pill);
  background: rgb(255 255 255 / 10%);
}
.lab-mode-tabs button {
  min-height: var(--gs-control-compact);
  padding: 0 var(--gs-space-4);
  border: 0;
  border-radius: var(--gs-radius-pill);
  background: transparent;
  color: var(--gs-chrome-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-medium);
  cursor: pointer;
  white-space: nowrap;
}
.lab-mode-tabs button[aria-selected='true'] {
  background: var(--gs-surface);
  color: var(--gs-ink);
  font-weight: var(--gs-weight-semibold);
}
.stage-link {
  display: inline-grid;
  flex: 0 0 40px;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-chrome-ink);
  cursor: pointer;
}
.back-button {
  --archive-back-ink: var(--gs-chrome-ink);
  --archive-back-hover: var(--gs-chrome-hover);
  border-radius: var(--gs-radius-control);
}
.lab-body {
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.chibi-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 372px);
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
.stage-shell {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--gs-chrome);
}
.stage-backdrop {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgb(4 9 17 / 28%), rgb(4 9 17 / 10%) 56%, rgb(4 9 17 / 52%)),
    url('/assets/bg/bg086_dancestudio_in_01.png') center / cover no-repeat;
  filter: saturate(0.72) brightness(0.62);
}
.stage-canvas {
  position: absolute;
  inset: 0;
  z-index: 1;
}
.stage-canvas :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
.stage-state {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--gs-space-3);
  color: var(--gs-chrome-ink);
  font-size: var(--gs-text-ui);
}
.stage-state--loading {
  align-items: flex-end;
  justify-content: flex-end;
  padding: var(--gs-space-5);
  pointer-events: none;
}
.error-state {
  padding: var(--gs-space-6);
  background: rgb(11 20 36 / 84%);
  text-align: center;
}
.error-state strong {
  color: var(--gs-surface);
}
.error-state span {
  max-width: 360px;
  font-size: var(--gs-text-meta);
  line-height: 1.6;
}
.transport {
  position: absolute;
  left: 50%;
  bottom: var(--gs-space-5);
  z-index: 2;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  width: min(560px, calc(100% - 32px));
  padding: var(--gs-space-2) var(--gs-space-4);
  box-sizing: border-box;
  border-radius: var(--gs-radius-panel);
  background: var(--gs-surface);
  color: var(--gs-ink);
  box-shadow: var(--gs-shadow-float);
}
.transport.disabled {
  pointer-events: none;
  opacity: 0.55;
}
.transport button,
.playback-buttons button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--gs-control-normal);
  height: var(--gs-control-normal);
  padding: 0;
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink);
  cursor: pointer;
}
.transport button {
  border-color: transparent;
}
.transport .primary-transport {
  width: var(--gs-control-touch);
  height: var(--gs-control-touch);
  border-radius: 50%;
  background: var(--gs-play-bg);
  color: var(--gs-play-ink);
}
.transport-divider {
  width: 1px;
  height: 30px;
  background: var(--gs-line);
}
.transport-motion {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.transport-motion span,
.transport-motion small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.transport-motion span {
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
}
.transport-motion small {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
.inspector {
  min-width: 0;
  min-height: 0;
  border-left: 1px solid var(--gs-line);
  background: var(--gs-surface);
  overflow: hidden;
}
.inspector-scroll {
  height: 100%;
  overflow-y: auto;
  scrollbar-width: thin;
}
.control-section,
.resource-section {
  display: grid;
  gap: var(--gs-space-3);
  padding: var(--gs-space-4) var(--gs-space-5);
  border-bottom: 1px solid var(--gs-line);
}
.selection-section {
  gap: var(--gs-space-2);
}
.picker-row {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  align-items: center;
  gap: var(--gs-space-3);
}
.field-label {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-ui);
}
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-2);
}
.section-heading > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.section-heading span {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
h2 {
  margin: 0;
  font-size: var(--gs-text-subtitle);
  font-weight: var(--gs-weight-semibold);
}
.text-button {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: var(--gs-control-compact);
  padding: 0 var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-mint-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
.panel-search {
  width: 100%;
  box-sizing: border-box;
  height: var(--gs-control-compact);
  padding: 0 var(--gs-space-3);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-field);
  background: var(--gs-paper);
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-ui);
}
.motion-list {
  display: grid;
  gap: var(--gs-space-1);
  max-height: 220px;
  padding: var(--gs-space-1);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  overflow-y: auto;
  scrollbar-width: thin;
}
.motion-option {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--gs-space-2);
  width: 100%;
  min-height: var(--gs-control-compact);
  padding: var(--gs-space-1) var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-meta);
  text-align: left;
  cursor: pointer;
}
.motion-option code {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
.motion-option span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.motion-option small {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
.motion-option[aria-selected='true'] {
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
  box-shadow: inset 0 0 0 1px var(--gs-selected-line);
  font-weight: var(--gs-weight-semibold);
}
.singer-status {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  gap: var(--gs-space-2);
  align-items: center;
  padding: var(--gs-space-2) var(--gs-space-3);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  color: var(--gs-ink-3);
}
.singer-status > div {
  display: grid;
  gap: 2px;
}
.singer-status span,
.singer-status small {
  font-size: var(--gs-text-caption);
}
.singer-status strong {
  color: var(--gs-ink);
  font-size: var(--gs-text-ui);
}
.singer-status.singing {
  border-color: var(--gs-mint);
  background: var(--gs-mint-wash);
  color: var(--gs-ink);
}
.lip-sync-status {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--gs-space-2);
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
.lip-sync-status strong {
  color: var(--gs-ink);
  font-weight: var(--gs-weight-semibold);
}
.audio-error {
  color: var(--gs-critical);
  font-size: var(--gs-text-caption);
}
.timeline-control {
  display: grid;
  gap: var(--gs-space-1);
}
.timeline-control input {
  width: 100%;
  margin: 0;
  accent-color: var(--gs-mint-ink);
}
.timeline-control span {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.choreography-play {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--gs-space-2);
  min-height: var(--gs-control-touch);
  border: 1px solid var(--gs-play-bg);
  border-radius: var(--gs-radius-control);
  background: var(--gs-play-bg);
  color: var(--gs-play-ink);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
.playback-buttons {
  display: flex;
  gap: var(--gs-space-2);
}
.playback-buttons .wide-play {
  flex: 1;
  gap: var(--gs-space-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
}
.range-control {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) 52px;
  gap: var(--gs-space-3);
  align-items: center;
  font-size: var(--gs-text-ui);
}
.range-control span {
  color: var(--gs-ink-3);
}
.range-control input {
  width: 100%;
  accent-color: var(--gs-mint-ink);
}
.range-control output {
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-size: var(--gs-text-meta);
}
.resource-section {
  border-bottom: 0;
}
.resource-section dl {
  display: grid;
  gap: var(--gs-space-2);
  margin: 0;
}
.resource-section dl > div {
  display: grid;
  grid-template-columns: 70px minmax(0, 1fr);
  gap: var(--gs-space-2);
  font-size: var(--gs-text-caption);
}
.resource-section dt {
  color: var(--gs-ink-3);
}
.resource-section dd {
  margin: 0;
  color: var(--gs-ink);
  overflow-wrap: anywhere;
}
.spine-lab :is(button, input):focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}
@media (hover: hover) {
  .stage-link:hover,
  .lab-mode-tabs button:not([aria-selected='true']):hover {
    background: var(--gs-chrome-hover);
  }
  .text-button:hover,
  .motion-option:hover,
  .transport button:not(.primary-transport):hover,
  .playback-buttons button:hover {
    background: var(--gs-hover);
  }
}
@media (max-width: 760px) {
  .lab-title p {
    display: none;
  }
  .chibi-workspace {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(320px, 48dvh) minmax(0, 1fr);
    overflow-y: auto;
  }
  .inspector {
    border-left: 0;
    border-top: 1px solid var(--gs-line);
    overflow: visible;
  }
  .inspector-scroll {
    height: auto;
    overflow: visible;
  }
  .transport {
    bottom: var(--gs-space-3);
    width: calc(100% - 24px);
    padding: var(--gs-space-2) var(--gs-space-3);
  }
}
</style>
