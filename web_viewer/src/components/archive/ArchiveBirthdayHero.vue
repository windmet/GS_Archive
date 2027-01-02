<template>
  <div class="birthday-hero-block" :style="themeStyle">
    <header class="birthday-hero" :class="{ 'has-figure': displayedVisualUrl && !figureFailed, 'is-npc': isNpc }" :style="heroStyle">
      <div class="hero-scrim" aria-hidden="true"></div>
      <Transition name="hero-watermark-fade">
        <span v-if="watermarkDate && activeTab === 'idol'" :key="watermarkDate" class="hero-watermark" aria-hidden="true">{{ watermarkDate }}</span>
      </Transition>

      <Transition name="hero-figure-swap" mode="out-in">
        <img
          v-if="displayedVisualUrl && !figureFailed"
          :key="displayedVisualUrl"
          class="hero-figure"
          :class="{ 'is-wide': naturalRatio > 1.3 }"
          :src="displayedVisualUrl"
          alt=""
          decoding="async"
          data-gs-loaded
          @load="onFigureLoad"
          @error="figureFailed = true"
        />
        <ArchiveIdolAvatar
          v-else-if="!isNpc"
          key="avatar-fallback"
          class="hero-avatar-fallback"
          :idol-code="code"
          :accent-color="accentColor"
          ring="identity"
          :size="88"
          :ring-width="3"
          decorative
        />
        <span v-else key="npc-fallback" class="hero-npc-fallback" aria-hidden="true"><Cake :size="36" /></span>
      </Transition>

      <div class="hero-copy">
        <button
          v-if="!isNpc && unitCode"
          type="button"
          class="hero-unit"
          :aria-label="`组合 ${unitName}`"
          @click="emit('open-unit', { unit_code: unitCode })"
        >
          <img
            v-if="!unitLogoFailed"
            :src="getUnitLogoUrl(unitCode)"
            alt=""
            decoding="async"
            @error="unitLogoFailed = true"
          />
          <span v-else>{{ unitName }}</span>
        </button>
        <span v-else class="hero-eyebrow">{{ isNpc ? '315 Production · 事务员' : unitName }}</span>

        <h2 class="hero-name">{{ name }}</h2>
        <p v-if="kana" class="hero-kana" lang="ja">{{ kana }}</p>
        <span v-if="!isNpc && code" :key="code" class="hero-sign" aria-hidden="true"></span>
      </div>

      <div class="hero-footer">
        <span v-if="birthdayLabel" class="hero-birthday">{{ birthdayLabel }} 生日</span>
        <button
          v-if="!isNpc && code"
          type="button"
          class="hero-profile-btn"
          @click="emit('open-idol', code)"
        >
          <span>偶像资料</span>
          <ChevronRight :size="14" aria-hidden="true" />
        </button>
        <button
          v-if="twinCode && twinName"
          type="button"
          class="hero-twin-switch"
          @click="emit('select-idol', twinCode)"
        >
          <ArrowLeftRight :size="13" aria-hidden="true" />
          <span>{{ twinName }}</span>
        </button>
      </div>
    </header>

    <div class="birthday-dock">
      <div class="birthday-dock-tabs">
        <IdolStoryTabs
          v-if="showPersonalTab"
          :active="activeTab"
          personal
          @select="emit('select-tab', $event)"
        />
        <span v-else class="birthday-dock-label">{{ isNpc ? '事务员生日档案' : '生日档案' }}</span>
      </div>
      <ArchiveIdolSwitcher
        v-if="!isNpc && idols.length"
        class="birthday-dock-switcher"
        :idols="idols"
        :selected-idol="code"
        @select="emit('select-idol', $event)"
      />
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeftRight, Cake, ChevronRight } from '@lucide/vue'
import { idolThemeProperties } from '../../presentation/idolStageLight.js'
import idolVisualFocus from '../../presentation/idolVisualFocus.json'
import { getCharaSignUrl, getUnitLogoUrl } from '../../utils/AssetResolver.js'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import ArchiveIdolSwitcher from './ArchiveIdolSwitcher.vue'
import IdolStoryTabs from './IdolStoryTabs.vue'
import { preloadImage } from '../../composables/useSmoothImage.js'

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const DESKTOP_FIGURE_HEIGHT = 300

