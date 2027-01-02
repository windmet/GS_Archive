<template>
  <template v-for="(entry, index) in displayItems" :key="entry.key">
    <div v-if="entry.kind === 'medium'" class="reader-medium-block" :class="'is-' + entry.medium">
      <header class="reader-medium-head">
        <MessageSquare v-if="entry.medium === 'talk'" :size="14" aria-hidden="true" />
        <Phone v-else :size="14" aria-hidden="true" />
        <span>{{ entry.medium === 'talk' ? '手机消息' : entry.speaker ? `电话通话 · ${entry.speaker}` : '电话通话' }}</span>
      </header>
      <ReadingTranscriptNodes :nodes="entry.nodes" :inside-medium="true" :selection="selection" :mode="mode" :anchor="anchor" :idol-directory="idolDirectory" :search-match-ids="searchMatchIds" @select="emit('select', $event)" />
    </div>
    <ReadingTranscriptRow v-else-if="entry.node.kind === 'row'" :item="entry.node.item" :in-medium="insideMedium" :continued="continuesSpeaker(entry.prev, entry.node)" :mode="mode" :anchor="anchor" :idol-directory="idolDirectory" :search-match-ids="searchMatchIds" />
    <div v-else-if="entry.node.kind === 'continuation'" v-show="!entry.node.retryIndices.includes(selection[entry.node.choice] ?? 0)" class="branch-continuation">
      <ReadingTranscriptNodes :nodes="entry.node.nodes" :inside-medium="insideMedium" :selection="selection" :mode="mode" :anchor="anchor" :idol-directory="idolDirectory" :search-match-ids="searchMatchIds" @select="emit('select', $event)" />
    </div>
    <section v-else-if="entry.node.options.length === 1" class="reader-single-reply" aria-label="制作人回复">
      <p class="branch-label">制作人回复</p>
      <div class="branch-static-pill" :id="`reading-${entry.node.options[0].choice.row.anchor.row_id}`" :class="{ 'search-match': searchMatchIds.has(entry.node.options[0].choice.row.anchor.row_id) }">
        <span v-for="alias in entry.node.options[0].choice.anchorAliases" :key="alias" :id="`reading-${alias}`" class="reader-anchor-alias" aria-hidden="true"></span>
        <span class="branch-dot is-selected" aria-hidden="true"></span>
        <span class="branch-option-text"><span class="branch-primary" :lang="entry.node.options[0].choice.view.primary.locale">{{ reflowReadingText(entry.node.options[0].choice.view.primary.text, entry.node.options[0].choice.view.primary.locale) }}</span><span v-if="entry.node.options[0].choice.view.secondary" class="branch-secondary" :lang="entry.node.options[0].choice.view.secondary.locale">{{ reflowReadingText(entry.node.options[0].choice.view.secondary.text, entry.node.options[0].choice.view.secondary.locale) }}</span></span>
      </div>
      <div v-if="entry.node.options[0].nodes.length" class="branch-panel">
        <ReadingTranscriptNodes :nodes="entry.node.options[0].nodes" :inside-medium="insideMedium" :selection="selection" :mode="mode" :anchor="anchor" :idol-directory="idolDirectory" :search-match-ids="searchMatchIds" @select="emit('select', $event)" />
      </div>
    </section>
    <section v-else class="reader-branch" aria-label="制作人选择分支">
      <p class="branch-label">制作人选择</p>
      <div class="branch-choices" :class="{ 'is-stacked': entry.node.options.length >= 3 }" role="tablist" aria-label="分支选项">
        <button v-for="option in entry.node.options" :key="option.index" type="button" role="tab" class="branch-choice reader-row"
          :id="`reading-${option.choice.row.anchor.row_id}`" :data-option-index="option.index"
          :aria-selected="selected(entry.node) === option.index" :tabindex="selected(entry.node) === option.index ? 0 : -1"
          :aria-controls="`branch-panel-${entry.node.key}-${option.index}`"
          :class="{ 'search-match': searchMatchIds.has(option.choice.row.anchor.row_id) }"
          @click="emit('select', { choice: entry.node.choice, index: option.index })" @keydown="moveTab($event, entry.node, option.index)">
          <span v-for="alias in option.choice.anchorAliases" :key="alias" :id="`reading-${alias}`" class="reader-anchor-alias" aria-hidden="true"></span>
          <span class="branch-dot" :class="{ 'is-selected': selected(entry.node) === option.index }" aria-hidden="true"></span>
          <span class="branch-option-text"><span class="branch-primary" :lang="option.choice.view.primary.locale">{{ reflowReadingText(option.choice.view.primary.text, option.choice.view.primary.locale) }}</span><span v-if="option.choice.view.secondary" class="branch-secondary" :lang="option.choice.view.secondary.locale">{{ reflowReadingText(option.choice.view.secondary.text, option.choice.view.secondary.locale) }}</span></span>
        </button>
      </div>
      <div :id="`branch-panel-${entry.node.key}-${selected(entry.node)}`" role="tabpanel"
        :aria-labelledby="`reading-${entry.node.options[selected(entry.node)].choice.row.anchor.row_id}`"
        class="branch-panel" :class="{ 'is-empty': !entry.node.options[selected(entry.node)].nodes.length && !entry.node.options[selected(entry.node)].retry }">
        <ReadingTranscriptNodes :nodes="entry.node.options[selected(entry.node)].nodes" :inside-medium="insideMedium" :selection="selection" :mode="mode" :anchor="anchor" :idol-directory="idolDirectory" :search-match-ids="searchMatchIds" @select="emit('select', $event)" />
        <p v-if="!entry.node.options[selected(entry.node)].retry && branchNote(entry.node.options[selected(entry.node)])" class="branch-note" role="status">{{ branchNote(entry.node.options[selected(entry.node)]) }}</p>
        <div v-if="entry.node.options[selected(entry.node)].retry" class="retry-bar">
          <span>{{ branchNote(entry.node.options[selected(entry.node)]) }}</span>
          <button v-if="forwardOption(entry.node)" type="button" class="retry-cta" @click="selectForward(entry.node)">改选「{{ forwardLabel(entry.node) }}」继续阅读 →</button>
        </div>
      </div>
    </section>
  </template>
