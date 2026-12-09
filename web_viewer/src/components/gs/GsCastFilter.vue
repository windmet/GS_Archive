<template>
  <div v-if="inline" class="gs-cast-inline">
    <div class="gs-cast-section-head">
      <h3 class="gs-cast-section-title">{{ label }}</h3>
      <div class="gs-cast-section-meta">
        <template v-if="modelValue.length">
          <span>已选 {{ modelValue.length }} 位</span>
          <button type="button" class="gs-cast-clear-link" @click="clearAll">清除</button>
        </template>
        <span v-else>共 {{ idols.length }} 位</span>
      </div>
    </div>

    <label class="gs-cast-search">
      <Search :size="15" class="gs-cast-search-icon" aria-hidden="true" />
      <input
        v-model="query"
        type="search"
        class="gs-cast-search-input"
        placeholder="搜索偶像、读音或组合…"
        aria-label="搜索登场人物"
        autocomplete="off"
      />
      <button v-if="query" type="button" class="gs-cast-search-clear" aria-label="清空人物搜索" @click="query = ''">
        <X :size="14" aria-hidden="true" />
      </button>
    </label>

    <div class="gs-cast-groups" role="group" :aria-label="label">
      <section v-for="group in groups" :key="group.unit" class="gs-cast-group">
        <div class="gs-cast-unit-head">
          <h4 class="gs-cast-unit-name">{{ group.unit }}</h4>
          <button
            type="button"
            role="checkbox"
            class="gs-cast-unit-toggle"
            :class="`is-${unitState(group.allIds)}`"
            :aria-checked="unitState(group.allIds) === 'all' ? 'true' : unitState(group.allIds) === 'some' ? 'mixed' : 'false'"
            :aria-label="`${group.unit} 全选切换`"
            @click="onToggleUnit(group.allIds)"
          >
            <Check v-if="unitState(group.allIds) === 'all'" :size="12" :stroke-width="2.5" class="gs-cast-unit-check" aria-hidden="true" />
            <span v-if="unitState(group.allIds) === 'all'">全员</span>
            <span v-else-if="unitState(group.allIds) === 'some'">{{ selectedCount(group.allIds) }}/{{ group.allIds.length }} · 全选</span>
            <span v-else>全选</span>
          </button>
        </div>

        <div class="gs-cast-grid">
          <button
            v-for="idol in group.idols"
            :key="idol.id"
            type="button"
            role="checkbox"
            class="gs-cast-tile"
            :class="{ 'is-selected': selectedSet.has(idol.id) }"
            :aria-checked="selectedSet.has(idol.id) ? 'true' : 'false'"
            :aria-label="`${displayIdolName(idol)} · ${group.unit}`"
            @click="onToggleIdol(idol.id)"
          >
            <span class="gs-cast-avatar-wrap">
              <ArchiveIdolAvatar
                :idol-code="idol.id"
                :accent-color="idol.color || ''"
                :ring="selectedSet.has(idol.id) ? 'selected' : 'group'"
                :size="40"
                decorative
              />
              <span v-if="selectedSet.has(idol.id)" class="gs-cast-check" aria-hidden="true">
                <Check :size="11" :stroke-width="3" />
              </span>
            </span>
            <span class="gs-cast-tile-name">{{ displayIdolName(idol) }}</span>
          </button>
        </div>
      </section>
      <p v-if="!groups.length" class="gs-cast-empty">没有匹配的偶像或组合。</p>
    </div>
  </div>

  <div v-else ref="root" class="gs-cast-filter" @keydown.esc.stop="close(true)">
    <button
      ref="trigger"
      type="button"
      class="gs-cast-trigger"
      :class="{ 'is-filtered': modelValue.length > 0, 'is-open': open }"
      aria-haspopup="dialog"
      :aria-expanded="open"
      :aria-label="summaryText ? `${label}：${summaryText}` : label"
      @click="toggle"
    >
      <span v-if="modelValue.length" class="gs-cast-dot" aria-hidden="true"></span>
      <UserRound v-else :size="15" class="gs-cast-trigger-icon" aria-hidden="true" />
      <span class="gs-cast-label">{{ label }}</span>
      <span v-if="summaryText" class="gs-cast-value">{{ summaryText }}</span>
      <ChevronDown :size="14" class="gs-cast-caret" aria-hidden="true" />
    </button>

    <Teleport :to="layer">
      <div v-if="open" class="gs-cast-layer" @pointerdown.self="close(false)">
        <div
          ref="popover"
          class="gs-cast-popover gs-enter-popover"
          role="dialog"
          aria-modal="false"
          :aria-label="label"
          :style="position"
        >
          <div class="gs-cast-popover-head">
            <label class="gs-cast-search">
              <Search :size="15" class="gs-cast-search-icon" aria-hidden="true" />
              <input
                ref="searchInput"
                v-model="query"
                type="search"
                class="gs-cast-search-input"
                placeholder="搜索偶像、读音或组合…"
                aria-label="搜索登场人物"
                autocomplete="off"
              />
              <button v-if="query" type="button" class="gs-cast-search-clear" aria-label="清空人物搜索" @click="query = ''">
                <X :size="14" aria-hidden="true" />
              </button>
            </label>
          </div>

          <div class="gs-cast-popover-body">
            <div class="gs-cast-groups">
              <section v-for="group in groups" :key="group.unit" class="gs-cast-group">
                <div class="gs-cast-unit-head">
                  <h4 class="gs-cast-unit-name">{{ group.unit }}</h4>
                  <button
                    type="button"
                    role="checkbox"
                    class="gs-cast-unit-toggle"
                    :class="`is-${unitState(group.allIds)}`"
                    :aria-checked="unitState(group.allIds) === 'all' ? 'true' : unitState(group.allIds) === 'some' ? 'mixed' : 'false'"
                    :aria-label="`${group.unit} 全选切换`"
                    @click="onToggleUnit(group.allIds)"
                  >
                    <Check v-if="unitState(group.allIds) === 'all'" :size="12" :stroke-width="2.5" class="gs-cast-unit-check" aria-hidden="true" />
                    <span v-if="unitState(group.allIds) === 'all'">全员</span>
                    <span v-else-if="unitState(group.allIds) === 'some'">{{ selectedCount(group.allIds) }}/{{ group.allIds.length }} · 全选</span>
                    <span v-else>全选</span>
                  </button>
                </div>

                <div class="gs-cast-grid">
                  <button
                    v-for="idol in group.idols"
                    :key="idol.id"
                    type="button"
                    role="checkbox"
                    class="gs-cast-tile"
                    :class="{ 'is-selected': selectedSet.has(idol.id) }"
                    :aria-checked="selectedSet.has(idol.id) ? 'true' : 'false'"
                    :aria-label="`${displayIdolName(idol)} · ${group.unit}`"
                    @click="onToggleIdol(idol.id)"
                  >
                    <span class="gs-cast-avatar-wrap">
                      <ArchiveIdolAvatar
                        :idol-code="idol.id"
                        :accent-color="idol.color || ''"
                        :ring="selectedSet.has(idol.id) ? 'selected' : 'group'"
                        :size="44"
                        decorative
                      />
                      <span v-if="selectedSet.has(idol.id)" class="gs-cast-check" aria-hidden="true">
                        <Check :size="11" :stroke-width="3" />
                      </span>
                    </span>
                    <span class="gs-cast-tile-name">{{ displayIdolName(idol) }}</span>
                  </button>
                </div>
              </section>
              <p v-if="!groups.length" class="gs-cast-empty">没有匹配的偶像或组合。</p>
            </div>
          </div>

          <footer class="gs-cast-popover-foot">
            <span class="gs-cast-foot-count">已选 {{ modelValue.length }} 位</span>
            <button type="button" class="gs-cast-clear-link" :disabled="!modelValue.length" @click="clearAll">清除已选</button>
            <button type="button" class="gs-cast-done-btn" @click="close(true)">完成</button>
          </footer>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { Check, ChevronDown, Search, UserRound, X } from '@lucide/vue'