const props = defineProps({
  subjectKind: { type: String, default: 'idol' },
  code: { type: String, default: '' },
  name: { type: String, default: '' },
  kana: { type: String, default: '' },
  color: { type: String, default: '' },
  unitCode: { type: String, default: '' },
  unitName: { type: String, default: '' },
  birthdayLabel: { type: String, default: '' },
  visualUrl: { type: String, default: '' },
  activeTab: { type: String, default: 'idol' },
  showPersonalTab: { type: Boolean, default: true },
  idols: { type: Array, default: () => [] },
  twinCode: { type: String, default: '' },
  twinName: { type: String, default: '' },
})

const emit = defineEmits(['select-tab', 'select-idol', 'open-unit', 'open-idol'])

const isNpc = computed(() => props.subjectKind === 'npc')
const accentColor = computed(() => props.color || '')
const themeStyle = computed(() => idolThemeProperties(accentColor.value))

const resolvedVisualUrl = computed(() => {
  if (props.visualUrl) return props.visualUrl
  if (!props.code) return ''
  const isTwin = props.code === '012yus' || props.code === '013kys'
  const fileKey = isTwin ? '012yus-013kys' : props.code
  return `/assets/stories/birthday/image_chara_birthday_visual_${fileKey}.png`
})

const figureFailed = ref(false)
const unitLogoFailed = ref(false)
const defaultRatio = code => (code === '012yus' || code === '013kys' ? 1.34 : 0.85)
const naturalRatio = ref(defaultRatio(props.code))
const displayedVisualUrl = ref(resolvedVisualUrl.value)
let figureSeq = 0

watch(() => props.code, code => {
  unitLogoFailed.value = false
  naturalRatio.value = defaultRatio(code)
})

// Preload new idol figure before swapping so switching idols fades smoothly; switching tabs for the same idol does nothing.
watch(resolvedVisualUrl, async next => {
  const token = ++figureSeq
  if (!next) {
    displayedVisualUrl.value = ''
    return
  }
  if (!displayedVisualUrl.value || displayedVisualUrl.value === next) {
    figureFailed.value = false
    displayedVisualUrl.value = next
    return
  }
  await preloadImage(next)
  if (token !== figureSeq) return
  figureFailed.value = false
  displayedVisualUrl.value = next
})

function onFigureLoad(event) {
  const img = event?.target
  if (img?.naturalWidth && img?.naturalHeight) {
    naturalRatio.value = img.naturalWidth / img.naturalHeight
  }
}

const watermarkDate = computed(() => {
  const match = String(props.birthdayLabel || '').match(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/)
  if (!match) return ''
  const month = Number(match[1])
  const day = Number(match[2])
  if (month < 1 || month > 12 || day < 1 || day > 31) return ''
  return `${MONTHS[month - 1]} ${String(day).padStart(2, '0')}`
})

const heroStyle = computed(() => {
  const focusKey = resolvedVisualUrl.value
  const focus = (focusKey && idolVisualFocus.focusX?.[focusKey]) ?? 0.5
  const width = DESKTOP_FIGURE_HEIGHT * naturalRatio.value
  const rawOffset = Math.round(focus * width)
  const clampedOffset = Math.min(rawOffset, Math.round(width * 0.72))
  const style = {
    '--hero-figure-left': `clamp(44%, calc(76% - ${clampedOffset}px), 78%)`,
  }
  if (!isNpc.value && props.code) {
    style['--hero-sign'] = `url(${getCharaSignUrl(props.code)})`
  }
  return style
})
</script>

<style scoped>
/* Full-width container matching .story-page .story-section padding so hero, dock, and content align strictly at 1120px. */
.birthday-hero-block {
  display: grid;
  gap: 0;
  width: 100%;
  padding: var(--gs-space-6) max(var(--gs-space-7), calc((100% - var(--gs-content-width)) / 2)) 0;
  box-sizing: border-box;
}

.birthday-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 260px;
  overflow: hidden;
  padding: var(--gs-space-6) var(--gs-space-8);
  border-radius: var(--gs-radius-media);
  background: radial-gradient(
    circle at 78% 62%,
    color-mix(in oklab, var(--gs-surface) 42%, var(--gs-idol-wash, var(--gs-paper-2))) 0,
    var(--gs-idol-wash, var(--gs-paper-2)) 64%
  );
  box-sizing: border-box;
}

.hero-scrim {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--gs-idol-wash, var(--gs-paper-2)) 90%, transparent) 0%,
    color-mix(in srgb, var(--gs-idol-wash, var(--gs-paper-2)) 54%, transparent) 44%,
    transparent 72%
  );
}

