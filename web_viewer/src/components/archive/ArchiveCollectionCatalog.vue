<template>
  <article class="domain-page collection-page" :class="{'is-honors':kind==='honors'}" data-archive-scroll-container>
    <GsLoadingIndicator v-if="catalogBusy" variant="text" message="正在读取藏品目录…" />
    <p v-if="errorScope==='catalog'" role="alert">{{ error }}<button @click="load">重试</button></p>
    <section v-if="rows.length" class="collection-directory" aria-label="资料目录">
      <ArchiveCatalogToolbar :model-value="query" :placeholder="placeholder" :count="filtered.length"
        title="筛选藏品" :tokens="tokens" :clear-all="clearFilters" :inline-width="740" @update:model-value="emit('query', $event)">
        <template v-if="owned || groups.length" #default>
          <ArchivePersonPicker v-if="owned" v-model="idol" :idols="personIdols" :idol-name="personName" label="偶像" allow-all />
          <GsFilterMenu v-if="owned" v-model="unit" label="组合" :options="unitOptions" neutral="" />
          <GsFilterMenu v-if="groups.length" label="分类" :model-value="category" :options="categoryOptions" neutral="" @update:model-value="setCategory" />
          <GsFilterMenu v-if="kind==='items' && category==='card-materials'" v-model="attribute" label="属性" :options="attributeOptions" neutral="" />
        </template>
      </ArchiveCatalogToolbar>
      <div class="collection-cards" :class="{'is-honors':kind==='honors'}">
        <button v-for="row in visible" :key="row.id" type="button" :class="kind==='items'?itemAttribute(row):''" :aria-label="entryName(row)" :title="entryName(row)" :aria-describedby="tooltipRow===row?tooltipId:undefined" :aria-pressed="detailOpen&&String(row.id)===selectedId" @pointerenter="showTooltip(row,$event)" @pointerleave="hideTooltip" @focus="showTooltip(row,$event)" @blur="hideTooltip" @keydown.esc="hideTooltip" @click="select(row)">
          <span v-if="kind==='items' && collectionItemVariant(row.nameJa)" class="collection-variant">{{ collectionItemVariant(row.nameJa) }}</span>
          <span class="collection-card-art"><img v-if="rowImage(row)?.url&&!failedThumbnails.has(`${kind}:${row.id}`)" :src="rowImage(row).url" alt="" loading="lazy" decoding="async" @error="failedThumbnails=new Set([...failedThumbnails,`${kind}:${row.id}`])" /><component :is="({honors:Medal,currencies:Coins,costumes:Shirt})[kind]||Box" v-else :size="25" /></span>
          <span class="collection-card-copy"><strong>{{ entryName(row) }}</strong><template v-if="kind==='honors'"><small v-if="honorSourceLabel(row,bootstrap.release)">{{ honorSourceLabel(row,bootstrap.release) }}</small><span class="collection-badge">{{ ownerName(honorIdol(row)) || honorLabels[honorGroup(row)] }}</span></template><template v-else-if="kind==='costumes'"><span class="collection-badge">{{ ownerName(costumeOwner(row)) }}</span></template></span>

        </button>
      </div>
      <p v-if="!filtered.length">没有匹配的藏品。</p>
      <nav v-if="pages>1" class="domain-pagination" aria-label="目录分页"><button type="button" :disabled="page===0" @click="page--">上一页</button><span>{{ page+1 }} / {{ pages }}</span><button type="button" :disabled="page+1>=pages" @click="page++">下一页</button></nav>
    </section>
    <p v-if="rows.length" class="collection-data-note">图鉴资料来自游戏内数据。商店商品、任务条件、排行榜等由服务器下发的内容不在收录范围内。</p>
    <ArchiveFloatingTooltip :anchor="tooltipAnchor" :id="tooltipId" @dismiss="hideTooltip">
      <template v-if="tooltipRow"><strong>{{ entryName(tooltipRow) }}</strong><span v-if="entryName(tooltipRow)!==tooltipRow.nameJa" lang="ja" class="collection-original">{{ tooltipRow.nameJa }}</span><span>{{ summary(tooltipRow)?.description?archiveText('item',summary(tooltipRow).description,'description'):itemBrowseGroup(tooltipRow.itemType).label }}</span><small>点击查看详情</small></template>
    </ArchiveFloatingTooltip>
    <CollectionDetailPanel v-if="detailOpen" :detail="detail" :kind="kind" :display-idol-name="displayIdolName" :busy="catalogBusy||detailBusy" :error="errorScope==='detail'?error:''" modal @close="emit('entity','')" @retry="load" @open-event="emit('open-event',$event)" @open-gasha="emit('open-gasha',$event)" @open-card="emit('open-card',$event)" @open-idol="emit('open-idol',$event)" />
  </article>
