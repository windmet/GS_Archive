<template>
  <div class="portal-overview-scroll" data-archive-scroll-container>
      <header class="overview-toolbar">
        <div class="overview-brand">
          <h1 id="portal-title" ref="heading" tabindex="-1">资料馆</h1>
          <!-- The view switch: the whole archive, or one idol's workbench (the saved 担当, or whoever was opened). -->
          <GsTabs class="overview-lens" :model-value="lensValue" :options="lensOptions" aria-label="资料馆视角" @update:model-value="chooseLens">
            <template #default="{ option }"><ArchiveIdolAvatar v-if="option.code" :idol-code="option.code" :size="20" :ring-width="0" :gap="0" decorative /><span class="overview-lens-name">{{ option.label }}</span></template>
          </GsTabs>
        </div>



      <section ref="searchPanel" class="overview-search" @keydown.esc.prevent="collapseSearch" aria-labelledby="portal-search-title">
        <h2 id="portal-search-title" class="overview-visually-hidden">搜索全站档案</h2>
        <GsSearchField
          ref="searchInput"
          class="overview-search-form"
          as="form"
          input-id="portal-global-search"
          focus-id="portal-search"
          :model-value="query"
          aria-label="搜索偶像、卡片、歌曲、故事、活动或图鉴"
          placeholder="搜索全站档案…"
          clear-label="清空搜索"
          aria-controls="portal-search-results"
          :aria-expanded="searchOpen"
          @focus="searchOpen = true; setSearchCollapsed(false)"
          @update:model-value="onPortalSearchInput"
          @clear="onPortalSearchClear"
          @submit="submitPortalSearch"
        />

        <div v-if="searchOpen" id="portal-search-results" class="overview-search-results gs-enter-popover" role="region" aria-label="搜索结果" :aria-busy="Boolean(globalSearch.loading)">
          <div class="overview-search-head">
            <div v-if="quickSearchTerms.length" class="overview-search-shortcuts" aria-label="担当相关搜索"><span>相关搜索</span><button v-for="term in quickSearchTerms" :key="term" type="button" :aria-label="`搜索 ${term}`" @click="setSearchCollapsed(false); searchOpen = true; emit('search',term)">{{ term }}</button></div>
            <span v-else class="overview-search-head-label">全站快捷搜索</span>
            <button class="overview-search-collapse" type="button" aria-label="收起搜索结果" @click="collapseSearch"><X :size="16" aria-hidden="true" />收起</button>
          </div>
          <p v-if="globalSearch.loading" class="overview-status" role="status">正在搜索档案…</p>
          <ArchiveErrorNote v-if="globalSearch.error" class="overview-error">{{ globalSearch.error }}</ArchiveErrorNote>
          <template v-if="searchGroups.length">
            <div class="overview-search-summary-bar">
              <p class="overview-search-total">核心域匹配 {{ formatCount(searchResults.length) }} 条 · 每类展示最多 6 条</p>
              <button type="button" class="overview-search-full-link" @click="openFullSearch()">全站搜索页（含活动·卡池·图鉴）<ChevronRight :size="15" aria-hidden="true" /></button>
            </div>
            <section v-for="group in searchGroups" :key="group.domain" class="overview-result-group" :aria-labelledby="`portal-search-${group.domain}`">
              <header><h3 :id="`portal-search-${group.domain}`">{{ domainLabel(group.domain) }} <span>{{ formatCount(group.total) }} 条</span></h3><button type="button" :data-archive-focus-id="`portal-search-directory:${group.domain}`" @click="openFullSearch(group.domain)">查看全部<ChevronRight :size="15" aria-hidden="true" /></button></header>
              <ul>
            <li v-for="result in group.rows" :key="result.key">
              <span v-if="result.avatar?.idolCode" class="overview-result-avatar" aria-hidden="true">
                <ArchiveIdolAvatar :idol-code="result.avatar.idolCode" :accent-color="result.avatar.accentColor" :ring="result.avatar.accentColor ? 'identity' : 'group'" :size="40" decorative />
              </span>
              <DomainMediaPreview v-else-if="result.image?.url" class="overview-result-image" :binding="result.image" :name="result.label" compact />
              <span v-else class="overview-result-kind" aria-hidden="true"><component :is="archiveNavigationIcons[result.domain] || Search" :size="21" /></span>
              <button type="button" :disabled="!result.target" :data-archive-focus-id="`portal-search:${result.key}`" @click="setSearchCollapsed(false); emit('open-result', result)"><span class="overview-result-copy"><small>{{ domainLabel(result.domain) }}</small><strong>{{ result.domain === 'stories' ? storyTitle.title(result.storyFile || result.target?.file, result.label, result.storyDomain) : result.label }}</strong><span v-if="result.subtitle">{{ result.domain === 'stories' ? searchStorySubtitle(result) : result.subtitle }}</span></span><ArrowUpRight :size="18" aria-hidden="true" /></button>
            </li>
              </ul>
              <ArchiveContinuation :remaining="group.total - group.rows.length" unit="条" @click="openFullSearch(group.domain)" />
            </section>
          </template>
          <div v-else-if="!globalSearch.loading && !globalSearch.error" class="overview-search-empty-box">
            <p class="overview-status" role="status">{{ query.trim() ? '核心 4 域没有找到相关内容，可前往全站搜索检索活动、卡池、组合与图鉴。' : '搜索全站的偶像、组合、卡片、歌曲、故事、活动、卡池与图鉴。' }}</p>
            <button type="button" class="overview-search-full-link" @click="openFullSearch()">{{ query.trim() ? `在全站搜索「${query.trim()}」` : '打开全站搜索页' }}<ChevronRight :size="15" aria-hidden="true" /></button>
          </div>
        </div>
      </section>
      <div class="overview-toolbar-actions"><slot name="toolbar" /></div>
      </header>
    <div class="portal-overview">
      <slot name="notices" />
      <!-- Visually hidden scale slots: kept in DOM for assistive tech and the SSR loading-layout contract. -->
      <p class="overview-footprint" :class="{'is-preferred-footprint': preferredReference?.actionable}" aria-label="当前视角资料数量" :aria-busy="!footprints.length">
        <button v-for="count in footprintSlots" :key="count.id" type="button" :disabled="count.value === null" :title="count.id === 'stories' ? '当前视角出场条目 / 全站可读故事条目' : '当前视角关联条目 / 全站收录条目'" @click="openDirectory(count.id)">
          <b>{{ formatCount(count.value) }}<small v-if="preferredReference?.actionable"> / {{ formatCount(count.total) }}</small></b> <span>{{ count.label }}</span>
        </button>
      </p>

      <!-- Announced only: the placeholders below already hold the layout, so this line must not move it. -->
      <p v-if="desktopOverview.loading" class="overview-status overview-visually-hidden" role="status">正在读取门户资料…</p>
      <ArchiveErrorNote v-if="desktopOverview.error" class="overview-error">{{ desktopOverview.error }}<button type="button" data-archive-focus-id="portal-overview-retry" @click="emit('retry-overview')">重试门户资料</button></ArchiveErrorNote>

      <section class="overview-panel overview-featured" :class="{'is-all-view': !preferredReference?.actionable}" :style="preferredReference?.actionable ? heroStyle : undefined" :aria-labelledby="preferredReference?.actionable ? 'portal-workbench-title' : 'portal-almanac-title'">
        <template v-if="preferredReference?.actionable">
          <div class="overview-personal" :class="{'has-portrait': activePortrait && !portraitFailed}" :style="heroStyle">
            <header class="overview-identity">
              <div class="overview-portrait-slot"><img v-if="activePortrait && !portraitFailed" class="overview-idol-art" :src="activePortrait.url" alt="" decoding="async" @error="portraitFailed = true" />
              <ArchiveIdolAvatar v-else :idol-code="preferredReference.idolCode" :size="88" :accent-color="preferredReference.accentColor" decorative />
              </div><div class="overview-identity-copy">
                <p class="overview-eyebrow" :class="{'is-favorite':preferredReference?.idolCode === savedIdolCode}">{{ preferredReference?.idolCode === savedIdolCode ? '我的担当' : '偶像档案' }}</p>
                <h2 id="portal-workbench-title">{{ preferredName }}</h2>
                <p v-if="desktopOverview.kana" class="overview-kana">{{ desktopOverview.kana }}</p>
                <p v-if="desktopOverview.preferredUnitName" class="overview-unit-name"><img v-if="unitLogoUrl && !unitLogoFailed" :src="unitLogoUrl" :alt="desktopOverview.preferredUnitName" decoding="async" @error="unitLogoFailed = true" /><span v-else>{{ desktopOverview.preferredUnitName }}</span></p>
              </div>
            </header>
            <button class="overview-home-action" type="button" data-archive-focus-id="portal-open-home" @click="emit('open-home', preferredReference.idolCode)">去{{ sectionLabel('home') }}<small v-if="homeVoiceLabel" class="overview-home-voices">{{ homeVoiceLabel }}</small><ChevronRight :size="16" aria-hidden="true" /></button>
          </div>
          <PortalBauhausMosaic
            class="overview-personal-stats"
            mode="idol"
            :idol-name="preferredName"
            :idol-code="preferredReference.idolCode"
            :saved-idol-code="savedIdolCode"
            :producer-display-name="producerDisplayName"
            :stat-tiles="statTiles"
            :card-fan="idolCardFan"
            :story-snippets="portalStorySnippets"
            @open-directory="openDirectory($event)"
            @open-preferred="emit('open-preferred', $event)"
            @open-result="emit('open-result', $event)"
            @save-preferred="emit('save-preferred', $event)"
            @edit-personal="emit('edit-personal')"
          />
        </template>
        <template v-else>
          <PortalAlmanacHero
            :almanac-month="almanacMonth"
            :almanac="desktopOverview.almanac"
            :almanac-gashas="desktopOverview.almanacGashas"
            :month-number="almanacMonthNumber"
            :idols="idols"
            :idol-name="idolName"
            :loading="desktopOverview.loading"
            @step-month="stepAlmanacMonth"
            @select-month="almanacMonthNumber = $event"
            @open-result="emit('open-result', $event)"
          />
          <PortalBauhausMosaic
            mode="global"
            :card-fan="globalCardFan"
            :global-summary="globalSummary"
            :story-snippets="portalStorySnippets"
            :shuffling="cardShuffling"
            @open-directory="openDirectory($event)"
            @open-result="emit('open-result', $event)"
            @navigate="emit('navigate', $event)"
            @shuffle-cards="shuffleCards"
          />
        </template>
      </section>

      <section v-if="!preferredReference?.actionable" class="overview-panel overview-unit-hub" aria-labelledby="portal-units-title">
        <header class="overview-section-heading"><h2 id="portal-units-title">找到你的组合 <small>{{ desktopOverview.units?.length || unitPlaceholderCount || '' }} 个组合</small></h2><button type="button" @click="emit('navigate', 'idols')">偶像目录<ChevronRight :size="16" /></button></header>
        <div class="overview-unit-matrix"><article v-for="(unit, index) in desktopOverview.units || []" ref="unitTiles" :key="unit.id" :data-near-key="unit.id" class="overview-unit-tile" :style="{'--unit-color':unit.color}">
          <button type="button" class="overview-unit-logo" :aria-label="`打开组合 ${unit.title}`" :data-archive-focus-id="`portal-unit:${unit.id}`" @click="emit('open-result', unit)"><span class="overview-unit-title" aria-hidden="true">{{ unit.title }}</span><img v-if="unitNear(unit.id, index) && !failedUnitLogos.has(unit.id)" :src="getUnitLogoUrl(unit.id)" :alt="unit.title" :fetchpriority="index < 4 ? 'high' : undefined" decoding="async" @error="failedUnitLogos.add(unit.id)" /></button>
          <div class="overview-unit-members" :aria-label="`${unit.title}成员`"><button v-for="idol in unit.members" :key="idol.id" type="button" :aria-label="`查看${idol.name}的档案`" @click="chooseScope(idol.id)"><ArchiveIdolAvatar :idol-code="unitNear(unit.id, index) ? idol.id : ''" ring="group" :size="28" :gap="0" fallback-text="" decorative /></button></div>
        </article><article v-for="n in unitPlaceholderCount" :key="`unit-placeholder-${n}`" class="overview-unit-tile is-placeholder" aria-hidden="true"></article></div>
      </section>

      <div v-if="preferredReference?.actionable" class="overview-content-grid">
          <section class="overview-panel overview-music" aria-labelledby="portal-song-preview-title">
            <header class="overview-section-heading"><h2 id="portal-song-preview-title">相关歌曲 <small>{{ collectionCount('songs') }}</small></h2><button type="button" data-archive-focus-id="portal-songs-all" @click="openDirectory('songs')">查看全部<ChevronRight :size="16" aria-hidden="true" /></button></header>
            <div v-if="songs.length" class="overview-song-list">
              <article v-for="song in songs" :key="song.id" class="overview-song">
                <div class="overview-song-cover"><DomainMediaPreview class="overview-song-image" :binding="song.image" :name="song.title" deferred /></div>
                <div class="overview-song-copy"><button class="overview-song-detail" type="button" :disabled="!song.target" :data-archive-focus-id="`portal-song:${song.id}`" @click="emit('open-result', song)"><strong>{{ song.title }}</strong><small v-if="song.performerLabel">{{ song.performerLabel }}</small><small v-else-if="song.performers?.length">{{ song.performers.map(person => person.name).join('、') }}</small><small v-else-if="song.unitName">{{ song.unitName }}</small><small v-if="song.relationLabel" class="overview-relation">{{ song.relationLabel }}</small></button></div>
                <button v-if="song.stageTarget" class="overview-stage-button" type="button" :aria-label="`在舞台中打开 ${song.title}`" :title="`在舞台中打开 ${song.title}`" :data-archive-focus-id="`portal-song-stage:${song.id}`" @click="emit('open-stage', song.stageTarget)"><Play :size="15" aria-hidden="true" /><span class="overview-visually-hidden">打开舞台</span></button>
              </article>
            </div>
            <p v-else class="overview-empty">{{ desktopOverview.loading ? '正在读取歌曲预览…' : '暂无可展示的歌曲预览，可前往目录查阅。' }}</p>
          <ArchiveContinuation :remaining="songTotal - songs.length" unit="首" @click="openDirectory('songs')" />
          </section>
        <section class="overview-panel overview-stories" aria-labelledby="portal-story-preview-title">
          <header class="overview-section-heading overview-chip-heading"><h2 id="portal-story-preview-title">出场故事 <small>{{ collectionCount('stories') }}</small></h2><div ref="storyChipsRef" class="overview-heading-chips overview-story-tabs" :class="{'has-overflow': storyChipsOverflow}" @scroll="updateStoryChipsOverflow" role="group" aria-label="故事分类"><button v-for="tab in storyTabs" :key="tab.id" type="button" :aria-pressed="storyTab === tab.id" @click="storyTab = tab.id">{{ tab.label }} <small v-if="tab.id !== 'all'">{{ tab.count }}</small></button></div><button type="button" data-archive-focus-id="portal-stories-all" @click="openDirectory('stories')">查看全部<ChevronRight :size="16" aria-hidden="true" /></button></header>
          <div v-if="stories.length" class="overview-story-list"><article v-for="{ story, visual } in storyRows" :key="story.id" class="overview-story"><span class="overview-story-visual"><span v-if="visual.kind === 'cover'" class="overview-story-image"><img :src="visual.src" alt="" width="64" height="36" loading="lazy" decoding="async" /></span><span v-else-if="visual.kind === 'unit'" class="overview-story-unit-logo"><img :src="visual.src" alt="" loading="lazy" decoding="async" /></span><ArchiveIdolAvatar v-else-if="visual.kind === 'idol'" :idol-code="visual.idol.id" :accent-color="visual.idol.color || ''" ring="identity" :size="38" decorative /><span v-else class="overview-story-badge" aria-hidden="true"><component :is="storyVisualIcon(visual.icon)" :size="18" /></span></span><button type="button" :disabled="!story.target" :data-archive-focus-id="`portal-story:${story.id}`" @click="emit('open-result', story)"><span class="overview-story-copy"><small v-if="story.subtitle">{{ overviewStorySubtitle(story) }}</small><strong :class="{ 'is-title-pending': storyTitle.pending() }">{{ storyTitle.title(story.id, story.title, story.domain) }}</strong></span><span v-if="story.cast?.length" class="overview-story-cast" role="img" :aria-label="`登场偶像：${story.cast.map(idol => idol.name).join('、')}`"><ArchiveIdolAvatar v-for="idol in story.cast.slice(0, 3)" :key="idol.id" :idol-code="idol.id" ring="group" :size="24" :gap="0" decorative /><small v-if="story.cast.length > 3">+{{ story.cast.length - 3 }}</small></span><ArrowUpRight :size="16" aria-hidden="true" /></button></article></div>
          <p v-else class="overview-empty">{{ desktopOverview.loading ? '正在读取故事预览…' : '暂无可展示的故事预览，可前往目录查阅。' }}</p>
          <ArchiveContinuation :remaining="storyTotal - stories.length" unit="篇" @click="openDirectory('stories')" />
        </section>
        <section class="overview-panel overview-events" aria-labelledby="portal-event-preview-title">
          <header class="overview-section-heading"><h2 id="portal-event-preview-title">活动足迹</h2><button type="button" data-archive-focus-id="portal-events-all" @click="openDirectory('events')">查看全部<ChevronRight :size="16" aria-hidden="true" /></button></header>
          <div v-if="events.length" class="overview-event-grid"><article v-for="event in events" :key="event.id" class="overview-event"><DomainMediaPreview v-if="event.image?.url" class="overview-event-image" :binding="event.image" :name="event.title" deferred /><button type="button" :disabled="!event.target" :data-archive-focus-id="`portal-event:${event.id}`" @click="emit('open-result', event)"><span><strong>{{ event.title }}</strong><small v-if="event.subtitle">{{ event.subtitle }}</small><small v-if="event.relationLabel" class="overview-relation">{{ event.relationLabel }}</small></span><ArrowUpRight :size="16" aria-hidden="true" /></button></article></div>
          <p v-else class="overview-empty">{{ desktopOverview.loading ? '正在读取活动预览…' : '暂无可展示的活动记录，可前往目录查阅。' }}</p>
          <ArchiveContinuation :remaining="eventTotal - events.length" unit="场" @click="openDirectory('events')" />
        </section>
      </div>
      <ArchiveTerminalDialog class="portal-scope-dialog" :open="scopeOpen" title="切换资料馆视角" title-id="portal-scope-title" @close="scopeOpen = false">
        <p class="overview-dialog-note">切换浏览视角不会修改已保存的担当。</p>
        <div class="overview-scope-actions"><button type="button" :aria-pressed="!preferredReference?.actionable" @click="chooseScope('')"><Users :size="18" />全站档案大厅</button><button v-if="savedIdolCode" type="button" @click="chooseScope(savedIdolCode)"><ArchiveIdolAvatar :idol-code="savedIdolCode" :accent-color="idols.find(row=>row.id===savedIdolCode)?.color || ''" ring="identity" :size="28" decorative />我的担当 · {{ idolName(savedIdolCode, idols.find(row=>row.id===savedIdolCode)?.name) }}</button></div>
        <ArchiveIdolPickerPanel compact :idols="idols" :idol-name="idolName" :idol-search="idolSearch" :model-value="preferredReference?.idolCode || ''" @update:model-value="chooseScope" />
      </ArchiveTerminalDialog>
      <footer class="overview-footer">{{ ARCHIVE_BRAND.english }} · 非官方资料存档 · <button type="button" class="overview-footer-link" @click="emit('navigate', 'about')">关于本站</button></footer>
    </div>
  </div>
