<template>
  <main
    v-if="activeIdol && activeCue"
    class="immersive-home"
    :class="{ 'is-focus-mode': focusMode, 'has-settings': settingsOpen }"
    :data-home-mode="homeMode"
    :data-home-stage-ready="stageReady ? '1' : '0'"
    :data-home-cue="activeCue.cue"
    :data-home-voice="activeCue.voice"
    :data-home-costume="activeCostume?.modelId || ''"
    :data-home-background="selectedBackground"
    :data-dialogue-order="preferences.dialogueOrder"
    :data-stage-tap-loading="stageTapPending ? '1' : '0'"
    :data-last-started-voice="lastStartedVoice"
    :style="homeStyle"
  >
    <ArchiveCardHomeStage v-if="homeMode === 'card'" :card="selectedCard" :loading="cardLoading" :error="cardError" @retry="loadCards(true)" />
    <SpineStage
      v-else
      portrait-framing
      ref="spineStageRef"
      :step="renderStep"
      :now-milliseconds="homeCueRuntime.nowMilliseconds"
      :fallback-bg="selectedBackground"
      :manage-background="true"
      :debug-controls="false"
      @ready="handleStageReady"
      @scene-ready="handleSceneReady"
      @error="handleStageError"
    />
    <button
      class="stage-tap-target"
      type="button"
      aria-label="切换并播放下一句首页台词"
      title="下一句台词"
      :disabled="stageTapPending"
      @click="handleStageTap"
    ></button>
    <div class="scene-shade" aria-hidden="true"></div>
    <!-- The idol's name is the way into the archive: it opens the archive scoped to this idol.
         Returning sits above it as a back link, only when a page sent the reader here. Producer
         settings live in the scene settings sheet, not on the stage. -->
    <header class="home-masthead">
      <button v-if="canReturnToArchive && !focusMode" type="button" class="home-return" @click="emit('return-to-archive')">
        <ArrowLeft :size="15" aria-hidden="true" />返回资料馆
      </button>
      <button type="button" class="idol-heading" :aria-label="`查看${activeIdolName}的资料`" @click="emit('open-archive')">
        <span>{{ activeIdol.unitName || '315 STARS' }}</span>
        <h2>{{ activeIdolName }}</h2>
        <small>{{ activeIdol.kana }}</small>
        <em v-if="!focusMode" class="idol-heading-cta">查看资料<ChevronRight :size="14" aria-hidden="true" /></em>
      </button>
      <!-- Office system voices live in the other-voices archive (with their ADV preview), not in any idol's home pool. -->
      <button v-if="!focusMode" type="button" class="home-return home-office" title="资料馆 · 其他语音" @click="stopVoice(); emit('open-other-voices')">
        <Building2 :size="15" aria-hidden="true" />事务所语音
      </button>
    </header>

    <ArchiveHomeConsole
      :idols="idols" :active-idol="activeIdol" :selected-id="selectedId" :home-mode="homeMode"
      :active-costume="activeCostume" :costume-category="costumeCategory" :filtered-costumes="filteredCostumes"
      :costume-images="costumeImages"
      :cards="idolCards" :card-key="preferences.cardKey" :active-card="selectedCard" :settings-open="settingsOpen"
      :idol-label="displayName" :costume-label="costume => archiveText('costume', costume.name)"
      @update:selected-id="selectedId = $event" @update:selected-costume="selectCostume" @update:home-mode="emit('update:homeMode', $event)"
      @update:card-key="preferences.cardKey = $event" @update:costume-category="costumeCategory = $event" @settings="openSettings"
    />

    <button v-if="focusMode" class="exit-focus" type="button" @click="focusMode = false">退出专注</button>

    <section class="home-dialogue" aria-label="首页台词" aria-live="polite">
      <!-- Three rows, as a game dialogue box: who and from which card / the line / the player bar. -->
      <header class="dialogue-head">
        <!-- A touch voice is always the home idol speaking; the cue's own speaker field is the source-language name. -->
        <div class="dialogue-name">{{ activeIdolName }}</div>
        <!-- The line's card: opens its detail page at this touch voice. -->
        <button v-if="activeCue.cardId" type="button" class="dialogue-card" :title="`查看卡面：${cueCardLabel}`" :aria-label="`查看卡面：${cueCardLabel}`" @click="openCueCard">
          <span>{{ cueCardLabel }}</span><ChevronRight :size="14" aria-hidden="true" />
        </button>
        <span v-else class="dialogue-card">{{ cueCardLabel }}</span>
        <!-- C-level status, not a button: the translation was asked for and this line has none. -->
        <span v-if="dialogueLocale === 'zh-CN' && cueLine.lang === 'ja' && !cueLine.pending" class="dialogue-status">仅原文</span>
        <GsSegmented class="home-language-switch" v-model="dialogueLocale" :options="DIALOGUE_LOCALES" aria-label="台词语言" />
      </header>
      <div class="dialogue-text"><Transition name="dialogue-fade" mode="out-in"><p :key="cueLine.text" class="dialogue-line gs-flow" :lang="cueLine.lang" :class="{ 'is-pending': cueLine.pending }"><span class="dialogue-authored">{{ cueLine.text }}</span><span class="dialogue-reflowed">{{ reflowArchiveText(cueLine.text) }}</span></p></Transition></div>
      <div class="dialogue-actions">
        <button type="button" aria-label="上一句台词" title="上一句台词" :disabled="activeIdol.cues.length < 2" @click="stepCue(-1)">
          <ChevronLeft :size="20" />
        </button>
        <button type="button" class="dialogue-play" :class="{ 'is-loading': dialogueVoicePending }" :aria-busy="dialogueVoicePending ? 'true' : undefined" :aria-label="playing ? '停止语音' : '播放语音'" :title="playing ? '停止语音' : '播放语音'" @click="toggleVoice">
          <Square v-if="playing" :size="14" fill="currentColor" />
          <Play v-else :size="16" fill="currentColor" />
        </button>
        <button type="button" aria-label="下一句台词" title="下一句台词" :disabled="activeIdol.cues.length < 2" @click="stepCue(1)">
          <ChevronRight :size="20" />
        </button>
        <!-- The counter opens the line directory: every touch line of this idol, by card. -->
        <button type="button" class="cue-index-trigger" aria-haspopup="dialog" :aria-expanded="cueIndexOpen" title="台词目录" :aria-label="`台词目录，当前第 ${cueIndex + 1} 句，共 ${activeIdol.cues.length} 句`" @click="openCueIndex">
          <span>{{ cueIndex + 1 }}<small> / {{ activeIdol.cues.length }}</small></span><List :size="17" aria-hidden="true" />
        </button>
      </div>
      <GsLoadingIndicator v-if="dialogueVoicePending" class="dialogue-pending" variant="text" message="正在载入语音…" />
      <button v-if="voiceError" type="button" class="voice-error" @click="replayCompatibilityVoice">语音资源暂时不可用 · 兼容播放</button>
    </section>

    <!-- A side drawer (bottom sheet on phones) over the stage's side, so the idol stays in view while
         lines are auditioned; it stays open on a pick. A backdrop click closes it. -->
    <dialog v-if="cueIndexMounted" ref="cueIndexRef" class="scene-settings cue-index gs-dialog-motion" aria-labelledby="cue-index-title" @cancel.prevent="closeCueIndex" @close="closeCueIndex" @click="$event.target === cueIndexRef && closeCueIndex()">
      <header>
        <div>
          <h3 id="cue-index-title">台词目录</h3>
          <p>{{ activeIdolName }} · {{ cueSummary }} · 点选即播放</p>
        </div>
        <button type="button" aria-label="关闭台词目录" title="关闭" @click="closeCueIndex">
          <X :size="21" />
        </button>
      </header>
      <div class="cue-index-filters">
        <label class="cue-index-search">
          <Search :size="15" aria-hidden="true" />
          <input v-model="cueQuery" type="search" placeholder="按台词或卡名查找" aria-label="查找台词" />
        </label>
        <div v-if="cueSourceCounts.idol && cueSourceCounts.card" class="background-variants" role="group" aria-label="按语音来源筛选">
          <button type="button" :aria-pressed="!cueSource" @click="cueSource = ''">全部</button>
          <button type="button" :aria-pressed="cueSource === 'idol'" @click="cueSource = 'idol'">通用 {{ cueSourceCounts.idol }}</button>
          <button type="button" :aria-pressed="cueSource === 'card'" @click="cueSource = 'card'">卡面 {{ cueSourceCounts.card }}</button>
        </div>
        <div v-if="cueRarities.length > 1 && cueSource !== 'idol'" class="background-variants" role="group" aria-label="按稀有度筛选">
          <button type="button" :aria-pressed="!cueRarity" @click="cueRarity = ''">全部</button>
          <button v-for="rarity in cueRarities" :key="rarity" type="button" :aria-pressed="cueRarity === rarity" @click="cueRarity = rarity">{{ rarity }}</button>
        </div>
      </div>
      <div ref="cueIndexBody" class="settings-body cue-index-body">
        <section v-for="group in cueGroups" :key="group.key" class="cue-index-card">
          <h4><span>{{ group.rarity || '通用' }}</span>{{ group.title }}</h4>
          <ol>
            <li v-for="row in group.rows" :key="row.cue.cue">
              <button type="button" :data-cue-index="row.index" :aria-current="row.cue.cue === activeCue.cue ? 'true' : undefined" @click="chooseCue(row.cue)">
                <span class="cue-index-number">{{ row.index + 1 }}</span>
                <span class="cue-index-line gs-flow" :lang="row.line.lang" :class="{ 'is-pending': row.line.pending }">{{ row.line.text }}<small v-if="row.condition" class="cue-index-condition">{{ row.condition }}</small></span>
                <span v-if="row.cue.cue === activeCue.cue" class="cue-index-now" :class="{ 'is-playing': playing }" aria-hidden="true"><i></i><i></i><i></i></span>
              </button>
            </li>
          </ol>
        </section>
        <p v-if="!cueGroups.length" class="cue-index-empty" role="status">没有符合条件的台词。</p>
      </div>
    </dialog>

    <dialog v-if="settingsMounted" ref="sceneSettingsRef" class="scene-settings gs-dialog-motion" aria-labelledby="scene-settings-title" @cancel.prevent="closeSettings" @close="closeSettings" @click="$event.target === sceneSettingsRef && closeSettings()">
      <header>
        <div>
          <h3 id="scene-settings-title">场景设置</h3>
          <p>首页显示与播放偏好</p>
        </div>
        <button type="button" aria-label="关闭场景设置" title="关闭" @click="closeSettings">
          <X :size="21" />
        </button>
      </header>

      <div class="settings-body">
        <!-- Who is on stage, what they wear, the card and 立绘/卡面 all live in the 人物与衣装 console above; this sheet keeps
             only how the home behaves. -->
        <!-- First in the sheet: the stage has no producer button of its own. -->
        <button type="button" class="home-producer-settings" @click="emit('settings')"><span>制作人设置</span><small>{{ producerName ? `${producerName} P · 称呼与担当` : '设置称呼与担当' }}</small><ChevronRight :size="16" aria-hidden="true" /></button>
        <fieldset v-if="homeMode === 'spine'" class="settings-backgrounds">
          <legend>首页场景</legend>
          <!-- One row says what the stage shows now; the list opens only to change it. -->
          <div class="background-current">
            <span><strong>{{ preferences.background === 'cue' ? '跟随台词' : fixedBackgroundName }}</strong><small>{{ preferences.background === 'cue' ? '多为事务所' : '固定场景' }}</small></span>
            <button v-if="preferences.background !== 'cue'" type="button" @click="preferences.background = 'cue'">跟随台词</button>
            <button type="button" :aria-expanded="backgroundPickerOpen" @click="toggleBackgroundPicker">{{ backgroundPickerOpen ? '收起' : '更换' }}</button>
          </div>
          <GsLoadingIndicator v-if="backgroundLoading" variant="text" message="正在读取场景…" />
          <p v-if="backgroundError" role="status">{{ backgroundError }} <button type="button" @click="loadBackgroundCatalogue(true)">重试</button></p>
          <p v-if="backgroundUnavailable" role="status">已选场景不可用，暂时跟随台词。</p>
          <template v-if="backgroundPickerOpen"><input v-model="backgroundQuery" class="background-search" type="search" placeholder="搜索场景" aria-label="搜索场景" />
          <div v-if="backgroundVariants.length" class="background-variants" role="group" aria-label="按时段与天气筛选">
            <button type="button" :aria-pressed="!backgroundVariant" @click="backgroundVariant = ''">全部</button>
            <button v-for="entry in backgroundVariants" :key="entry.id" type="button" :aria-pressed="backgroundVariant === entry.id" @click="backgroundVariant = entry.id">{{ entry.label }} <small>{{ entry.count }}</small></button>
          </div>
          <div class="background-grid">
            <button v-for="background in visibleBackgrounds" :key="background.id" type="button" :aria-pressed="preferences.background === background.id" @click="preferences.background = background.id">
              <img v-if="background.url || background.thumbnail" :src="photoBackgroundThumbnailUrl(background.url) || background.thumbnail" alt="" loading="lazy" decoding="async" @error="backgroundThumbnailFailed($event, background)" />
              <strong>{{ archiveNamedBackground(background.label) }}</strong>
            </button>
          </div>
          <button v-if="filteredBackgrounds.length > backgroundLimit" type="button" class="background-more" @click="backgroundLimit += 12">显示更多<small>还有 {{ filteredBackgrounds.length - backgroundLimit }} 个</small></button></template>
        </fieldset>

        <fieldset class="settings-segment">
          <legend>台词切换</legend>
          <div class="settings-segment-options">
            <button type="button" :class="{ active: preferences.dialogueOrder === 'sequential' }" :aria-pressed="preferences.dialogueOrder === 'sequential'" @click="preferences.dialogueOrder = 'sequential'">顺序</button>
            <button type="button" :class="{ active: preferences.dialogueOrder === 'random' }" :aria-pressed="preferences.dialogueOrder === 'random'" @click="preferences.dialogueOrder = 'random'">随机</button>
          </div>
        </fieldset>

        <label class="settings-toggle">
          <span>自动播放语音</span>
          <GsSwitch v-model="preferences.autoVoice" aria-label="自动播放语音" />
        </label>

        <label class="settings-toggle settings-toggle-help">
          <span>专注模式<small>隐藏导航与控件，保留姓名、台词及退出按钮</small></span>
          <GsSwitch v-model="focusMode" aria-label="专注模式" />
        </label>

        <label class="settings-range">
          <span>界面透明度</span>
          <div>
            <input v-model.number="preferences.interfaceOpacity" type="range" min="68" max="100" step="1" />
            <output>{{ preferences.interfaceOpacity }}%</output>
          </div>
        </label>
      </div>

      <footer>
        <button class="settings-reset" :class="{ 'is-confirming': resetConfirming }" type="button" @click="handleResetClick">
          <RotateCcw :size="15" />
          {{ resetConfirming ? '再次点击确认重置' : '恢复默认' }}
        </button>
        <button class="settings-done" type="button" @click="closeSettings">
          <Check :size="16" />
          完成
        </button>
      </footer>
    </dialog>
  </main>