</template>
<script setup>
import ArchiveCatalogToolbar from './ArchiveCatalogToolbar.vue'
import GsLoadingIndicator from '../GsLoadingIndicator.vue'
import {computed,getCurrentInstance,nextTick,onBeforeUnmount,ref,shallowRef,watch} from 'vue'
import {Box,Coins,Medal,Shirt} from '@lucide/vue'
import {collectionItemVariant} from '../../presentation/CollectionItemVariant.mjs'
import {itemBrowseGroups,itemBrowseGroup} from './DomainPresentation.mjs'
import {collectionIdols,collectionSummary,honorIdol,honorGroup,honorSourceLabel,itemAttribute} from '../../presentation/CollectionBrowse.js'
import {UNIT_CODE_TO_NAME} from '../../utils/UnitNameMap.js'
import CollectionDetailPanel from './CollectionDetailPanel.vue'
import ArchiveFloatingTooltip from './ArchiveFloatingTooltip.vue'
import ArchivePersonPicker from './ArchivePersonPicker.vue'
import GsFilterMenu from '../gs/GsFilterMenu.vue'
import {archiveText,archiveSearchText} from './useArchiveCollectionText.js'
import {honorTitle} from './useHonorTitle.js'
import {archiveSearchText as costumeSearchText} from './useArchiveCostumeText.js'
import {costumeCategory,costumeImage,costumeName} from '../../presentation/CostumeCollection.js'
import {COLLECTION_KINDS,collectionKindForEntity} from '../../core/CollectionRouteState.js'
import {DomainRepository} from '../../../readmodels/runtime/DomainRepository.mjs'
import {createCollectionCatalogSession} from '../../../readmodels/runtime/CollectionCatalogSession.mjs'
import '../../styles/archive-domains.css'
import '../../styles/archive-collection.css'
const props=defineProps({client:Object,bootstrap:Object,displayIdolName:{type:Function,default:()=>''},entity:{type:String,default:''},query:{type:String,default:''},browseState:{type:Object,default:()=>({kind:'items',page:0})}})
const emit=defineEmits(['query','entity','browse','open-event','open-gasha','open-card','open-idol'])
const repository=new DomainRepository(props.client,props.bootstrap)
// A short list (the seven currencies) reads at a glance; search only earns its row once the catalog is long.
const kind=computed(()=>props.browseState.kind),rows=shallowRef([]),detail=shallowRef(null),catalogBusy=ref(false),detailBusy=ref(false),selectedId=ref(''),error=ref(''),errorScope=ref('')
function filterModel(key){return computed({get:()=>props.browseState[key] ?? (key==='page'?0:''),set:value=>emit('browse',{...props.browseState,[key]:value,...(key==='page'?{}:{page:0})})})}
const page=filterModel('page'),category=filterModel('category'),idol=filterModel('idol'),unit=filterModel('unit'),attribute=filterModel('attribute'),detailOpen=computed(()=>Boolean(props.entity)),failedThumbnails=shallowRef(new Set())
const tooltipRow=shallowRef(null),tooltipAnchor=shallowRef(null),tooltipId=`collection-tooltip-${getCurrentInstance().uid}`
function hideTooltip(){tooltipRow.value=null;tooltipAnchor.value=null}
async function showTooltip(row,event){
 const anchor=event.currentTarget
 if(kind.value!=='items'||detailOpen.value)return
 if(event.type==='pointerenter'&&(event.pointerType==='touch'||!matchMedia('(hover:hover) and (pointer:fine)').matches))return
 if(event.type==='focus'){await nextTick();if(document.activeElement!==anchor||!anchor.matches(':focus-visible')||detailOpen.value)return}
 tooltipRow.value=row;tooltipAnchor.value=anchor
}
watch(()=>[props.query,category.value,idol.value,unit.value,attribute.value,page.value,kind.value,detailOpen.value],hideTooltip)
const honorLabels={idol:'偶像称号',event:'活动称号',normal:'普通称号',other:'其他称号'}
const costumeLabels={live:'Live 与剧情衣装','story-only':'仅剧情衣装'}
const groups=computed(()=>kind.value==='items'?itemBrowseGroups:Object.entries(({honors:honorLabels,costumes:costumeLabels})[kind.value] || {}).map(([key,label])=>({key,label})))
const owned=computed(()=>['honors','costumes'].includes(kind.value))
const placeholder=computed(()=>({items:'搜索道具名称…',honors:'搜索称号或已知条件…',currencies:'搜索货币或资源…',costumes:'搜索衣装名称…'})[kind.value])
const costumeOwner=row=>collectionIdols.find(entry=>entry.id===row.idolCode) || null
const entityType=computed(()=>COLLECTION_KINDS[kind.value]?.type || 'item')
const units=Object.entries(UNIT_CODE_TO_NAME).map(([id,name])=>({id,name}))
const attributes=[{id:'',label:'全部'},{id:'physical',label:'Physical'},{id:'intelligent',label:'Intelli'},{id:'mental',label:'Mental'}]
const summary=row=>collectionSummary(row,kind.value,props.bootstrap.release)
const rowImage=row=>kind.value==='costumes' ? costumeImage(row.id,row.image) : row.image
const entryName=row=>kind.value==='honors' ? honorTitle(row,props.displayIdolName) : kind.value==='costumes' ? costumeName(row) :
  archiveText(kind.value==='currencies'?'currency':'item',row.nameJa||row.name)
