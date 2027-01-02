<template>
  <div class="reader-workspace-controls" :class="{ 'has-rail': segments.length > 1 || hasChapters }" :style="{ '--reader-size': readerSize + 'px' }">
    <!-- One language choice in the reader: the text's own (原文 / 译文 / 双语). The archive-wide
         switch for names and descriptions is hidden here so the two do not nest. -->
    <header class="reader-compact-header">
      <button class="icon-button" :aria-label="returnLabel" :title="returnLabel" @click="emit('back')"><ArrowLeft :size="20" aria-hidden="true" /></button>
      <div class="reader-header-heading">
        <h1 ref="heading" tabindex="-1"><button class="reader-title-button" :disabled="!(hasChapters || hasDirectory)" :aria-expanded="panel === 'directory' || panel === 'chapters'" aria-haspopup="dialog" @click="openPanel('directory', $event)"><span v-if="birthday && mode !== 'original'" class="reader-heading-birthday" :class="{ 'is-title-pending': titlePending }"><strong class="bday-name">{{ birthday.name }}</strong><small class="bday-sub">{{ birthdaySubtitle }}</small></span><span class="reader-heading-text" :class="{ 'hide-on-phone': birthday && mode !== 'original' }"><template v-if="!birthday && !headingContext?.extra && chapterLabel">{{ chapterLabel }} · </template><span :class="{ 'is-title-pending': titlePending }">{{ headerLead }}<span v-if="headerTail" class="opening-tail">{{ headerTail }}</span></span></span><ChevronDown v-if="hasChapters || hasDirectory" class="reader-title-chevron" :size="16" aria-hidden="true" /></button></h1>
        <div v-if="$slots.context" class="reader-context-inline"><slot name="context" /></div>
      </div>
      <div class="phone-tools">
        <button class="mobile-lang" :aria-label="'正文语言：' + currentMode.label + '，切换语言'" @click="cycleLanguage">{{ currentMode.label }}</button>
        <button class="icon-button reader-mobile-search" :disabled="!searchable" aria-label="篇内查找" @click="openPanel('search', $event)"><Search :size="18" aria-hidden="true" /></button>
      </div>
      <div class="reader-header-tools">
        <button v-if="hasDirectory || hasChapters" class="toolbar-directory icon-button" aria-label="目录" title="目录" aria-haspopup="dialog" :aria-expanded="panel === 'directory' || panel === 'chapters'" @click="openPanel('directory', $event)"><ListOrdered :size="19" aria-hidden="true" /></button>
        <GsSegmented compact aria-label="正文语言" :options="modes" :model-value="mode" @update:model-value="emit('mode', $event)" />
        <div class="compact-themes" role="group" aria-label="阅读主题"><button v-for="theme in READER_THEMES" :key="theme.id" :title="theme.label" :aria-label="theme.label" :aria-pressed="readerTheme === theme.id" @click="setReaderTheme(theme.id)"><span :style="{background:theme.swatch}" /></button></div>
        <button class="icon-button" :disabled="!searchable" aria-label="篇内查找" title="篇内查找" @click="openPanel('search', $event)"><Search :size="19" aria-hidden="true" /></button>
        <button class="icon-button" aria-label="正文字号" title="正文字号" aria-haspopup="dialog" @click="openPanel('size', $event)"><Type :size="18" aria-hidden="true" /></button>
        <button class="icon-button" aria-label="P 名字" title="P 名字" @click="openPanel('producer', $event)"><UserRound :size="19" aria-hidden="true" /></button>
      </div>
    </header>
    <div class="reader-frame">
      <!-- Wide readers: the chapter directory stays on the left and the text column is centred beside it. -->
      <ReaderTocRail v-if="segments.length > 1 || hasChapters" class="reader-rail" :title="title" :title-pending="titlePending" :birthday="birthday" :chapter-label="headingContext?.label || chapterLabel" :segments="segments" :active-document-id="activeDocumentId" :chapter-navigation="chapterNavigation" :allow-unlinked="allowUnlinked" @select="emit('select', $event)" @chapter="emit('chapter', $event)">
        <template v-if="$slots.context" #context><slot name="context" /></template>
      </ReaderTocRail>
      <div class="reader-main" @scroll.capture.passive="onReadingScroll">
        <slot />
      </div>
    </div>
    <nav class="reader-floating-dock" :class="{ 'is-single': !hasDirectory && !hasChapters, 'is-tucked': dockTucked && !panel }" aria-label="阅读浮动导航">
      <button v-if="segments.length > 1" class="icon-button" :disabled="!previousSegment" :aria-label="previousTitle || '已到开头'" :title="previousTitle || '已到开头'" @click="emit('select', previousSegment)"><ChevronLeft :size="21" aria-hidden="true" /></button>
      <button v-if="hasDirectory || hasChapters" class="dock-directory" :aria-label="[activeLabel, position, '目录'].filter(Boolean).join(' ')" aria-haspopup="dialog" :aria-expanded="panel === 'directory' || panel === 'chapters'" @click="openPanel('directory', $event)"><span class="dock-episode"><ListOrdered :size="14" aria-hidden="true" /><span>{{ activeLabel }}</span></span>
        <span v-if="position" class="dock-position" aria-hidden="true">{{ position }}</span>
        <span v-if="segments.length > 1" class="dock-track" aria-hidden="true"><span :style="{ width: progress }" /></span>
        </button>
      <button v-if="segments.length > 1" class="icon-button" :disabled="!nextSegment" :aria-label="nextTitle || '已到末尾'" :title="nextTitle || '已到末尾'" @click="emit('select', nextSegment)"><ChevronRight :size="21" aria-hidden="true" /></button>
      <button class="icon-button" aria-label="阅读设置" title="阅读设置" aria-haspopup="dialog" :aria-expanded="panel === 'settings' || panel === 'search'" @click="openPanel('settings', $event)"><Settings2 :size="19" aria-hidden="true" /></button>
    </nav>
    <dialog ref="dialog" class="reader-sheet gs-dialog-motion" :data-panel="shownPanel" :aria-label="panelTitle" @cancel.prevent="closePanel" @click="onBackdrop">
      <div class="reader-sheet-content">
        <header class="sheet-header"><h2>{{ panelTitle }}<small v-if="shownPanel === 'directory' && activePosition">{{ activePosition }}</small></h2><button class="icon-button" aria-label="关闭面板" @click="closePanel"><X :size="20" aria-hidden="true" /></button></header>
        <template v-if="shownPanel === 'directory' || shownPanel === 'chapters'">
          <div class="sheet-context">
            <div v-if="headingContext?.label" class="sheet-story">
              <small>{{ headingContext.label }}</small>
              <strong>{{ title }}</strong>
            </div>
            <strong v-else>{{ birthday?.name || [chapterLabel, title].filter(Boolean).join(' · ') }}</strong>
            <slot name="context" />
          </div>
          <ReaderStoryNavigation :segments="segments" :document-id="activeDocumentId" :chapter-navigation="chapterNavigation" :expand-chapters="true" :allow-unlinked="allowUnlinked" @select="selectSegment" @chapter="selectChapter" />
        </template>
        <template v-else>
          <ReaderSizeControl v-if="shownPanel === 'size'" />
          <ReaderControlBar v-if="shownPanel === 'settings' || shownPanel === 'producer'" :producer-only="shownPanel === 'producer'" :mode="mode" :searchable="searchable" @mode="emit('mode', $event)" @search="openPanel('search')" />
          <slot v-if="shownPanel === 'search'" name="search" />
        </template>
        <p v-if="panelNote" class="sheet-note">{{ panelNote }}</p>
      </div>
    </dialog>
  </div>
