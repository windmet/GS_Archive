<template>
  <span class="idol-avatar-shell" :class="ringClass" :style="avatarStyle">
    <span class="idol-avatar-clip">
      <img v-if="imageUrl && !imageFailed" :src="imageUrl" :alt="decorative ? '' : alt" loading="lazy" decoding="async" @error="onImageError" />
      <span v-else class="idol-avatar-fallback" aria-hidden="true">{{ fallbackText }}</span>
    </span>
  </span>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { getCharaIconUrl, getMobileIconUrl } from '../../utils/AssetResolver.js'
import { normalizeIdolAccentColor } from '../../presentation/idolAccentColor.js'

const props = defineProps({
  idolCode: { type: String, default: '' },
  src: { type: String, default: '' },
  variant: { type: String, default: 'archive', validator: value => ['archive', 'mobile'].includes(value) },
  size: { type: Number, default: 52 },
  accentColor: { type: String, default: '' },
  // Unified 2-ring constitution:
  // - 'group': shallow blue-gray ring (1.5px --gs-rule border on --gs-paper-2; crowds/stacks & unselected pickers)
  // - 'identity': white gap + idol accent color border (single showcase / owner / 担当)
  // - 'selected': white gap + bold 2.5px idol accent ring (current / selected interactive state)
  ring: { type: String, default: '', validator: value => ['', 'group', 'identity', 'selected'].includes(value) },
  ringWidth: { type: Number, default: 2 },
  gap: { type: Number, default: 2 },
  scale: { type: Number, default: 1.12 },
  alt: { type: String, default: '' },
  decorative: { type: Boolean, default: false },
  fallbackText: { type: String, default: '?' },
})
const emit = defineEmits(['error'])
const imageUrl = computed(() => props.src || (props.idolCode
  ? props.variant === 'mobile' ? getMobileIconUrl(props.idolCode) : getCharaIconUrl(props.idolCode)
  : ''))
const imageFailed = ref(false)
watch(imageUrl, () => { imageFailed.value = false })
const normalizedAccent = computed(() => normalizeIdolAccentColor(props.accentColor))
const resolvedRing = computed(() => {
  if (props.ring === 'selected') return 'selected'
  if (props.ring === 'group') return 'group'
  if (!props.ringWidth) return 'bare'
  return normalizedAccent.value ? 'identity' : 'group'
})
const ringClass = computed(() => ({
  'is-bare': resolvedRing.value === 'bare',
  'is-plain': resolvedRing.value === 'group',
  'is-identity': resolvedRing.value === 'identity',
  'is-selected': resolvedRing.value === 'selected',
  'is-compact-ring': props.gap === 0,
}))
const avatarStyle = computed(() => ({
  '--idol-avatar-base-size': `${props.size}px`,
  '--idol-avatar-color': normalizedAccent.value || 'var(--gs-mint)',
  '--idol-avatar-ring': `${props.ringWidth}px`,
  '--idol-avatar-gap': `${props.gap}px`,
  '--idol-avatar-scale': props.scale,
}))
function onImageError() { imageFailed.value = true; emit('error') }
</script>

<style scoped>
.idol-avatar-shell { --idol-avatar-size: var(--idol-avatar-override-size, var(--idol-avatar-base-size)); display: inline-block; flex: 0 0 var(--idol-avatar-size); width: var(--idol-avatar-size); height: var(--idol-avatar-size); box-sizing: border-box; padding: var(--idol-avatar-gap); border: var(--idol-avatar-ring) solid var(--idol-avatar-color); border-radius: 50%; background: var(--gs-surface); vertical-align: middle; transition: box-shadow var(--gs-motion-feedback) var(--gs-ease-out), border-color var(--gs-motion-feedback) var(--gs-ease-out); }
.idol-avatar-clip { position: relative; display: block; width: 100%; height: 100%; overflow: hidden; border-radius: 50%; }
/* Unified 2-ring constitution (strictly border-box within --idol-avatar-size so outer stacking
   cutouts drawn via box-shadow sit outside the 1.5px border and never overwrite it):
   - is-bare / is-plain (group): shallow blue-gray 1.5px border on --gs-paper-2 (no box-shadow override).
   - is-compact-ring: 0px inner padding when gap=0 for crisp 20–28px stacked faces.
   - is-identity: white gap + idol colour border.
   - is-selected: white gap + bold 2.5px idol accent border + subtle 1px halo. */
.idol-avatar-shell.is-bare { padding: 0; border: 1.5px solid var(--gs-rule); background: var(--gs-paper-2); }
.idol-avatar-shell.is-plain { padding: 1.5px; border: 1.5px solid var(--gs-rule); background: var(--gs-paper-2); }
.idol-avatar-shell.is-plain.is-compact-ring { padding: 0; }
.idol-avatar-shell.is-selected { padding: 2px; border: 2.5px solid var(--idol-avatar-color); background: var(--gs-surface); box-shadow: 0 0 0 1px color-mix(in oklab, var(--idol-avatar-color) 18%, transparent); }
.idol-avatar-clip img { display: block; width: 100%; height: 100%; object-fit: cover; transform: scale(var(--idol-avatar-scale)); }
.idol-avatar-fallback { display: grid; place-items: center; width: 100%; height: 100%; color: var(--gs-ink-2); font-size: max(12px, calc(var(--idol-avatar-size) * .35)); font-weight: 700; }
@media (prefers-reduced-motion: reduce) { .idol-avatar-shell { transition: none; } }
</style>
