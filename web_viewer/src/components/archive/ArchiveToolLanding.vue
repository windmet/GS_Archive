<template>
  <section v-if="kind === 'studio'" class="landing landing-studio" data-archive-scroll-container>
    <div class="studio-gate">
      <div class="studio-viewfinder">
        <img
          class="vf-bg"
          :src="studioImage"
          alt=""
          width="960"
          height="540"
          decoding="async"
          aria-hidden="true"
        />
        <div class="vf-scrim" aria-hidden="true"></div>
        <span class="vf-bracket is-tl" aria-hidden="true"></span>
        <span class="vf-bracket is-tr" aria-hidden="true"></span>
        <span class="vf-bracket is-bl" aria-hidden="true"></span>
        <span class="vf-bracket is-br" aria-hidden="true"></span>

        <div class="vf-top">
          <span class="vf-status"><i class="vf-dot" aria-hidden="true"></i>READY · 1280×720 PNG</span>
          <span>GS PHOTO STUDIO</span>
        </div>

        <div class="vf-center">
          <h2>摄影工作台</h2>
          <p class="vf-lede">把场景、偶像与贴纸按图层自由编排，导出成片。</p>
          <p class="vf-size">首次打开约 <b>2.5 MB</b> · 每加一位偶像约 2 MB</p>

          <div v-if="localDraft" class="vf-actions">
            <button
              type="button"
              class="vf-main-btn"
              :disabled="starting"
              @click="emitPhoto({ restore: true, restoreSource: localDraft.source })"
            >
              <span v-if="localDraft.idols.length" class="studio-avatar-stack" aria-hidden="true">
                <ArchiveIdolAvatar
                  v-for="(idol, index) in localDraft.idols.slice(0, 3)"
                  :key="`${idol.id}-${index}`"
                  :idol-code="idol.id"
                  :accent-color="idol.color"
                  :size="22"
                  :ring-width="2"
                  :gap="1"
                  decorative
                />
              </span>
              <span>继续上次编辑</span>
              <ChevronRight :size="16" aria-hidden="true" />
            </button>
            <p class="vf-draft-meta">{{ localDraft.source === 'autosave' ? '自动暂存' : '本地存档' }}<template v-if="localDraft.timeLabel"> · {{ localDraft.timeLabel }}</template> · {{ localDraft.summary }}</p>
            <div class="vf-sub-links">
              <button type="button" class="vf-sub-link" :disabled="starting" @click="startWithIdol">{{ preferredIdol ? `带上${preferredName}新拍` : '新开拍摄' }}</button>
              <span aria-hidden="true">·</span>
              <button type="button" class="vf-sub-link" :disabled="starting" @click="emitPhoto({ background: true })">从空白场地开始</button>
              <template v-if="localDraft.source === 'autosave'">
                <span aria-hidden="true">·</span>
                <button type="button" class="vf-sub-link is-clear" @click="clearAutosaveDraft">清除暂存</button>
              </template>
            </div>
          </div>

          <div v-else class="vf-actions">
            <button
              type="button"
              class="vf-main-btn"
              :class="{ 'is-with-avatar': !!preferredIdol }"
              :disabled="starting"
              @click="startWithIdol"
            >
              <ArchiveIdolAvatar
                v-if="preferredIdol"
                :idol-code="preferredIdol.id"
                :accent-color="preferredIdol.color"
                :size="26"
                :ring-width="2"
                :gap="1"
                decorative
              />
              <span>{{ preferredIdol ? `带上${preferredName}进入摄影棚` : '进入摄影工作台' }}</span>
              <ChevronRight :size="16" aria-hidden="true" />
            </button>
            <div v-if="preferredIdol" class="vf-sub-links">
              <button type="button" class="vf-sub-link" :disabled="starting" @click="emitPhoto({ background: true })">
                <span>或从空白场地开始</span>
                <ChevronRight :size="14" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div class="vf-bottom-spacer" aria-hidden="true"></div>
      </div>

      <ol class="studio-steps" aria-label="画布内创作步骤">
        <li v-for="step in STUDIO_STEPS" :key="step.num" class="studio-step">
          <span class="studio-step-num" aria-hidden="true">{{ step.num }}</span>
          <span class="studio-step-copy">
            <strong>{{ step.title }}</strong>
            <small>{{ step.detail }}</small>
          </span>
        </li>
      </ol>
    </div>
  </section>

  <section v-else class="landing landing-live" data-archive-scroll-container>
    <ArchiveLiveChartTable :songs="songs" @chart-song="(code, difficulty) => emit('chart-song', code, difficulty)" @stage-song="emit('stage-song', $event)">
      <template #tools>
        <div class="tool-pair">
          <button v-for="tool in TOOLS" :key="tool.id" type="button" class="tool" :title="tool.summary + ' · ' + tool.sizeNote" @click="emit(tool.id)">
            <span class="tool-copy">
              <strong>{{ tool.heading }}</strong>
              <small><span class="tool-size-prefix">首次约 </span>{{ tool.size }}</small>
            </span>
            <ChevronRight :size="16" aria-hidden="true" />
          </button>
        </div>
      </template>
    </ArchiveLiveChartTable>
  </section>
