<template>
  <button
    type="button"
    class="gs-active-token"
    :class="{ 'has-leading': Boolean($slots.leading) }"
    :aria-label="removeLabel || `移除筛选：${prefix ? `${prefix}：${label}` : label}`"
    @click="emit('remove')"
  >
    <slot name="leading" />
    <span v-if="prefix" class="gs-active-token-prefix">{{ prefix }}：</span>
    <span class="gs-active-token-label">{{ label }}</span>
    <X :size="13" class="gs-active-token-x" aria-hidden="true" />
  </button>
</template>

<script setup>
import { X } from '@lucide/vue'

// Active removable filter token: one of the few authorized uses of --gs-radius-pill.
// Only rendered for applied filters beneath a toolbar, never for navigation, status, or sort controls.
defineProps({
  label: { type: String, required: true },
  prefix: { type: String, default: '' },
  removeLabel: { type: String, default: '' },
})
const emit = defineEmits(['remove'])
</script>

<style scoped>
.gs-active-token {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: var(--gs-control-compact);
  padding: 0 var(--gs-space-3);
  border: 1px solid var(--gs-selected-line);
  border-radius: var(--gs-radius-pill);
  background: var(--gs-selected-bg);
  color: var(--gs-selected-ink);
  font: inherit;
  font-size: var(--gs-text-caption);
  font-weight: var(--gs-weight-medium);
  white-space: nowrap;
  cursor: pointer;
}
.gs-active-token.has-leading {
  gap: var(--gs-space-2);
  padding-left: var(--gs-space-1);
}
.gs-active-token-prefix {
  opacity: .8;
}
.gs-active-token-x {
  flex: none;
  opacity: .8;
}
.gs-active-token:focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}
@media (hover: hover) {
  .gs-active-token:hover {
    background: var(--gs-mint-wash);
    border-color: var(--gs-mint-ink);
  }
}
@media (max-width: 760px) {
  .gs-active-token {
    min-height: var(--gs-control-touch);
  }
}
</style>