</template>

<script setup>
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { useLocalizedStoryText } from './useReaderTitles.js'
import { computed, nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ArrowUpRight, BookOpen, Cake, ChevronRight, Phone, Play, Search, Sparkles, Users, X } from '@lucide/vue'
import ArchiveContinuation from './ArchiveContinuation.vue'
import ArchiveErrorNote from './ArchiveErrorNote.vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import DomainMediaPreview from './DomainMediaPreview.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import ArchiveIdolPickerPanel from './terminal/ArchiveIdolPickerPanel.vue'
import PortalAlmanacHero from './PortalAlmanacHero.vue'
import PortalBauhausMosaic from './PortalBauhausMosaic.vue'
import { archiveNavigationIcons } from './archiveNavigationIcons.js'
import { ARCHIVE_BRAND, sectionLabel } from '../../core/archiveSections.js'
import GsSearchField from '../gs/GsSearchField.vue'
import GsTabs from '../gs/GsTabs.vue'
import { useNearViewportKeys } from './useNearViewport.js'
import { ALMANAC_MONTHS, currentJapanMonth, portalAlmanacMonth } from '../../presentation/PortalAlmanac.js'
import { PORTAL_FOOTPRINT_IDS, portalFootprintLabel } from '../../presentation/ArchivePortalPresentation.js'
import { portalCardFilters, portalPreferredStatTiles } from '../../presentation/PortalOverviewPanels.js'
import { getUnitLogoUrl } from '../../utils/AssetResolver.js'
import { resolveStoryRowVisual } from '../../presentation/storyRowVisual.js'
import { idolStageLight } from '../../presentation/idolStageLight.js'
import idolVisualFocus from '../../presentation/idolVisualFocus.json'

