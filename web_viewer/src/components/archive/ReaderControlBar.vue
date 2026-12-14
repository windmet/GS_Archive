<template>
  <div class="reader-control-bar">
    <div v-if="!producerOnly" class="setting-label">显示语言</div>
    <GsSegmented v-if="!producerOnly" aria-label="正文语言" :model-value="mode" :options="modes" @update:model-value="emit('mode', $event)" />
    <div v-if="!producerOnly" class="setting-label">纸面色温</div>
    <div v-if="!producerOnly" class="reader-theme-switchers" role="group" aria-label="阅读主题">
      <button v-for="theme in READER_THEMES" :key="theme.id" type="button" :title="theme.label" :aria-label="theme.label" :aria-pressed="readerTheme === theme.id" @click="setReaderTheme(theme.id)">
        <span class="reader-theme-dot" :style="{ backgroundColor: theme.swatch }" aria-hidden="true"></span>
      </button>
    </div>
    <div v-if="!producerOnly" class="setting-label">正文字号</div>
    <ReaderSizeControl v-if="!producerOnly" />
    <label class="reader-producer-name">P 名字<input :value="producerName" autocomplete="off" placeholder="例如 windmet（不用加 P）" @input="saveProducerName($event.target.value)" /></label>
    <button v-if="searchable && !producerOnly" ref="searchToggle" class="reader-search-toggle" :aria-expanded="searchOpen" :aria-controls="searchId || undefined" @click="emit('search')"><Search :size="17" aria-hidden="true" />篇内查找</button>
  </div>
</template>
<script setup>
import ReaderSizeControl from './ReaderSizeControl.vue'
import GsSegmented from '../gs/GsSegmented.vue'
import { Search } from '@lucide/vue'
import { ref } from 'vue'
import { producerName, saveProducerName } from '../../utils/LanguageStore.js'
import { READER_THEMES, readerTheme, setReaderTheme } from '../../presentation/ReaderTheme.js'
defineProps({ mode:String, searchable:{type:Boolean,default:true}, searchOpen:Boolean, searchId:String, producerOnly:Boolean })
const emit=defineEmits(['mode','search'])
const modes=[{value:'original',label:'原文'},{value:'translation',label:'译文'},{value:'bilingual',label:'双语'}]
const searchToggle=ref(null)
defineExpose({focusSearch:()=>searchToggle.value?.focus()})
</script>
<style scoped>
.reader-control-bar { display:grid; grid-template-columns:minmax(0,1fr); gap:10px; }
.setting-label { font-size:var(--gs-text-ui); font-weight:var(--gs-weight-semibold); }
button { min-height:44px; padding:8px 12px; border:0; border-radius:var(--gs-radius-control); background:transparent; color:var(--reader-text-main); font:inherit; cursor:pointer; }
button[aria-pressed=true] { background:var(--reader-active); color:var(--reader-on-accent); font-weight:700; }
.reader-producer-name { display:flex; flex:1 1 245px; align-items:center; gap:10px; min-width:0; color:var(--reader-text-sub); white-space:nowrap; }
input { box-sizing:border-box; min-width:0; width:100%;  min-height:44px; padding:8px 10px; border:1px solid var(--reader-border); border-radius:var(--gs-radius-control); background:var(--reader-bg-card); color:var(--reader-text-main); font:inherit; }
.reader-search-toggle { display:flex; gap:7px; align-items:center; border:1px solid var(--reader-border); white-space:nowrap; }
.reader-theme-switchers { display:flex; align-items:center; gap:0; justify-content:center; }
.reader-theme-switchers button { display:grid; place-items:center; width:44px; height:44px; padding:0; flex:none; background:transparent; }
.reader-theme-switchers button[aria-pressed=true] { background:transparent; }
.reader-theme-dot { display:block; width:20px; height:20px; border-radius:50%; border:1px solid var(--gs-rule); box-sizing:border-box; }
.reader-theme-switchers button[aria-pressed=true] .reader-theme-dot { outline:2px solid var(--reader-accent-text); outline-offset:3px; }
:focus-visible { outline:2px solid var(--reader-accent-text); outline-offset:2px; }
</style>
