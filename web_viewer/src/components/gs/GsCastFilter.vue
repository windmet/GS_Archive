<template>
  <div v-if="inline" class="gs-cast-inline">
    <div class="gs-cast-search-row">
      <Search :size="15" class="gs-cast-search-icon" aria-hidden="true" />
      <input
        v-model="query"
        type="search"
        class="gs-cast-search-input"
        placeholder="搜索偶像、读音或组合…"
        aria-label="搜索登场人物"
      />
      <button v-if="query" type="button" class="gs-cast-search-clear" aria-label="清空人物搜索" @click="query = ''">
        <X :size="14" aria-hidden="true" />
      </button>
    </div>
    <div class="gs-cast-inline-bar">
      <span class="gs-cast-inline-summary">{{ modelValue.length ? `已选 ${modelValue.length} 位偶像` : '点击组合可全选，或勾选单个偶像' }}</span>
      <button v-if="modelValue.length" type="button" class="gs-cast-clear-link" @click="clearAll">清除已选</button>
    </div>
    <div class="gs-cast-groups" role="group" :aria-label="label">
      <section v-for="group in groups" :key="group.unit" class="gs-cast-group">
        <label class="gs-cast-unit-head">
          <input
            type="checkbox"
            class="gs-cast-checkbox"
            :checked="unitState(group.allIds) === 'all'"
            :indeterminate.prop="unitState(group.allIds) === 'some'"
            @change="onToggleUnit(group.allIds)"
          />
          <strong class="gs-cast-unit-name">{{ group.unit }}</strong>
          <small class="gs-cast-unit-count">{{ selectedCount(group.allIds) }}/{{ group.allIds.length }}</small>
        </label>
        <div class="gs-cast-members">
          <label
            v-for="idol in group.idols"
            :key="idol.id"
            class="gs-cast-member"
            :class="{ 'is-checked': selectedSet.has(idol.id) }"
          >
            <input
              type="checkbox"
              class="gs-cast-checkbox"
              :checked="selectedSet.has(idol.id)"
              @change="onToggleIdol(idol.id)"
            />
            <ArchiveIdolAvatar
              :idol-code="idol.id"
              :accent-color="idol.color || ''"
              :ring="selectedSet.has(idol.id) ? 'selected' : 'group'"
              :size="24"
              decorative
            />
            <span class="gs-cast-member-name">{{ displayIdolName(idol) }}</span>
          </label>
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
      <UserRound :size="15" class="gs-cast-trigger-icon" aria-hidden="true" />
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
            <div class="gs-cast-search-row">
              <Search :size="15" class="gs-cast-search-icon" aria-hidden="true" />
              <input
                ref="searchInput"
                v-model="query"
                type="search"
                class="gs-cast-search-input"
                placeholder="搜索偶像、读音或组合…"
                aria-label="搜索登场人物"
              />
              <button v-if="query" type="button" class="gs-cast-search-clear" aria-label="清空人物搜索" @click="query = ''">
                <X :size="14" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div class="gs-cast-popover-body">
            <section v-for="group in groups" :key="group.unit" class="gs-cast-group">
              <label class="gs-cast-unit-head">
                <input
                  type="checkbox"
                  class="gs-cast-checkbox"
                  :checked="unitState(group.allIds) === 'all'"
                  :indeterminate.prop="unitState(group.allIds) === 'some'"
                  @change="onToggleUnit(group.allIds)"
                />
                <strong class="gs-cast-unit-name">{{ group.unit }}</strong>
                <small class="gs-cast-unit-count">{{ selectedCount(group.allIds) }}/{{ group.allIds.length }}</small>
              </label>
              <div class="gs-cast-members">
                <label
                  v-for="idol in group.idols"
                  :key="idol.id"
                  class="gs-cast-member"
                  :class="{ 'is-checked': selectedSet.has(idol.id) }"
                >
                  <input
                    type="checkbox"
                    class="gs-cast-checkbox"
                    :checked="selectedSet.has(idol.id)"
                    @change="onToggleIdol(idol.id)"
                  />
                  <ArchiveIdolAvatar
                    :idol-code="idol.id"
                    :accent-color="idol.color || ''"
                    :ring="selectedSet.has(idol.id) ? 'selected' : 'group'"
                    :size="24"
                    decorative
                  />
                  <span class="gs-cast-member-name">{{ displayIdolName(idol) }}</span>
                </label>
              </div>
            </section>
            <p v-if="!groups.length" class="gs-cast-empty">没有匹配的偶像或组合。</p>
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
import { ChevronDown, Search, UserRound, X } from '@lucide/vue'
import ArchiveIdolAvatar from '../archive/ArchiveIdolAvatar.vue'
import {
  buildCastUnitGroups,
  summarizeCastTokens,
  toggleUnitSelection,
  unitSelectionState,
} from '../../presentation/castFilterSelection.js'

