<template>
  <div class="portrait-lab">
    <section class="portrait-stage" aria-label="正比立绘舞台预览">
      <div class="stage-backdrop" aria-hidden="true"></div>
      <div ref="canvasRef" class="stage-canvas"></div>

      <div v-if="loading" class="stage-state stage-state--loading">
        <GsLoadingIndicator :message="statusText" tone="light" />
      </div>
      <div v-else-if="errorText" class="stage-state error-state">
        <CircleAlert :size="26" aria-hidden="true" />
        <strong>立绘资源加载失败</strong>
        <span>{{ errorText }}</span>
      </div>

      <div class="transport" :class="{ disabled: !runtimeReady }">
        <button type="button" aria-label="上一个动作" @click="stepMotion(-1)">
          <SkipBack :size="18" aria-hidden="true" />
        </button>
        <button class="primary-transport" type="button" :aria-label="paused ? '播放' : '暂停'" @click="togglePlayback">
          <Play v-if="paused" :size="20" fill="currentColor" aria-hidden="true" />
          <Pause v-else :size="20" fill="currentColor" aria-hidden="true" />
        </button>
        <button type="button" aria-label="下一个动作" @click="stepMotion(1)">
          <SkipForward :size="18" aria-hidden="true" />
        </button>
        <div class="transport-divider" aria-hidden="true"></div>
        <div class="transport-motion">
          <span>{{ selectedMotion || '—' }}</span>
          <small>{{ [selectedModelId, selectedFace || '无表情'].join(' · ') }}</small>
        </div>
      </div>
    </section>

    <aside class="portrait-inspector" aria-label="正比立绘控制台">
      <div class="inspector-scroll">
        <section class="control-section selection-section">
          <div class="picker-row">
            <span class="field-label">偶像</span>
            <ArchivePersonPicker
              :idols="pickerIdols"
              :model-value="selectedNpcId ? '' : selectedIdolId"
              :idol-name="displayIdolName"
              :idol-search="searchIdolText"
              label="偶像"
              @update:model-value="chooseMainIdol"
            />
          </div>
          <GsFilterMenu
            v-if="npcOptions.length"
            :model-value="selectedNpcId"
            label="NPC / 其他"
            neutral=""
            variant="row"
            :options="npcOptions"
            @update:model-value="chooseNpc"
          />
          <GsFilterMenu
            :model-value="selectedModelId"
            label="模型版本"
            variant="row"
            :options="modelOptions"
            @update:model-value="chooseModel"
          />
          <GsFilterMenu
            :model-value="selectedNeck"
            label="颈部姿态"
            neutral=""
            variant="row"
            :options="neckOptions"
            @update:model-value="applyNeckTrack"
          />
        </section>

        <section class="control-section">
          <div class="section-heading">
            <div>
              <h2>动作轨道（{{ filteredMotions.length }}）</h2>
            </div>
            <button type="button" class="text-button" @click="replayMotion">
              <RotateCcw :size="15" aria-hidden="true" />重播
            </button>
          </div>
          <input
            v-model="motionQuery"
            type="search"
            class="panel-search"
            placeholder="筛选动作名…"
            aria-label="筛选动作轨道"
          />
          <div class="chip-scroll-list" role="listbox" aria-label="正比动作列表">
            <button
              v-for="motion in filteredMotions"
              :key="motion"
              type="button"
              role="option"
              class="list-option"
              :aria-selected="motion === selectedMotion"
              @click="applyBodyMotion(motion)"
            >
              <span>{{ motion }}</span>
            </button>
          </div>
        </section>

        <section v-if="classified.faces.length" class="control-section">
          <h2>表情轨道（{{ classified.faces.length }}）</h2>
          <div class="face-grid">
            <button
              v-for="face in classified.faces"
              :key="face"
              type="button"
              class="face-chip"
              :aria-pressed="face === selectedFace"
              @click="applyFaceTrack(face)"
            >
              {{ face.replace(/^face_/, '') }}
            </button>
          </div>
        </section>

        <section class="control-section toggle-section">
          <h2>演出状态</h2>
          <label class="switch-row">
            <span>脸红（cheek）</span>
            <GsSwitch :model-value="showBlush" aria-label="脸红特效" @update:model-value="toggleBlush" />
          </label>
          <label class="switch-row">
            <span>汗滴（swet）</span>
            <GsSwitch :model-value="showSweat" aria-label="汗滴特效" @update:model-value="toggleSweat" />
          </label>
          <label v-if="classified.lips.length" class="switch-row">
            <span>说话口型预览</span>
            <GsSwitch :model-value="lipActive" aria-label="说话口型预览" @update:model-value="toggleLip" />
          </label>
        </section>

        <section class="control-section scene-section">
          <h2>背景与画布</h2>
          <GsFilterMenu
            :model-value="selectedFilter"
            label="色彩滤镜"
            neutral=""
            variant="row"
            :options="filterOptions"
            @update:model-value="applyStageFilter"
          />
          <input
            v-model="bgQuery"
            type="search"
            class="panel-search"
            placeholder="筛选背景 ID（399 张）…"
            aria-label="筛选背景"
          />
          <div class="chip-scroll-list is-short" role="listbox" aria-label="背景选择">
            <button
              type="button"
              role="option"
              class="list-option"
              :aria-selected="selectedBg === ''"
              @click="chooseBg('')"
            >
              <span>（无背景）</span>
            </button>
            <button
              v-for="bg in filteredBgs.slice(0, 80)"
              :key="bg"
              type="button"
              role="option"
              class="list-option"
              :aria-selected="bg === selectedBg"
              @click="chooseBg(bg)"
            >
              <span>{{ bg }}</span>
            </button>
          </div>
          <label class="range-control">
            <span>速度</span>
            <input v-model.number="playbackSpeed" type="range" min="0.25" max="2" step="0.05" @input="applySpeed" />
            <output>{{ playbackSpeed.toFixed(2) }}×</output>
          </label>
          <label class="range-control">
            <span>缩放</span>
            <input v-model.number="modelScale" type="range" min="0.3" max="2.4" step="0.02" @input="applyTransform" />
            <output>{{ modelScale.toFixed(2) }}</output>
          </label>
          <label class="range-control">
            <span>垂直</span>
            <input v-model.number="modelOffsetY" type="range" min="-260" max="260" step="4" @input="applyTransform" />
            <output>{{ modelOffsetY }}</output>
          </label>
        </section>

        <section v-if="devMode" class="control-section resource-section">
          <h2>当前资源</h2>
          <dl>
            <div><dt>模型 ID</dt><dd>{{ selectedModelId || '—' }}</dd></div>
            <div><dt>动作轨</dt><dd>{{ selectedMotion || '—' }}</dd></div>
            <div><dt>表情轨</dt><dd>{{ selectedFace || '—' }}</dd></div>
            <div><dt>颈部轨</dt><dd>{{ selectedNeck || '—' }}</dd></div>
            <div><dt>背景图</dt><dd>{{ selectedBg || '无' }}</dd></div>
          </dl>
        </section>
      </div>
    </aside>
  </div>