</template>

<script setup>
import GsLoadingIndicator from '../GsLoadingIndicator.vue'
import ArchiveHomeConsole from './ArchiveHomeConsole.vue'
import GsSegmented from '../gs/GsSegmented.vue'
import GsSwitch from '../gs/GsSwitch.vue'
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  List,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
  Shirt,
  Volume2,
  X,
} from '@lucide/vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import ArchiveCardHomeStage from './ArchiveCardHomeStage.vue'
import { resolveHomeCard } from '../../data/archiveHomePreferences.js'
import { homeVoiceConditionKind, homeVoiceConditionLabel } from '../../data/homeVoiceDecider.js'
import { loadTerminalManifest, resolveHomeBackground } from '../../data/terminal/terminalMedia.js'
import { archiveLineText, archiveNamedBackground, archiveNamedBackgroundSearch, loadArchiveNames } from './useArchiveNamedText.js'
import { useVoicePlayer } from '../../core/useVoicePlayer.js'
import { useStoryRuntimeCues } from '../../core/story-runtime/useStoryRuntimeCues.js'
import { StoryAudioSession } from '../../core/story-runtime/StoryAudioSession.js'
import { producerName, uiLocale } from '../../utils/LanguageStore.js'
import { PlayerPreferencesRepository } from '../../core/story-runtime/PlayerPreferencesRepository.js'
import {archiveText} from './useArchiveCostumeText.js'
import {costumeFilterView} from '../../presentation/CostumeCategories.js'
import {archiveText as cardText} from './useArchiveCardTitle.js'
import { useSheetDrag } from '../../composables/useSheetDrag.js'
import { reflowArchiveText } from '../../presentation/ArchiveText.js'
import { photoBackgroundThumbnailUrl, photoVariantKeys, rankPhotoVariants } from '../../presentation/photoSpotScenes.js'
import { archiveText as photoText } from './useArchivePhotoText.js'
import {
  loadArchiveHomePreferences,
  resetArchiveHomePreferences,
  saveArchiveHomePreferences,
} from '../../data/archiveHomePreferences.js'