const ownerName=owner=>owner ? (props.displayIdolName(owner.id)||owner.name) : ''
const personIdols=collectionIdols.map(entry=>({id:entry.id,name:entry.name,unitCode:entry.unit||'',unitName:UNIT_CODE_TO_NAME[entry.unit]||''}))
const personName=id=>ownerName(collectionIdols.find(entry=>entry.id===id))
const unitOptions=[{value:'',label:'全部组合'},...units.map(entry=>({value:entry.id,label:entry.name}))]
const categoryOptions = computed(() => [
  { value: '', label: '全部', count: rows.value.length },
  ...groups.value.map(group => ({ value: group.key, label: group.label })),
])
const attributeOptions = attributes.map(entry => ({ value: entry.id, label: entry.label }))
function clearFilters() {
  emit('browse', { ...props.browseState, idol: '', unit: '', category: '', attribute: '', page: 0 })
}
const tokens = computed(() => [
  ['idol', idol.value, personName(idol.value), () => { idol.value = '' }],
  ['unit', unit.value, UNIT_CODE_TO_NAME[unit.value], () => { unit.value = '' }],
  ['category', category.value, groups.value.find(group => group.key === category.value)?.label, () => setCategory('')],
  ['attribute', attribute.value, attributes.find(entry => entry.id === attribute.value)?.label, () => { attribute.value = '' }],
].filter(([, value]) => value).map(([key, value, label, clear]) => ({ key, label: label || value, clear })))
const filtered=computed(()=>{
 const q=props.query.trim().toLowerCase()
 return rows.value.filter(row=>{
  const owner=kind.value==='honors'?honorIdol(row):kind.value==='costumes'?costumeOwner(row):null
  const search=(kind.value==='costumes' ? `${costumeSearchText('costume',row.nameJa||'')} ${costumeName(row)} ${row.id} ${ownerName(owner)}` :
    kind.value==='currencies' ? `${archiveSearchText('currency',row.nameJa)} ${row.id}` :
    `${archiveSearchText(kind.value==='honors'?'honor':'item',row.nameJa)} ${kind.value==='honors'?honorTitle(row,props.displayIdolName):''} ${row.id} ${kind.value==='honors'?honorSourceLabel(row,props.bootstrap.release):''}`).toLowerCase()
  const group=kind.value==='items'?itemBrowseGroup(row.itemType).key:kind.value==='honors'?honorGroup(row):kind.value==='costumes'?costumeCategory(row):''
  return (!q||search.includes(q))&&(!category.value||group===category.value)&&(!attribute.value||itemAttribute(row)===attribute.value)&&(!idol.value||owner?.id===idol.value)&&(!unit.value||owner?.unit===unit.value)
 })
})
const perPage=computed(()=>kind.value==='honors'?36:72),pages=computed(()=>Math.ceil(filtered.value.length/perPage.value)),visible=computed(()=>filtered.value.slice(page.value*perPage.value,(page.value+1)*perPage.value))
const session=createCollectionCatalogSession(repository,state=>{rows.value=state.rows;detail.value=state.detail;selectedId.value=state.selectedId;catalogBusy.value=state.catalogBusy;detailBusy.value=state.detailBusy;error.value=state.error;errorScope.value=state.errorScope})
onBeforeUnmount(()=>session.dispose())
async function load(){
 const requestedKind=kind.value,key=collectionKindForEntity(props.entity)===requestedKind?props.entity:''
 await session.open(requestedKind,key,{selectDefault:false})
}
// Attribute only narrows the awakening materials, so leaving that category clears it.
function setCategory(key){emit('browse',{...props.browseState,category:key,attribute:key==='card-materials'?props.browseState.attribute||'':'',page:0})}
function select(row){hideTooltip();const key=`${entityType.value}:${row.id}`;if(key===props.entity)void load();else emit('entity',key)}
watch(()=>[props.entity,kind.value],()=>{void load()},{immediate:true})
watch(pages,total=>{if(total>0&&page.value>=total)page.value=total-1})
</script>
<style scoped>
.collection-data-note { margin:var(--gs-space-6,20px) 0 0; color:var(--gs-ink-3); font-size:var(--gs-text-meta,12px); line-height:1.6; }
</style>