</template>
<script setup>
import { chapterLabel as presentChapter } from '../../presentation/chapterLabel.js'
import { computed, nextTick, onBeforeUnmount, ref, useSlots, watch } from 'vue'
import { Type, ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, ListOrdered, Search, Settings2, UserRound, X } from '@lucide/vue'
import ReaderSizeControl from './ReaderSizeControl.vue'
import GsSegmented from '../gs/GsSegmented.vue'
import ReaderControlBar from './ReaderControlBar.vue'
import ReaderStoryNavigation from './ReaderStoryNavigation.vue'
import ReaderTocRail from './ReaderTocRail.vue'
import { readerSize, READER_THEMES, readerTheme, setReaderTheme } from '../../presentation/ReaderTheme.js'
import { presentIdolEpisodeLabel } from '../../presentation/idolEpisodeLabel.js'
import { readerPosition, readerSegmentNeighbour } from '../../presentation/ReaderControls.js'
import { useSheetDrag } from '../../composables/useSheetDrag.js'
const props = defineProps({ headingContext:Object, birthday:Object, returnLabel:{type:String,default:"返回来源页"}, title:String, titlePending:Boolean, subtitle:String, segments:{type:Array,default:()=>[]}, documentId:String, activeDocumentId:String, chapterNavigation:{type:Object,default:null}, mode:String, searchable:{type:Boolean,default:true}, allowUnlinked:Boolean })
const emit = defineEmits(['back','chapter','select','mode'])
const modes = [{value:'original',label:'原文'},{value:'translation',label:'译文'},{value:'bilingual',label:'双语'}]
const currentMode = computed(() => modes.find(item => item.value === props.mode) || modes[0])
function cycleLanguage() {
  emit('mode', modes[(modes.indexOf(currentMode.value) + 1) % modes.length].value)
}
const dialog = ref(null), heading = ref(null), panel = ref(''), dockTucked = ref(false)
// On phones the panel is a bottom sheet: pulling it down closes it through closePanel (focus returns to the opener as usual).
useSheetDrag(dialog, { handle: '.sheet-header', onClose: () => closePanel() })
// What the sheet shows. It outlives panel by the exit fade (gs-motion.css) so a closing sheet keeps
// its content instead of flashing to the settings view; it then clears and the content unmounts.
const shownPanel = ref(''), SHEET_EXIT_MS = 160
let opener = null, releaseTimer = 0
const chapterLabel = computed(() => presentChapter(props.chapterNavigation?.chapters.find(chapter => chapter.id === props.chapterNavigation.chapterId)?.label || ''))
const previousSegment = computed(() => readerSegmentNeighbour(props.segments, props.activeDocumentId, -1, props.allowUnlinked))
const nextSegment = computed(() => readerSegmentNeighbour(props.segments, props.activeDocumentId, 1, props.allowUnlinked))
const previousTitle = computed(() => previousSegment.value && '上一段 · ' + segmentLabel(previousSegment.value))
const nextTitle = computed(() => nextSegment.value && '下一段 · ' + segmentLabel(nextSegment.value))
const slots = useSlots()
const hasDirectory = computed(() => props.segments.length > 1 || Boolean(slots.context))
const hasChapters = computed(() => props.chapterNavigation?.chapters.length > 1)
const segmentLabel = segment => presentIdolEpisodeLabel({sourceName:segment.label,format:'reader'})
const activeIndex = computed(() => props.segments.findIndex(segment => (segment.documentId || segment.episodeKey) === props.activeDocumentId))
// Birthday headings are dialogue excerpts. On phones end at a sentence boundary
// when possible, without shortening authored titles or the directory entry.
const headerLead = computed(() => {
  const text = props.title || chapterLabel.value || '剧情阅读'
  if (!props.birthday || text.length <= 14) return text
  return text.match(/^.{4,}?[。！？][！？♪」』”]*/u)?.[0] || text
})
const headerTail = computed(() => props.title?.slice(headerLead.value.length))
const birthdaySubtitle = computed(() => props.birthday ? [props.birthday.eventLabel, props.birthday.year].filter(Boolean).join(' · ') : '')
const birthdayPosition = computed(() => [props.birthday?.name, props.birthday?.year].filter(Boolean).join(' · '))
const activeLabel = computed(() => birthdayPosition.value || segmentLabel(props.segments[activeIndex.value] || {label:props.subtitle}) || '目录')
const position = computed(() => readerPosition(props.segments, activeIndex.value))
const activePosition = computed(() => {
  if (activeIndex.value < 0 || props.segments.length < 2) return ''
  if (props.headingContext?.event || props.headingContext?.personal) {
    const labels = props.segments.map(segmentLabel)
    const counts = ['SMALL TALK', 'EP'].map(kind => {
      const count = labels.filter(label => label.startsWith(kind + ' ')).length
      return count ? kind + ' × ' + count : ''
    })
    if (props.headingContext.event) counts.unshift(labels[0])
    return counts.filter(Boolean).join(' · ')
  }
  return position.value
})
const progress = computed(() => Math.max(activeIndex.value + 1, 1) / Math.max(props.segments.length, 1) * 100 + '%')
const panelTitle = computed(() => shownPanel.value === 'size' ? '正文字号' : shownPanel.value === 'directory' || shownPanel.value === 'chapters' ? '目录' : shownPanel.value === 'search' ? '篇内查找' : shownPanel.value === 'producer' ? 'P 名字' : '阅读设置')
const panelNote = computed(() => shownPanel.value === 'settings' ? '配色、字号和 P 名字会保存在本机。篇内查找包含已载入的所有分支。'
  : shownPanel.value === 'producer' ? '显示名保存在本机，用于剧情、首页与卡面中的制作人称呼。留空时保留来源占位符。' : '')
