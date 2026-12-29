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
        <ArchiveLanguageSwitch />
        <button class="portal-control portal-settings-trigger" type="button" aria-label="制作人设置" title="制作人设置" data-archive-focus-id="portal-settings" @click="emit('settings')">
          <Settings2 :size="17" aria-hidden="true" />
          <span class="portal-settings-label">{{ producerName ? producerDisplayName : '设置称呼' }}</span>
        </button>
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
import { producerName } from '../../utils/LanguageStore.js'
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
.portal-control { display: grid; place-items: center; width: var(--gs-control-touch); height: var(--gs-control-touch); padding: 0; border: 0; border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink-2); cursor: pointer; }
.portal-settings-trigger { display: inline-flex; align-items: center; gap: var(--gs-space-2); width: auto; min-width: var(--gs-control-touch); max-width: 168px; height: var(--gs-control-touch); padding: 0 var(--gs-space-3); border: 1px solid var(--gs-line); background: var(--gs-surface); font: inherit; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-medium); }
.portal-settings-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 760px) { .portal-settings-trigger { width: var(--gs-control-touch); padding: 0; border-color: transparent; background: transparent; } .portal-settings-label { display: none; } }
@media (hover: hover) { .portal-control:hover { background: var(--gs-hover); color: var(--gs-ink); } }
.portal-control:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: -2px; }
.portal-notice { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-3); margin: 0 0 var(--gs-space-4); color: var(--gs-ink-2); font-size: var(--gs-text-body); }
.portal-notice button { min-height: var(--gs-control-compact); padding: 0 var(--gs-space-4); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); color: var(--gs-ink); font: inherit; font-size: var(--gs-text-ui); cursor: pointer; }
</style>