const props = defineProps({
  canGoBack: Boolean,
  savedIdolCode: { type: String, default: '' },
  idols: { type: Array, default: () => [] },
  idolSearch: { type: Function, default: () => '' },
  producerDisplayName: { type: String, default: '' },
  preferredReference: { type: Object, default: null },
  idolName: { type: Function, default: () => '' },
  preferredActions: { type: Array, default: () => [] },
  desktopOverview: { type: Object, default: () => ({}) },
  globalSearch: { type: Object, default: () => ({}) },
})
const readableMainCollections = computed(() => (props.desktopOverview.mainCollections || []).filter(row => row.target && row.episodeCount > 0))
// Story rows carry only their file: the title comes from the Reader title index when one is bound,
// and "主线剧情 · 第5話" shows its chapter word in the reader's language.
const storyTitle = useLocalizedStoryText()
const searchStorySubtitle = item => storyTitle.subtitle({
  file: item.storyFile,
  domain: item.storyDomain,
  episodeLabel: item.episodeLabel,
  rawSubtitle: item.rawSubtitle || item.subtitle,
  protagonistName: item.protagonistName,
  domainLabel: item.domainLabel,
})
const overviewStorySubtitle = story => {
  const parts = String(story?.subtitle || '').split(' · ').filter(Boolean)
  if (story.domain === 'card_scenarios') return ['电话通信', story.cast?.[0]?.name].filter(Boolean).join(' · ')
  if (story.domain === 'work') return ['工作剧情', story.cast?.[0]?.name].filter(Boolean).join(' · ')
  if (story.domain === 'extra') return storyTitle.subtitle({ file: story.id, domain: 'extra', domainLabel: parts[0] || '额外剧情' })
  if (story.domain === 'event') return storyTitle.subtitle({ file: story.id, domain: 'event', episodeLabel: parts.slice(1).join(' · '), domainLabel: parts[0] })
  return parts.map(chapterLabel).join(' · ')
}
const emit = defineEmits(['back', 'open-home', 'navigate', 'edit-personal', 'open-preferred', 'search', 'open-search', 'open-result', 'open-directory', 'open-stage', 'retry-overview', 'select-scope', 'save-preferred', 'expand-cards'])
const SEARCH_COLLAPSED_KEY = 'sidem:portal-search-collapsed'
function isSearchCollapsed() {
  try { return sessionStorage.getItem(SEARCH_COLLAPSED_KEY) === 'true' } catch { return false }
}
function setSearchCollapsed(collapsed) {
  try {
    if (collapsed) sessionStorage.setItem(SEARCH_COLLAPSED_KEY, 'true')
    else sessionStorage.removeItem(SEARCH_COLLAPSED_KEY)
  } catch {}
}

const searchPanel = ref(null), searchInput = ref(null)
const searchOpen = ref(Boolean(props.globalSearch?.query?.trim()) && !isSearchCollapsed())