const SpineStage = defineAsyncComponent(() => import('../SpineStage.vue'))

const props = defineProps({
  idols: { type: Array, default: () => [] },
  homeMode: { type: String, default: 'spine' },
  canReturnToArchive: Boolean,
  stats: { type: Array, default: () => [] },
  selectedId: { type: String, default: '' },
  selectedCue: { type: String, default: '' },
  selectedCostume: { type: String, default: '' },
  noAudio: { type: Boolean, default: false },
  idolName: { type: Function, default: null },
  // modelId → the collection's costume image (null until the catalogue loads).
  costumeImages: { type: Map, default: null },
})
const emit = defineEmits(['settings', 'open-archive', 'return-to-archive', 'open-story', 'open-cards', 'open-idol', 'open-chat', 'open-card', 'open-other-voices', 'update:homeMode', 'focus-change', 'update:selectedId', 'update:selectedCue', 'update:selectedCostume'])

const selectedId = computed({
  get: () => props.selectedId || props.idols[0]?.id || '',
  set: value => emit('update:selectedId', value),
})
const playing = ref(false)
const voicePending = ref(false)
const voiceError = ref(false)
const lastStartedVoice = ref('')
const stageReady = ref(false)
const stageError = ref(false)
const dialogueVoicePending = computed(() => stageTapPending.value || voicePending.value)
const focusMode = ref(false)
watch(focusMode, value => { emit('focus-change', value); if (value) { costumePickerOpen.value = false; closeSettings(); closeCueIndex() } })
const spineStageRef = ref(null)
const currentStepIndex = ref(0)
const performanceRevision = ref(0)
let homeDisposed = false
const settingsOpen = ref(false)
const sceneSettingsRef = ref(null)
let settingsReturnFocus = null
// A <dialog> animates out only while it is still in the DOM: it stays mounted for EXIT_MS (longer than --gs-motion-exit)
// after close(), the same pattern as ArchiveTerminalDialog. The open flags below keep meaning "open"; the mounted flags only gate v-if.
const EXIT_MS = 160
const settingsMounted = ref(false), cueIndexMounted = ref(false)
let settingsReleaseTimer = 0, cueIndexReleaseTimer = 0
const resetConfirming = ref(false)
let resetConfirmTimer = 0
function clearResetConfirm() {
  clearTimeout(resetConfirmTimer)
  resetConfirmTimer = 0
  resetConfirming.value = false
}
function restoreSettingsFocus() {
  if (settingsReturnFocus?.isConnected) settingsReturnFocus.focus({ preventScroll: true })
  settingsReturnFocus = null
}
function closeSettings() {
  clearResetConfirm()
  sceneSettingsRef.value?.close()
  settingsOpen.value = false
  restoreSettingsFocus()
  clearTimeout(settingsReleaseTimer)
  settingsReleaseTimer = setTimeout(() => { if (!settingsOpen.value) settingsMounted.value = false }, EXIT_MS)
}
// Line directory: grouped in source order (rarity, then card), filtered by rarity and by the shown
// or source text / card title. Choosing a line jumps there and plays it.
const cueIndexOpen = ref(false), cueIndexRef = ref(null), cueIndexBody = ref(null)
const cueQuery = ref(''), cueRarity = ref(''), cueSource = ref('')
let cueIndexReturnFocus = null
// On phones the line directory is a bottom sheet: pulling it down closes it through closeCueIndex.
useSheetDrag(cueIndexRef, { handle: 'header', onClose: () => closeCueIndex() })
function closeCueIndex() {
  cueIndexRef.value?.close()
  cueIndexOpen.value = false
  if (cueIndexReturnFocus?.isConnected) cueIndexReturnFocus.focus({ preventScroll: true })
  cueIndexReturnFocus = null
  clearTimeout(cueIndexReleaseTimer)
  cueIndexReleaseTimer = setTimeout(() => { if (!cueIndexOpen.value) cueIndexMounted.value = false }, EXIT_MS)
}
const costumePickerOpen = ref(false)
const stageTapPending = ref(false)
const stageTapCommitPending = ref(false)
const queuedStageCue = ref(null)
const queuedStageVoice = ref(null)
let stageVoiceQueueToken = 0
let queuedVoiceAbort = null
let stageTapAbort = null
let homePlaybackRevision = 0
let autoVoiceTimer = null
const preferences = reactive(loadArchiveHomePreferences())