</template>

<script setup>
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue'
import { ChevronRight } from '@lucide/vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import studioImage from '../../assets/tools/studio.webp'

// LIVE: two outlined tool launchers beside the difficulty tabs, then the chart table.
// Studio: dark viewfinder launch gate reusing --gs-stage-* tokens + a 3-step exploration map below.
const props = defineProps({
  kind: { type: String, default: 'live' },
  busy: Boolean,
  songs: { type: Array, default: () => [] },
  preferredIdol: { type: Object, default: null },
  preferredName: { type: String, default: '' },
  idols: { type: Array, default: () => [] },
  idolName: { type: Function, default: () => '' },
})
const emit = defineEmits(['charts', 'stage', 'photo', 'chart-song', 'stage-song'])
const TOOLS = [
  { id: 'charts', heading: '谱面预览',
    summary: '像在游戏里一样看音符落下，或展开成整首的长轨图。', size: '3 MB', sizeNote: '之后每首不到 0.1 MB' },
  { id: 'stage', heading: '2D舞台',
    summary: '把偶像编进想看的曲目，看小人们按游戏里的编舞唱跳。', size: '12 MB', sizeNote: '含一首歌的音频，建议流量充足时打开' },
]
const STUDIO_STEPS = [
  { num: '01', title: '撮影 · 选地点与偶像', detail: '自由增减多人与站位' },
  { num: '02', title: '编排 · 服装、表情与动作', detail: '独立调整景别与角度' },
  { num: '03', title: 'デコ · 贴纸、相框与滤镜', detail: '一键导出 1280×720 PNG' },
]
const MANUAL_SAVE_KEY = 'sidem-studio-document-v1'
const AUTOSAVE_KEY = 'sidem-studio-autosave-v1'

const ArchiveLiveChartTable = defineAsyncComponent(() => import('./ArchiveLiveChartTable.vue'))

const starting = ref(false)
watch(() => props.busy, busy => {
  if (!busy) starting.value = false
})

function emitPhoto(payload = {}) {
  if (starting.value) return
  starting.value = true
  emit('photo', payload)
  nextTick(() => {
    if (!props.busy) starting.value = false
  })
}

function startWithIdol() {
  if (!props.preferredIdol) return emitPhoto({})
  emitPhoto({ idolCode: props.preferredIdol.id })
}

const idolByNumericId = computed(() => {
  const map = new Map()
  for (const idol of props.idols) {
    const numeric = Number(String(idol.id || '').slice(0, 3))
    if (Number.isInteger(numeric) && numeric > 0) map.set(numeric, idol)
  }
  return map
})

const localDraft = ref(null)
function formatSavedTime(timestamp) {
  if (!timestamp) return ''
  try {
    const date = new Date(timestamp)
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  } catch { return '' }
}

function parseDraftRecord(source, raw) {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    const doc = source === 'autosave' ? parsed?.document : parsed
    if (!doc || !Array.isArray(doc.actors) || !Array.isArray(doc.stickers)) return null
    const uniqueIds = [...new Set(doc.actors.map(row => Number(row.idolId)).filter(id => Number.isInteger(id) && id > 0))]
    const idols = uniqueIds.map(id => idolByNumericId.value.get(id)).filter(Boolean)
    const time = source === 'autosave' && typeof parsed?.savedAt === 'number' ? formatSavedTime(parsed.savedAt) : ''
    const parts = [`${doc.actors.length} 位人物`, `${doc.stickers.length} 张贴纸`]
    if (doc.frameId) parts.push('含相框')
    return {
      source,
      idols,
      timeLabel: time ? `更新于 ${time}` : '',
      summary: parts.join(' · '),
    }
  } catch {
    return null
  }
}