function collapseSearch() {
  searchOpen.value = false
  setSearchCollapsed(true)
}
function onPortalSearchInput(next) {
  searchOpen.value = true
  setSearchCollapsed(false)
  emit('search', next)
}
function onPortalSearchClear() {
  emit('search', '')
  setSearchCollapsed(false)
  searchOpen.value = false
}
function openFullSearch(domain = 'all') {
  searchOpen.value = false
  setSearchCollapsed(false)
  emit('open-search', { query: query.value.trim(), domain })
}
function submitPortalSearch() {
  if (query.value.trim()) {
    openFullSearch('all')
    return
  }
  searchOpen.value = true
  setSearchCollapsed(false)
  emit('search', query.value)
}
function closeSearchOutside(event) { if (searchPanel.value && !searchPanel.value.contains(event.target)) collapseSearch() }
onMounted(() => document.addEventListener('pointerdown',closeSearchOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown',closeSearchOutside))
const heading = ref(null)
defineExpose({ focusHeading: () => heading.value?.focus({ preventScroll: true }), restoreSearchFocus: () => searchInput.value?.focus({ preventScroll: true }) })
const footprints = computed(() => props.desktopOverview.footprints || [])
// Until the overview arrives, keep the same four footprint slots and one empty tile per unit (the unit list is
// in the bootstrap), so the counts and logos fill in place instead of pushing the page down.
const footprintSlots = computed(() => footprints.value.length ? footprints.value
  : PORTAL_FOOTPRINT_IDS.map(id => ({ id, label: portalFootprintLabel(id, Boolean(props.preferredReference?.actionable)), value: null, total: null })))
const unitPlaceholderCount = computed(() => props.desktopOverview.units?.length || props.desktopOverview.error ? 0
  : new Set(props.idols.map(idol => idol.unitCode).filter(Boolean)).size)
// The home holds the idol's general voices and every card's touch voices; the two are counted apart.
const homeVoiceLabel = computed(() => {
  const counts = props.desktopOverview.homeVoiceCounts
  return counts ? [counts.idol && `通用 ${counts.idol}`, counts.card && `卡面 ${counts.card}`].filter(Boolean).join(' · ') + ' 句语音' : ''
})
const scopeOpen = ref(false), storyTab = ref('all'), portraitFailed = ref(false)
const collections = computed(() => props.desktopOverview.collections || {})
const activePortrait=computed(()=>props.desktopOverview.portrait)
const statTiles=computed(()=>props.preferredReference?.actionable ? portalPreferredStatTiles(props.desktopOverview) : [])
// 315 岁时记 opens on this month in Japan time. It replaced the old event timeline (retired 10-30); a bound
// release must carry it (prepare-readmodel-preview runs verify-portal-almanac before any deploy).
const almanacMonthNumber=ref(currentJapanMonth())
const almanacMonth=computed(()=>props.preferredReference?.actionable ? null : portalAlmanacMonth(props.desktopOverview.almanac,almanacMonthNumber.value,props.desktopOverview.almanacGashas))
// The month is a stepper (‹ 10 月 ›): previous and next wrap around the year.
const stepAlmanacMonth=delta=>{ const at=ALMANAC_MONTHS.indexOf(almanacMonthNumber.value); almanacMonthNumber.value=ALMANAC_MONTHS[(at+delta+ALMANAC_MONTHS.length)%ALMANAC_MONTHS.length] }
function collectionCount(id) { return formatCount(footprints.value.find(row => row.id === id)?.value) }
function chooseScope(code) { scopeOpen.value = false; emit('select-scope', code) }
const lensIdolCode = computed(() => props.preferredReference?.actionable ? props.preferredReference.idolCode : props.savedIdolCode)
const lensValue = computed(() => props.preferredReference?.actionable ? 'idol' : 'all')
const lensOptions = computed(() => [
  { value: 'all', label: '全站' },
  { value: 'idol', code: lensIdolCode.value, label: lensIdolCode.value
    ? (props.preferredReference?.actionable ? preferredName.value : props.idolName(lensIdolCode.value, props.idols.find(row => row.id === lensIdolCode.value)?.name))
    : '选择担当' },
])
function chooseLens(value) {
  if (value === 'all') chooseScope('')
  else if (lensIdolCode.value) chooseScope(lensIdolCode.value)
  else scopeOpen.value = true
}
function openDirectory(domain, filters = {}) {
  emit('open-directory', { domain, idolCode: props.preferredReference?.actionable ? props.preferredReference.idolCode : '', ...filters })
}

const storyChipsRef = ref(null)
const storyChipsOverflow = ref(false)
function updateStoryChipsOverflow() {
  const el = storyChipsRef.value
  if (!el) {
    storyChipsOverflow.value = false
    return
  }
  storyChipsOverflow.value = el.scrollWidth > el.clientWidth && (el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
}
let storyChipsObserver = null, storyChipsFrame = 0
function scheduleStoryChipsOverflow() {
  cancelAnimationFrame(storyChipsFrame)
  storyChipsFrame = requestAnimationFrame(() => { storyChipsFrame = 0; updateStoryChipsOverflow() })
}
onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    storyChipsObserver = new ResizeObserver(scheduleStoryChipsOverflow)
    if (storyChipsRef.value) storyChipsObserver.observe(storyChipsRef.value)
  }
  updateStoryChipsOverflow()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(storyChipsFrame)
  if (storyChipsObserver) {
    storyChipsObserver.disconnect()
    storyChipsObserver = null
  }
})
watch(storyChipsRef, (el, oldEl) => {
  if (storyChipsObserver) {
    if (oldEl) storyChipsObserver.unobserve(oldEl)
    if (el) storyChipsObserver.observe(el)
  }
  nextTick(updateStoryChipsOverflow)
})

const storyTabs = computed(() => [{id:'all',label:'全部',count:props.desktopOverview.storyCounts?.all ?? (collections.value.stories || []).length},
  ...[['main','主线'],['event','活动'],['personal','个人'],['other','其他']].map(([id,label]) => ({id,label,count:props.desktopOverview.storyCounts?.[id] ?? (collections.value.stories || []).filter(row => storyGroup(row) === id).length})).filter(row => row.count)])
function storyGroup(row) { return ['main','event'].includes(row.domain) ? row.domain : ['idol_story','card_scenarios','work','birthday'].includes(row.domain) ? 'personal' : 'other' }
watch(storyTabs, () => { nextTick(updateStoryChipsOverflow); });
watch(() => props.desktopOverview.scopeId, () => { storyTab.value = 'all'; portraitFailed.value = false })
const cardOffset = ref(0)
const cardShuffling = ref(false)
let shuffleTimer = 0
function shuffleCards() {
  cardOffset.value += 1
  cardShuffling.value = true
  clearTimeout(shuffleTimer)
  shuffleTimer = setTimeout(() => { cardShuffling.value = false }, 180)
  emit('expand-cards')
}
onBeforeUnmount(() => clearTimeout(shuffleTimer))

const idolCardFan = computed(() => {
  if (!props.preferredReference?.actionable) return []
  const pool = (collections.value.cards || []).filter(row => row.image?.url)
  const chosen = []
  const used = new Set()
  for (const rarity of ['R', 'SR', 'SSR']) {
    const hit = pool.find(row => row.rarity === rarity && !used.has(row.id))
    if (hit) { chosen.push(hit); used.add(hit.id) }
  }
  for (const row of pool) {
    if (chosen.length >= 3) break
    if (!used.has(row.id)) { chosen.push(row); used.add(row.id) }
  }
  return chosen.slice(0, 3)
})

const globalCardFan = computed(() => {
  if (props.preferredReference?.actionable) return []
  const pool = (collections.value.cards || []).filter(row => row.image?.url).slice().sort((a, b) => a.id.localeCompare(b.id))
  if (!pool.length) return []
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date())
  let seed = 0
  for (const ch of date) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0
  const picked = []
  const used = new Set()
  for (let i = 0; i < Math.min(3, pool.length); i++) {
    let idx = (seed + (cardOffset.value + i) * 37) % pool.length
    while (used.has(pool[idx].id) && used.size < pool.length) idx = (idx + 1) % pool.length
    used.add(pool[idx].id)
    picked.push(pool[idx])
  }
  return picked
})

const STORY_PART_DEFS = [['birthday', '生日'], ['unit_story', '前传'], ['idol_story', '个人'], ['work', '工作'], ['extra', '额外'], ['event', '活动']]
const GLOBAL_STORY_SPINE = [['main', '主线', '主线剧情'], ['event', '活动', '活动剧情'], ['personal', '个人', '个人与生日'], ['other', '其他', '前传与额外']]
const globalSummary = computed(() => {
  const fp = id => footprints.value.find(row => row.id === id)?.value ?? null
  const gw = props.desktopOverview.gatewayCountsByAction || {}
  const sc = props.desktopOverview.storyCounts
  const storyParts = sc
    ? GLOBAL_STORY_SPINE.map(([id, label, fullLabel]) => ({ id, label, fullLabel, count: Number.isInteger(sc[id]) ? sc[id] : 0 })).filter(row => row.count > 0)
    : STORY_PART_DEFS.map(([key, label]) => ({ id: key, label, fullLabel: label, count: Number.isInteger(gw[key]) ? gw[key] : 0 })).filter(row => row.count > 0)
  const mainCount = readableMainCollections.value.length
  const storySubline = [mainCount ? `主线 ${mainCount} 章` : '', Number.isInteger(gw.event) ? `活动 ${gw.event}` : '', Number.isInteger(gw.unit_story) ? `前传 ${gw.unit_story}` : ''].filter(Boolean).join(' · ')
  const storyMetaLine = [Number.isInteger(gw.birthday) ? `生日 ${gw.birthday}` : '', Number.isInteger(gw.idol_story) ? `个人 ${gw.idol_story}` : '', Number.isInteger(gw.work) ? `工作 ${gw.work}` : ''].filter(Boolean).join(' · ')
  const cc = props.desktopOverview.collectionCounts || {}
  const commSum = ['chats', 'groups', 'phones'].every(k => Number.isInteger(cc[k])) ? cc.chats + cc.groups + cc.phones : null
  const filters = portalCardFilters(props.desktopOverview.cardCounts, collections.value.cards || [])
  return {
    storyCount: fp('stories'),
    storyParts,
    storySubline,
    storyMetaLine,
    cardTotal: props.desktopOverview.cardCounts?.total ?? fp('cards'),
    cardAttributes: filters.attributeAvailable ? filters.attributes : [],
    eventCount: fp('events'),
    songCount: fp('songs'),
    hubChips: [
      { id: 'interactions', label: '通信', count: commSum, target: { section: 'interactions', mobileMode: 'personal' } },
      { id: 'honors', label: sectionLabel('honors'), count: Number.isInteger(cc.honors) ? cc.honors : null, target: { section: 'honors' } },
      { id: 'costumes', label: sectionLabel('costumes'), count: Number.isInteger(cc.costumes) ? cc.costumes : null, target: { section: 'costumes' } },
      { id: 'collections', label: sectionLabel('collections'), count: Number.isInteger(cc.items) ? cc.items : null, target: { section: 'collections' } },
      { id: 'live', label: sectionLabel('live'), count: null, target: { section: 'live' } },
      { id: 'studio', label: sectionLabel('studio'), count: null, target: { section: 'studio' } },
    ],
  }
})
const portalStorySnippets = computed(() => (collections.value.stories || []).map(story => ({
  id: story.id,
  group: storyGroup(story),
  title: storyTitle.title(story.id, story.title, story.domain),
  titlePending: storyTitle.pending(),
  subtitle: overviewStorySubtitle(story),
  excerpt: story.summary ? storyTitle.synopsis(story.id, story.summary) : '',
  excerptPending: Boolean(story.summary) && storyTitle.synopsisPending(),
  castLabel: story.cast?.length ? story.cast.slice(0, 3).map(person => person.name).join('、') + (story.cast.length > 3 ? ` 等${story.cast.length}人` : '') : '',
  target: story.target,
})))

