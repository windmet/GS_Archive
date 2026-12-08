<template>
  <section class="story-discovery" aria-label="查找剧情">
    <div class="filter-deck">
      <div class="discovery-tools">
        <label class="search-input"><Search :size="17" /><input :value="query" @input="emit('update:query',$event.target.value)" type="search" aria-label="搜索剧情标题、简介或偶像" placeholder="搜索剧情标题、简介或偶像…" /></label>
        <button class="mobile-filter-toggle" :aria-expanded="filtersOpen" aria-controls="story-advanced-filters" @click="filtersOpen=!filtersOpen"><SlidersHorizontal :size="17" />筛选<span v-if="active"> · 已设</span></button>
      </div>
      <div v-if="summaryChips.length" class="active-filter-chips" aria-label="已选检索条件">
        <button v-for="chip in summaryChips" :key="chip.key" type="button" class="active-filter-chip" :class="{ 'has-avatar': Boolean(chip.idol) }" @click="chip.clear">
          <ArchiveIdolAvatar v-if="chip.idol" :idol-code="chip.idol.id" :accent-color="chip.idol.color || ''" ring="identity" :size="20" decorative />
          <span>{{ chip.label }}</span><X :size="13" aria-hidden="true" />
        </button>
      </div>
      <div id="story-advanced-filters" class="advanced-filters" :class="{ 'is-open': filtersOpen }">
        <div v-if="$slots['category-filters'] || $slots.filters" class="filter-section">
          <span class="filter-section-label">故事分类</span>
          <slot name="category-filters" />
          <slot name="filters" />
        </div>
        <div class="filter-section">
          <span class="filter-section-label">登场人物</span>
          <div class="facet-tools">
            <button :aria-expanded="idolPicker" @click="idolPicker=!idolPicker"><UserRound :size="16" />{{ state.idols.length ? `已选 ${state.idols.length} 位偶像` : '按登场偶像筛选' }}</button>
            <GsFilterMenu v-model="state.unit" label="组合" neutral="" :options="unitOptions" />
          </div>
          <div v-if="idolPicker" class="idol-picker" aria-label="49 位偶像多选">
            <p>多选匹配任一登场偶像 <button @click="clearIdols">清除偶像</button><button @click="idolPicker=false">完成选择</button></p>
            <div v-for="unit in units" :key="unit" class="idol-unit"><strong>{{ unit }}</strong><div><button v-for="idol in idolDirectory.filter(row=>row.unitName===unit)" :key="idol.id" :aria-pressed="state.idols.includes(idol.id)" @click="toggleIdol(idol.id)"><ArchiveIdolAvatar :idol-code="idol.id" :accent-color="idol.color || ''" :ring="state.idols.includes(idol.id) ? 'selected' : 'group'" :size="30" decorative /><span>{{ idolName(idol.id)||idol.name }}</span></button></div></div>
          </div>
        </div>
        <div v-if="$slots['sort-filters']" class="filter-section">
          <span class="filter-section-label">排序</span>
          <slot name="sort-filters" />
        </div>
      </div>
      <div class="result-controls">
        <span role="status">共 {{ filtered.length }} 篇</span>
        <div v-if="!compact" role="group" aria-label="结果视图"><button :aria-pressed="state.view==='list'" @click="state.view='list'"><List :size="16" />列表</button><button :aria-pressed="state.view==='table'" @click="state.view='table'"><Table2 :size="16" />表格</button></div>
        <button v-if="active" class="clear-filters" @click="clear">清除检索条件</button>
      </div>
    </div>
    <div v-if="compact || state.view==='list'" class="dense-results">
      <button v-for="{ entry, visual } in visibleRows" :key="entry.id" :data-archive-focus-id="`story:${entry.id}`" class="result-row" :class="`domain-${entry.domain}`" :disabled="!entry.exists&&!entry.eventRelation" @click="emit('select',entry)">
        <span class="row-visual">
          <img v-if="visual.kind === 'cover'" :src="visual.src" alt="" width="64" height="36" loading="lazy" />
          <span v-else-if="visual.kind === 'unit'" class="row-unit-logo"><img :src="visual.src" alt="" loading="lazy" decoding="async" /></span>
          <ArchiveIdolAvatar v-else-if="visual.kind === 'idol'" :idol-code="visual.idol.id" :accent-color="visual.idol.color || ''" ring="identity" :size="compact ? 34 : 38" decorative />
          <span v-else-if="visual.icon === 'cake'" class="row-badge-icon" aria-hidden="true"><Cake :size="18" /></span>
          <span v-else-if="visual.icon === 'phone'" class="row-badge-icon" aria-hidden="true"><Phone :size="18" /></span>
          <BookOpen v-else :size="20" aria-hidden="true" />
        </span>
        <span class="row-copy"><span class="row-heading"><small>{{ entry.eventScopeLabel||entry.domainLabel }}</small><strong :title="entry.title"><template v-for="(part,i) in titleParts(displayTitle(entry))" :key="i"><mark v-if="part.hit">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></strong></span><span v-if="compact" class="mobile-row-meta"><span :title="castNames(entry)">{{ mobileCast(entry) || entry.unitName || entry.sectionLabel || '' }}</span></span><span class="row-description" :title="description(entry)">{{ description(entry) }}</span></span>
        <span class="row-cast" :aria-label="castNames(entry)"><ArchiveIdolAvatar v-for="code in cast(entry).slice(0,4)" :key="code" :idol-code="code" :size="26" :ring-width="0" :gap="0" :alt="idolName(code)" :title="idolName(code)" /><small v-if="cast(entry).length>4">+{{ cast(entry).length-4 }}</small></span>
        <span class="read-action" :class="{ missing: !entry.exists }">{{ entry.exists ? '' : '未收录' }}<ArrowRight v-if="entry.exists" :size="15" aria-hidden="true" /></span>
      </button>
    </div>
    <div v-else class="table-wrap"><table><thead><tr><th>章节 / 类型</th><th>标题</th><th>登场偶像</th><th>操作</th></tr></thead><tbody><tr v-for="entry in visible" :key="entry.id"><td>{{ entry.domainLabel }}<small>{{ chapterLabel(entry.sectionLabel) }} {{ chapterLabel(entry.episodeLabel) }}</small></td><td><button :data-archive-focus-id="`story:${entry.id}`" :disabled="!entry.exists&&!entry.eventRelation" @click="emit('select',entry)">{{ localizedTitle(entry) }}</button></td><td :title="castNames(entry)">{{ castNames(entry) }}</td><td><button :data-archive-focus-id="`story:${entry.id}`" :disabled="!entry.exists&&!entry.eventRelation" :aria-label="`阅读 ${localizedTitle(entry)}`" @click="emit('select',entry)"><ArrowRight :size="15" /></button></td></tr></tbody></table></div>
    <p v-if="!filtered.length" class="empty-results">没有符合条件的剧情。</p>
    <div v-if="compact && filtered.length" class="mobile-more"><p role="status">已显示 {{ visible.length }} / {{ filtered.length }} 篇</p><button v-if="visible.length<filtered.length" @click="state.mobileLimit+=40">加载更多 · 剩余 {{ filtered.length-visible.length }} 篇</button><p v-else>已显示全部结果</p></div>
    <nav v-else-if="!compact" class="result-pagination" aria-label="检索结果分页"><button :disabled="page===1" @click="page--">上一页</button><span>{{ page }} / {{ pages }}</span><button :disabled="page===pages" @click="page++">下一页</button></nav>
  </section>