function readLocalDraft() {
  try {
    localDraft.value =
      parseDraftRecord('autosave', localStorage.getItem(AUTOSAVE_KEY)) ||
      parseDraftRecord('saved', localStorage.getItem(MANUAL_SAVE_KEY))
  } catch {
    localDraft.value = null
  }
}

function clearAutosaveDraft() {
  try { localStorage.removeItem(AUTOSAVE_KEY) } catch { /* private window */ }
  readLocalDraft()
}

onMounted(() => {
  readLocalDraft()
})
</script>

<style scoped>
.landing { height: 100%; box-sizing: border-box; overflow: auto; padding: var(--gs-space-6) var(--gs-gutter) var(--gs-space-7); background: var(--gs-paper); color: var(--gs-ink); font-family: var(--gs-font-body); }
.landing button { font: inherit; }
.landing :focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

/* LIVE: outlined tool launchers on paper beside the difficulty tabs. */
.landing.landing-live { padding-top: 0; }
.tool-pair { display: flex; align-items: center; gap: var(--gs-space-2); }
.tool { display: inline-flex; align-items: center; gap: var(--gs-space-2); min-height: var(--gs-control-normal); padding: 0 var(--gs-space-3); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); box-shadow: var(--gs-shadow-1); color: var(--gs-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); cursor: pointer; transition: background-color var(--gs-motion-feedback) var(--gs-ease-out), border-color var(--gs-motion-feedback) var(--gs-ease-out); }
.tool-copy { display: inline-flex; align-items: baseline; gap: var(--gs-space-2); min-width: 0; }
.tool-copy strong { font-weight: var(--gs-weight-semibold); white-space: nowrap; }
.tool-copy small { color: var(--gs-ink-3); font-size: var(--gs-text-caption); font-weight: var(--gs-weight-regular); white-space: nowrap; }
.tool > svg { flex: none; color: var(--gs-ink-3); }
@media (hover: hover) { .tool:hover { background: var(--gs-hover); border-color: var(--gs-rule); } }

/* Studio launch gate: dark viewfinder reusing --gs-stage-* tokens + flat 3-step exploration map below. */
.studio-gate { display: grid; gap: var(--gs-space-6); width: 100%; max-width: var(--gs-content-width); margin: 0 auto; }
.studio-viewfinder { position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; min-height: 360px; padding: var(--gs-space-6); border-radius: var(--gs-radius-panel); background: var(--gs-stage-bg); color: var(--gs-stage-ink); }
.vf-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .34; filter: blur(2px) saturate(.9) brightness(.78); transform: scale(1.03); }
.vf-scrim { position: absolute; inset: 0; background: var(--gs-stage-scrim); }
.vf-bracket { position: absolute; z-index: 2; width: 18px; height: 18px; border: 0 solid var(--gs-stage-bracket); pointer-events: none; }
.vf-bracket.is-tl { top: var(--gs-space-4); left: var(--gs-space-4); border-top-width: 2px; border-left-width: 2px; }
.vf-bracket.is-tr { top: var(--gs-space-4); right: var(--gs-space-4); border-top-width: 2px; border-right-width: 2px; }
.vf-bracket.is-bl { bottom: var(--gs-space-4); left: var(--gs-space-4); border-bottom-width: 2px; border-left-width: 2px; }
.vf-bracket.is-br { bottom: var(--gs-space-4); right: var(--gs-space-4); border-bottom-width: 2px; border-right-width: 2px; }

.vf-top, .vf-center, .vf-bottom-spacer { position: relative; z-index: 3; }
.vf-top { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-3); color: var(--gs-stage-ink-2); font-family: var(--gs-font-stage); font-size: var(--gs-text-caption); letter-spacing: .06em; }
.vf-status { display: inline-flex; align-items: center; gap: var(--gs-space-2); }
.vf-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--gs-mint); }

.vf-center { display: grid; justify-items: center; gap: var(--gs-space-3); max-width: 460px; margin: 0 auto; text-align: center; }
.vf-center h2 { margin: 0; color: var(--gs-stage-action-bg); font-size: var(--gs-text-title); font-weight: var(--gs-weight-bold); letter-spacing: var(--gs-track-label); line-height: 1.25; }
.vf-lede { margin: 0; color: var(--gs-stage-ink); font-size: var(--gs-text-body); line-height: 1.55; }
.vf-size { margin: 0; color: var(--gs-stage-ink-2); font-size: var(--gs-text-meta); }
.vf-size b { color: var(--gs-stage-ink); font-weight: var(--gs-weight-semibold); }