const activeIdol = computed(() => props.idols.find(idol => idol.id === selectedId.value) || props.idols[0] || null)
const activeCue = computed(() => activeIdol.value?.cues?.find(cue => cue.cue === props.selectedCue) || activeIdol.value?.cues?.[0] || null)
const displayName = idol => props.idolName?.(idol.id, idol.name) || idol.name
const activeIdolName = computed(() => activeIdol.value ? displayName(activeIdol.value) : '')
// A card cue is that card's touch voice, the same translated line as on the card page; an idol cue
// is the idol's general home voice.
// B-level language: this box shows the line in the original or the translation without touching the archive's A-level language.
const dialogueLocale = ref(uiLocale.value)
const DIALOGUE_LOCALES = [{ value: 'ja-JP', label: '原文', lang: 'ja' }, { value: 'zh-CN', label: '译文', lang: 'zh-CN' }]
const cueText = cue => archiveLineText('card-lines', [[cue?.source === 'idol' ? 'home-voice' : 'card-touch', 'text']], cue?.text, dialogueLocale.value)
const cueLine = computed(() => cueText(activeCue.value))
const cueRows = computed(() => (activeIdol.value?.cues || []).map((cue, index) => ({
  cue, index,
  line: cueText(cue),
  title: cue.source === 'idol' ? '' : cardText('card', cue.cardTitle, 'title'),
  condition: homeVoiceConditionLabel(cue.condition),
})))
const cueCardLabel = computed(() => activeCue.value?.source === 'idol'
  ? ['通用语音', homeVoiceConditionLabel(activeCue.value.condition)].filter(Boolean).join(' · ')
  : [activeCue.value?.rarity, cardText('card', activeCue.value?.cardTitle, 'title')].filter(Boolean).join(' · '))
const cueSourceCounts = computed(() => (activeIdol.value?.cues || []).reduce((counts, cue) => {
  counts[cue.source === 'idol' ? 'idol' : 'card']++
  return counts
}, { idol: 0, card: 0 }))
// The general pool and the card voices are counted apart; together they are one directory.
const cueSummary = computed(() => [cueSourceCounts.value.idol && `${cueSourceCounts.value.idol} 句通用`,
  cueSourceCounts.value.card && `${cueSourceCounts.value.card} 句卡面`].filter(Boolean).join(' · ') || '暂无语音')
const cueRarities = computed(() => [...new Set(cueRows.value.map(row => row.cue.rarity).filter(Boolean))])
const GENERAL_GROUP_TITLES = { always: '全天', time: '时段', season: '季节' }
const compactText = text => String(text || '').replace(/\s+/g, '').toLocaleLowerCase()
const cueGroups = computed(() => {
  const query = compactText(cueQuery.value)
  const groups = []
  for (const row of cueRows.value) {
    const source = row.cue.source === 'idol' ? 'idol' : 'card'
    if (cueSource.value && source !== cueSource.value) continue
    if (cueRarity.value && source === 'card' && row.cue.rarity !== cueRarity.value) continue
    if (cueRarity.value && source === 'idol' && cueSource.value !== 'idol') continue
    if (query && ![row.line.text, row.cue.text, row.title, row.cue.cardTitle, row.condition].some(text => compactText(text).includes(query))) continue
    // General voices group by authored condition; card voices by card, in source order.
    const key = source === 'idol' ? `idol:${homeVoiceConditionKind(row.cue.condition)}` : `card:${row.cue.cardId}`
    let group = groups.find(entry => entry.key === key)
    if (!group) groups.push(group = { key, rarity: row.cue.rarity, rows: [],
      title: source === 'idol' ? GENERAL_GROUP_TITLES[homeVoiceConditionKind(row.cue.condition)] : row.title })
    group.rows.push(row)
  }
  const order = key => key.startsWith('idol:') ? Object.keys(GENERAL_GROUP_TITLES).indexOf(key.slice(5)) : 99
  return groups.sort((left, right) => order(left.key) - order(right.key))
})
const costumeCategory = ref('')
const filteredCostumes = computed(() => costumeFilterView(activeIdol.value?.costumes || [], costumeCategory.value, activeCostume.value?.modelId))
const activeCostume = computed(() => activeIdol.value?.costumes?.find(costume => costume.modelId === props.selectedCostume) ||
  activeIdol.value?.costumes?.find(costume => costume.modelId === activeCue.value?.modelId) ||
  activeIdol.value?.costumes?.[0] || null)
const backgroundEntries = ref([])
// The picker shows the game's own background thumbnail; the archive's derivative is the fallback.
function backgroundThumbnailFailed(event, background) {
  if (background.thumbnail && !event.target.src.endsWith(background.thumbnail)) event.target.src = background.thumbnail
}
const backgroundReady = ref(false), backgroundLoading = ref(false), backgroundError = ref('')
const backgroundQuery = ref(''), backgroundLimit = ref(12)
// Time-of-day chips: the photo catalogue's variant rule over each background's photo-studio scenes.
const backgroundVariantIndex = ref({}), backgroundVariant = ref('')
const backgroundKeys = entry => photoVariantKeys(backgroundVariantIndex.value[entry.id])
const backgroundVariants = computed(() => rankPhotoVariants(backgroundEntries.value.map(backgroundKeys), id => photoText('photo-scenes', id)))
const filteredBackgrounds = computed(() => backgroundEntries.value.filter(entry => (!backgroundVariant.value || backgroundKeys(entry).includes(backgroundVariant.value)) &&
  archiveNamedBackgroundSearch(entry.label).toLocaleLowerCase().includes(backgroundQuery.value.trim().toLocaleLowerCase())))