</template>

<script setup>
import { computed, markRaw, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import * as PIXI from 'pixi.js'
import { Spine, SkeletonBinary, AtlasAttachmentLoader } from '@pixi-spine/runtime-3.8'
import { TextureAtlas } from '@pixi-spine/base'
import { CircleAlert, Pause, Play, RotateCcw, SkipBack, SkipForward } from '@lucide/vue'
import ArchivePersonPicker from './ArchivePersonPicker.vue'
import GsFilterMenu from '../gs/GsFilterMenu.vue'
import GsSwitch from '../gs/GsSwitch.vue'
import GsLoadingIndicator from '../GsLoadingIndicator.vue'
import {
  PORTRAIT_SPINE_MODELS,
  classifyPortraitAnimations,
  filterPortraitBackgrounds,
  groupPortraitModelsByActor,
  isMainIdolPrefix,
  portraitActorFallbackName,
} from '../../core/portraitSpineCatalog.js'
import { loadAndCreateSpine } from '../../core/spineSpawnPipeline.js'
import { decodeSpineAtlasText } from '../../../shared/story/SpineAtlasPages.js'
import { decodeUnitySpineSkeleton } from '../../../shared/story/SpineBinary.js'
import { resolveSpineTextureUrl } from '../../utils/SpineTextureUrl.js'
import { loadImageTexture } from '../../core/loadImageTexture.js'
import { SILHOUETTE_ONLY_MODEL_IDS, getBgUrl, getSpineAtlasUrl, getSpineSkelUrl } from '../../utils/AssetResolver.js'
import { SPINE_TRACK } from '../../core/spineTracks.js'
import { neckOverlayAnimation } from '../../core/spineNeckOverlay.js'
import { faceEffectSlots, hideFaceEffects } from '../../core/spineFaceEffects.js'
import { studioFilterMatrix } from '../../core/PictureStudioPolicy.mjs'
import { useDeveloperMode } from '../../core/maintainerMode.js'

const props = defineProps({
  idols: { type: Array, default: () => [] },
  idolName: { type: Function, default: (id, fallback) => fallback || id },
  idolSearch: { type: Function, default: () => '' },
})

const devMode = useDeveloperMode()
const SILHOUETTE_SET = new Set(SILHOUETTE_ONLY_MODEL_IDS)
const modelsByActor = groupPortraitModelsByActor(PORTRAIT_SPINE_MODELS)

const pickerIdols = computed(() => {
  const fromBootstrap = (props.idols || []).filter((idol) => modelsByActor.has(idol.id))
  if (fromBootstrap.length) return fromBootstrap
  return [...modelsByActor.keys()]
    .filter(isMainIdolPrefix)
    .map((id) => ({ id, name: portraitActorFallbackName(id), unitCode: '', unitName: '', color: '', kana: '' }))
})

const npcOptions = computed(() => [
  { value: '', label: '切回 49 位偶像' },
  ...[...modelsByActor.keys()]
    .filter((id) => !isMainIdolPrefix(id))
    .map((id) => ({ value: id, label: `${portraitActorFallbackName(id)} (${id})` })),
])

const selectedIdolId = ref(pickerIdols.value[0]?.id || '001tom')
const selectedNpcId = ref('')
const activeActorId = computed(() => selectedNpcId.value || selectedIdolId.value)
const actorModels = computed(() => modelsByActor.get(activeActorId.value) || [])
const selectedModelId = ref(actorModels.value[0]?.modelId || PORTRAIT_SPINE_MODELS[0] || '')

const modelOptions = computed(() =>
  actorModels.value.map((item) => ({
    value: item.modelId,
    label: item.costumeCode ? `${item.costumeCode}_${item.variantCode} · ${item.modelId}` : item.modelId,
  })),
)

const displayIdolName = (code) => props.idolName(code, portraitActorFallbackName(code))
const searchIdolText = (code) => props.idolSearch(code) || portraitActorFallbackName(code)

const canvasRef = ref(null)
const loading = ref(true)
const statusText = ref('正在准备立绘舞台…')
const errorText = ref('')
const runtimeReady = ref(false)
const paused = ref(false)
const playbackSpeed = ref(1)
const modelScale = ref(1)
const modelOffsetY = ref(0)

const animNames = ref([])
const classified = computed(() => classifyPortraitAnimations(animNames.value))
const motionQuery = ref('')
const filteredMotions = computed(() => {
  const q = motionQuery.value.trim().toLowerCase()
  return q ? classified.value.motions.filter((m) => m.toLowerCase().includes(q)) : classified.value.motions
})

const selectedMotion = ref('')
const selectedFace = ref('')
const selectedNeck = ref('')
const showBlush = ref(false)
const showSweat = ref(false)
const lipActive = ref(false)

const bgQuery = ref('')
const selectedBg = ref('')
const filteredBgs = computed(() => filterPortraitBackgrounds(bgQuery.value))
const selectedFilter = ref('')
const filterOptions = [
  { value: '', label: '原图' },
  { value: 'sepia_light', label: '复古棕调（弱）' },
  { value: 'sepia', label: '复古棕调（强）' },
  { value: 'gray', label: '柔和灰调' },
  { value: 'mono', label: '黑白' },
]
const neckOptions = computed(() => [
  { value: '', label: '无颈部叠加' },
  ...classified.value.necks.map((name) => ({ value: name, label: name.replace(/^neck_/, '') })),
])

let app = null
let sceneContainer = null
let bgSprite = null
let spine = null
let effectSlots = null
let resizeObserver = null
let loadAbort = null
let loadSeq = 0
let bgSeq = 0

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
  sceneContainer = markRaw(new PIXI.Container())
  app.stage.addChild(sceneContainer)
  app.ticker.add(applyFaceOverlayTick)
  host.appendChild(app.view)
  resizeObserver = new ResizeObserver(layoutStage)
  resizeObserver.observe(host)
}