import ArchiveIdolAvatar from '../archive/ArchiveIdolAvatar.vue'
import {
  buildCastUnitGroups,
  summarizeCastTokens,
  toggleUnitSelection,
  unitSelectionState,
} from '../../presentation/castFilterSelection.js'

// Multi-select cast filter modeled after ArchiveIdolPickerPanel: embedded recessed search,
// 16 unit groups with tristate unit toggles, and avatar-over-name tiles with corner checkmarks.
const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  idols: { type: Array, default: () => [] },
  idolName: { type: Function, default: id => id },
  idolSearch: { type: Function, default: () => '' },
  label: { type: String, default: '登场人物' },
  inline: Boolean,
})
const emit = defineEmits(['update:modelValue'])

const root = ref(null)
const trigger = ref(null)
const popover = ref(null)
const searchInput = ref(null)
const open = ref(false)
const query = ref('')
const position = ref({})
const layer = ref('body')

const selectedSet = computed(() => new Set(props.modelValue))
const groups = computed(() => buildCastUnitGroups(props.idols, props.idolName, props.idolSearch, query.value))
const tokens = computed(() => summarizeCastTokens(props.modelValue, props.idols, props.idolName))

const summaryText = computed(() => {
  if (!props.modelValue.length) return ''
  if (tokens.value.length === 1) return tokens.value[0].label
  return `已选 ${props.modelValue.length} 人`
})

