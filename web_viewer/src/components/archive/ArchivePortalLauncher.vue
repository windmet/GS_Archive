<template>
  <section class="archive-portal" :style="idolTheme" aria-labelledby="portal-title">
    <ArchivePortalOverview ref="overview" :can-go-back="canGoBack" :producer-display-name="producerDisplayName" :preferred-reference="viewReference"
      :saved-idol-code="preferredReference?.idolCode || ''" :idols="idols" :idol-search="idolSearch" :idol-name="idolName"
      :preferred-actions="preferredActions" :desktop-overview="desktopOverview" :load-story-preview="loadStoryPreview" :global-search="globalSearch"
      @back="emit('back')" @open-home="emit('open-home', $event)" @navigate="emit('navigate', $event)" @edit-personal="emit('settings')"
      @open-preferred="emit('open-preferred', $event)" @search="emit('search', $event)" @open-search="emit('open-search', $event)" @open-directory="emit('open-directory', $event)"
      @open-result="emit('open-result', $event)" @open-stage="emit('open-stage', $event)" @retry-overview="emit('retry-overview')"
      @select-scope="emit('select-scope', $event)" @save-preferred="emit('save-preferred', $event)" @expand-cards="emit('expand-cards')" @expand-stories="emit('expand-stories')" @load-mobile-comm="emit('load-mobile-comm')">
      <template #toolbar>
        <label class="portal-producer-field" title="制作人名称（剧情、首页与卡面共用，不用加 P）">
          <span class="portal-producer-prefix" aria-hidden="true">P名</span>
          <input
            :value="producerName"
            type="text"
            maxlength="100"
            autocomplete="off"
            placeholder="设置称呼"
            aria-label="制作人名称（不用加 P）"
            @input="saveProducerName($event.target.value)"
          />
        </label>
        <ArchiveLanguageSwitch />
        <button class="portal-control" type="button" aria-label="制作人设置" title="制作人设置" data-archive-focus-id="portal-settings" @click="emit('settings')"><Settings2 :size="18" aria-hidden="true" /></button>
      </template>
      <template #notices>
        <p v-if="loadingSection" class="portal-notice" role="status">{{ loadingSection }}<button v-if="retrySection" type="button" @click="emit('navigate', retrySection)">重试</button></p>
        <p v-if="preferenceNotice" class="portal-notice" role="status">{{ preferenceNotice }}</p>
      </template>
    </ArchivePortalOverview>
  </section>
</template>

<script setup>
import ArchiveLanguageSwitch from './ArchiveLanguageSwitch.vue'
import ArchivePortalOverview from './ArchivePortalOverview.vue'
import { producerName, saveProducerName } from '../../utils/LanguageStore.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { PRODUCER_NAME_WITH_P_TOKEN } from '../../localization/story/ProducerAddressing.js'
import { normalizeIdolAccentColor } from '../../presentation/idolAccentColor.js'
import { STORY_KINDS, sectionLabel } from '../../core/archiveSections.js'
import { computed, nextTick, onMounted, ref } from 'vue'
import { Settings2 } from '@lucide/vue'

const props = defineProps({
  viewReference: { type: Object, default: null }, preferredReference: { type: Object, default: null },
  idolName: { type: Function, default: () => '' }, idolSearch: { type: Function, default: () => '' },
  idols: { type: Array, default: () => [] }, canGoBack: Boolean,
  loadingSection: { type: String, default: '' }, retrySection: { type: String, default: '' }, preferenceNotice: { type: String, default: '' },
  loadStoryPreview: Function,
  desktopOverview: { type: Object, default: () => ({}) }, globalSearch: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['navigate', 'back', 'settings', 'open-home', 'open-preferred', 'save-preferred', 'search', 'open-search', 'open-result', 'open-directory', 'open-stage', 'retry-overview', 'select-scope', 'expand-cards', 'expand-stories', 'load-mobile-comm'])

const overview = ref(null)
// The idol lens tints the portal only while it is about that idol; the whole archive stays mint.
const idolTheme = computed(() => props.viewReference?.actionable && normalizeIdolAccentColor(props.viewReference.accentColor)
  ? { '--portal-idol-color': normalizeIdolAccentColor(props.viewReference.accentColor) } : null)
const producerDisplayName = computed(() => producerName.value ? presentProducerAddressingText(PRODUCER_NAME_WITH_P_TOKEN) : '未设置制作人')
const preferredActions = [{ id: 'profile', label: '资料' }, { id: 'story', label: STORY_KINDS.idol_story.label }, { id: 'cards', label: sectionLabel('cards') },
  { id: 'work', label: STORY_KINDS.work.shortLabel }, { id: 'mobile', label: sectionLabel('interactions') }]

onMounted(async () => {
  await nextTick()
  const hasQuery = Boolean(props.globalSearch?.query?.trim())
  let isCollapsed = false
  try { isCollapsed = sessionStorage.getItem('sidem:portal-search-collapsed') === 'true' } catch {}
  if (!hasQuery || isCollapsed) {
    overview.value?.focusHeading()
  } else {
    overview.value?.restoreSearchFocus()
  }
})
</script>

<style scoped>
.archive-portal { position: relative; height: 100%; min-height: 0; overflow: hidden; background: var(--gs-paper); color: var(--gs-ink); font-family: var(--gs-font-body); }
.portal-producer-field { display: inline-flex; align-items: center; gap: var(--gs-space-2); min-width: 0; width: clamp(104px, 28vw, 152px); height: var(--gs-control-compact); padding: 0 var(--gs-space-3); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); color: var(--gs-ink); transition: border-color var(--gs-motion-feedback) var(--gs-ease-out), box-shadow var(--gs-motion-feedback) var(--gs-ease-out); }
.portal-producer-field:focus-within { border-color: var(--gs-mint); box-shadow: var(--gs-focus-paper-shadow); }
.portal-producer-prefix { flex: none; color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-semibold); user-select: none; }
.portal-producer-field input { width: 100%; min-width: 0; border: 0; padding: 0; background: transparent; color: var(--gs-ink); font: inherit; font-size: var(--gs-text-ui); outline: none; }
.portal-producer-field input::placeholder { color: var(--gs-ink-3); }
@media (max-width: 760px) { .portal-producer-field { width: clamp(92px, 32vw, 132px); padding: 0 var(--gs-space-2); } }
@media (pointer: coarse) { .portal-producer-field { height: var(--gs-control-normal); } .portal-producer-field input { font-size: var(--gs-text-subtitle); } }
@media (prefers-reduced-motion: reduce) { .portal-producer-field { transition: none; } }
.portal-control { display: grid; place-items: center; width: var(--gs-control-touch); height: var(--gs-control-touch); padding: 0; border: 0; border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink-2); cursor: pointer; }
@media (hover: hover) { .portal-control:hover { background: var(--gs-hover); color: var(--gs-ink); } }
.portal-control:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: -2px; }
.portal-notice { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-3); margin: 0 0 var(--gs-space-4); color: var(--gs-ink-2); font-size: var(--gs-text-body); }
.portal-notice button { min-height: var(--gs-control-compact); padding: 0 var(--gs-space-4); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); color: var(--gs-ink); font: inherit; font-size: var(--gs-text-ui); cursor: pointer; }
</style>