const visibleBackgrounds = computed(() => filteredBackgrounds.value.slice(0, backgroundLimit.value))
watch([backgroundQuery, backgroundVariant], () => { backgroundLimit.value = 12 })
// Most lines play in the office, so following the line is the default and needs no choice; a fixed scene is an extra the
// list opens for. Going back to the line's scene closes the list.
const backgroundPickerOpen = ref(false)
watch(() => preferences.background, value => { if (value === 'cue') backgroundPickerOpen.value = false })
function toggleBackgroundPicker() {
  backgroundPickerOpen.value = !backgroundPickerOpen.value
  if (backgroundPickerOpen.value) loadBackgroundCatalogue()
}
const fixedBackgroundName = computed(() => {
  const entry = backgroundEntries.value.find(item => item.id === preferences.background)
  return entry ? archiveNamedBackground(entry.label) : '已选场景'
})
const backgroundUnavailable = computed(() => backgroundReady.value && preferences.background !== 'cue' && !backgroundEntries.value.some(entry => entry.id === preferences.background))
const selectedBackground = computed(() => resolveHomeBackground(preferences.background, backgroundEntries.value,
  activeCue.value?.background || activeIdol.value?.representativeBg || '', backgroundReady.value))
async function loadBackgroundCatalogue(retry = false) {
  if (backgroundLoading.value || (backgroundReady.value && !retry)) return
  backgroundLoading.value = true; backgroundError.value = ''
  void loadArchiveNames('photos').catch(error => console.warn('Background names unavailable', error))
  try {
    const [catalogue, variants] = await Promise.all([loadTerminalManifest('backgrounds', { retry }),
      fetch('/data/masterdata/background_variants.json').then(response => response.ok ? response.json() : null).catch(() => null)])
    if (homeDisposed) return
    // Without the index the picker still works, just without chips.
    backgroundVariantIndex.value = variants?.kind === 'background-variants' ? variants.variants || {} : {}
    backgroundEntries.value = catalogue.entries; backgroundReady.value = true
  } catch {
    if (!homeDisposed) backgroundError.value = '场景目录暂时不可用。现有首页仍可继续使用。'
  } finally { if (!homeDisposed) backgroundLoading.value = false }
}
const renderStep = computed(() => {
  performanceRevision.value // Replay reprojects the source entry pose without remounting the stage.
  const step = activeCue.value?.previewStep
  if (!step?.state) return step || {}
  return {
    ...step,
    state: {
      ...step.state,
      bg: selectedBackground.value,
      spines: (step.state.spines || []).map(spine => {
        if (spine.id !== activeIdol.value?.id) return spine
        return {
          ...spine,
          ...(activeCostume.value?.modelId ? { model: activeCostume.value.modelId } : {}),
        }
      }),
    },
  }
})
const cards = ref([]), cardLoading = ref(false), cardError = ref('')
const idolCards = computed(() => cards.value.filter(card => card.idolCode === activeIdol.value?.id))
const selectedCard = computed(() => resolveHomeCard(cards.value, activeIdol.value?.id, preferences.cardKey))
async function loadCards(retry = false) {
  if (cardLoading.value || (cards.value.length && !retry)) return
  cardLoading.value = true; cardError.value = ''
  try { const data = await loadTerminalManifest('wallpapers', { retry }); if (!homeDisposed) cards.value = data.entries }
  catch { if (!homeDisposed) cardError.value = '卡面暂时无法载入，台词和语音仍可使用。' }
  finally { if (!homeDisposed) cardLoading.value = false }
}
const cueIndex = computed(() => Math.max(0, activeIdol.value?.cues?.findIndex(cue => cue.cue === activeCue.value?.cue) || 0))
const currentStep = computed(() => activeCue.value?.previewStep || {})
const compiledData = computed(() => ({ scenario_id: activeCue.value?.scenarioId || '', steps: [renderStep.value] }))
const homeAudioPreferences = new PlayerPreferencesRepository().load().volumes
const homeAudioSession = new StoryAudioSession({ disabled: props.noAudio, masterVolume: homeAudioPreferences.master, busVolumes: homeAudioPreferences })
const homeStyle = computed(() => ({
  '--idol-color': activeIdol.value?.color || 'var(--gs-mint)',
  '--interface-alpha': (preferences.interfaceOpacity / 100).toFixed(2),
}))
const voicePlayer = useVoicePlayer({
  spineStageRef,
  currentStep,
  currentStepIndex,
  compiledData,
  isPlaying: playing,
  audioSession: homeAudioSession,
  canAnimateStage: () => props.homeMode === 'spine',
})

async function handleStageReady() {
  // Child ready fires during mount, before Vue necessarily assigns its ref.
  await nextTick()
  if (homeDisposed || props.homeMode !== 'spine' || !spineStageRef.value?.manager) return
  stageReady.value = true
  stageError.value = false
  // Audio can start while the async renderer is still loading. Reattach the
  // current audio clock. Scene-ready repeats this after actor replacement.
  if (playing.value) voicePlayer.setTalking(true)
}

function handleStageError() {
  stageReady.value = false
  stageError.value = true
}

function handleSceneReady(step) {
  if (homeDisposed || props.homeMode !== 'spine' || step !== renderStep.value) return
  if (playing.value) voicePlayer.setTalking(true)
}

// defineAsyncComponent forwards the exposed ref after the child's mount/ready
// event. Cover both arrival orders rather than assuming one nextTick is enough.
watch(spineStageRef, stage => {
  if (stage?.manager) handleStageReady()
  else stageReady.value = false
}, { flush: 'post' })

const homeCueRuntime = useStoryRuntimeCues({
  compiledData, currentStepIndex, spineStageRef,
  getStageStep: () => renderStep.value,
  audioManager: {}, // Home source timelines contain only spine face/body/neck cues.
  isPaused: () => document.hidden,
  needsStage: () => props.homeMode === 'spine',
})
function syncHomeVisibility() {
  const action = document.hidden ? 'pause' : 'resume'
  homeCueRuntime[action]().catch(() => {})
  homeAudioSession[action]('visibility').catch(() => {})
}
watch(() => activeCostume.value?.modelId, () => stopVoice())

watch(() => activeIdol.value?.id, () => {
  costumeCategory.value = ''
  stageTapAbort?.abort()
  stageError.value = false
  stopVoice()
  if (activeCue.value?.cue !== props.selectedCue) emit('update:selectedCue', activeCue.value?.cue || '')
  if (activeCostume.value?.modelId !== props.selectedCostume) emit('update:selectedCostume', activeCostume.value?.modelId || '')
})