const songs = computed(() => props.desktopOverview.songs || [])
const stories = computed(() => (collections.value.stories || []).filter(row => storyTab.value === 'all' || storyGroup(row) === storyTab.value).slice(0, 4))
const idolById = computed(() => new Map((props.idols || []).map(row => [row.id, row])))
const storyRows = computed(() => stories.value.map(story => ({
  story,
  visual: resolveStoryRowVisual(story, { idolById: idolById.value }),
})))
const STORY_VISUAL_ICONS = { cake: Cake, phone: Phone, sparkles: Sparkles }
const storyVisualIcon = name => STORY_VISUAL_ICONS[name] || BookOpen
const events = computed(() => collections.value.events || props.desktopOverview.events || [])
const storyTotal = computed(() => storyTabs.value.find(tab => tab.id === storyTab.value)?.count || 0)
const songTotal = computed(() => props.desktopOverview.songCounts?.all ?? footprints.value.find(row => row.id === 'songs')?.value ?? 0)
const eventTotal = computed(() => footprints.value.find(row => row.id === 'events')?.value || 0)
const query = computed(() => props.globalSearch.query || '')
const searchResults = computed(() => props.globalSearch.results || [])
const searchGroups = computed(() => ['idols', 'cards', 'songs', 'stories'].map(domain => {
  const rows = searchResults.value.filter(result => result.domain === domain)
  return { domain, total: rows.length, rows: rows.slice(0, 6) }
}).filter(group => group.total > 0))
const preferredName = computed(() => props.idolName(props.preferredReference?.idolCode, props.preferredReference?.displayName) || props.preferredReference?.displayName || '')
const quickSearchTerms = computed(() => props.preferredReference?.actionable
  ? [...new Set([props.desktopOverview.preferredUnitName, preferredName.value].filter(value => typeof value === 'string' && value.trim()))] : [])
const unitLogoUrl = computed(() => props.desktopOverview.preferredUnitCode ? getUnitLogoUrl(props.desktopOverview.preferredUnitCode) : '')
// The 担当 hero on phones: the idol's light wash, ink and light (idolStageLight keeps every colour
// readable), the autograph behind the figure, and the figure placed by where the person stands in the
// picture (idolVisualFocus) rather than by the picture's edge.
const HERO_FIGURE_HEIGHT = 300
const heroStyle = computed(() => {
  if (!props.preferredReference?.actionable) return undefined
  const light = idolStageLight(props.preferredReference.accentColor)
  const portrait = activePortrait.value
  const focus = portrait ? idolVisualFocus.focusX[portrait.url] ?? 0.5 : 0.5
  const width = portrait?.width && portrait?.height ? HERO_FIGURE_HEIGHT * portrait.width / portrait.height : HERO_FIGURE_HEIGHT * 0.66
  return {
    '--hero-wash': light?.wash, '--hero-ink': light?.ink, '--hero-light': light?.light,
    '--hero-figure-left': `calc(76% - ${Math.round(focus * width)}px)`,
  }
})
const unitLogoFailed = ref(false)
// Unit tiles whose logo failed keep the name in its place instead of a broken-image mark.
const failedUnitLogos = reactive(new Set())
// A tile's logo and member avatars load when it nears the viewport: sixteen logos and 49 avatars at
// once took the first screen's bandwidth on phones (native lazy loading starts 1250–2500 px ahead).
// The first row's logos are the Portal's largest first-screen images.
const unitTiles = ref([])
const nearUnits = useNearViewportKeys(unitTiles)
// The first two rows are on the first screen at every width; they need not wait for the observer's
// first callback (after layout and paint), which delays their requests on a slow phone.
const FIRST_SCREEN_UNITS = 6
const unitNear = (id, index) => index < FIRST_SCREEN_UNITS || nearUnits.has(id)
watch(unitLogoUrl, () => { unitLogoFailed.value = false })
function formatCount(value) { return typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('zh-CN') : '—' }
function domainLabel(domain) { return { cards: '卡片', songs: '歌曲', idols: '偶像', stories: '故事' }[domain] || '档案' }
</script>

<style scoped>
/* A title still waiting for its translation keeps its place but stays hidden (no Japanese flash). */
.is-title-pending { visibility:hidden; }
/* The archive portal on the programme layout. One stylesheet, one order: base, toolbar and search,
   the footprint and the phone directory, the 担当 hero and featured cards, then the sections.
   Sections sit on the paper under a heading and a rule; only controls, the search popover and the
   art carry a surface. Component layout follows the page's own width (container portal); the
   viewport tiers decide only the shell-level rows (toolbar, phone directory). */
.portal-overview-scroll { position:relative;z-index:2;width:100%;height:100%;min-height:0;overflow:auto;scrollbar-width:thin; }
.portal-overview {
  --portal-accent:color-mix(in srgb,var(--portal-idol-color,var(--gs-mint)) 36%,var(--gs-ink));
  --portal-tint:color-mix(in srgb,var(--portal-idol-color,var(--gs-mint)) 7%,var(--gs-surface));
  --portal-line:color-mix(in srgb,var(--portal-idol-color,var(--gs-mint)) 15%,var(--gs-line));
  container:portal / inline-size;box-sizing:border-box;width:min(1264px,100%);min-width:0;margin:0 auto;padding:var(--gs-space-7) var(--gs-space-8) var(--gs-space-9);color:var(--gs-ink);font-family:var(--gs-font-directory);font-size:var(--gs-text-ui);line-height:1.6;
}
.portal-overview *, .portal-overview-scroll { box-sizing:border-box; }
.portal-overview button, .portal-overview input { font:inherit; }
.portal-overview button { cursor:pointer; }
.portal-overview button:disabled { cursor:default;color:var(--gs-ink-3); }
.portal-overview button:focus-visible, .portal-overview input:focus-visible, .portal-overview :deep(.domain-media-preview button:focus-visible) { outline:var(--gs-focus-ring) solid var(--gs-mint);outline-offset:var(--gs-focus-offset); }
.overview-visually-hidden { position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap; }

