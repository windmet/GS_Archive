<template>
  <div class="pool-tools">
    <GsSegmented v-model="mode" aria-label="收录方式" :options="modes" />
    <GsSearchField v-model="query" aria-label="筛选收录卡片" placeholder="搜索偶像或组合" />
  </div>
  <p v-if="!matches.length" role="status">没有符合条件的卡片</p>
  <div v-else class="pool-grid" :class="{ grouped: mode==='unit' }">
    <section v-for="[name, cards] in groups" :key="name">
      <h4 v-if="name">{{ name }}</h4>
      <button v-for="item in cards" :key="item.id" type="button" :data-archive-focus-id="item.id"
        :title="item.title" @click="emit('open',item.payload)">
        <img :src="item.imageUrl" alt="" width="42" height="42" loading="lazy">
        <span>{{ item.name }}<small>{{ name ? item.payload.rarity : item.unit }}</small></span>
      </button>
    </section>
  </div>
  <button v-if="mode==='grid' && !query.trim() && matches.length>limit" type="button" class="pool-more" @click="expanded=!expanded">
    {{ expanded ? '收起卡片' : '展开其余 '+(matches.length-limit)+' 张' }}
  </button>
</template>
<script setup>
import {computed,ref} from 'vue'
import {onUnmounted} from 'vue'
import GsSegmented from '../gs/GsSegmented.vue'
import GsSearchField from '../gs/GsSearchField.vue'
const props=defineProps({items:Array,directory:Array,idolName:Function})
const emit=defineEmits(['open'])
const mode=ref('grid'),query=ref(''),expanded=ref(false)
const modes=[{label:'紧凑网格',value:'grid'},{label:'按组合',value:'unit'}]
const media=globalThis.matchMedia?.('(min-width: 761px)')
const wide=ref(media?.matches)
function syncWidth(){wide.value=media?.matches}
media?.addEventListener('change',syncWidth)
onUnmounted(()=>media?.removeEventListener('change',syncWidth))
const limit=computed(()=>wide.value?18:12)
const matches=computed(()=>{
  const directory=new Map(props.directory.map(i=>[i.id,i]))
  const q=query.value.trim().toLowerCase()
  return props.items.map(item=>{
    const code=item.payload.character_id, idol=directory.get(code)
    return {...item,name:props.idolName(code),unit:idol?.unitName || idol?.unitCode || '其他',alias:idol?.name || ''}
  }).filter(item=>[item.name,item.unit,item.alias,item.title].join(' ').toLowerCase().includes(q))
})
const groups=computed(()=>{
  const rows=matches.value
  if(mode.value==='grid')return [['',expanded.value||query.value.trim()?rows:rows.slice(0,limit.value)]]
  const map=new Map()
  for(const item of rows){
    if(!map.has(item.unit))map.set(item.unit,[])
    map.get(item.unit).push(item)
  }
  return [...map]
})
</script>
<style scoped>
.pool-tools { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:var(--gs-space-3); margin-block:var(--gs-space-4) }
.pool-tools > * { max-width:100%; min-width:0 }
.pool-grid { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:var(--gs-space-3) }
.pool-grid:not(.grouped) section { display:contents }
.grouped { grid-template-columns:repeat(4,minmax(0,1fr)) }
h4 { overflow-wrap:anywhere; margin:0; padding-block:var(--gs-space-3); border-bottom:1px solid var(--gs-line); font-size:var(--gs-text-ui) }
button { display:flex; align-items:center; width:100%; gap:var(--gs-space-2); padding:var(--gs-space-2) 0; background:none; border:0; text-align:left; font:inherit; color:var(--gs-ink); cursor:pointer; font-size:var(--gs-text-ui); overflow-wrap:anywhere }
img { flex:none; object-fit:contain }
small { display:block; font-size:var(--gs-text-meta); color:var(--gs-ink-3) }
.pool-more { justify-content:center; background:var(--gs-surface); min-height:var(--gs-control-touch); border-radius:var(--gs-radius-control); margin-top:var(--gs-space-4) }
@media(hover:hover){button:hover{background:var(--gs-hover)}}
@container (max-width: 1320px) { .pool-grid:where(:not(.grouped)) { grid-template-columns:repeat(5,minmax(0,1fr)) } }
@container (max-width: 900px){.pool-grid {grid-template-columns:repeat(4,minmax(0,1fr))}}
@container (max-width: 640px){.pool-grid {grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