function applyFaceOverlayTick() {
  if (!spine || !effectSlots) return
  hideFaceEffects(effectSlots, {
    blush_flag: showBlush.value ? 'on' : 'off',
    sweat_flag: showSweat.value ? 'on' : 'off',
  })
}

function layoutStage() {
  if (!app || !canvasRef.value) return
  const width = Math.max(1, canvasRef.value.clientWidth)
  const height = Math.max(1, canvasRef.value.clientHeight)
  app.renderer.resize(width, height)
  if (bgSprite?.texture?.valid) {
    const texW = Math.max(1, bgSprite.texture.width)
    const texH = Math.max(1, bgSprite.texture.height)
    const cover = Math.max(width / texW, height / texH)
    bgSprite.width = texW * cover
    bgSprite.height = texH * cover
    bgSprite.x = (width - bgSprite.width) / 2
    bgSprite.y = (height - bgSprite.height) / 2
  }
  if (spine) {
    const dataW = Math.max(spine.skeleton?.data?.width || 0, 760)
    const dataH = Math.max(spine.skeleton?.data?.height || 0, 1650)
    const fit = Math.min((width * 0.78) / dataW, (height * 0.9) / dataH)
    spine.scale.set(fit * modelScale.value)
    spine.x = width * 0.5
    spine.y = height * 0.97 + modelOffsetY.value
  }
}