/* Toolbar: 资料馆 / scope · search · tools. */
/* The same 61px row as every page's title row (and the sidebar's brand row): pinned, full width, one hairline under it. */
.overview-toolbar { position:sticky;top:0;z-index:8;display:grid;grid-template-columns:auto minmax(180px,1fr) auto;align-items:center;gap:var(--gs-space-6);height:61px;padding:0 var(--gs-space-6) 0 var(--gs-gutter);border-bottom:1px solid var(--gs-line);background:var(--gs-paper); }
.overview-brand { display:flex;align-items:center;gap:var(--gs-space-5);min-width:0;align-self:stretch; }
.overview-brand h1 { margin:0;font-size:var(--gs-text-section);font-weight:var(--gs-weight-bold);line-height:1.3;white-space:nowrap; }
.overview-brand h1:focus { outline:none; }
.overview-lens { min-width:0;max-width:100%;align-self:stretch;height:100%;border-bottom:0;gap:var(--gs-space-5); }
.overview-lens :deep(.gs-tab) { height:100%;min-height:0; }
.overview-lens-name { display:block; max-width:140px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.overview-toolbar-actions { display:flex;align-items:center;justify-content:flex-end;gap:var(--gs-space-1); }
.overview-toolbar-actions :deep(.archive-language-switch) { border:0;padding:0;background:transparent; }

.overview-search { position:relative;justify-self:end;width:100%;max-width:288px;min-width:0; }
.overview-search-results { position:absolute;z-index:12;top:44px;right:0;width:min(620px,calc(100vw - 96px));max-height:min(560px,calc(100dvh - 160px));overflow:auto;overscroll-behavior:contain;padding:var(--gs-space-3) var(--gs-space-5);border-radius:var(--gs-radius-panel);background:var(--gs-surface);box-shadow:var(--gs-shadow-float); }
.overview-search-head { display:flex;align-items:flex-start;justify-content:space-between;gap:var(--gs-space-3);margin-bottom:var(--gs-space-2); }
.overview-search-head-label { align-self:center;color:var(--gs-ink-3);font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold); }
.overview-search-collapse { display:inline-flex;flex:none;align-items:center;gap:var(--gs-space-1);min-height:var(--gs-control-compact);padding:0 var(--gs-space-3);border:0;border-radius:var(--gs-radius-control);background:transparent;color:var(--gs-ink-3);white-space:nowrap; }
.overview-search-shortcuts { display:flex;flex:1;flex-wrap:wrap;align-items:center;gap:var(--gs-space-2);min-width:0;margin:0;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-search-shortcuts > button { min-height:var(--gs-control-compact);padding:0 var(--gs-space-4);border:1px solid var(--gs-line);border-radius:var(--gs-radius-pill);background:var(--gs-surface);color:var(--gs-ink-2);font-size:var(--gs-text-meta);overflow-wrap:anywhere; }
.overview-search-total { margin:var(--gs-space-3) 0;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-search-results ul { margin:0;padding:0;list-style:none; }
.overview-result-group + .overview-result-group { margin-top:var(--gs-space-3);padding-top:var(--gs-space-3);border-top:1px solid var(--gs-line); }
.overview-result-group > header { display:flex;align-items:center;justify-content:space-between;gap:var(--gs-space-4); }
.overview-result-group h3 { margin:0;font-size:var(--gs-text-subtitle);font-weight:var(--gs-weight-semibold); }
.overview-result-group h3 > span { margin-left:var(--gs-space-3);color:var(--gs-ink-3);font-size:var(--gs-text-meta);font-weight:var(--gs-weight-regular); }
.overview-result-group > header > button { display:flex;align-items:center;gap:var(--gs-space-2);min-height:var(--gs-control-touch);padding:0;border:0;background:transparent;color:var(--gs-ink-2);font-size:var(--gs-text-ui); }
.overview-search-results li { display:flex;align-items:center;gap:var(--gs-space-4);min-width:0;padding:var(--gs-space-3) 0; }
.overview-search-results li + li { border-top:1px solid var(--gs-line); }
.overview-search-results li > button { display:flex;flex:1;align-items:center;justify-content:space-between;gap:var(--gs-space-5);min-width:0;min-height:var(--gs-control-touch);padding:0;border:0;background:transparent;color:inherit;text-align:left; }
.overview-search-results li > button > svg { flex:none;color:var(--gs-ink-3); }
.overview-result-copy { display:grid;min-width:0; }
.overview-result-copy small, .overview-result-copy > span { color:var(--gs-ink-3);font-size:var(--gs-text-meta);overflow-wrap:anywhere; }
.overview-result-copy strong { font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);overflow-wrap:anywhere; }
.overview-result-kind { display:grid;place-items:center;flex:none;width:var(--gs-control-touch);height:var(--gs-control-touch);color:var(--gs-ink-3); }
.overview-result-avatar { display:grid;place-items:center;flex:none;width:44px;height:44px; }
.overview-result-image { margin:0; }
.overview-result-image :deep(img) { border-radius:var(--gs-radius-media); }

/* Footprint slots remain in DOM for SSR & assistive tech, hidden visually now that the Bauhaus mosaic owns this space. */
.overview-footprint { position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap; }

.overview-search-summary-bar { display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--gs-space-2) var(--gs-space-4);margin-bottom:var(--gs-space-3); }
.overview-search-summary-bar .overview-search-total { margin:0; }
.overview-search-full-link { display:inline-flex;align-items:center;gap:var(--gs-space-1);min-height:var(--gs-control-compact);padding:0 var(--gs-space-3);border:0;border-radius:var(--gs-radius-control);background:var(--gs-mint-wash);color:var(--gs-mint-ink);font:inherit;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold);cursor:pointer; }
.overview-search-empty-box { display:grid;justify-items:start;gap:var(--gs-space-2);padding:var(--gs-space-2) 0; }
.overview-status, .overview-empty { margin:0;padding:var(--gs-space-4) 0;color:var(--gs-ink-3);font-size:var(--gs-text-ui); }
.overview-error { margin:0;padding:var(--gs-space-4) 0;font-size:var(--gs-text-ui); }
.overview-error button, .overview-error > button { min-height:var(--gs-control-touch);margin-left:var(--gs-space-4);padding:0 var(--gs-space-4);border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-surface);color:var(--gs-ink);font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);cursor:pointer; }

/* Sections: heading and count on one baseline over a rule, the directory link at the end. */
.overview-panel { min-width:0;margin-top:var(--gs-space-section); }
.overview-section-heading { display:flex;align-items:baseline;justify-content:space-between;gap:var(--gs-space-4);margin-bottom:var(--gs-space-4);padding-bottom:var(--gs-space-3);border-bottom:1px solid var(--gs-rule); }
.overview-section-heading h2, .overview-section-heading h3 { margin:0;font-size:var(--gs-text-section);font-weight:var(--gs-weight-bold);line-height:1.4; }
.overview-section-heading h2 > small, .overview-section-heading h3 > small { margin-left:var(--gs-space-3);color:var(--gs-ink-3);font-size:var(--gs-text-meta);font-weight:var(--gs-weight-regular); }
.overview-section-heading button, .overview-heading-actions { display:flex;flex:none;align-items:center;gap:var(--gs-space-2); }
.overview-section-heading button { flex-shrink:0;white-space:nowrap;min-height:var(--gs-control-compact);padding:0;border:0;background:transparent;color:var(--gs-ink-2);font-size:var(--gs-text-ui); }
.overview-heading-actions { gap:var(--gs-space-5); }
/* Chips inside a heading row: one quiet pill row between the title and its actions, scrolling when it
   runs out of room. Each chip opens the directory filtered by it. */
/* The chip row keeps a focus-ring margin inside its scroller but adds no height: a heading with chips is
   exactly as tall as one without, so the lists under two side-by-side headings start on one line. */
.overview-heading-chips { display:flex;flex:1;gap:var(--gs-space-2);min-width:0;overflow-x:auto;margin-block:calc(-1 * var(--gs-space-1));padding:var(--gs-space-1);scrollbar-width:none; }
.overview-heading-chips.has-overflow { -webkit-mask-image:linear-gradient(to right, black calc(100% - var(--gs-space-6)), transparent 100%);mask-image:linear-gradient(to right, black calc(100% - var(--gs-space-6)), transparent 100%); }
.overview-heading-chips::-webkit-scrollbar { display:none; }
.overview-section-heading .overview-heading-chips.overview-story-tabs { margin:calc(-1 * var(--gs-space-1)) 0; }
/* Chips are text, not pills (线框减法册 rule 2): no frame or fill on the heading rule; a chosen tab is ink
   with the mint underline, the card filters are plain links into the card directory. */
.overview-section-heading .overview-heading-chips button { flex:none;gap:0;padding:0 var(--gs-space-2);border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--gs-ink-2);font-size:var(--gs-text-meta);white-space:nowrap; }
.overview-heading-chips button small { margin-left:var(--gs-space-2);color:var(--gs-ink-3);font-weight:var(--gs-weight-regular);font-variant-numeric:tabular-nums; }
.overview-section-heading .overview-heading-chips button[aria-pressed=true] { border-bottom-color:var(--gs-mint);color:var(--gs-ink);font-weight:var(--gs-weight-semibold); }
.overview-section-heading .overview-heading-chips button[aria-pressed=true] small { color:var(--gs-ink-3); }
.overview-section-heading .overview-heading-chips .is-attribute { color:var(--attribute);font-weight:var(--gs-weight-semibold); }
.overview-heading-chips .is-attribute::before { content:"";flex:none;width:15px;height:15px;margin-right:4px;background:var(--attribute-icon) center / contain no-repeat; }
.overview-heading-chips button:disabled { opacity:.55;cursor:default; }
.overview-section-heading .overview-shuffle { color:var(--gs-ink-2); }

