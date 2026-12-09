<template>
  <button
    type="button"
    class="gs-active-token"
    :aria-label="removeLabel || `移除筛选：${prefix ? `${prefix}：${label}` : label}`"
    @click="emit('remove')"
  >
    <span
      v-if="accentColor"
      class="gs-active-token-dot"
      :style="{ backgroundColor: accentColor }"
      aria-hidden="true"
    ></span>
    <slot v-else name="leading" />
    <span v-if="prefix" class="gs-active-token-prefix">{{ prefix }}：</span>
    <span class="gs-active-token-label">{{ label }}</span>
    <X :size="12" class="gs-active-token-x" aria-hidden="true" />
  </button>
</template>

<script setup>
import { X } from '@lucide/vue'

// Active removable filter token: compact neutral ink-paper tag (28px visual height, 44px touch area on phones)
// with an optional 7px idol color dot, never competing with idol accent rings or page content.
defineProps({
  label: { type: String, required: true },
  prefix: { type: String, default: '' },
  accentColor: { type: String, default: '' },
  removeLabel: { type: String, default: '' },
})
const emit = defineEmits(['remove'])
</script>

<style scoped>
.gs-active-token {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  height: 28px;
  min-height: 28px;
  padding: 0 var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  box-shadow: var(--gs-current-shadow);
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-caption);
  font-weight: var(--gs-weight-medium);
  white-space: nowrap;
  cursor: pointer;
  transition: box-shadow var(--gs-motion-feedback) var(--gs-motion-ease);
}
.gs-active-token-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.gs-active-token-prefix {
  color: var(--gs-ink-3);
}
.gs-active-token-x {
  flex: none;
  color: var(--gs-ink-3);
}
.gs-active-token:focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}
@media (hover: hover) {
  .gs-active-token:hover {
    background: var(--gs-surface);
    box-shadow: var(--gs-current-shadow-hover);
  }
  .gs-active-token:hover .gs-active-token-x {
    color: var(--gs-ink);
  }
}
@media (max-width: 760px) {
  .gs-active-token::after {
    content: "";
    position: absolute;
    inset: -8px 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .gs-active-token {
    transition: none;
  }
}
</style>