</template>
<script setup>
import { nodeMedium, branchNote } from '../../presentation/ReadingBranchTabs.js'
import { computed, nextTick } from 'vue'
import { MessageSquare, Phone } from '@lucide/vue'
import ReadingTranscriptRow from './ReadingTranscriptRow.vue'
import { reflowReadingText } from '../../../shared/reading/ReadingTypography.js'
const props = defineProps({ nodes: Array, selection: Object, mode: String, anchor: String, idolDirectory: Array, searchMatchIds: Set, insideMedium: Boolean })
const emit = defineEmits(['select'])
const selected = node => props.selection[node.choice] ?? 0
const speakerKey = item => item.row.kind === 'dialogue' && !item.mergedTitle && item.view.speaker.display ? `${item.avatar || ''}|${item.view.speaker.display}` : ''
const continuesSpeaker = (previous, node) => previous?.kind === 'row' && Boolean(speakerKey(node.item)) && speakerKey(previous.item) === speakerKey(node.item)

function groupCallSpeaker(groupNodes) {
  const names = new Set()
  for (const n of groupNodes) {
    if (n.kind === 'row' && n.item.row.kind === 'dialogue' && n.item.view.speaker.display) {
      names.add(n.item.view.speaker.display)
    }
  }
  return names.size === 1 ? [...names][0] : ''
}

const displayItems = computed(() => {
  const list = props.nodes || []
  if (props.insideMedium) {
    return list.map((node, i) => ({
      kind: 'node',
      key: node.kind === 'row' ? node.item.row.anchor.row_id : node.key,
      node,
      prev: list[i - 1] || null,
    }))
  }
  const out = []
  let i = 0
  while (i < list.length) {
    const medium = nodeMedium(list[i])
    if (medium) {
      const groupNodes = []
      while (i < list.length && nodeMedium(list[i]) === medium) {
        groupNodes.push(list[i])
        i++
      }
      const firstKey = groupNodes[0].kind === 'row' ? groupNodes[0].item.row.anchor.row_id : groupNodes[0].key
      out.push({
        kind: 'medium',
        key: `medium-${medium}-${firstKey}`,
        medium,
        speaker: medium === 'call' ? groupCallSpeaker(groupNodes) : '',
        nodes: groupNodes,
      })
    } else {
      const node = list[i]
      out.push({
        kind: 'node',
        key: node.kind === 'row' ? node.item.row.anchor.row_id : node.key,
        node,
        prev: list[i - 1] || null,
      })
      i++
    }
  }
  return out
})