function displayIdolName(idol) {
  return (typeof props.idolName === 'function' ? props.idolName(idol.id) : '') || idol.name || idol.id
}

function unitState(unitIds) {
  return unitSelectionState(unitIds, props.modelValue)
}

function selectedCount(unitIds) {
  let count = 0
  for (const id of unitIds) {
    if (selectedSet.value.has(id)) count++
  }
  return count
}

function onToggleUnit(unitIds) {
  emit('update:modelValue', toggleUnitSelection(unitIds, props.modelValue))
}

function onToggleIdol(id) {
  const next = selectedSet.value.has(id)
    ? props.modelValue.filter(value => value !== id)
    : [...props.modelValue, id]
  emit('update:modelValue', next)
}

function clearAll() {
  emit('update:modelValue', [])
}

function toggle() {
  open.value ? close(true) : show()
}

async function show() {
  if (typeof window === 'undefined' || !trigger.value) return
  const rect = trigger.value.getBoundingClientRect()
  const width = Math.min(520, Math.max(300, window.innerWidth - 24))
  const below = window.innerHeight - rect.bottom - 12
  const above = rect.top - 12
  const down = below >= 280 || below >= above
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))
  position.value = {
    left: `${left}px`,
    width: `${width}px`,
    transformOrigin: down ? 'top left' : 'bottom left',
    ...(down ? { top: `${rect.bottom + 6}px` } : { bottom: `${window.innerHeight - rect.top + 6}px` }),
    maxHeight: `${Math.min(500, Math.max(240, down ? below : above))}px`,
  }
  layer.value = root.value?.closest('dialog') || 'body'
  open.value = true
  if (typeof document !== 'undefined') document.addEventListener('keydown', onDocumentKey, true)
  await nextTick()
  searchInput.value?.focus()
}

function close(returnFocus) {
  open.value = false
  if (typeof document !== 'undefined') document.removeEventListener('keydown', onDocumentKey, true)
  if (returnFocus) nextTick(() => trigger.value?.focus())
}

function onDocumentKey(event) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    close(true)
  }
}

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') document.removeEventListener('keydown', onDocumentKey, true)
})
</script>

<style scoped>
.gs-cast-filter {
  display: inline-flex;
  min-width: 0;
}
.gs-cast-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-2);
  max-width: 100%;
  min-height: var(--gs-control-compact);
  padding: 0 var(--gs-space-4);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  box-shadow: var(--gs-current-shadow);
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  white-space: nowrap;
  cursor: pointer;
  transition: box-shadow var(--gs-motion-feedback) var(--gs-motion-ease), color var(--gs-motion-feedback) var(--gs-motion-ease);
}
.gs-cast-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--gs-mint);
}
.gs-cast-trigger-icon {
  flex: none;
  color: var(--gs-ink-3);
}
.gs-cast-label {
  color: var(--gs-ink-3);
}
.gs-cast-value {
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: var(--gs-weight-semibold);
}
.gs-cast-caret {
  flex: none;
  color: var(--gs-ink-3);
}
.gs-cast-trigger.is-filtered {
  background: var(--gs-surface);
  box-shadow: var(--gs-active-paper-shadow);
  color: var(--gs-ink);
}
.gs-cast-trigger.is-filtered .gs-cast-label {
  color: var(--gs-ink-3);
}
.gs-cast-trigger.is-filtered .gs-cast-caret {
  color: var(--gs-ink-2);
}
.gs-cast-trigger.is-open {
  box-shadow: var(--gs-focus-paper-shadow);
}

.gs-cast-trigger:focus-visible,
.gs-cast-search-clear:focus-visible,
.gs-cast-clear-link:focus-visible,
.gs-cast-done-btn:focus-visible,
.gs-cast-unit-toggle:focus-visible,
.gs-cast-tile:focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}

@media (hover: hover) {
  .gs-cast-trigger:not(.is-filtered):hover {
    background: var(--gs-surface);
    box-shadow: var(--gs-current-shadow-hover);
    color: var(--gs-ink);
  }
  .gs-cast-unit-toggle:not(.is-all):hover,
  .gs-cast-tile:not(.is-selected):hover {
    background: var(--gs-hover);
  }
  .gs-cast-done-btn:hover {
    background: var(--gs-btn-primary-hover-bg);
  }
}

@media (max-width: 760px) {
  .gs-cast-trigger {
    min-height: var(--gs-control-touch);
  }
}