// Multi-select cast filter with search + 16 unit tristate parent-child checkboxes.
// Desktop opens an anchored rectangular popover; mobile renders inline inside ArchiveFilterSheet.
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
  const width = Math.min(460, Math.max(280, window.innerWidth - 24))
  const below = window.innerHeight - rect.bottom - 12
  const above = rect.top - 12
  const down = below >= 260 || below >= above
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))
  position.value = {
    left: `${left}px`,
    width: `${width}px`,
    ...(down ? { top: `${rect.bottom + 6}px` } : { bottom: `${window.innerHeight - rect.top + 6}px` }),
    maxHeight: `${Math.min(480, Math.max(220, down ? below : above))}px`,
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
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  white-space: nowrap;
  cursor: pointer;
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
  border-color: var(--gs-selected-line);
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
}
.gs-cast-trigger.is-filtered .gs-cast-trigger-icon,
.gs-cast-trigger.is-filtered .gs-cast-label,
.gs-cast-trigger.is-filtered .gs-cast-caret {
  color: inherit;
  opacity: .8;
}
.gs-cast-trigger:focus-visible,
.gs-cast-search-clear:focus-visible,
.gs-cast-clear-link:focus-visible,
.gs-cast-done-btn:focus-visible,
.gs-cast-checkbox:focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}
@media (hover: hover) {
  .gs-cast-trigger:not(.is-filtered):hover {
    background: var(--gs-hover);
  }
  .gs-cast-unit-head:hover,
  .gs-cast-member:not(.is-checked):hover {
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
  padding: var(--gs-space-4);
  border-bottom: 1px solid var(--gs-line);
}
.gs-cast-popover-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: var(--gs-space-3) var(--gs-space-4);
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

.gs-cast-search-row {
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  padding: 0 var(--gs-space-3);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-field);
  background: var(--gs-paper);
}
.gs-cast-search-icon {
  flex: none;
  color: var(--gs-ink-3);
}
.gs-cast-search-input {
  flex: 1;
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
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-3);
  cursor: pointer;
}

.gs-cast-inline {
  display: grid;
  gap: var(--gs-space-3);
  min-width: 0;
}
.gs-cast-inline-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-3);
}
.gs-cast-inline-summary {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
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
.gs-cast-group + .gs-cast-group {
  margin-top: var(--gs-space-4);
  padding-top: var(--gs-space-4);
  border-top: 1px solid var(--gs-line);
}
.gs-cast-unit-head {
  display: flex;
  align-items: center;
  gap: var(--gs-space-3);
  min-height: var(--gs-control-compact);
  padding: var(--gs-space-1) var(--gs-space-2);
  margin-inline: calc(-1 * var(--gs-space-2));
  border-radius: var(--gs-radius-control);
  cursor: pointer;
}
.gs-cast-unit-name {
  flex: 1;
  min-width: 0;
  color: var(--gs-ink);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
}
.gs-cast-unit-count {
  color: var(--gs-ink-3);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-meta);
  font-variant-numeric: tabular-nums;
}
.gs-cast-members {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--gs-space-2);
  margin-top: var(--gs-space-2);
}
.gs-cast-member {
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  min-width: 0;
  min-height: var(--gs-control-compact);
  padding: var(--gs-space-1) var(--gs-space-2);
  border-radius: var(--gs-radius-control);
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  cursor: pointer;
}
.gs-cast-member.is-checked {
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
  font-weight: var(--gs-weight-semibold);
}
.gs-cast-member-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gs-cast-checkbox {
  flex: none;
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--gs-mint-ink);
  cursor: pointer;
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
    min-height: var(--gs-control-touch);
    font-size: var(--gs-text-subtitle);
  }
  .gs-cast-unit-head,
  .gs-cast-member {
    min-height: var(--gs-control-touch);
  }
  .gs-cast-members {
    grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
  }
}
@media (prefers-reduced-motion: reduce) {
  .gs-cast-popover {
    transition: none;
  }
}
</style>