.vf-actions { display: grid; justify-items: center; gap: var(--gs-space-3); margin-top: var(--gs-space-2); }
.vf-main-btn { display: inline-flex; align-items: center; justify-content: center; gap: var(--gs-space-2); min-height: var(--gs-control-touch); padding: 0 var(--gs-space-5); border: 0; border-radius: var(--gs-radius-control); background: var(--gs-stage-action-bg); color: var(--gs-stage-action-ink); font-size: var(--gs-text-body); font-weight: var(--gs-weight-bold); cursor: pointer; transition: background-color var(--gs-motion-feedback) var(--gs-ease-out), opacity var(--gs-motion-feedback) var(--gs-ease-out); }
.vf-main-btn.is-with-avatar { padding-left: var(--gs-space-3); }
.vf-main-btn:disabled { opacity: .6; cursor: default; }
@media (hover: hover) { .vf-main-btn:not(:disabled):hover { background: var(--gs-stage-action-hover); } }

.studio-avatar-stack { display: inline-flex; align-items: center; flex: none; }
.studio-avatar-stack > :deep(*) + :deep(*) { margin-left: -6px; }

.vf-draft-meta { margin: 0; color: var(--gs-stage-ink-2); font-size: var(--gs-text-meta); }
.vf-sub-links { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: var(--gs-space-2) var(--gs-space-3); color: var(--gs-stage-ink-2); font-size: var(--gs-text-meta); }
.vf-sub-link { display: inline-flex; align-items: center; gap: var(--gs-space-1); padding: var(--gs-space-1) var(--gs-space-2); border: 0; border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-stage-ink); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); text-decoration: underline; text-decoration-color: var(--gs-stage-bracket); text-underline-offset: 4px; cursor: pointer; transition: color var(--gs-motion-feedback) var(--gs-ease-out), text-decoration-color var(--gs-motion-feedback) var(--gs-ease-out); }
.vf-sub-link:disabled { opacity: .6; cursor: default; }
.vf-sub-link.is-clear { color: var(--gs-stage-ink-2); text-decoration-color: transparent; }
@media (hover: hover) {
  .vf-sub-link:not(:disabled):hover { color: var(--gs-stage-action-bg); text-decoration-color: var(--gs-stage-action-bg); }
  .vf-sub-link.is-clear:hover { color: var(--gs-stage-ink); text-decoration-color: var(--gs-stage-ink); }
}
.vf-bottom-spacer { height: var(--gs-space-2); }

.studio-steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--gs-space-5); margin: 0; padding: var(--gs-space-5) 0 0; border-top: 1px solid var(--gs-line); list-style: none; }
.studio-step { display: flex; align-items: flex-start; gap: var(--gs-space-3); min-width: 0; }
.studio-step-num { flex: none; display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: var(--gs-radius-control); background: var(--gs-paper-2); color: var(--gs-ink); font-family: var(--gs-font-stage); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-bold); letter-spacing: .04em; }
.studio-step-copy { display: grid; gap: var(--gs-space-1); min-width: 0; }
.studio-step-copy strong { color: var(--gs-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); line-height: 1.35; }
.studio-step-copy small { color: var(--gs-ink-3); font-size: var(--gs-text-meta); line-height: 1.45; }

@media (max-width: 760px) {
  .landing { padding: var(--gs-space-4) var(--gs-space-4) var(--gs-space-7); }
  .landing.landing-live { padding-top: var(--gs-space-4); }
  .tool-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gs-space-3); margin-bottom: var(--gs-space-3); }
  .tool { justify-content: space-between; min-height: var(--gs-control-toolbar); padding: 0 var(--gs-space-3); gap: var(--gs-space-2); text-align: left; }
  .tool-copy { display: flex; flex: 1; align-items: baseline; justify-content: space-between; gap: var(--gs-space-2); }
  .tool-size-prefix { display: none; }

  .studio-gate { gap: var(--gs-space-5); }
  .studio-viewfinder { min-height: 320px; padding: var(--gs-space-5); }
  .vf-center h2 { font-size: var(--gs-text-section); }
  .studio-steps { grid-template-columns: 1fr; gap: var(--gs-space-4); padding-top: var(--gs-space-4); }
}
</style>