async function openPanel(name, event) {
  if (!dialog.value?.open) opener = event?.currentTarget || globalThis.document?.activeElement
  clearTimeout(releaseTimer)
  panel.value = shownPanel.value = name
  await nextTick()
  if (!dialog.value?.open) dialog.value?.showModal()
  if (name === 'search') dialog.value?.querySelector('input[type="search"]')?.focus()
}
function closePanel({ restoreFocus = true } = {}) {
  dialog.value?.close(); panel.value = ''
  clearTimeout(releaseTimer)
  releaseTimer = setTimeout(() => { if (!panel.value) shownPanel.value = '' }, SHEET_EXIT_MS)
  if (restoreFocus) {
    if (opener?.isConnected && opener.getClientRects().length) opener.focus({preventScroll:true})
    else heading.value?.focus({preventScroll:true})
  }
}
function onBackdrop(event) { if (event.target === dialog.value) { const rect = dialog.value.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closePanel() } }
async function selectSegment(segment) { closePanel({restoreFocus:false}); await nextTick(); emit('select', segment) }
async function selectChapter(id) { closePanel({restoreFocus:false}); await nextTick(); emit('chapter', id) }
function onReaderKey(event) {
  if (!['ArrowLeft','ArrowRight'].includes(event.key) || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || dialog.value?.open || event.target.closest('input,select,textarea,button,[role="tab"],[contenteditable="true"]')) return
  const target = event.key === 'ArrowLeft' ? previousSegment.value : nextSegment.value
  if (target) { event.preventDefault(); emit('select', target) }
}
const scrollTops = new WeakMap()
function onReadingScroll(event) {
  const box = event.target
  if (!(box instanceof Element) || !box.classList.contains('story-reader')) return
  const top = box.scrollTop, delta = top - (scrollTops.get(box) ?? 0)
  scrollTops.set(box, top)
  // Routing and late translations can move the scroll port without reading input.
  if (box.dataset.scrollInput === '' || top < 80 || box.scrollHeight - top - box.clientHeight < 120) dockTucked.value = false
  else if (delta > 0) dockTucked.value = true
  else if (delta < 0) dockTucked.value = false
}
watch(() => props.documentId, () => { dockTucked.value = false })
watch(() => props.chapterNavigation?.chapterId, () => closePanel({restoreFocus:false}))
onBeforeUnmount(() => { clearTimeout(releaseTimer); dialog.value?.close() })
defineExpose({openSearch:() => openPanel('search'),openDirectory:() => openPanel('directory'),closePanel,focusHeading:() => heading.value?.focus({preventScroll:true}),onReaderKey})
</script>
<style scoped>
/* A title still waiting for its translation keeps its place but stays hidden (no Japanese flash). */
.is-title-pending { visibility:hidden; }
.reader-workspace-controls { flex:1; min-height:0; width:100%; display:flex; flex-direction:column; container-type:inline-size; background:var(--reader-bg-page); padding-top:var(--archive-safe-top); }
button { min-height:44px; border:0; background:transparent; color:var(--reader-text-main); font:inherit; font-size:13px; cursor:pointer; }
button:disabled { opacity:.4; cursor:default; }
button:focus-visible { outline:2px solid var(--reader-accent); outline-offset:-2px; }
.icon-button { width:44px; flex:none; display:grid; place-items:center; padding:0; border-radius:50%; color:var(--reader-text-sub); }
@media (hover: hover) { .icon-button:not(:disabled):hover { color:var(--reader-text-main); } }
.reader-compact-header { flex:none; z-index:10; display:flex; flex-wrap:nowrap; align-items:center; justify-content:space-between; gap:10px; min-height:52px; box-sizing:border-box; padding:4px max(20px,var(--archive-safe-right)) 4px max(20px,var(--archive-safe-left)); border-bottom:1px solid var(--reader-border); }
.reader-header-heading { flex:1 1 auto; min-width:0; display:flex; align-items:center; gap:8px; }
h1 { flex:0 1 auto; min-width:0; margin:0; font-size:17px; line-height:1.4; outline:none; }
.reader-header-heading .reader-context-inline { position:relative; flex:0 1 auto; min-width:0; }
.reader-title-button { display:flex; align-items:center; gap:8px; max-width:100%; text-align:left; font-size:inherit; font-weight:700; }
.reader-title-button:disabled { opacity:1; }
.reader-title-button span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.reader-title-button svg { flex:none; }
.reader-title-button .reader-heading-text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; white-space: normal; overflow-wrap: anywhere; line-height: 1.35; }
.reader-title-button .reader-heading-text span { white-space: normal; }
.reader-heading-birthday { display: none; min-width: 0; }
.reader-heading-birthday .bday-name { display: block; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-bold); line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.reader-heading-birthday .bday-sub { display: block; font-size: var(--gs-text-caption); font-weight: var(--gs-weight-medium); color: var(--reader-text-sub); line-height: 1.2; white-space: nowrap; }
.phone-tools { display:none; }
.reader-header-tools { flex:none; display:flex; align-items:center; gap:4px; }
.reader-header-heading .reader-context-inline { border-left:1px solid var(--reader-border); padding-left:14px; }
@media (min-width:761px) and (max-width:1100px) {
  .reader-header-heading .reader-context-inline { display:none; }
  .reader-header-tools .icon-button { width:36px; }
  .reader-header-tools { gap:0; }
}
.reader-frame { flex:1; min-height:0; display:flex; }
.reader-rail { display:none; }
.reader-main { flex:1; min-width:0; min-height:0; display:flex; flex-direction:column; }
.reader-main > :deep(.story-reader) { flex:1; min-height:0; }
.compact-themes { display:flex; }
.compact-themes button { display:grid; place-items:center; width:32px; padding:0; }
.compact-themes span { width:17px; height:17px; border-radius:50%; border:1px solid #94a3b8; }
.compact-themes button[aria-pressed=true] span { outline:2px solid var(--reader-accent); outline-offset:3px; }
@container (min-width: 900px) {
  .reader-rail { display:flex; flex-direction:column; gap:4px; }
  .reader-rail :deep(nav) { flex:none; }
  .toolbar-directory { display:none; }
  .has-rail .reader-title-chevron { display:none; }
  .has-rail .reader-title-button { cursor:default; }
  .has-rail .reader-context-inline { display:none; }
}
.reader-floating-dock { display:none; }
.reader-sheet { box-sizing:border-box; width:min(600px,calc(100% - 48px)); max-height:min(80dvh,720px); padding:0; border:1px solid var(--reader-border); border-radius:var(--gs-radius-panel); background:var(--reader-bg-card); color:var(--reader-text-main); color-scheme:var(--reader-color-scheme); box-shadow:0 16px 64px #0003; overscroll-behavior:contain; }
.reader-sheet::backdrop { background:#0f172a66; }
.reader-sheet-content { padding:12px 22px 24px; }
.sheet-header { display:flex; align-items:center; justify-content:space-between; gap:16px; border-bottom:1px solid var(--reader-border); margin-bottom:16px; }
.sheet-header h2 { display:flex; align-items:center; gap:6px; font-size:var(--gs-text-subtitle); font-weight:600; margin:0; }
.reader-sheet[data-panel="size"], .reader-sheet[data-panel="producer"] { max-width:min(100%,380px); }
.sheet-header small { font-size:var(--gs-text-meta); color:var(--reader-text-sub); font-variant-numeric:tabular-nums; }
.sheet-note { font-size:var(--gs-text-caption); color:var(--reader-text-sub); line-height:1.6; }
.sheet-context { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:4px 14px; margin-bottom:16px; font-size:var(--gs-text-body); overflow-wrap:anywhere; }
.sheet-story { display:grid; gap:var(--gs-space-1); }
.sheet-story small { color:var(--reader-text-sub); font-size:var(--gs-text-meta); }
.sheet-context strong { min-width:0; }
.directory-hint { display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px; color:var(--reader-text-sub); font-size:var(--gs-text-meta); overflow-wrap:anywhere; }
@media(min-width:761px) {
  .reader-sheet[data-panel="directory"] { margin:0; inset:calc(60px + var(--archive-safe-top,0px)) auto auto max(16px,var(--archive-safe-left,0px)); width:min(460px,calc(100% - 32px)); max-height:calc(100dvh - 84px - var(--archive-safe-top,0px)); box-shadow:var(--gs-current-shadow); }
  .reader-sheet[data-panel="directory"]::backdrop { background:color-mix(in srgb,var(--gs-action-bg) 8%,transparent); }
}
@media(max-width:760px) {
  .phone-tools { display:flex; align-items:center; flex:none; }
  .mobile-lang { position:relative; isolation:isolate; min-width:44px; font-size:var(--gs-text-meta); font-weight:var(--gs-weight-semibold); }
  .mobile-lang::before { content:''; z-index:-1; position:absolute; inset:8px 0; background:var(--reader-bg-card); border-radius:var(--gs-radius-control); }
  .reader-sheet[data-panel] { max-width:100%; }
  .reader-header-tools { display:none; }
  .reader-compact-header { flex-wrap:nowrap; min-height:48px; padding:0 max(10px,var(--archive-safe-right)) 2px max(8px,var(--archive-safe-left)); gap:4px; }
  .reader-header-heading { flex:1 1 0; min-width:0; flex-direction:column; align-items:flex-start; gap:0; }
  .opening-tail { display: none; }
  .reader-heading-text.hide-on-phone { display: none; }
  .reader-heading-birthday { display: grid; }
  .reader-header-heading h1 { width:100%; font-size:14px; }
  .reader-header-heading .reader-context-inline { display:none; }
  .reader-floating-dock { position:absolute; left:50%; bottom:calc(10px + env(safe-area-inset-bottom,0px)); transform:translateX(-50%); overflow:hidden; display:flex; align-items:center; gap:2px; width:min(400px,calc(100% - 24px)); box-sizing:border-box; height:52px; padding:4px 6px; border:1px solid var(--reader-border); border-radius:var(--gs-radius-panel); background:var(--reader-bg-card); box-shadow:0 6px 24px #0002; }
  .reader-floating-dock { transition:transform var(--gs-motion-sheet) var(--gs-ease-out), opacity var(--gs-motion-sheet) var(--gs-ease-out); }
  .reader-floating-dock.is-tucked:not(:focus-within) { transform:translate(-50%, calc(100% + 16px + env(safe-area-inset-bottom,0px))); opacity:0; pointer-events:none; }
  .reader-floating-dock.is-single { width:auto; left:auto; right:12px; transform:none; }
  .reader-floating-dock .icon-button { width:40px; }
  .dock-directory { flex:1; min-width:0; display:flex; flex-direction:column; justify-content:center; align-items:center; padding:0 4px; gap:1px; line-height:1.25; }
  .dock-episode { display:flex; gap:6px; align-items:center; max-width:100%; font-weight:var(--gs-weight-semibold); font-variant-numeric:tabular-nums; }
  .dock-episode span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .dock-position { color:var(--reader-text-sub); font-family:var(--gs-font-stage); font-size:var(--gs-text-caption); font-weight:var(--gs-weight-medium); font-variant-numeric:tabular-nums; line-height:1.1; }
  .dock-track { position:absolute; left:0; right:0; bottom:0; height:2px; background:transparent; }
  .dock-track span { display:block; height:100%; background:var(--gs-mint); }
  .reader-sheet { width:100%; max-height:80dvh; max-width:100%; margin:0; inset:auto 0 0; border-radius:var(--gs-radius-panel) var(--gs-radius-panel) 0 0; border-bottom:0; --gs-dialog-travel:translateY(100%); --gs-dialog-duration:var(--gs-motion-sheet); }
  .reader-sheet-content { padding:8px max(16px,var(--archive-safe-right)) calc(20px + env(safe-area-inset-bottom,0px)) max(16px,var(--archive-safe-left)); }
}
@media (prefers-reduced-motion: reduce) { .reader-floating-dock { transition:none; } }
</style>