watch(activeCue, () => {
  homeCueRuntime.cancelCurrentStep('home-cue-change')
  // Runs before SpineStage reprojects the new line, whose entry may not change the
  // body (and so would not reset a neck the previous line still holds).
  spineStageRef.value?.manager?.beginSpinePerformance?.()
  voiceError.value = false
  if (stageTapCommitPending.value) return
  stopVoice()
  if (preferences.autoVoice && !stageTapPending.value) autoVoiceTimer = window.setTimeout(() => {
    autoVoiceTimer = null
    if (!homeDisposed && preferences.autoVoice) toggleVoice()
  }, 180)
})

watch([
  () => activeIdol.value?.id,
  () => activeCue.value?.cue,
  () => preferences.dialogueOrder,
], () => queueNextStageVoice(), { immediate: true })

watch(preferences, value => {
  saveArchiveHomePreferences(value)
}, { deep: true })

async function openSettings() {
  if (settingsOpen.value) return
  settingsReturnFocus = document.activeElement
  costumePickerOpen.value = false
  clearTimeout(settingsReleaseTimer)
  settingsOpen.value = true
  settingsMounted.value = true
  await nextTick()
  if (!homeDisposed && settingsOpen.value) sceneSettingsRef.value?.showModal()
  if (props.homeMode === 'spine') loadBackgroundCatalogue()
}

function toggleCostumePicker() {
  closeSettings()
  costumePickerOpen.value = !costumePickerOpen.value
}

function selectCostume(modelId) {
  emit('update:selectedCostume', modelId)
  costumePickerOpen.value = false
}

function resolveNextCue() {
  const cues = activeIdol.value?.cues || []
  if (!cues.length) return null
  let nextIndex = (cueIndex.value + 1) % cues.length
  if (preferences.dialogueOrder === 'random' && cues.length > 1) {
    nextIndex = Math.floor(Math.random() * (cues.length - 1))
    if (nextIndex >= cueIndex.value) nextIndex += 1
  }
  return cues[nextIndex]
}

// Explicit stepping is always in source order, whatever the stage tap's order setting.
function stepCue(offset) {
  const cues = activeIdol.value?.cues || []
  if (cues.length < 2) return
  stageTapAbort?.abort()
  emit('update:selectedCue', cues[(cueIndex.value + offset + cues.length) % cues.length].cue)
}

async function openCueIndex() {
  if (cueIndexOpen.value) return
  cueIndexReturnFocus = document.activeElement
  costumePickerOpen.value = false
  closeSettings()
  cueQuery.value = ''; cueRarity.value = ''; cueSource.value = ''
  clearTimeout(cueIndexReleaseTimer)
  cueIndexOpen.value = true
  cueIndexMounted.value = true
  await nextTick()
  if (homeDisposed || !cueIndexOpen.value) return
  cueIndexRef.value?.showModal()
  const current = cueIndexBody.value?.querySelector('[aria-current="true"]')
  current?.scrollIntoView({ block: 'center' })
  current?.focus({ preventScroll: true })
}

async function chooseCue(cue) {
  stageTapAbort?.abort()
  if (cue.cue !== activeCue.value?.cue) {
    emit('update:selectedCue', cue.cue)
    await nextTick()
    if (homeDisposed || activeCue.value?.cue !== cue.cue) return
  }
  // The pick is the play request, whatever the auto-voice setting; replace its pending timer.
  clearTimeout(autoVoiceTimer); autoVoiceTimer = null
  if (playing.value) stopVoice()
  toggleVoice()
}

function openCueCard() {
  const cue = activeCue.value
  if (!cue?.cardId) return
  stopVoice()
  emit('open-card', { idolId: activeIdol.value.id, cardId: cue.cardId, voice: cue.cue })
}

async function handleStageTap() {
  if (stageTapPending.value) return
  const next = queuedStageCue.value || resolveNextCue()
  if (!next) return
  const idolId = activeIdol.value?.id
  const revision = ++homePlaybackRevision
  const tapOwner = stageTapAbort = new AbortController()
  const isCurrent = () => !homeDisposed && !tapOwner.signal.aborted && stageTapAbort === tapOwner
    && homePlaybackRevision === revision && activeIdol.value?.id === idolId
  stageTapPending.value = true // cached MediaElement preparation is asynchronous too
  voiceError.value = false
  voicePlayer.unlockAudioContext()
  let prepared = queuedStageCue.value?.cue === next.cue ? queuedStageVoice.value : null
  if (prepared) queuedStageVoice.value = null // ownership transferred to this tap
  try {
    if (!prepared) prepared = await voicePlayer.prepareVoice({ step: next.previewStep, scenarioId: next.scenarioId, includeLip: props.homeMode === 'spine', signal: tapOwner.signal })
    if (!isCurrent()) { voicePlayer.releasePreparedVoice(prepared); return }
    homeCueRuntime.cancelCurrentStep('home-next-cue')
    spineStageRef.value?.manager?.beginSpinePerformance?.()
    stageTapCommitPending.value = true
    emit('update:selectedCue', next.cue)
    await nextTick()
    if (!isCurrent()) { voicePlayer.releasePreparedVoice(prepared); return }
    const started = prepared ? await voicePlayer.playPreparedVoice(prepared) : false
    if (!isCurrent()) return
    voiceError.value = !started
    if (started) {
      lastStartedVoice.value = next.voice || ''
      props.homeMode === 'spine' && homeCueRuntime.handleStepChange()
    }
  } finally {
    if (stageTapAbort === tapOwner) {
      stageTapAbort = null
      stageTapCommitPending.value = false
      stageTapPending.value = false
    }
  }
}

async function queueNextStageVoice() {
  queuedVoiceAbort?.abort()
  voicePlayer.releasePreparedVoice(queuedStageVoice.value)
  const owner = queuedVoiceAbort = new AbortController()
  const next = resolveNextCue()
  const idolId = activeIdol.value?.id
  const token = ++stageVoiceQueueToken
  queuedStageCue.value = next
  queuedStageVoice.value = null
  if (!next?.previewStep) return

  const prepared = await voicePlayer.prepareVoice({ step: next.previewStep, scenarioId: next.scenarioId, includeLip: props.homeMode === 'spine', signal: owner.signal })
  if (homeDisposed || owner.signal.aborted || token !== stageVoiceQueueToken || activeIdol.value?.id !== idolId || queuedStageCue.value?.cue !== next.cue) {
    voicePlayer.releasePreparedVoice(prepared)
    return
  }
  queuedStageVoice.value = prepared
}

function stopVoice() {
  clearTimeout(autoVoiceTimer)
  autoVoiceTimer = null
  homePlaybackRevision++
  homeCueRuntime.cancelCurrentStep('home-stop-voice')
  voicePlayer.stopCurrentVoice('archive-home')
  voicePlayer.resetVoiceDedup()
  playing.value = false
  voicePending.value = false
}