/* Featured: symmetric Hero + Bauhaus Mosaic pair across both Idol and Global views. */
.overview-featured { display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gs-space-6);margin-top:var(--gs-space-4);--idol-soft-bg:color-mix(in srgb,var(--hero-wash,var(--gs-mint-wash)) 75%,var(--gs-surface));--idol-ink:var(--hero-ink,var(--gs-mint-ink)); }
.overview-personal { min-width:0; }
.overview-song-list + :deep(.archive-continuation), .overview-story-list + :deep(.archive-continuation), .overview-event-grid + :deep(.archive-continuation) { border-top:0; }
@container portal (min-width:981px) {
  .overview-content-grid .overview-event-grid { grid-template-columns:repeat(2,minmax(0,1fr));column-gap:var(--gs-space-8); }
}
.overview-personal { position:relative;display:flex;flex-direction:column;gap:var(--gs-space-3); }
/* The hero is artwork: the idol's light wash, the autograph in the idol's ink behind the figure,
   the figure placed by where the person stands. It gets the media radius and nothing else. */
.overview-identity { position:relative;height:228px;overflow:hidden;border-radius:var(--gs-radius-panel);background:radial-gradient(circle at 76% 62%,var(--gs-surface) 0,var(--hero-wash,var(--gs-paper)) 58%); }
.overview-portrait-slot { position:absolute;inset:0; }
.overview-idol-art { position:absolute;left:var(--hero-figure-left,40%);bottom:-40px;z-index:2;width:auto;max-width:none;height:300px;object-fit:contain;mask-image:linear-gradient(#000 85%,transparent);-webkit-mask-image:linear-gradient(#000 85%,transparent);filter:drop-shadow(6px 4px 0 color-mix(in oklab,var(--hero-ink,var(--gs-ink)) 24%,transparent)); }
.overview-identity-copy { position:relative;z-index:3;display:flex;flex-direction:column;width:170px;padding:var(--gs-space-6) var(--gs-space-5); }
.overview-eyebrow { order:0;margin:0;color:var(--hero-ink,var(--gs-ink-3));font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold); }
.overview-unit-name { order:1;display:flex;align-items:center;margin:var(--gs-space-3) 0 0;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-unit-name > img { width:auto;max-width:112px;height:28px;object-fit:contain;object-position:left center; }
.overview-identity-copy h2 { order:2;margin:6px 0 4px;font-size:var(--gs-text-section);font-weight:var(--gs-weight-bold);line-height:1.25;overflow-wrap:anywhere; }
.overview-kana { order:3;margin:0;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
/* The way home sits on the art like the player's controls: a surface pill. */
.overview-home-action { position:absolute;bottom:var(--gs-space-5);left:var(--gs-space-5);z-index:4;display:inline-flex;align-items:center;gap:2px;min-height:var(--gs-control-compact);padding:0 var(--gs-space-4);border:0;border-radius:var(--gs-radius-pill);background:color-mix(in srgb, var(--gs-surface) 88%, transparent);color:var(--gs-ink);font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold);box-shadow:var(--gs-shadow-float); }
.overview-home-voices { margin-left:6px;color:var(--gs-ink-3);font-weight:var(--gs-weight-regular);font-variant-numeric:tabular-nums; }

/* Global view: the unit matrix, in each unit's own colour. */
.overview-unit-hub { margin-top:var(--gs-space-section); }
/* 16 units as an 8 x 2 hairline grid: logo and the members' group-ring faces, no per-unit background colour. */
.overview-unit-matrix { display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:0;border-top:1px solid var(--gs-line);border-left:1px solid var(--gs-line); }
@media (max-width:1100px) { .overview-unit-matrix { grid-template-columns:repeat(4,minmax(0,1fr)); } }
.overview-unit-tile { position:relative;container:unit-tile / inline-size;min-width:0;height:104px;overflow:hidden;border-right:1px solid var(--gs-line);border-bottom:1px solid var(--gs-line);background:transparent; }
.overview-unit-tile.is-placeholder { --unit-color:var(--gs-ink-3); }
.overview-unit-logo { display:grid;place-items:center;width:100%;height:100%;padding:10px 12px 40px;border:0;border-radius:inherit;background:transparent; }
.overview-unit-logo img { grid-area:1 / 1;width:100%;height:100%;max-width:118px;object-fit:contain; }
/* The unit name holds the logo's place until the logo arrives (imageReveal keeps it transparent
   till then), so a cold first screen reads as sixteen named units rather than empty frames. */
.overview-unit-title { grid-area:1 / 1;max-width:100%;overflow:hidden;color:var(--gs-ink-2);font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);text-overflow:ellipsis;white-space:nowrap;transition:opacity var(--gs-motion-enter) var(--gs-ease-out); }
.overview-unit-logo:has(img[data-gs-loaded]) .overview-unit-title { opacity:0; }
.overview-unit-members { position:absolute;right:0;bottom:8px;left:0;display:flex;justify-content:center;gap:3px; }
.overview-unit-members button { padding:0;border:0;border-radius:50%;background:transparent; }
/* Members sit side by side while they fit; a narrow tile with four or more overlaps them. */
@container unit-tile (max-width:150px) {
  .overview-unit-members { --idol-avatar-override-size:24px; }
  .overview-unit-members:has(> :nth-child(4)) { gap:0;--idol-avatar-override-size:22px; }
  .overview-unit-members:has(> :nth-child(4)) :deep(.idol-avatar-shell) { box-shadow:0 0 0 1.5px var(--gs-paper); }
  .overview-unit-members:has(> :nth-child(4)) button + button { margin-left:-6px; }
}

/* Content sections. Stories and music share a row on wide pages; the events follow full width. */
.overview-content-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:var(--gs-space-8); }
.overview-events { grid-column:1 / -1; }

/* Filter chips: stories by kind. One scrolling row. */
.overview-story-tabs { display:flex;gap:var(--gs-space-5);overflow-x:auto;margin:0 0 var(--gs-space-2);padding:0;scrollbar-width:none; }
.overview-story-tabs button { flex:none;min-height:var(--gs-control-compact);padding:0 var(--gs-space-1);border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--gs-ink-3);font-size:var(--gs-text-ui);white-space:nowrap; }
.overview-story-tabs button[aria-pressed=true] { border-bottom-color:var(--gs-selected-line);color:var(--gs-ink);font-weight:var(--gs-weight-semibold); }
.overview-story-tabs small { margin-left:var(--gs-space-2);color:var(--gs-ink-3);font-weight:var(--gs-weight-regular);font-variant-numeric:tabular-nums; }