function applyTransform() {
  layoutStage()
}

function applyStageFilter(resourceId) {
  selectedFilter.value = resourceId
  if (!sceneContainer) return
  if (!resourceId) {
    sceneContainer.filters = null
    return
  }
  const matrix = studioFilterMatrix(resourceId)
  if (!matrix) {
    sceneContainer.filters = null
    return
  }
  const filter = new PIXI.ColorMatrixFilter()
  filter.matrix = matrix
  sceneContainer.filters = [filter]
}

async function chooseBg(bgId) {
  selectedBg.value = bgId
  const seq = ++bgSeq
  if (bgSprite) {
    sceneContainer?.removeChild(bgSprite)
    bgSprite.destroy({ texture: false, baseTexture: false })
    bgSprite = null
  }
  if (!bgId || !app || !sceneContainer) return
  try {
    const texture = await loadImageTexture(getBgUrl(bgId))
    if (seq !== bgSeq || !sceneContainer) return
    bgSprite = markRaw(new PIXI.Sprite(texture))
    sceneContainer.addChildAt(bgSprite, 0)
    layoutStage()
  } catch {
    if (seq === bgSeq) bgSprite = null
  }
}

function destroyActiveSpine() {
  if (spine) {
    sceneContainer?.removeChild(spine)
    spine.destroy({ children: true, texture: false, baseTexture: false })
    spine = null
  }
  effectSlots = null
}