async function toggleVoice() {
  if (playing.value) {
    stopVoice()
    return
  }
  const revision = ++homePlaybackRevision
  const cue = activeCue.value
  voiceError.value = false
  voicePending.value = true
  try {
    voicePlayer.unlockAudioContext()
    voicePlayer.resetVoiceDedup()
    homeCueRuntime.cancelCurrentStep('home-replay')
    // The replay reprojects the same step: without this the entry neck pose and the
    // timed neck reset keep their first-play keys and are skipped.
    spineStageRef.value?.manager?.beginSpinePerformance?.()
    performanceRevision.value++
    await nextTick()
    if (homeDisposed || revision !== homePlaybackRevision || activeCue.value !== cue) return
    const started = await voicePlayer.playVoice()
    if (homeDisposed || revision !== homePlaybackRevision || activeCue.value !== cue) return
    if (started) {
      lastStartedVoice.value = activeCue.value?.voice || ''
      props.homeMode === 'spine' && homeCueRuntime.handleStepChange()
    }
    voiceError.value = !started
  } finally {
    if (revision === homePlaybackRevision) voicePending.value = false
  }
}

async function replayCompatibilityVoice() {
  const revision = ++homePlaybackRevision
  const cue = activeCue.value
  voicePending.value = true
  try {
    voicePlayer.unlockAudioContext()
    homeCueRuntime.cancelCurrentStep('home-compat-replay')
    const started = await voicePlayer.retryVoice({ backend: 'media' })
    if (homeDisposed || revision !== homePlaybackRevision || activeCue.value !== cue) return
    voiceError.value = !started
    if (started) {
      lastStartedVoice.value = activeCue.value?.voice || ''
      props.homeMode === 'spine' && homeCueRuntime.handleStepChange()
    }
  } finally {
    if (revision === homePlaybackRevision) voicePending.value = false
  }
}

function resetPreferences() {
  Object.assign(preferences, resetArchiveHomePreferences())
}
function handleResetClick() {
  if (!resetConfirming.value) {
    resetConfirming.value = true
    clearTimeout(resetConfirmTimer)
    resetConfirmTimer = setTimeout(clearResetConfirm, 4000)
    return
  }
  clearResetConfirm()
  resetPreferences()
}

function handleKeydown(event) {
  if (event.key !== 'Escape') return
  if (cueIndexOpen.value) closeCueIndex()
  else if (settingsOpen.value) closeSettings()
  else if (focusMode.value) focusMode.value = false
  if (costumePickerOpen.value) costumePickerOpen.value = false
}

watch(() => props.homeMode, mode => {
  stageTapAbort?.abort()
  stopVoice(); costumePickerOpen.value = false
  stageReady.value = false
  stageError.value = false
  queueNextStageVoice()
  if (mode === 'card') loadCards()
  else if (preferences.background !== 'cue' || settingsOpen.value) loadBackgroundCatalogue()
})

onMounted(() => {
  delete document.documentElement.dataset.archiveHomeTheme
  if (props.homeMode === 'card') loadCards()
  else if (preferences.background !== 'cue') loadBackgroundCatalogue()
  window.addEventListener('keydown', handleKeydown)
  document.addEventListener('visibilitychange', syncHomeVisibility)
})
onBeforeUnmount(() => {
  homeDisposed = true
  emit('focus-change', false)
  clearTimeout(autoVoiceTimer)
  clearResetConfirm()
  sceneSettingsRef.value?.close()
  cueIndexRef.value?.close()
  restoreSettingsFocus()
  clearTimeout(settingsReleaseTimer)
  clearTimeout(cueIndexReleaseTimer)
  delete document.documentElement.dataset.archiveHomeTheme
  queuedVoiceAbort?.abort()
  stageTapAbort?.abort()
  voicePlayer.releasePreparedVoice(queuedStageVoice.value)
  homeCueRuntime.cleanup()
  document.removeEventListener('visibilitychange', syncHomeVisibility)
  window.removeEventListener('keydown', handleKeydown)
  voicePlayer.dispose()
  homeAudioSession.dispose().catch(() => {})
})
</script>

<style scoped src="../../styles/archive-home-day.css"></style>

<style scoped>
/* Dialogue box: plain white (the opacity setting sets its alpha), the idol's
   colour as a top edge like the masthead stripe, the in-game nameplate kept green. */