const forwardOption = node => node.options.find(option => !option.retry) || null
const forwardLabel = node => {
  const opt = forwardOption(node)
  return opt ? reflowReadingText(opt.choice.view.primary.text, opt.choice.view.primary.locale).trim() : ''
}
function selectForward(node) {
  const opt = forwardOption(node)
  if (!opt) return
  emit('select', { choice: node.choice, index: opt.index })
  nextTick(() => document.getElementById('reading-' + opt.choice.row.anchor.row_id)?.focus())
}
async function moveTab(event, node, index) {
  const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
  if (!direction && !['Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const target = event.key === 'Home' ? 0 : event.key === 'End' ? node.options.length - 1 : (index + direction + node.options.length) % node.options.length
  const list = event.currentTarget.parentElement
  emit('select', { choice: node.choice, index: target })
  await nextTick()
  list.querySelector(`[data-option-index="${target}"]`)?.focus()
}
</script>
<style scoped>
.reader-medium-block {
  margin: var(--gs-space-4) 0;
  padding: var(--gs-space-3) var(--gs-space-4) var(--gs-space-2);
  border-radius: var(--gs-radius-surface);
}
.reader-medium-block.is-talk {
  background: var(--reader-desk, var(--gs-paper));
}
.reader-medium-block.is-call {
  background: var(--reader-sheet, var(--reader-bg-page));
  border: 1px solid var(--reader-border);
}
.reader-medium-head {
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  padding-bottom: var(--gs-space-2);
  margin-bottom: var(--gs-space-1);
  border-bottom: 1px solid color-mix(in oklab, var(--reader-border) 75%, transparent);
  color: var(--reader-text-sub);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
}
.reader-branch, .reader-single-reply {
  min-width: 0;
  margin: var(--gs-space-4) 0;
}
.branch-note { margin:var(--gs-space-2) 0; color:var(--reader-text-sub); font-size:var(--gs-text-meta); }
.branch-label {
  margin: 0 0 var(--gs-space-2);
  color: var(--reader-text-sub);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
}
.branch-choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--gs-space-2);
}
.branch-choices.is-stacked {
  grid-template-columns: minmax(0, 1fr);
}
.branch-choice, .branch-static-pill {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  min-width: 0;
  min-height: var(--gs-control-touch);
  padding: var(--gs-space-2) var(--gs-space-3);
  border: 1px solid var(--reader-border);
  border-radius: var(--gs-radius-control);
  background: var(--reader-bg-page);
  color: var(--reader-text-main);
  font: inherit;
  font-size: var(--reader-size);
  text-align: start;
  overflow-wrap: anywhere;
  scroll-margin-top: 20px;
}
.branch-choice {
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease), border-color var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.branch-static-pill {
  display: inline-flex;
  max-width: 100%;
  background: var(--gs-selected-bg);
  border-color: var(--gs-selected-line);
  color: var(--gs-selected-ink);
  font-weight: var(--gs-weight-semibold);
}
@media (hover: hover) {
  .branch-choice:not([aria-selected=true]):hover { background: var(--gs-hover); }
}
.branch-choice[aria-selected=true] {
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
  border-color: var(--gs-selected-line);
  font-weight: var(--gs-weight-semibold);
}
.branch-choice:focus-visible { outline: 2px solid var(--reader-accent-text); outline-offset: 2px; }
.branch-choice.search-match, .branch-static-pill.search-match { box-shadow: 0 0 0 2px var(--reader-accent); }
.branch-dot {
  flex: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1.5px solid var(--reader-border);
  display: inline-grid;
  place-items: center;
  box-sizing: border-box;
}
.branch-dot.is-selected {
  border-color: var(--gs-mint);
  background: var(--gs-mint);
}
.branch-dot.is-selected::after {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--gs-surface);
}
.branch-option-text, .branch-primary, .branch-secondary { display: block; min-width: 0; }
.branch-primary { line-height: 1.55; white-space: pre-wrap; }
.branch-secondary { margin-top: 2px; color: var(--reader-text-sub); font-size: var(--gs-text-ui); line-height: 1.55; white-space: pre-wrap; }
.branch-choice[aria-selected=true] .branch-secondary { color: inherit; opacity: .88; }
.branch-panel {
  margin: var(--gs-space-3) 0 var(--gs-space-2) var(--gs-space-3);
  padding-left: var(--gs-space-4);
  border-left: 2px solid var(--reader-border);
}
.branch-panel.is-empty {
  margin: 0;
  padding: 0;
  border: 0;
}
.branch-panel :deep(.reader-row.selected), .branch-panel :deep(.reader-row.search-match) { box-shadow: none; }
.retry-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-2) var(--gs-space-3);
  margin-top: var(--gs-space-2);
  padding: var(--gs-space-2) var(--gs-space-3);
  border-radius: var(--gs-radius-control);
  background: var(--reader-desk, var(--gs-paper));
  color: var(--reader-text-sub);
  font-size: var(--gs-text-meta);
}
.retry-cta {
  min-height: var(--gs-control-compact);
  padding: 0 var(--gs-space-3);
  border: 1px solid var(--gs-selected-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
@media (hover: hover) {
  .retry-cta:hover { filter: brightness(0.97); }
}
.reader-anchor-alias { position: absolute; inset: 0 auto auto 0; width: 0; height: 0; overflow: hidden; }
@media (max-width: 760px) {
  .branch-choices { grid-template-columns: minmax(0, 1fr); }
  .reader-medium-block { padding: var(--gs-space-3); }
}
</style>
