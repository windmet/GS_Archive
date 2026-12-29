<template>
  <div class="player-top-bar" :class="{ compact }">
    <PlayerIconButton :title="uiText('player.back')" :aria-label="uiText('player.back')" @click="$emit('back')">
      <ChevronLeft :size="22" />
    </PlayerIconButton>

    <div v-if="!compact" class="bar-center">
      <div
        class="progress-capsule"
        role="progressbar"
        :aria-valuemin="1"
        :aria-valuemax="Math.max(1, total)"
        :aria-valuenow="current"
        :aria-label="uiText('player.progress')"
      >
        <span v-if="episodeLabel" class="episode-badge">{{ episodeLabel }}</span>
        <span class="step-counter">{{ current }} / {{ total }}</span>
      </div>
      <div class="progress-track" aria-hidden="true">
        <div class="progress-fill" :style="{ transform: `scaleX(${progressScale})` }" />
      </div>
    </div>

    <div class="bar-right">
      <button class="lang-btn" :title="languageDescription || uiText('player.language')" :aria-label="languageDescription || uiText('player.language')" @click="$emit('language')">
        <span class="language-full">{{ language }}</span><span class="language-short">{{ compactLanguage || language }}</span>
      </button>
      <PlayerIconButton data-testid="player-menu-open" :title="uiText('player.menu')" :aria-label="uiText('player.menu')" @click="$emit('menu')">
        <Menu :size="20" />
      </PlayerIconButton>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { ChevronLeft, Menu } from '@lucide/vue'
import PlayerIconButton from './PlayerIconButton.vue'
import { resolveUiText as uiText } from '../../localization/ui/UiTextResolver.js'

const props = defineProps({
  compact: Boolean,
  episodeLabel: { type: String, default: '' },
  current: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  language: { type: String, default: '' },
  compactLanguage: { type: String, default: '' },
  languageDescription: { type: String, default: '' },
})

defineEmits(['back', 'language', 'menu'])

const progressPercent = computed(() => {
  if (!props.total) return '0%'
  return `${Math.min(100, Math.max(0, (props.current / props.total) * 100))}%`
})
const progressScale = computed(() => {
  if (!props.total) return 0
  return Math.min(1, Math.max(0, props.current / props.total))
})
</script>

<style scoped>
.player-top-bar {
  position: absolute;
  top: var(--player-edge, var(--player-space-4));
  left: var(--player-edge, var(--player-space-5));
  right: var(--player-edge, var(--player-space-5));
  z-index: 20;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  pointer-events: none;
}
.player-top-bar > * {
  pointer-events: auto;
}

.bar-center {
  position: absolute;
  left: 50%;
  top: 0;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.progress-capsule {
  display: flex;
  align-items: center;
  gap: 10px;
  height: var(--player-hit-min);
  padding: 0 var(--player-space-4);
  border: 1px solid var(--player-control-border);
  border-radius: var(--player-radius-pill);
  background: var(--player-control-surface);
  color: var(--player-control-ink);
  box-shadow: 0 4px 16px rgba(3, 12, 20, 0.16);
}

.step-counter {
  font-size: var(--player-font-ui-sm);
  font-weight: 600;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.episode-badge {
  color: var(--player-ink-950);
  background: var(--player-accent-soft);
  border: 1px solid var(--player-border-light);
  border-radius: var(--player-radius-pill);
  padding: 3px 10px;
  font-size: var(--player-font-ui-xs);
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
}

.progress-track {
  width: 100%;
  height: 4px;
  border-radius: var(--player-radius-pill);
  background: rgba(15, 111, 104, 0.18);
  box-shadow: inset 0 0 0 1px rgba(15, 111, 104, 0.14);
  overflow: hidden;
}

.progress-fill {
  width: 100%;
  height: 100%;
  transform-origin: left;
  border-radius: inherit;
  background: var(--player-accent);
  box-shadow: 0 0 8px rgba(56, 184, 167, 0.32);
  /* Not eased: the value is the step number, which changes in whole steps at irregular intervals (a tap, a voice line
     ending), so there is no fixed interval to ease across, and any easing would leave the bar behind the real position. */
}

.bar-right {
  display: flex;
  align-items: center;
  gap: var(--player-space-2);
}

.lang-btn {
  height: var(--player-hit-min);
  padding: 0 var(--player-space-4);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--player-control-border);
  border-radius: var(--player-radius-control);
  background: var(--player-control-surface);
  color: var(--player-accent-strong);
  box-shadow: 0 4px 16px rgba(3, 12, 20, 0.16);
  font-size: var(--player-font-ui-sm);
  font-weight: 700;
  letter-spacing: 0.03em;
  cursor: pointer;
  transition:
    background var(--player-motion-fast) var(--player-ease-standard),
    transform var(--player-motion-fast) var(--player-ease-standard);
}
@media (hover: hover) {
  .lang-btn:hover {
    background: var(--player-control-surface-hover);
  }
}
@media (hover: hover) and (pointer: fine) {
  .lang-btn:hover {
    transform: translateY(-2px);
  }
}
.lang-btn:active {
  transform: scale(0.98);
}
@media (prefers-reduced-motion: reduce) {
  .lang-btn:active {
    transform: none;
  }
}
@media (hover: hover) and (prefers-reduced-motion: reduce) {
  .lang-btn:hover {
    transform: none;
  }
}
.lang-btn:focus-visible {
  outline: 2px solid var(--player-focus-outer);
  outline-offset: 2px;
}
.language-short { display: none; }
.compact .language-full { display: none; }
.compact .language-short { display: inline; }
@media (max-width: 420px) {
  .language-full { display: none; }
  .language-short { display: inline; }
  .lang-btn { min-width: 44px; padding-inline: 10px; }
  .episode-badge { display: none; }
}

@media (max-width: 760px) {
  .player-top-bar {
    top: calc(var(--player-space-2) + env(safe-area-inset-top));
    left: calc(var(--player-space-2) + env(safe-area-inset-left));
    right: calc(var(--player-space-2) + env(safe-area-inset-right));
  }
  .progress-capsule {
    height: 40px;
    padding: 0 var(--player-space-3);
    gap: 6px;
  }
  .episode-badge {
    max-width: 96px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
@media (orientation: landscape) and (max-height: 600px) {
  .player-top-bar.compact { top: max(8px, env(safe-area-inset-top)); left: max(8px, env(safe-area-inset-left)); right: max(8px, env(safe-area-inset-right)); }
}
</style>