.home-dialogue { padding:12px 16px 8px;border-top:3px solid var(--idol-color);background:rgb(255 255 255 / var(--interface-alpha)); }
.dialogue-head { display:flex;align-items:center;gap:10px;min-width:0;margin-bottom:8px; }
.home-dialogue .dialogue-name { flex:none;min-width:0;margin:0; }
.dialogue-card { display:inline-flex;align-items:center;gap:2px;min-width:0;min-height:32px;padding:0;border:0;background:none;font:inherit;font-size:var(--gs-text-meta);color:var(--gs-ink-3);text-align:left;pointer-events:auto; }
.dialogue-card span { min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
.dialogue-card svg { flex:none; }
button.dialogue-card { cursor:pointer; }
@media (hover: hover) and (pointer: fine) { button.dialogue-card:hover { color:var(--gs-selected-ink); } }
/* The box keeps the height of three lines and the text starts at the top, so stepping between lines never moves the frame or the controls. A fourth line grows it instead of clipping. */
/* The box holds N lines plus the line's own 2px + 4px padding; without it a full box scrolls by 6px. */
.home-dialogue .dialogue-text { height:calc(3 * 1.7em + 6px);overflow-y:auto;scrollbar-width:thin;font-size:var(--gs-text-subtitle);display:flex;align-items:flex-start; }
.home-dialogue .dialogue-line { flex:1;min-width:0;margin:0;padding:2px 2px 4px;font-size:inherit;line-height:1.7; }
.dialogue-fade-enter-active,.dialogue-fade-leave-active { transition:opacity var(--gs-motion-feedback) var(--gs-ease-out); }
.dialogue-fade-enter-from,.dialogue-fade-leave-to { opacity:0; }
@media (prefers-reduced-motion:reduce) { .dialogue-fade-enter-active,.dialogue-fade-leave-active { transition:none; } }
.home-dialogue .is-pending { visibility:hidden; }
.home-dialogue .dialogue-actions { display:flex;align-items:center;gap:2px;margin:4px -6px 0;padding-top:4px;border-top:1px solid var(--gs-line); }
.home-dialogue .dialogue-actions button { display:inline-grid;place-items:center;width:40px;height:40px;border:0;border-radius:var(--gs-radius-control);background:transparent;color:var(--gs-ink-2); }
@media (hover: hover) and (pointer: fine) { .home-dialogue .dialogue-actions button:hover:not(:disabled) { background:var(--gs-selected-bg);color:var(--gs-selected-ink); } }
.home-dialogue .dialogue-actions button:disabled { opacity:.35; }
.home-dialogue .dialogue-actions .dialogue-play { color:var(--gs-mint-ink); }
.home-dialogue .dialogue-actions .dialogue-play.is-loading { opacity:.7; }
.dialogue-pending { margin-top:var(--gs-space-2); animation:gs-fade-in var(--gs-motion-exit) var(--gs-ease-out) var(--gs-pending-delay) both; }
@media (prefers-reduced-motion:reduce) { .dialogue-pending { animation:none; } }
.home-dialogue .dialogue-actions .cue-index-trigger { display:inline-flex;gap:6px;width:auto;margin-left:auto;padding:0 8px;font-size:var(--gs-text-ui);font-variant-numeric:tabular-nums; }
.cue-index-trigger small { font-size:var(--gs-text-meta);color:var(--gs-ink-3); }
@media (pointer:coarse) { .home-dialogue .dialogue-actions button { width:44px;height:44px; } }
@media (max-width:760px) { .home-dialogue { padding:10px 12px 6px; } .home-dialogue .dialogue-text { height:calc(4 * 1.7em + 6px);font-size:var(--gs-text-body); } }
/* A line keeps its clause breaks (flowVoiceText) where the box has room for them; a short landscape screen has two rows, so it
   shows the line joined instead (the same authored/reflowed pair as the card page). */
.dialogue-reflowed { display:none; }
@media (max-height:540px) and (orientation:landscape) { .dialogue-authored { display:none; } .dialogue-reflowed { display:inline; } }
@media (max-height:540px) and (orientation:landscape) { .home-dialogue .dialogue-text { font-size:var(--gs-text-ui);height:calc(2 * 1.6em + 6px); } .home-dialogue .dialogue-line { line-height:1.6; } .dialogue-head { margin-bottom:4px; } }
.scene-settings.cue-index { position:fixed;inset:0 0 0 auto;width:min(var(--gs-surface-settings-width), 100%);height:100%;max-width:none;max-height:none;margin:0;border-radius:0;border-top-left-radius:var(--gs-radius-panel);border-bottom-left-radius:var(--gs-radius-panel);background:var(--gs-surface);--gs-dialog-travel:translateX(32px); }
.scene-settings.cue-index::backdrop { background:rgb(11 20 36 / 12%); }
.scene-settings.cue-index > header { background:transparent; }
@media (max-width:760px) {
  .scene-settings.cue-index { inset:auto 0 0 0;width:100%;height:min(62%, 560px);border-radius:0;border-top-left-radius:var(--gs-radius-panel);border-top-right-radius:var(--gs-radius-panel);--gs-dialog-travel:translateY(100%);--gs-dialog-duration:var(--gs-motion-sheet); }
}
.cue-index-filters { flex:none;display:flex;flex-direction:column;gap:10px;padding:12px 18px;border-bottom:1px solid var(--gs-line); }
.cue-index-search { display:flex;align-items:center;gap:8px;min-height:44px;padding:0 12px;border:1px solid var(--gs-line);border-radius:var(--gs-radius-field);color:var(--gs-ink-3); }
.cue-index-search input { flex:1;min-width:0;border:0;outline:0;background:none;color:var(--gs-ink);font:inherit;font-size:var(--gs-text-ui); }
@media (max-width:760px) {
  .cue-index-search input { font-size:var(--gs-text-subtitle); }
}
.cue-index-search:focus-within { border-color:var(--gs-mint); }
.cue-index-filters .background-variants { margin:0; }
.cue-index-body { gap:16px; }
.cue-index-card h4 { display:flex;align-items:baseline;gap:8px;margin:0 0 6px;font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);color:var(--gs-ink); }
.cue-index-card h4 span { flex:none;min-width:34px;font-size:var(--gs-text-meta);color:var(--gs-mint-ink); }
.cue-index-card ol { margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:2px; }
.cue-index-card li button { display:flex;align-items:flex-start;gap:10px;width:100%;min-height:44px;padding:8px 10px;border:0;border-radius:var(--gs-radius-control);background:none;color:var(--gs-ink);font:inherit;text-align:left;cursor:pointer; }
@media (hover: hover) and (pointer: fine) { .cue-index-card li button:hover { background:var(--gs-paper); } }
.cue-index-card li button[aria-current="true"] { background:var(--gs-current-bg-inset); }
.cue-index-now { flex:none;display:inline-flex;align-items:flex-end;gap:2px;width:14px;height:14px;margin-top:5px; }
.cue-index-now i { flex:1;height:100%;transform-origin:bottom;transform:scaleY(0.4);background:var(--gs-mint); }
.cue-index-now.is-playing i { animation:cue-now 0.9s ease-in-out infinite; }
.cue-index-now.is-playing i:nth-child(2) { animation-delay:-.3s; }
.cue-index-now.is-playing i:nth-child(3) { animation-delay:-.6s; }
@keyframes cue-now { 0%, 100% { transform:scaleY(0.3); } 50% { transform:scaleY(1); } }
@media (prefers-reduced-motion: reduce) {
  .cue-index-now.is-playing i { animation:none;transform:scaleY(0.6); }
}
.cue-index-number { flex:none;min-width:24px;font-size:var(--gs-text-meta);color:var(--gs-ink-3);font-variant-numeric:tabular-nums;line-height:1.65; }
.cue-index-line { flex:1;min-width:0;font-size:var(--gs-text-ui);line-height:1.65;white-space:pre-line; }
.cue-index-line.is-pending { visibility:hidden; }
.cue-index-condition { display:block;margin-top:2px;font-size:var(--gs-text-meta);color:var(--gs-ink-3);font-variant-numeric:tabular-nums;white-space:normal; }
.cue-index-empty { margin:0;color:var(--gs-ink-3);font-size:var(--gs-text-ui); }
.home-language-switch { pointer-events:auto;margin-left:auto; }
.dialogue-status { flex:none; padding:1px var(--gs-space-3); border:1px solid var(--gs-line); border-radius:var(--gs-radius-pill); color:var(--gs-ink-3); font-size:var(--gs-text-meta); white-space:nowrap; }
.dialogue-status + .home-language-switch { margin-left:var(--gs-space-3); }
.dialogue-head:has(.dialogue-status) .dialogue-status { margin-left:auto; }
.dialogue-head:has(.dialogue-status) .home-language-switch { margin-left:var(--gs-space-3); }
.home-masthead { display:flex; flex-direction:column; align-items:start; gap:8px; }
/* A short landscape screen has no room for the pill under the name: the dialogue box starts right below it. The pill sits
   beside the name instead, on the 查看资料 line; 返回资料馆 keeps its own row above. */
@media (max-height:540px) and (orientation:landscape) {
  .home-masthead { flex-flow:row wrap; align-items:end; max-width:60%; }
  .home-masthead > .home-return:not(.home-office) { flex-basis:100%; width:max-content; flex-grow:0; }
}
.home-office { margin-bottom:0;pointer-events:auto;cursor:pointer; }
@media(max-width:760px){ .home-masthead { max-width:calc(100% - 78px); } }
</style>