async function loadModel(modelId) {
  if (!modelId || !app || !sceneContainer) return
  loadAbort?.abort()
  loadAbort = new AbortController()
  const { signal } = loadAbort
  const seq = ++loadSeq
  loading.value = true
  runtimeReady.value = false
  errorText.value = ''
  statusText.value = SILHOUETTE_SET.has(modelId)
    ? `正在载入剪影模型 ${modelId}…`
    : `正在载入立绘 ${modelId}…`
  destroyActiveSpine()

  try {
    const result = await loadAndCreateSpine({
      modelId,
      atlasUrl: getSpineAtlasUrl(modelId),
      skelUrl: getSpineSkelUrl(modelId),
      decodeAtlasText: decodeSpineAtlasText,
      resolveTextureUrl: (id, file, opts) =>
        resolveSpineTextureUrl(id, file, {
          allowFallback: opts?.allowFallback ?? true,
          signal: opts?.signal,
          probe: async (url) => {
            try {
              const res = await fetch(url, { method: 'HEAD', signal: opts?.signal })
              return res.ok
            } catch {
              return false
            }
          },
        }),
      loadTextureFromUrl: (url, opts) => loadImageTexture(url, { signal: opts?.signal }),
      decodeSkelBuffer: decodeUnitySpineSkeleton,
      Spine,
      SkeletonBinary,
      AtlasAttachmentLoader,
      TextureAtlas,
      signal,
    })
    if (seq !== loadSeq || signal.aborted || !sceneContainer) {
      result.spine?.destroy?.({ children: true })
      return
    }
    spine = markRaw(result.spine)
    effectSlots = faceEffectSlots(spine.skeleton)
    animNames.value = result.animNames || []
    sceneContainer.addChild(spine)

    const { motions, faces, necks } = classifyPortraitAnimations(animNames.value)
    selectedMotion.value = motions.find((m) => m === 'idle' || m === 'wait' || m.startsWith('wait')) || motions[0] || animNames.value[0] || ''
    selectedFace.value = faces.find((f) => f === 'face_default' || f === 'face_normal') || faces[0] || ''
    selectedNeck.value = necks[0] && selectedNeck.value && necks.includes(selectedNeck.value) ? selectedNeck.value : ''
    lipActive.value = false
    paused.value = false

    if (selectedMotion.value) spine.state.setAnimation(SPINE_TRACK.body, selectedMotion.value, true)
    if (selectedFace.value) spine.state.setAnimation(SPINE_TRACK.face, selectedFace.value, true)
    spine.state.timeScale = playbackSpeed.value
    applyFaceOverlayTick()
    layoutStage()
    runtimeReady.value = true
    loading.value = false
  } catch (err) {
    if (seq !== loadSeq || signal.aborted) return
    loading.value = false
    errorText.value = err?.message || '无法加载此立绘资源'
  }
}

function chooseMainIdol(idolId) {
  if (!idolId) return
  selectedNpcId.value = ''
  selectedIdolId.value = idolId
  const first = modelsByActor.get(idolId)?.[0]?.modelId || ''
  if (first) {
    selectedModelId.value = first
    void loadModel(first)
  }
}

function chooseNpc(npcId) {
  selectedNpcId.value = npcId
  const targetActor = npcId || selectedIdolId.value
  const first = modelsByActor.get(targetActor)?.[0]?.modelId || ''
  if (first) {
    selectedModelId.value = first
    void loadModel(first)
  }
}

function chooseModel(modelId) {
  if (!modelId || modelId === selectedModelId.value) return
  selectedModelId.value = modelId
  void loadModel(modelId)
}

function applyBodyMotion(name) {
  if (!spine || !name) return
  selectedMotion.value = name
  paused.value = false
  spine.state.timeScale = playbackSpeed.value
  spine.state.setAnimation(SPINE_TRACK.body, name, true)
}

function applyFaceTrack(name) {
  if (!spine || !name) return
  selectedFace.value = name
  spine.state.setAnimation(SPINE_TRACK.face, name, true)
}

function applyNeckTrack(name) {
  selectedNeck.value = name
  if (!spine) return
  if (!name) {
    spine.state.setEmptyAnimation(SPINE_TRACK.neck, 0)
    return
  }
  const clip = spine.skeleton.data.findAnimation(name)
  if (!clip) return
  const filtered = neckOverlayAnimation(clip, spine.skeleton.data)
  const entry = spine.state.setAnimation(SPINE_TRACK.neck, name, true)
  if (entry && filtered) entry.animation = filtered
}

function toggleBlush(next) {
  showBlush.value = Boolean(next)
  applyFaceOverlayTick()
}

function toggleSweat(next) {
  showSweat.value = Boolean(next)
  applyFaceOverlayTick()
}

function toggleLip(next) {
  lipActive.value = Boolean(next)
  if (!spine) return
  const lipClip = classified.value.lips.find((name) => name !== 'close_mouth')
  if (lipActive.value && lipClip) {
    spine.state.setAnimation(SPINE_TRACK.mouth, lipClip, true)
  } else {
    spine.state.setEmptyAnimation(SPINE_TRACK.mouth, 0)
  }
}