/* Rows: picture, title and one line of meta, split by hairlines; the whole row opens. */
.overview-song-list, .overview-story-list { display:grid; }
.overview-song, .overview-story { display:flex;align-items:center;gap:var(--gs-space-4);min-width:0;padding:var(--gs-space-4) 0;border-bottom:1px solid var(--gs-line); }
.overview-song-cover { flex:none; }
.overview-song-copy { flex:1;min-width:0; }
.overview-song-detail { display:grid;gap:2px;width:100%;min-width:0;min-height:var(--gs-control-touch);padding:0;border:0;background:transparent;color:inherit;text-align:left; }
.overview-song strong, .overview-story strong { font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);line-height:1.5;overflow-wrap:anywhere; }
.overview-event strong { font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
.overview-event small { overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
.overview-song small, .overview-story small, .overview-event small { color:var(--gs-ink-3);font-size:var(--gs-text-meta);overflow-wrap:anywhere; }
/* Relation labels are meta, not badges. */
.overview-relation { color:var(--gs-ink-2) !important; }
.overview-stage-button { display:grid;flex:none;place-items:center;width:var(--gs-control-touch);height:var(--gs-control-touch);padding:0;border:0;border-radius:var(--gs-radius-control);background:transparent;color:var(--gs-ink-2); }
.overview-song-image, .overview-story-image, .overview-event-image { position:relative;display:flex;flex:none;align-items:center;justify-content:center;margin:0;padding:0;border:0;border-radius:var(--gs-radius-media);overflow:hidden;background:var(--gs-line); }
.overview-song-image { width:56px;height:56px; }
.overview-story-visual { display:grid;place-items:center;flex:none;width:64px;color:var(--gs-ink-3); }
.overview-story-image { width:64px;height:36px; }
.overview-story-image > img { display:block;width:100%;height:100%;margin:0;object-fit:cover; }
.overview-story-unit-logo { display:grid;place-items:center;width:64px;height:36px;padding:var(--gs-space-1) var(--gs-space-2);border:1px solid var(--gs-line);border-radius:var(--gs-radius-media);background:var(--gs-surface);box-sizing:border-box; }
.overview-story-unit-logo img { width:100%;height:100%;object-fit:contain; }
.overview-story-badge { display:grid;place-items:center;width:38px;height:38px;border:1px solid var(--gs-line);border-radius:50%;background:var(--gs-surface);color:var(--gs-ink-2); }
.overview-event-image { width:132px;height:72px;background:var(--gs-paper); }
.overview-song-image:deep(img) { display:block;width:100%;height:100%;margin:0;object-fit:cover; }
/* Banners are about 47:25.5 with their text at the edge: show the whole picture instead of cropping it. */
.overview-event-image:deep(img) { display:block;width:100%;height:100%;margin:0;object-fit:contain; }
.overview-song-image:deep(.domain-resource-empty), .overview-event-image:deep(.domain-resource-empty) { display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:0;margin:0;background:transparent;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-song-image:deep(.domain-resource-empty span), .overview-song-image:deep(figcaption) { display:none; }
.overview-event-image:deep(figcaption) { position:absolute;inset:auto var(--gs-space-3) var(--gs-space-2);margin:0;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.portal-overview :deep(.domain-media-preview button) { min-height:var(--gs-control-touch);padding:0 var(--gs-space-3);border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-surface);color:var(--gs-ink-2);font-size:var(--gs-text-ui); }
.overview-song-image:deep(button) { width:var(--gs-control-touch);padding:0;font-size:var(--gs-text-meta); }
.overview-story > button, .overview-event > button { display:flex;flex:1;align-items:center;justify-content:space-between;gap:var(--gs-space-4);min-width:0;min-height:var(--gs-control-touch);padding:0;border:0;background:transparent;color:inherit;text-align:left; }
.overview-story > button > span, .overview-event > button > span { display:grid;gap:2px;min-width:0; }
.overview-story-copy { flex:1; }
.overview-story > button > svg, .overview-event > button > svg { flex:none;color:var(--gs-ink-3); }
.overview-story > button > .overview-story-cast { display:flex;flex:none;align-items:center;gap:0; }
.overview-story-cast :deep(.idol-avatar-shell) { box-shadow:0 0 0 1.5px var(--gs-paper); }
.overview-story-cast :deep(.idol-avatar-shell + .idol-avatar-shell) { margin-left:-6px; }
.overview-story .overview-story-cast > small { margin-left:var(--gs-space-2);color:var(--gs-ink-3);font-size:var(--gs-text-meta);font-variant-numeric:tabular-nums; }
.overview-event-grid { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:var(--gs-space-6); }
.overview-event { display:flex;align-items:center;gap:var(--gs-space-4);min-width:0;padding:var(--gs-space-4) 0;border-bottom:1px solid var(--gs-line); }

/* Scope dialog and footer. */
.overview-dialog-note { margin:0 0 var(--gs-space-4);color:var(--gs-ink-3);font-size:var(--gs-text-ui); }
.overview-scope-actions { display:grid;grid-template-columns:1fr 1fr;gap:var(--gs-space-4);margin-bottom:var(--gs-space-5); }
.overview-scope-actions button { display:flex;align-items:center;justify-content:center;gap:var(--gs-space-3);min-height:52px;border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-surface);color:var(--gs-ink);font:inherit; }
.overview-scope-actions button[aria-pressed=true] { border-color:var(--gs-selected-line);background:var(--gs-selected-bg);color:var(--gs-selected-ink); }
.overview-footer { margin-top:var(--gs-space-section);padding:var(--gs-space-5) 0;border-top:1px solid var(--gs-line);color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-footer-link { min-height:var(--gs-control-touch);padding:0;border:0;background:none;color:var(--gs-mint-ink);font:inherit;text-decoration:underline;text-underline-offset:3px; }

@media (hover:hover) and (pointer:fine) {
  .overview-heading-chips button:not(:disabled):hover, .overview-story-tabs button:hover { color:var(--gs-ink); }
  .overview-section-heading button:hover, .overview-search-results li > button:hover { color:var(--gs-ink); }
  .overview-song-detail:hover strong, .overview-story > button:hover strong, .overview-event > button:hover strong { color:var(--gs-ink); }
  .overview-stage-button:hover, .overview-home-action:hover { color:var(--gs-ink); }
  .overview-unit-tile:hover { background:var(--gs-hover); }
}

/* Narrow page (the shell's middle tier or a phone): stacked Hero + Mosaic. */
@container portal (max-width:980px) {
  .overview-chip-heading { flex-wrap:wrap;row-gap:var(--gs-space-2); }
  .overview-chip-heading .overview-heading-chips { order:3;flex-basis:100%;margin:0 calc(-1 * var(--gs-space-1)); }
  .overview-featured { grid-template-columns:minmax(0,1fr);gap:var(--gs-space-6); }
  .overview-personal { display:flex;flex-direction:column;align-items:stretch; }
  .overview-content-grid { grid-template-columns:minmax(0,1fr); }
  .overview-event-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@container portal (min-width:720px) {
  .overview-featured { grid-template-columns:repeat(2,minmax(0,1fr));column-gap:var(--gs-space-8);align-items:stretch;margin-top:var(--gs-space-4); }
  .overview-featured .overview-identity { flex:1;height:auto;min-height:228px; }
  .overview-featured .overview-personal { display:flex;flex-direction:column;align-items:stretch;gap:var(--gs-space-3); }
}
@container portal (max-width:640px) {
  .overview-personal { display:flex;align-items:stretch; }
  .overview-unit-matrix { grid-template-columns:repeat(4,minmax(0,1fr)); }
  .overview-unit-tile { height:84px; }
  .overview-event-grid { grid-template-columns:minmax(0,1fr); }
  .overview-event-image { width:116px;height:63px; }
  .overview-scope-actions { grid-template-columns:minmax(0,1fr); }
  .overview-section-heading h2, .overview-section-heading h3 { font-size:var(--gs-text-subtitle); }
}

/* Shell tiers. Middle and phone: tighter gutters, the search on its own row. */
@media (min-width:761px) {
  .overview-heading-chips { flex-wrap:wrap;overflow-x:visible; }
  .overview-heading-chips.has-overflow { -webkit-mask-image:none;mask-image:none; }
  .overview-story-tabs { flex-wrap:wrap;gap:var(--gs-space-2) var(--gs-space-5);overflow-x:visible; }
}
@media (max-width:1100px) {
  .portal-overview { padding:var(--gs-space-5); }
}
/* Phones have no sidebar: 资料馆 and tools on row 1, underline lens on row 2, floating search on row 3. */
@media (max-width:760px) {
  .portal-overview { padding:var(--gs-space-3) var(--gs-space-5) var(--gs-space-8); } /* the same 16px side margin as the other pages */
  .overview-personal { display:flex;align-items:stretch; }
  .overview-toolbar { position:static;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:minmax(var(--gs-control-touch),auto);row-gap:0;align-items:center;height:auto;padding:var(--gs-space-3) var(--gs-space-5) 0;border-bottom:0; }
  .overview-brand { display:contents; }
  .overview-brand h1 { align-self:center; }
  .overview-toolbar-actions { grid-column:3;grid-row:1; }
  .overview-lens { grid-column:1 / -1;grid-row:2;justify-self:stretch;width:100%;height:var(--gs-control-touch);margin-top:var(--gs-space-2);border-bottom:1px solid var(--gs-line);gap:var(--gs-space-6); }
  .overview-lens :deep(.gs-tab) { min-height:var(--gs-control-touch); }
  .overview-toolbar > .overview-search { grid-column:1 / -1;grid-row:3;max-width:none;margin-top:var(--gs-space-4); }
  .overview-search-results { width:100%;top:calc(var(--gs-control-touch) + var(--gs-space-2)); }
  .overview-panel { margin-top:var(--gs-space-8); }
  .overview-featured { margin-top:var(--gs-space-3);gap:var(--gs-space-6); }
  .overview-unit-matrix { grid-template-columns:repeat(4,minmax(0,1fr)); }
  .overview-unit-tile { height:68px; }
  .overview-unit-logo { padding:var(--gs-space-3); }
  .overview-unit-logo img { max-width:92px; }
  .overview-unit-members { display:none; }
  .overview-story-tabs button, .overview-search-shortcuts > button, .overview-section-heading button { min-height:var(--gs-control-touch); }
}
@media (prefers-reduced-motion:reduce) { .portal-overview :where(button, a) { transform:none !important; } }
</style>