</template>
<script setup>
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { useLocalizedStoryText } from './useReaderTitles.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import {computed,ref,watch,onMounted,onBeforeUnmount} from 'vue'
import {Search,UserRound,BookOpen,Cake,Phone,ArrowRight,List,Table2,SlidersHorizontal,X} from '@lucide/vue'
import {storyDiscoveryState as state} from '../../data/storyDiscoveryState.js'
import {storyEventResources} from '../../data/eventResourceGraph.js'
import {storyKindAliases} from '../../core/archiveSections.js'
import {getUnitLogoUrl} from '../../utils/AssetResolver.js'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import GsFilterMenu from '../gs/GsFilterMenu.vue'
import {presentIdolEpisodeLabel} from '../../presentation/idolEpisodeLabel.js'
const props=defineProps({scopeIdol:{type:Object,default:null},extraBannerByFile:{type:Object,default:()=>({})},externalFiltersActive:Boolean,activeChips:{type:Array,default:()=>[]},query:{type:String,default:''},entries:{type:Array,default:()=>[]},idolDirectory:{type:Array,default:()=>[]},idolName:{type:Function,default:()=>''},idolSearch:{type:Function,default:()=>''}})
const emit=defineEmits(['select','series-change','update:query','reset-filters','clear-idol'])
const idolPicker=ref(false),filtersOpen=ref(false)
const viewport=typeof window==='undefined'?null:window.matchMedia('(max-width:760px)')
const compact=ref(viewport?.matches||false)
const updateViewport=event=>{compact.value=event.matches}
onMounted(()=>viewport?.addEventListener('change',updateViewport))
onBeforeUnmount(()=>viewport?.removeEventListener('change',updateViewport))
const page=computed({get:()=>state.page,set:value=>{state.page=Math.max(1,Math.min(pages.value,value))}})
const idolById=computed(()=>new Map(props.idolDirectory.map(row=>[row.id,row])))
const units=computed(()=>[...new Set(props.idolDirectory.map(row=>row.unitName).filter(Boolean))])
const unitOptions=computed(()=>[{value:'',label:'全部组合'},...units.value.map(unit=>({value:unit,label:unit}))])
const knownIdols=computed(()=>new Set(props.idolDirectory.map(row=>row.id)))
const cast=entry=>(storyEventResources(entry)?.storyCast||entry.characters||[]).filter(code=>knownIdols.value.has(code))
const castNames=entry=>cast(entry).map(code=>props.idolName(code)).join('、')
function mobileCast(entry){
 const codes=cast(entry),selected=code=>state.idols.includes(code)||(state.unit&&props.idolDirectory.find(row=>row.id===code)?.unitName===state.unit)
 const ordered=[...codes.filter(selected),...codes.filter(code=>!selected(code))]
 return ordered.slice(0,2).map(code=>props.idolName(code)).join('、')+(codes.length>2?` 等${codes.length}人`:'')
}
const storyText=useLocalizedStoryText()
const description=entry=>presentProducerAddressingText(entry.preplaySynopsis?.text||[chapterLabel(entry.sectionLabel),entry.episodeLabel&&presentIdolEpisodeLabel({sourceName:entry.episodeLabel}),entry.unitName].filter(Boolean).join(' · '))
const UNIT_CODES=['01jup','02dra','03alt','04bei','05w00','06fra','07sai','08hig','09shi','10caf','11mof','12sem','13the','14fla','15leg','16cfi']
function rowVisual(entry){
 const resource=storyEventResources(entry)
 if(resource?.storyCover?.url)return {kind:'cover',src:resource.storyCover.url}
 if(entry.domain==='main'&&['101','102'].includes(entry.sectionId))return {kind:'cover',src:`/assets/stories/main/image_story_main_button_${String(Number(entry.sectionId)-100).padStart(2,'0')}.png`}
 const extraBanner=entry.domain==='extra'?props.extraBannerByFile?.[entry.file||entry.id]:''
 if(extraBanner)return {kind:'cover',src:extraBanner}
 if(entry.domain==='unit_story'){
  const unitCode=UNIT_CODES[Number(entry.unitId||entry.sectionId)-1]
  if(unitCode)return {kind:'unit',src:getUnitLogoUrl(unitCode)}
 }
 if(['idol_story','work','birthday','card_scenarios'].includes(entry.domain)){
  const owner=idolById.value.get(entry.sectionId)||(entry.characters||[]).map(code=>idolById.value.get(code)).find(Boolean)||null
  if(owner)return {kind:'idol',idol:owner}
  if(entry.domain==='birthday')return {kind:'icon',icon:'cake'}
  if(entry.domain==='card_scenarios')return {kind:'icon',icon:'phone'}
 }
 return {kind:'icon',icon:'book'}
}
const lastSyncedScopeId=ref('')
watch(()=>props.scopeIdol?.id||'',nextId=>{
 if(nextId){
  lastSyncedScopeId.value=nextId
  if(state.idols.length!==1||state.idols[0]!==nextId)state.idols=[nextId]
 }else{
  const prevId=lastSyncedScopeId.value
  lastSyncedScopeId.value=''
  if(prevId&&state.idols.length===1&&state.idols[0]===prevId)state.idols=[]
 }
},{immediate:true})
function syncScopeAfterIdolChange(){
 if(props.scopeIdol?.id&&(state.idols.length!==1||state.idols[0]!==props.scopeIdol.id)){
  lastSyncedScopeId.value=''
  emit('clear-idol')
 }
}
function toggleIdol(code){state.idols=state.idols.includes(code)?state.idols.filter(value=>value!==code):[...state.idols,code];syncScopeAfterIdolChange()}
function clearIdols(){state.idols=[];syncScopeAfterIdolChange()}
function clear(){lastSyncedScopeId.value='';state.series='';state.idols=[];state.unit='';state.language='';emit('update:query','');emit('series-change');if(props.scopeIdol?.id)emit('clear-idol');emit('reset-filters')}
const summaryChips=computed(()=>{
 const chips=[]
 for(const code of state.idols) chips.push({key:`idol:${code}`,label:props.idolName(code)||code,idol:idolById.value.get(code)||null,clear:()=>{state.idols=state.idols.filter(id=>id!==code);syncScopeAfterIdolChange()}})
 if(state.unit) chips.push({key:`unit:${state.unit}`,label:state.unit,clear:()=>{state.unit=''}})
 for(const chip of props.activeChips||[]) chips.push(chip)
 return chips
})
const active=computed(()=>Boolean(props.externalFiltersActive||state.idols.length||state.unit||props.query))
const localizedTitle=entry=>storyText.title(entry.file||entry.id,entry.title,entry.domain)
const filtered=computed(()=>props.entries.filter(entry=>{
 const codes=cast(entry)
 if(state.idols.length&&!state.idols.some(code=>codes.includes(code)||entry.characters?.includes(code)))return false
 if(state.unit&&!codes.some(code=>idolById.value.get(code)?.unitName===state.unit))return false
 const text=[entry.title,localizedTitle(entry),description(entry),...storyKindAliases(entry.domain),...codes.map(code=>props.idolSearch(code))].join(' ').toLowerCase()
 return text.includes(props.query.trim().toLowerCase())
}))
const pages=computed(()=>Math.max(1,Math.ceil(filtered.value.length/40)))
const visible=computed(()=>compact.value?filtered.value.slice(0,state.mobileLimit):filtered.value.slice((page.value-1)*40,page.value*40))
const visibleRows=computed(()=>visible.value.map(entry=>({entry,visual:rowVisual(entry)})))
// Retain loaded rows/page across Reader round trips; reset only when the result
// identity or actual filter choices change, not when a component is remounted.
watch(()=>JSON.stringify([state.idols,state.unit,props.query,filtered.value.map(entry=>entry.id)]),key=>{
 if(key!==state.resultKey){state.page=1;state.mobileLimit=40;state.resultKey=key}
},{immediate:true})
function displayTitle(entry){const title=localizedTitle(entry);return compact.value&&entry.domain==='event'?title.replace(/^GROWING (SIGN@L|SELECTION)\s*-\s*/,'').replace(/-$/,''):title}
function titleParts(title){const query=props.query.trim();if(!query)return [{text:title,hit:false}];const parts=[],lower=title.toLowerCase(),needle=query.toLowerCase();let start=0,index;while((index=lower.indexOf(needle,start))!==-1){parts.push({text:title.slice(start,index),hit:false},{text:title.slice(index,index+query.length),hit:true});start=index+query.length}parts.push({text:title.slice(start),hit:false});return parts}
</script>
<style scoped>
.story-discovery{background:var(--gs-paper);--line:var(--gs-line);--ink:var(--gs-ink);--accent:var(--gs-mint-ink);font-size:var(--gs-text-body);font-weight:var(--gs-weight-regular)}.filter-deck{position:sticky;top:51px;z-index:5;background:var(--gs-paper);border-bottom:1px solid var(--gs-line);padding:var(--gs-space-5) var(--gs-space-7)}.discovery-tools{display:flex;align-items:center;gap:var(--gs-space-4)}.discovery-tools .search-input{display:flex;align-items:center;gap:var(--gs-space-3);flex:1;border:1px solid var(--line);border-radius:var(--gs-radius-field);padding:0 var(--gs-space-4);background:var(--gs-surface);color:var(--gs-ink-3)}.search-input input{width:100%;min-width:0;min-height:var(--gs-control-toolbar);border:0;font:inherit;font-size:var(--gs-text-ui);outline:none;background:transparent;color:var(--gs-ink);font-weight:var(--gs-weight-regular)}.filter-deck button,.filter-deck select,.result-pagination button{font:inherit;font-size:var(--gs-text-ui);background:var(--gs-surface);color:var(--ink);border:1px solid var(--line);border-radius:var(--gs-radius-control);padding:var(--gs-space-3);cursor:pointer;font-weight:var(--gs-weight-semibold);min-height:var(--gs-control-normal)}.discovery-tools>button{display:flex;align-items:center;gap:6px;min-height:var(--gs-control-toolbar)}.filter-deck label{font-size:var(--gs-text-meta);color:var(--gs-ink-3);display:flex;align-items:center;gap:var(--gs-space-3);font-weight:var(--gs-weight-semibold)}.filter-deck button[aria-pressed=true]{background:var(--gs-selected-bg);border-color:var(--gs-selected-line);color:var(--gs-selected-ink)}.result-controls{display:flex;gap:var(--gs-space-4);align-items:center;flex-wrap:wrap;margin-top:var(--gs-space-4)}.result-controls>span{margin-left:auto;font-size:var(--gs-text-meta);color:var(--gs-ink-3);font-weight:var(--gs-weight-medium)}.result-controls>[role=group]{display:flex;gap:var(--gs-space-2)}.result-controls button{display:inline-flex;align-items:center;gap:var(--gs-space-2);font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold);min-height:var(--gs-control-compact)}.idol-picker{max-height:300px;overflow:auto;background:var(--gs-paper);border:1px solid var(--line);border-radius:var(--gs-radius-panel);margin-top:var(--gs-space-3);padding:var(--gs-space-4)}.idol-picker p{display:flex;align-items:center;gap:var(--gs-space-3);font-size:var(--gs-text-meta);margin:0 0 var(--gs-space-4)}.idol-unit{margin:var(--gs-space-4) 0}.idol-unit>strong{font-size:var(--gs-text-caption);color:var(--gs-ink-3);font-weight:var(--gs-weight-semibold)}.idol-unit>div{display:flex;gap:6px;flex-wrap:wrap;margin-top:var(--gs-space-2)}.idol-unit button{display:inline-flex;align-items:center;gap:var(--gs-space-2);font-size:var(--gs-text-meta);padding:var(--gs-space-1) var(--gs-space-3) var(--gs-space-1) var(--gs-space-1);border:1px solid var(--line);border-radius:var(--gs-radius-control);background:transparent;color:var(--ink);font-weight:var(--gs-weight-semibold);min-height:var(--gs-control-compact)}.dense-results{padding:var(--gs-space-2) var(--gs-space-7);display:grid}.result-row{display:grid;grid-template-columns:64px minmax(0,1fr) 112px 48px;align-items:center;gap:var(--gs-space-4);min-height:76px;margin-inline:calc(-1 * var(--gs-space-2));padding:var(--gs-space-3) var(--gs-space-2);border:0;border-bottom:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:none;text-align:left;color:var(--gs-ink);cursor:pointer}.result-row:disabled{opacity:.6;cursor:default}.row-visual{display:grid;place-items:center;color:var(--gs-ink-3)}.row-visual>img{width:64px;height:36px;object-fit:cover;border-radius:var(--gs-radius-media)}.row-unit-logo{display:grid;place-items:center;width:64px;height:36px;padding:var(--gs-space-1) var(--gs-space-2);border:1px solid var(--gs-line);border-radius:var(--gs-radius-media);background:var(--gs-surface);box-sizing:border-box}.row-unit-logo img{width:100%;height:100%;object-fit:contain}.row-badge-icon{display:grid;place-items:center;width:38px;height:38px;border:1px solid var(--gs-line);border-radius:var(--gs-radius-pill);background:var(--gs-surface);color:var(--gs-ink-2)}.row-copy{display:flex;flex-direction:column;gap:var(--gs-space-2);min-width:0}.row-heading{display:flex;align-items:center;gap:var(--gs-space-3);min-width:0}.row-heading small{font-size:var(--gs-text-caption);color:var(--gs-ink-3);white-space:nowrap;font-weight:var(--gs-weight-medium)}.row-heading strong{font-size:var(--gs-text-ui);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:var(--gs-weight-bold)}.row-description{font-size:var(--gs-text-caption);color:var(--gs-ink-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:var(--gs-weight-regular)}.row-cast{display:flex;align-items:center}.row-cast>.idol-avatar-shell{border-radius:50%;box-shadow:0 0 0 2px var(--gs-paper)}.row-cast>.idol-avatar-shell+.idol-avatar-shell{margin-left:-5px}.row-cast small{font-size:var(--gs-text-caption);color:var(--gs-ink-3);margin-left:3px}.read-action{font-size:var(--gs-text-meta);color:var(--gs-ink-3);display:flex;align-items:center;justify-content:flex-end;gap:3px;font-weight:var(--gs-weight-regular)}@media (hover: hover){.result-row:hover:not(:disabled){background:var(--gs-hover)}.result-row:hover:not(:disabled) .read-action{color:var(--gs-ink)}.idol-unit button:not([aria-pressed=true]):hover{background:var(--gs-hover)}}.row-copy mark{color:var(--gs-mint-ink);background:var(--gs-mint-wash)}.table-wrap{overflow-x:auto;margin:var(--gs-space-4) var(--gs-space-7)}table{width:100%;border-collapse:collapse;table-layout:fixed;background:var(--gs-surface);font-size:var(--gs-text-meta);color:var(--ink);min-width:680px}th{text-align:left;background:none;border-bottom-color:var(--gs-rule);font-size:var(--gs-text-caption);color:var(--gs-ink-3);font-weight:var(--gs-weight-semibold)}th,td{height:44px;padding:6px var(--gs-space-4);border-bottom:1px solid var(--line)}th:first-child{width:18%}th:nth-child(2){width:44%}th:nth-child(3){width:30%}th:last-child{width:38px}td{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}td small{display:block;font-size:var(--gs-text-caption);color:var(--gs-ink-3)}td button{width:100%;border:0;background:transparent;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--gs-mint-ink);font:inherit;cursor:pointer}.result-pagination{display:flex;align-items:center;justify-content:center;gap:var(--gs-space-5);padding:var(--gs-space-4) 0 var(--gs-space-7);font-size:var(--gs-text-meta);color:var(--gs-ink-3)}.result-pagination button:disabled{opacity:.4;cursor:default}.empty-results{padding:var(--gs-space-8);text-align:center;font-size:var(--gs-text-ui);color:var(--gs-ink-3)}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--gs-mint);outline-offset:2px}@media(max-width:800px){.result-row{grid-template-columns:48px minmax(0,1fr) 28px;gap:var(--gs-space-3)}.row-visual>img{width:48px;height:30px}.row-unit-logo{width:48px;height:30px;padding:var(--gs-space-1)}.row-badge-icon{width:34px;height:34px}.row-cast{grid-column:2;grid-row:2}.read-action{grid-column:3;grid-row:1 / 3;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold)}.result-row{min-height:82px}.row-description{display:none;font-weight:var(--gs-weight-regular)}}@media(max-width:620px){.filter-deck{padding:var(--gs-space-4);position:relative;top:auto}.discovery-tools{flex-wrap:wrap;gap:var(--gs-space-3)}.discovery-tools .search-input{flex-basis:100%}.result-controls{gap:var(--gs-space-3)}.result-controls>span{margin-left:0;font-weight:var(--gs-weight-medium)}.dense-results{padding:var(--gs-space-4) var(--gs-space-4)}.row-heading{display:block}.row-heading small{display:table;margin-bottom:3px;font-weight:var(--gs-weight-semibold)}.row-heading strong{display:block;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-bold)}.table-wrap{margin:var(--gs-space-4)}.idol-picker p{flex-wrap:wrap}}.filter-deck select{font-weight:var(--gs-weight-regular)}
</style>

