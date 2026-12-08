<template>
  <div v-if="idol" class="catalog-idol-scope" role="group" aria-label="目录偶像筛选">
    <ArchiveIdolAvatar :idol-code="idol.id" :accent-color="idol.color || ''" ring="identity" :size="28" decorative />
    <span class="catalog-scope-copy"><span class="catalog-scope-label">当前筛选</span><strong>{{ name || idol.name }}</strong></span>
    <button type="button" @click="$emit('clear')">查看全量目录</button>
  </div>
</template>
<script setup>
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
defineProps({ idol: { type: Object, default: null }, name: { type: String, default: '' } })
defineEmits(['clear'])
</script>
<style scoped>
.catalog-idol-scope{display:flex;align-items:center;flex-wrap:wrap;gap:var(--gs-space-3);padding:var(--gs-space-3) var(--gs-space-7);border-bottom:1px solid var(--gs-line);background:var(--gs-surface);color:var(--gs-ink);font:inherit;}
.catalog-scope-copy{display:flex;align-items:baseline;flex-wrap:wrap;gap:var(--gs-space-2);min-width:0;font-size:var(--gs-text-ui);}
.catalog-scope-label{color:var(--gs-ink-3);font-size:var(--gs-text-meta);}
.catalog-scope-copy strong{color:var(--gs-ink);font-weight:var(--gs-weight-semibold);overflow-wrap:anywhere;}
.catalog-idol-scope button{margin-left:auto;min-height:var(--gs-control-compact);padding:0 var(--gs-space-4);border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-paper);color:var(--gs-ink-2);font:inherit;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-medium);cursor:pointer;white-space:nowrap;}
@media (hover: hover){.catalog-idol-scope button:hover{background:var(--gs-hover);color:var(--gs-ink);}}
.catalog-idol-scope button:focus-visible{outline:var(--gs-focus-ring) solid var(--gs-mint);outline-offset:var(--gs-focus-offset);}
@media(max-width:760px){.catalog-idol-scope{padding:var(--gs-space-2) var(--gs-space-4);}.catalog-idol-scope button{min-height:var(--gs-control-touch);}}
</style>