/* Watermark sits in the open center-bottom stage, ONLY on Birthday Archive, with mix-blend-mode: multiply. */
.hero-watermark {
  position: absolute;
  left: clamp(240px, 32%, 380px);
  bottom: -10px;
  z-index: 1;
  pointer-events: none;
  user-select: none;
  color: color-mix(in srgb, var(--gs-idol-ink, var(--gs-ink-2)) 16%, transparent);
  font-family: var(--gs-font-stage);
  font-size: clamp(72px, 8.8cqi, 114px);
  font-style: italic;
  font-weight: var(--gs-weight-bold);
  letter-spacing: -0.025em;
  line-height: 0.88;
  white-space: nowrap;
  mix-blend-mode: multiply;
}

.hero-figure {
  position: absolute;
  left: var(--hero-figure-left, 50%);
  bottom: -44px;
  z-index: 1;
  width: auto;
  max-width: none;
  height: 300px;
  object-fit: contain;
  pointer-events: none;
  -webkit-mask-image: linear-gradient(black 82%, transparent);
  mask-image: linear-gradient(black 82%, transparent);
  filter: drop-shadow(6px 4px 0 color-mix(in oklab, var(--gs-idol-ink, var(--gs-ink)) 24%, transparent));
}

.hero-avatar-fallback {
  position: absolute;
  right: var(--gs-space-8);
  top: 50%;
  z-index: 1;
  translate: 0 -50%;
}

.hero-npc-fallback {
  position: absolute;
  right: var(--gs-space-9);
  top: 50%;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 84px;
  height: 84px;
  border-radius: 50%;
  background: var(--gs-surface);
  color: var(--gs-ink-2);
  translate: 0 -50%;
}

.hero-copy {
  position: relative;
  z-index: 2;
  display: grid;
  justify-items: start;
  gap: var(--gs-space-1);
  width: max-content;
  max-width: 58%;
}

.hero-unit {
  display: block;
  height: 34px;
  margin-bottom: var(--gs-space-2);
  padding: 0;
  border: 0;
  background: none;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
.hero-unit img {
  display: block;
  height: 100%;
  width: auto;
  max-width: 132px;
  object-fit: contain;
  object-position: left center;
}

.hero-eyebrow {
  margin-bottom: var(--gs-space-1);
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  letter-spacing: 0.04em;
}

.hero-name {
  margin: 0;
  padding-left: var(--gs-space-3);
  border-left: 3px solid var(--gs-idol, var(--gs-ink-2));
  color: var(--gs-ink);
  font-size: var(--gs-text-title);
  font-weight: var(--gs-weight-bold);
  line-height: 1.22;
  overflow-wrap: anywhere;
}

.hero-kana {
  margin: 0;
  padding-left: calc(var(--gs-space-3) + 3px);
  color: var(--gs-ink-2);
  font-size: var(--gs-text-ui);
  line-height: 1.3;
}

.hero-sign {
  position: absolute;
  left: calc(100% + var(--gs-space-5));
  top: 50%;
  width: clamp(72px, 9cqi, 112px);
  aspect-ratio: 1;
  translate: 0 -50%;
  pointer-events: none;
  background: var(--gs-idol-ink, var(--gs-ink-2));
  opacity: 0.85;
  -webkit-mask: var(--hero-sign) center / contain no-repeat;
  mask: var(--hero-sign) center / contain no-repeat;
  mask-mode: luminance;
  animation: birthday-sign-write var(--gs-motion-page) var(--gs-ease-out) backwards;
}

@keyframes birthday-sign-write {
  from { clip-path: inset(0 0 100% 0); }
  to { clip-path: inset(0); }
}

@media (prefers-reduced-motion: reduce) {
  .hero-sign { animation: none; }
}

.hero-footer {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--gs-space-2) var(--gs-space-3);
}

.hero-birthday {
  color: var(--gs-ink-2);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-medium);
  font-variant-numeric: tabular-nums;
}

.hero-profile-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: 30px;
  padding: 0 var(--gs-space-3) 0 var(--gs-space-3);
  border: 0;
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  box-shadow: var(--gs-shadow-1);
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease);
}

.hero-twin-switch {
  display: inline-flex;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: 30px;
  padding: 0 var(--gs-space-3);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-surface);
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-medium);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease);
}

@media (hover: hover) {
  .hero-profile-btn:hover { background: var(--gs-paper); }
  .hero-twin-switch:hover { background: var(--gs-hover); }
}

