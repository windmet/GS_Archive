<template>
  <section class="screen list-screen" data-archive-scroll-container>
    <ArchiveCatalogToolbar :model-value="modelValue" placeholder="搜索偶像姓名或组合" title="浏览偶像"
      :count="idols.length" :tokens="unitTokens" @update:model-value="emit('update:modelValue', $event)">
      <GsFilterMenu v-if="browseMode==='roster'" label="组合" neutral="" :model-value="currentUnit" :options="[{ value: '', label: '全部偶像', count: idolsBeforeUnitFilter }, ...unitOptions.map(unit => ({ value: unit.id, label: unit.name, count: unit.count }))]" @update:model-value="emit('select-unit', $event)" />
      <GsSegmented v-model="browseMode" aria-label="偶像浏览方式" :options="[{ value: 'groups', label: '按组合' }, { value: 'roster', label: '全员名册' }]" />
    </ArchiveCatalogToolbar>
    <p v-if="!idols.length" class="empty-state">没有符合当前条件的偶像<button v-if="modelValue || currentUnit" type="button" class="empty-reset" @click="emit('update:modelValue', ''); emit('select-unit', '')">重置筛选</button></p>
    <div class="idol-sections" :class="{'is-roster':browseMode==='roster'}">
      <section v-for="unit in displayedGroups" :key="unit.id" class="idol-unit-section" :aria-label="unit.name">
        <header v-if="browseMode==='groups'" class="idol-unit-heading">
          <img v-if="unit.code" :src="getUnitLogoUrl(unit.code)" alt="" loading="lazy" />
          <span><strong>{{ unit.name }}</strong><small>{{ unit.members.length }}{{ unit.count>unit.members.length ? ` / ${unit.count}` : '' }} 位成员</small></span>
          <button v-if="unit.code" type="button" :aria-label="`${unit.name} 组合资料`" @click="emit('open-unit',{unit_code:unit.code})">组合资料 <ChevronRight :size="14" /></button>
        </header>
        <div class="idol-grid">
          <button v-for="entry in unit.members" :key="entry.id" class="idol-card" :data-archive-focus-id="`idol:${entry.id}`" @click="emit('select',entry)" :title="displayName(entry)">
            <ArchiveIdolAvatar class="idol-avatar" :idol-code="entry.id" :accent-color="entry.color" :size="48" decorative />
            <span class="idol-card-copy"><strong class="idol-name">{{ displayName(entry) }}</strong><small v-if="browseMode==='roster'" class="idol-unit">{{ entry.unitName }}</small></span>
          </button>
        </div>
      </section>
    </div>
  </section>
</template>
<script setup>
import ArchiveCatalogToolbar from './ArchiveCatalogToolbar.vue'
import GsSegmented from '../gs/GsSegmented.vue'
import {computed,ref} from 'vue'
import GsFilterMenu from '../gs/GsFilterMenu.vue'
import {ChevronRight} from '@lucide/vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import {groupIdolsByUnit} from '../../presentation/IdolUnitGroups.mjs'
import {getUnitLogoUrl} from '../../utils/AssetResolver.js'
const props=defineProps({modelValue:{type:String,default:''},idols:{type:Array,default:()=>[]},unitOptions:{type:Array,default:()=>[]},currentUnit:{type:String,default:''},idolsBeforeUnitFilter:{type:Number,default:0},idolName:{type:Function,default:()=>''}})
const emit=defineEmits(['select','select-unit','open-unit','update:modelValue'])
const browseMode = ref(props.currentUnit ? 'roster' : 'groups')
const unitTokens = computed(() => props.currentUnit ? [{
  key: 'unit', label: props.unitOptions.find(unit => unit.id === props.currentUnit)?.name || props.currentUnit,
  clear: () => emit('select-unit', ''),
}] : [])
const displayedGroups=computed(()=>browseMode.value==='roster'?[{id:'roster',members:props.idols}]:groupIdolsByUnit(props.idols,props.unitOptions))
const displayName=entry=>props.idolName(entry.id)||entry.name
</script>
<style scoped>
/* Idol directory: units are sections on the paper (heading over an ink rule), members are hairline rows. */
.list-screen { height: 100%; min-width: 0; padding: 0; overflow-x: hidden; overflow-y: auto; background: var(--gs-paper); color: var(--gs-ink); font-family: var(--gs-font-body); font-size: var(--gs-text-body); container: idol-directory / inline-size; }
.idol-sections, .empty-state { max-width: var(--gs-content-width); margin-inline: auto; padding-inline: var(--gs-space-7); box-sizing: border-box; }
.idol-sections { display: grid; gap: var(--gs-space-8); padding-block: var(--gs-space-6) var(--gs-space-section); }
.idol-unit-section { min-width: 0; }
.idol-unit-heading { display: flex; align-items: center; gap: var(--gs-space-4); padding-bottom: var(--gs-space-3); border-bottom: 1px solid var(--gs-rule); }
.idol-unit-heading > img { width: 80px; height: 32px; object-fit: contain; }
.idol-unit-heading > span { display: flex; flex: 1; align-items: baseline; gap: var(--gs-space-3); min-width: 0; }
.idol-unit-heading strong { overflow: hidden; font-size: var(--gs-text-subtitle); font-weight: var(--gs-weight-semibold); text-overflow: ellipsis; white-space: nowrap; }
.idol-unit-heading small { flex: none; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.idol-unit-heading button { display: flex; flex: none; align-items: center; gap: var(--gs-space-1); min-height: var(--gs-control-normal); padding: 0; border: 0; background: none; color: var(--gs-mint-ink); font: inherit; font-size: var(--gs-text-ui); cursor: pointer; white-space: nowrap; }
.idol-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); column-gap: var(--gs-space-6); }
.idol-card { display: flex; align-items: center; gap: var(--gs-space-4); min-width: 0; min-height: 64px; margin-inline: calc(-1 * var(--gs-space-2)); padding: var(--gs-space-3) var(--gs-space-2); border: 0; border-bottom: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.idol-card-copy { display: grid; gap: var(--gs-space-1); min-width: 0; }
.idol-name { overflow: hidden; font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); line-height: 1.5; text-overflow: ellipsis; white-space: nowrap; }
.idol-unit { overflow: hidden; color: var(--gs-ink-3); font-size: var(--gs-text-meta); text-overflow: ellipsis; white-space: nowrap; }
.empty-state { padding-block: var(--gs-space-6); color: var(--gs-ink-3); text-align: center; }
.empty-reset { margin-left: var(--gs-space-3); min-height: var(--gs-control-compact); padding: 0 var(--gs-space-3); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink-2); font: inherit; font-size: var(--gs-text-meta); cursor: pointer; }
.list-screen :is(button, select):focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
@media (hover: hover) { .idol-card:hover { background: var(--gs-hover); } }
@container idol-directory (max-width: 560px) {
  .idol-sections, .empty-state { padding-inline: var(--gs-space-5); }
  .idol-unit-heading > img { width: 56px; height: 28px; }
  .idol-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: var(--gs-space-4); }
  .idol-card { gap: var(--gs-space-3); }
  .idol-avatar { --idol-avatar-override-size: 40px; }
  .idol-name { white-space: normal; overflow-wrap: anywhere; }
}
</style>