function replayMotion() {
  if (!spine || !selectedMotion.value) return
  paused.value = false
  spine.state.timeScale = playbackSpeed.value
  spine.state.setAnimation(SPINE_TRACK.body, selectedMotion.value, true)
}

function togglePlayback() {
  if (!spine) return
  paused.value = !paused.value
  spine.state.timeScale = paused.value ? 0 : playbackSpeed.value
}

function applySpeed() {
  if (spine && !paused.value) {
    spine.state.timeScale = playbackSpeed.value
  }
}

function stepMotion(delta) {
  const list = filteredMotions.value
  if (!list.length) return
  const idx = Math.max(0, list.indexOf(selectedMotion.value))
  const next = list[(idx + delta + list.length) % list.length]
  applyBodyMotion(next)
}

onMounted(async () => {
  await nextTick()
  createPixiApp()
  if (selectedModelId.value) {
    await loadModel(selectedModelId.value)
  } else {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  loadAbort?.abort()
  resizeObserver?.disconnect()
  if (app?.ticker) app.ticker.remove(applyFaceOverlayTick)
  destroyActiveSpine()
  if (bgSprite) {
    bgSprite.destroy({ texture: false, baseTexture: false })
    bgSprite = null
  }
  app?.destroy(true)
  app = null
  sceneContainer = null
})
</script>

<style scoped>
.portrait-lab {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 372px);
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
.portrait-stage {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--gs-chrome);
}
.stage-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 45%, rgb(255 255 255 / 6%), transparent 68%);
  pointer-events: none;
}
.stage-canvas {
  position: absolute;
  inset: 0;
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
.transport button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  min-width: var(--gs-control-normal);
  height: var(--gs-control-normal);
  padding: 0;
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink);
  cursor: pointer;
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
.portrait-inspector {
  min-width: 0;
  min-height: 0;
  border-left: 1px solid var(--gs-line);
  background: var(--gs-surface);
  color: var(--gs-ink);
  overflow: hidden;
}
.inspector-scroll {
  height: 100%;
  overflow-y: auto;
  scrollbar-width: thin;
}
.control-section {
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
.chip-scroll-list {
  display: grid;
  gap: var(--gs-space-1);
  max-height: 196px;
  padding: var(--gs-space-1);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
  overflow-y: auto;
  scrollbar-width: thin;
}
.chip-scroll-list.is-short {
  max-height: 148px;
}
.list-option {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: var(--gs-control-compact);
  padding: var(--gs-space-1) var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-meta);
  text-align: left;
  cursor: pointer;
}
.list-option span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.list-option[aria-selected='true'] {
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
  box-shadow: inset 0 0 0 1px var(--gs-selected-line);
  font-weight: var(--gs-weight-semibold);
}
.face-grid {
  display: flex;
  flex-wrap: wrap;
  gap: var(--gs-space-2);
}
.face-chip {
  min-height: var(--gs-control-compact);
  padding: 0 var(--gs-space-3);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-pill);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-caption);
  cursor: pointer;
}
.face-chip[aria-pressed='true'] {
  border-color: var(--gs-selected-line);
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
  font-weight: var(--gs-weight-semibold);
}
.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-3);
  min-height: var(--gs-control-compact);
  font-size: var(--gs-text-ui);
}
.range-control {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 52px;
  align-items: center;
  gap: var(--gs-space-3);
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
  grid-template-columns: 64px minmax(0, 1fr);
  gap: var(--gs-space-2);
  font-size: var(--gs-text-meta);
}
.resource-section dt {
  color: var(--gs-ink-3);
}
.resource-section dd {
  margin: 0;
  color: var(--gs-ink);
  overflow-wrap: anywhere;
}
.portrait-lab :is(button, input):focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}
@media (hover: hover) {
  .list-option:hover,
  .face-chip:hover,
  .text-button:hover,
  .transport button:not(.primary-transport):hover {
    background: var(--gs-hover);
  }
}
@media (max-width: 760px) {
  .portrait-lab {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(320px, 48dvh) minmax(0, 1fr);
    overflow-y: auto;
  }
  .portrait-inspector {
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