/* Watermark fades in/out softly when switching between 个人剧情 and 生日档案 without remounting the hero. */
.hero-watermark-fade-enter-active {
  transition: opacity var(--gs-motion-page) var(--gs-ease-out), transform var(--gs-motion-page) var(--gs-ease-out);
}
.hero-watermark-fade-leave-active {
  transition: opacity var(--gs-motion-feedback) var(--gs-ease-in), transform var(--gs-motion-feedback) var(--gs-ease-in);
}
.hero-watermark-fade-enter-from,
.hero-watermark-fade-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

.hero-figure-swap-enter-active {
  transition: opacity var(--gs-motion-feedback) var(--gs-ease-out), transform var(--gs-motion-feedback) var(--gs-ease-out);
}
.hero-figure-swap-leave-active {
  transition: opacity var(--gs-motion-page) var(--gs-ease-in), transform var(--gs-motion-page) var(--gs-ease-in);
}
.hero-figure-swap-enter-from { opacity: 0; transform: translateX(6px); }
.hero-figure-swap-leave-to { opacity: 0; transform: translateX(-4px); }

@media (prefers-reduced-motion: reduce) {
  .hero-watermark-fade-enter-active,
  .hero-watermark-fade-leave-active,
  .hero-figure-swap-enter-active,
  .hero-figure-swap-leave-active {
    transition: none;
  }
}

.birthday-dock {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-4);
  min-height: 52px;
  padding-top: var(--gs-space-2);
  margin-bottom: var(--gs-space-4);
}

.birthday-dock-tabs {
  display: flex;
  align-items: center;
  min-width: 0;
}

.birthday-dock-tabs :deep(.gs-tabs) {
  border-bottom: 0;
}

.birthday-dock-label {
  color: var(--gs-ink-2);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
}

.birthday-dock-switcher {
  flex: none;
  padding-block: var(--gs-space-2);
}

@container story-page (max-width: 680px) {
  .birthday-hero-block {
    padding: 0;
  }

  .birthday-hero {
    height: 176px;
    padding: var(--gs-space-4) var(--gs-space-5);
    border-radius: 0;
  }

  .hero-scrim {
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--gs-idol-wash, var(--gs-paper-2)) 92%, transparent) 0%,
      color-mix(in srgb, var(--gs-idol-wash, var(--gs-paper-2)) 70%, transparent) 46%,
      transparent 78%
    );
  }

  .hero-watermark {
    left: clamp(184px, 34%, 212px);
    right: auto;
    bottom: -4px;
    font-size: clamp(38px, 9.2cqi, 50px);
    color: color-mix(in srgb, var(--gs-idol-ink, var(--gs-ink-2)) 18%, transparent);
    mix-blend-mode: multiply;
  }

  .hero-figure {
    left: auto;
    right: -24px;
    bottom: -30px;
    height: 204px;
  }

  .hero-figure.is-wide {
    right: -44px;
    height: 192px;
  }

  .hero-avatar-fallback {
    right: var(--gs-space-5);
    --idol-avatar-override-size: 68px;
  }

  .hero-copy {
    max-width: 66%;
    gap: 2px;
  }

  .hero-unit {
    height: 24px;
    margin-bottom: var(--gs-space-1);
  }

  .hero-name {
    font-size: var(--gs-text-section);
  }

  .hero-kana {
    font-size: var(--gs-text-meta);
  }

  /* Phones: drop autograph completely so the compact hero breathes cleanly. */
  .hero-sign {
    display: none;
  }

  .hero-footer {
    gap: var(--gs-space-2);
  }

  .hero-birthday {
    font-size: var(--gs-text-meta);
  }

  .hero-profile-btn,
  .hero-twin-switch {
    min-height: 28px;
    padding-inline: var(--gs-space-2);
  }

  .birthday-dock {
    flex-wrap: wrap;
    gap: var(--gs-space-2) var(--gs-space-4);
    margin-inline: var(--gs-space-5);
    margin-bottom: var(--gs-space-3);
    padding-bottom: var(--gs-space-2);
  }

  .birthday-dock-switcher {
    width: 100%;
    padding-block: 0;
  }
}

@container story-page (max-width: 520px) {
  .hero-watermark {
    left: var(--gs-space-5);
    right: auto;
    bottom: 46px;
    font-size: clamp(32px, 9.2cqi, 38px);
    color: color-mix(in srgb, var(--gs-idol-ink, var(--gs-ink-2)) 15%, transparent);
  }
}
</style>