<style scoped>
/* Desktop keeps one row in view (search, the filter toggle, count and view); the conditions open
   beneath it on request, as on phones, so a filtered entry never parks a tall panel over the list. */
.filter-deck{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:0 var(--gs-space-5);}
.discovery-tools{grid-column:1;grid-row:1;}
.active-filter-chips{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;gap:var(--gs-space-2);margin-top:var(--gs-space-3);}
.filter-deck button.active-filter-chip{display:inline-flex;align-items:center;gap:var(--gs-space-1);min-height:var(--gs-control-compact);padding:0 var(--gs-space-3);border-color:var(--gs-selected-line);border-radius:var(--gs-radius-pill);background:var(--gs-selected-bg);color:var(--gs-selected-ink);font-size:var(--gs-text-caption);font-weight:var(--gs-weight-medium);}
.filter-deck button.active-filter-chip.has-avatar{gap:var(--gs-space-2);padding-left:var(--gs-space-1);}
.advanced-filters{display:none;grid-column:1/-1;}
.advanced-filters.is-open{display:grid;gap:var(--gs-space-4);max-height:calc(100dvh - 260px);overflow-y:auto;margin-top:var(--gs-space-4);padding-top:var(--gs-space-4);border-top:1px solid var(--gs-line);}
.filter-section{display:grid;gap:var(--gs-space-2);}
.filter-section + .filter-section{padding-top:var(--gs-space-4);border-top:1px solid var(--gs-line);}
.filter-section-label{font-size:var(--gs-text-caption);color:var(--gs-ink-3);font-weight:var(--gs-weight-semibold);letter-spacing:.02em;}
.facet-tools{display:flex;flex-wrap:wrap;align-items:center;gap:var(--gs-space-3);}
.facet-tools>button{display:inline-flex;align-items:center;gap:6px;min-height:var(--gs-control-compact);padding:0 var(--gs-space-4);border-radius:var(--gs-radius-pill);font-weight:var(--gs-weight-medium);}
.mobile-filter-toggle[aria-expanded=true]{background:var(--gs-selected-bg)!important;border-color:var(--gs-selected-line)!important;color:var(--gs-selected-ink)!important;}
.result-controls{grid-column:2;grid-row:1;margin-top:0;}.mobile-filter-toggle{flex-shrink:0;}
@media(max-width:1100px){.result-controls{grid-column:1/-1;margin-top:var(--gs-space-3);}}
.mobile-row-meta{display:none;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-medium);line-height:1.4;}
@media(max-width:760px){
 .filter-deck{display:block;position:sticky;top:44px;padding:var(--gs-space-3) var(--gs-space-4);background:var(--gs-paper);z-index:5;}
 .discovery-tools{display:flex;flex-wrap:nowrap;gap:var(--gs-space-3);}.discovery-tools .search-input{flex:1;flex-basis:auto;min-width:0;padding:0 var(--gs-space-3);}
 .search-input input{min-height:var(--gs-control-toolbar);font-size:var(--gs-text-ui);}
 .mobile-filter-toggle{display:inline-flex!important;align-items:center;gap:var(--gs-space-2);flex-shrink:0;min-height:var(--gs-control-touch);}
 .advanced-filters.is-open{max-height:calc(100dvh - 220px);margin-top:var(--gs-space-3);padding:var(--gs-space-3) 0;}
 .facet-tools{flex-wrap:wrap;gap:var(--gs-space-3);}.facet-tools>button{min-height:var(--gs-control-touch);}
 .result-controls{margin-top:var(--gs-space-3);min-height:20px;gap:var(--gs-space-3);}.result-controls>span{margin-left:0;font-size:var(--gs-text-caption);font-weight:var(--gs-weight-medium);}
 .result-controls .clear-filters{margin-left:auto;border:0;padding:3px var(--gs-space-2);}
 .dense-results{padding:0 var(--gs-space-5);}
 .result-row{display:grid;grid-template-columns:56px minmax(0,1fr) 16px;gap:var(--gs-space-4);min-height:64px;padding:var(--gs-space-3) 0;}
 .row-cast,.row-description{display:none;}.row-visual>img{width:56px;height:32px;}.row-unit-logo{width:56px;height:32px;padding:var(--gs-space-1);}.row-badge-icon{width:34px;height:34px;}
 .row-copy{grid-column:2;grid-row:1;gap:var(--gs-space-2);}.row-heading{display:flex;gap:6px;}
 .row-heading small{display:inline;font-size:var(--gs-text-caption);flex:none;margin:0;max-width:70px;overflow:hidden;text-overflow:ellipsis;font-weight:var(--gs-weight-semibold);}
 .row-heading strong{display:block;font-size:var(--gs-text-body);line-height:18px;font-weight:var(--gs-weight-bold);}
 .mobile-row-meta{display:flex;gap:var(--gs-space-3);align-items:center;color:var(--gs-ink-3);font-size:var(--gs-text-meta);line-height:1.4;min-width:0;font-weight:var(--gs-weight-medium);}
 .mobile-row-meta>span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1;min-width:0;}
 .read-action{grid-column:3;grid-row:1;font-size:0;color:var(--gs-ink-3);}.read-action svg{width:16px;}
 .mobile-more{display:grid;gap:var(--gs-space-3);padding:var(--gs-space-4) var(--gs-space-4) var(--gs-space-7);text-align:center;}
 .mobile-more p{margin:0;color:var(--gs-ink-3);font-size:var(--gs-text-caption);}.mobile-more button{min-height:var(--gs-control-touch);background:var(--gs-surface);color:var(--gs-mint-ink);border:1px solid var(--gs-line);border-radius:var(--gs-radius-field);font:inherit;font-size:var(--gs-text-ui);cursor:pointer;font-weight:var(--gs-weight-semibold);}
}
@media(max-width:760px), (pointer:coarse){
 .filter-deck button,.filter-deck select,.result-pagination button,.mobile-more button,td button{min-height:var(--gs-control-touch);}
 .search-input input,.filter-deck select{min-height:var(--gs-control-touch);font-size:var(--gs-text-subtitle);}
}
</style>
