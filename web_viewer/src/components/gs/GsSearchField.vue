<template>
  <component
    :is="as"
    class="gs-search-field"
    :class="[`is-${size}`, { 'is-inset': inset }]"
    :role="as === 'form' ? 'search' : undefined"
    @submit.prevent="emit('submit')"
  >
    <Search :size="size === 'large' ? 17 : 15" class="gs-search-icon" aria-hidden="true" />
    <input
      ref="inputRef"
      :id="inputId || undefined"
      type="search"
      :value="modelValue"
      :placeholder="placeholder"
      :aria-label="ariaLabel"
      :aria-controls="ariaControls || undefined"
      :aria-expanded="ariaExpanded"
      :data-archive-focus-id="focusId || undefined"
      autocomplete="off"
      enterkeyhint="search"
      @input="emit('update:modelValue', $event.target.value)"
      @focus="emit('focus', $event)"
    />
    <button
      v-if="modelValue"
      type="button"
      class="gs-search-clear"
      :aria-label="clearLabel"
      @click="onClear"
    >
      <X :size="14" aria-hidden="true" />
    </button>
  </component>
</template>

<script setup>
import { ref } from 'vue'
import { Search, X } from '@lucide/vue'

// Unified floating-paper search field (--gs-surface + --gs-current-shadow on --gs-paper,
// or recessed --gs-paper-2 with `inset` inside white floating panels/sheets).
// Focus elevates with --gs-focus-paper-shadow and --gs-mint.
defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '搜索…' },
  ariaLabel: { type: String, default: '搜索' },
  clearLabel: { type: String, default: '清空搜索' },
  inputId: { type: String, default: '' },
  focusId: { type: String, default: '' },
  ariaControls: { type: String, default: '' },
  ariaExpanded: { type: [Boolean, String], default: undefined },
  size: { type: String, default: 'normal', validator: value => ['normal', 'large'].includes(value) },
  as: { type: String, default: 'label', validator: value => ['label', 'form'].includes(value) },
  inset: Boolean,
})

const emit = defineEmits(['update:modelValue', 'clear', 'focus', 'submit'])
const inputRef = ref(null)

function onClear() {
  emit('update:modelValue', '')
  emit('clear')
  inputRef.value?.focus({ preventScroll: true })
}

defineExpose({ focus: options => inputRef.value?.focus(options) })
</script>

<style scoped>
.gs-search-field {
  display: flex;
  align-items: center;
  gap: var(--gs-space-2);
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: var(--gs-control-normal);
  padding: 0 var(--gs-space-2) 0 var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-field);
  background: var(--gs-surface);
  box-shadow: var(--gs-current-shadow);
  color: var(--gs-ink-3);
  transition:
    background-color var(--gs-motion-feedback) var(--gs-motion-ease),
    box-shadow var(--gs-motion-feedback) var(--gs-motion-ease);
}
.gs-search-field.is-large {
  min-height: var(--gs-control-touch);
  padding: 0 var(--gs-space-3) 0 var(--gs-space-4);
  gap: var(--gs-space-3);
}
.gs-search-field.is-inset {
  background: var(--gs-paper-2);
  box-shadow: none;
}
.gs-search-field:focus-within {
  background: var(--gs-surface);
  box-shadow: var(--gs-focus-paper-shadow);
}
@media (hover: hover) {
  .gs-search-field:not(:focus-within):hover {
    box-shadow: var(--gs-current-shadow-hover);
  }
  .gs-search-field.is-inset:not(:focus-within):hover {
    box-shadow: inset 0 0 0 1px var(--gs-line);
  }
  .gs-search-clear:hover {
    background: var(--gs-hover);
    color: var(--gs-ink);
  }
}
.gs-search-icon {
  flex: none;
  color: var(--gs-ink-3);
}
.gs-search-field input {
  flex: 1;
  width: 100%;
  min-width: 0;
  min-height: var(--gs-control-normal);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-regular);
  outline: none;
}
.gs-search-field input:focus,
.gs-search-field input:focus-visible {
  outline: none;
  box-shadow: none;
}
.gs-search-field.is-large input {
  min-height: var(--gs-control-touch);
  font-size: var(--gs-text-subtitle);
}
.gs-search-field input::placeholder {
  color: var(--gs-ink-3);
}
.gs-search-field input::-webkit-search-cancel-button {
  -webkit-appearance: none;
  appearance: none;
  display: none;
}
.gs-search-clear {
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
.gs-search-clear:focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: -2px;
}
@media (max-width: 760px), (pointer: coarse) {
  .gs-search-field {
    min-height: var(--gs-control-touch);
  }
  .gs-search-field input {
    min-height: var(--gs-control-touch);
    font-size: var(--gs-text-subtitle);
  }
}
@media (prefers-reduced-motion: reduce) {
  .gs-search-field {
    transition: none;
  }
}
</style>
