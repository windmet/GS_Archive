<template>
  <section class="idol-picker" :class="{ compact }">
    <GsSearchField v-if="compact" v-model="query" inset aria-label="查找偶像或组合" placeholder="输入姓名或组合名" />
    <label v-else class="idol-picker-search"><span>查找偶像或组合</span><input v-model="query" type="search" placeholder="输入姓名或组合名" autocomplete="off" /></label>
    <p class="idol-picker-status" role="status">{{ matches.length }} 位偶像<span v-if="selectedName"> · 已选：{{ selectedName }}</span></p>
    <div class="idol-picker-groups">
      <section v-for="group in compact ? [{ id: 'all', idols: matches }] : groups" :key="group.id">
        <h3 v-if="!compact">{{ group.name }}</h3>
        <div class="idol-picker-grid">
          <button v-for="idol in group.idols" :key="idol.id" type="button" :aria-label="`${displayName(idol)} · ${group.name}${counts[idol.id] ? ` · 画面中 ${counts[idol.id]}` : ''}`" :aria-pressed="modelValue===idol.id" :disabled="disabled" :data-idol-code="idol.id" @click="emit('update:modelValue',idol.id)">
            <ArchiveIdolAvatar :idol-code="idol.id" :accent-color="idol.color" :ring="modelValue === idol.id ? 'selected' : (groupRing ? 'group' : 'identity')" :size="compact ? 34 : 48" decorative :fallback-text="displayName(idol).slice(0, 1) || '?'" />
            <strong>{{ displayName(idol) }}</strong>
            <small v-if="counts[idol.id]" class="idol-picker-count" aria-hidden="true">×{{ counts[idol.id] }}</small>
          </button>
        </div>
      </section>
    </div>
    <p v-if="!matches.length" class="idol-picker-status">没有找到符合条件的偶像。</p>
  </section>
</template>
<script setup>
import GsSearchField from '../../gs/GsSearchField.vue'
import { computed, ref } from 'vue'
import ArchiveIdolAvatar from '../ArchiveIdolAvatar.vue'
// The one idol picker: search by idol or unit name, then avatars grouped cleanly by unit.
const props = defineProps({
  compact: Boolean,
  idols: { type: Array, default: () => [] }, modelValue: { type: String, default: '' },
  idolName: { type: Function, default: () => '' }, idolSearch: { type: Function, default: () => '' },
  // Pickers that add rather than choose (the studio) show how many of each idol are already placed.
  counts: { type: Object, default: () => ({}) }, disabled: Boolean,
  // Choosing someone for a place: every candidate wears the group ring; the identity ring is for who is chosen.
  groupRing: Boolean,
})
const emit = defineEmits(['update:modelValue'])
const query = ref('')
const unitId = idol => idol.unitCode || idol.unitName || '315'
const units = computed(() => [...new Map(props.idols.map(idol => [unitId(idol), { id: unitId(idol), name: idol.unitName || '315 STARS' }])).values()])
const groups = computed(() => units.value.map(unit => ({ ...unit, idols: matches.value.filter(idol => unitId(idol) === unit.id) })).filter(unit => unit.idols.length))
function displayName(idol) { return props.idolName(idol.id) || idol.name || '' }
const normalize = value => String(value).normalize('NFKC').toLocaleLowerCase().replace(/\s+/gu, '')
const matches = computed(() => props.idols.filter(idol =>
  normalize(`${props.idolSearch(idol.id, idol.name)} ${displayName(idol)} ${idol.name || ''} ${idol.kana || ''} ${idol.unitName || ''}`).includes(normalize(query.value))))
const selectedName = computed(() => {
  const idol = props.idols.find(idol => idol.id === props.modelValue)
  return idol ? displayName(idol) : ''
})
</script>
<style scoped>
.idol-picker { container: idol-picker / inline-size; color: var(--gs-ink); font-family: var(--gs-font-body); }
.idol-picker-search { display: grid; gap: var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.idol-picker-search input { width: 100%; min-height: var(--gs-control-touch); padding: 0 var(--gs-space-4); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-field); background: var(--gs-surface); color: var(--gs-ink); font: inherit; font-size: var(--gs-text-subtitle); box-sizing: border-box; }
.idol-picker-status { margin: var(--gs-space-3) 0; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.idol-picker-groups { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); gap: var(--gs-space-5) var(--gs-space-7); }
.idol-picker-groups h3 { margin: 0 0 var(--gs-space-2); padding-bottom: var(--gs-space-2); border-bottom: 1px solid var(--gs-line); color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); }
.idol-picker-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: var(--gs-space-1); }
.idol-picker-grid button { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; padding: var(--gs-space-3) var(--gs-space-1); border: 1px solid transparent; border-radius: var(--gs-radius-control); background: none; color: var(--gs-ink-2); font: inherit; cursor: pointer; }
.idol-picker-grid button { position: relative; }
.idol-picker-grid button:disabled { opacity: .45; cursor: default; }
.idol-picker-count { position: absolute; top: 2px; right: 4px; min-width: 18px; padding: 0 4px; border-radius: var(--gs-radius-pill); background: var(--gs-action-bg); color: var(--gs-action-ink); font-size: var(--gs-text-caption); line-height: 18px; text-align: center; }
.idol-picker-grid button strong { font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); line-height: 1.4; text-align: center; overflow-wrap: anywhere; }
.idol-picker-grid button[aria-pressed=true] { border-color: var(--gs-selected-line); background: var(--gs-selected-bg); color: var(--gs-selected-ink); }
.idol-picker-grid button[aria-pressed=true] strong { font-weight: var(--gs-weight-semibold); }
.idol-picker button:focus-visible, .idol-picker input:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
@media (hover: hover) { .idol-picker-grid button:not([aria-pressed=true]):hover { background: var(--gs-hover); } }
.compact .idol-picker-groups { grid-template-columns: minmax(0, 1fr); }
.compact .idol-picker-grid { grid-template-columns: repeat(auto-fit, minmax(62px, 1fr)); }
.compact .idol-picker-grid button { padding: var(--gs-space-2) 0; }
@media (width < 480px) {
  .compact .idol-picker-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--gs-space-2); }
  .compact .idol-picker-grid button strong { word-break: keep-all; }
}
</style>