.gs-cast-layer {
  position: fixed;
  inset: 0;
  z-index: 1200;
}
.gs-cast-popover {
  position: fixed;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-panel);
  background: var(--gs-surface);
  color: var(--gs-ink);
  box-shadow: var(--gs-shadow-float);
  font-family: var(--gs-font-body);
}
.gs-cast-popover-head {
  flex: none;
  padding: var(--gs-space-3) var(--gs-space-4);
  border-bottom: 1px solid var(--gs-line);
}
.gs-cast-popover-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: var(--gs-space-4);
  overscroll-behavior: contain;
}
.gs-cast-popover-foot {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-4);
  padding: var(--gs-space-3) var(--gs-space-4);
  border-top: 1px solid var(--gs-line);
  background: var(--gs-paper);
}
.gs-cast-foot-count {
  margin-right: auto;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  font-variant-numeric: tabular-nums;
}
.gs-cast-done-btn {
  min-height: var(--gs-control-compact);
  padding: 0 var(--gs-space-4);
  border: 1px solid var(--gs-btn-primary-border);
  border-radius: var(--gs-radius-control);
  background: var(--gs-btn-surface-bg);
  color: var(--gs-btn-primary-ink);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}

.gs-cast-inline {
  display: grid;
  gap: var(--gs-space-3);
  min-width: 0;
}
.gs-cast-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--gs-space-3);
}
.gs-cast-section-title {
  margin: 0;
  color: var(--gs-ink-2);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
}
.gs-cast-section-meta {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-2);
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  font-variant-numeric: tabular-nums;
}

/* Soft recessed search well (modeled after ArchiveHomeConsole), zero heavy outer border. */
.gs-cast-search {
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  min-height: var(--gs-control-normal);
  padding: 0 var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-field);
  background: var(--gs-paper-2);
  color: var(--gs-ink-3);
}
.gs-cast-search:focus-within {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}
.gs-cast-search-icon {
  flex: none;
}
.gs-cast-search-input {
  flex: 1;
  width: 100%;
  min-width: 0;
  min-height: var(--gs-control-normal);
  border: 0;
  background: transparent;
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-ui);
  outline: none;
}
.gs-cast-search-clear {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-3);
  cursor: pointer;
}

.gs-cast-clear-link {
  padding: var(--gs-space-1) var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-mint-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
.gs-cast-clear-link:disabled {
  color: var(--gs-ink-3);
  opacity: .5;
  cursor: default;
}

.gs-cast-groups {
  display: grid;
  gap: var(--gs-space-4);
  min-width: 0;
}
.gs-cast-group {
  min-width: 0;
}
.gs-cast-unit-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-3);
  margin: 0 0 var(--gs-space-2);
  padding-bottom: var(--gs-space-2);
  border-bottom: 1px solid var(--gs-line);
}
.gs-cast-unit-name {
  margin: 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
}
.gs-cast-unit-toggle {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: 24px;
  padding: 0 var(--gs-space-2);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-3);
  font: inherit;
  font-size: var(--gs-text-caption);
  font-weight: var(--gs-weight-medium);
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}
.gs-cast-unit-toggle.is-some {
  color: var(--gs-ink);
  font-weight: var(--gs-weight-semibold);
}
.gs-cast-unit-toggle.is-all {
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
  font-weight: var(--gs-weight-semibold);
}
.gs-cast-unit-check {
  color: var(--gs-mint-ink);
}

.gs-cast-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--gs-space-1);
}
.gs-cast-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--gs-space-2);
  min-width: 0;
  padding: var(--gs-space-2) var(--gs-space-1);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  cursor: pointer;
}
.gs-cast-tile.is-selected {
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
}
.gs-cast-avatar-wrap {
  position: relative;
  display: inline-grid;
  place-items: center;
}
.gs-cast-check {
  position: absolute;
  right: -2px;
  bottom: -2px;
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--gs-mint);
  color: var(--gs-action-ink);
  box-shadow: 0 0 0 2px var(--gs-surface);
}
.gs-cast-tile-name {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow-wrap: anywhere;
  font-size: var(--gs-text-caption);
  font-weight: var(--gs-weight-medium);
  line-height: 1.3;
  text-align: center;
}
.gs-cast-tile.is-selected .gs-cast-tile-name {
  font-weight: var(--gs-weight-semibold);
}
.gs-cast-empty {
  margin: 0;
  padding: var(--gs-space-6) 0;
  text-align: center;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}

@media (max-width: 760px) {
  .gs-cast-search-input {
    font-size: var(--gs-text-subtitle);
  }
  .gs-cast-unit-toggle {
    min-height: var(--gs-control-compact);
    padding-inline: var(--gs-space-3);
  }
  .gs-cast-grid {
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  }
  .gs-cast-tile {
    padding: var(--gs-space-2) var(--gs-space-1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .gs-cast-trigger,
  .gs-cast-popover {
    transition: none;
  }
}
</style>
