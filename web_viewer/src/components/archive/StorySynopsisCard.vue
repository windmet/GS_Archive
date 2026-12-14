<template>
  <div class="story-synopsis-card" :class="{ 'is-pending': pending, 'is-collapsed': folds && !open }" :aria-busy="pending || undefined">
    <div class="synopsis-heading"><span>简介</span><div v-if="switchable" role="group" aria-label="简介语言"><button v-for="item in modes" :key="item.id" :aria-pressed="mode === item.id" @click="emit('mode',item.id)">{{ item.label }}</button></div></div>
    <strong v-if="title" :class="{ 'is-title-pending': titlePending }">{{ title }}</strong>
    <p class="synopsis-primary" :lang="view.primary.locale">{{ reflowReadingText(view.primary.text,view.primary.locale) }}</p>
    <p v-if="view.secondary" class="synopsis-secondary" :lang="view.secondary.locale">{{ reflowReadingText(view.secondary.text,view.secondary.locale) }}</p>
    <button v-if="folds" type="button" class="synopsis-toggle" :aria-expanded="open" @click="open = !open">{{ open ? '收起简介' : '展开简介' }}</button>
    <p v-if="notice" class="synopsis-notice" role="status">{{ notice }} <button v-if="retryable" @click="emit('retry')">重试简介</button></p>
  </div>
</template>
<script setup>
import { computed, ref } from 'vue'
import { reflowReadingText } from '../../../shared/reading/ReadingTypography.js'
// collapsible: on phones a long synopsis shows two lines first, so the story itself starts on screen.
const props=defineProps({view:{type:Object,required:true},title:String,mode:String,switchable:Boolean,notice:String,retryable:Boolean,pending:Boolean,titlePending:Boolean,collapsible:Boolean})
const open=ref(false)
const folds=computed(()=>props.collapsible && [...String(props.view.primary?.text||'')].length + [...String(props.view.secondary?.text||'')].length > 32)
const emit=defineEmits(['mode','retry'])
const modes=[{id:'original',label:'原文'},{id:'translation',label:'译文'},{id:'bilingual',label:'双语'}]
</script>
<style scoped>
.story-synopsis-card { padding:16px 20px; border-left:3px solid var(--reader-accent, var(--gs-selected-line)); border-radius:0 7px 7px 0; background:var(--reader-bg-card, var(--gs-paper)); color:var(--reader-text-main, var(--gs-ink-2)); }
.synopsis-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:8px; }
.synopsis-heading > span { color:var(--reader-accent-text, var(--gs-mint-ink)); font-size:11px; font-weight:800; letter-spacing:.12em; }
.synopsis-heading > div { display:flex; gap:2px; padding:2px; border:1px solid var(--reader-border, var(--gs-line)); border-radius:5px; background:var(--reader-bg-card, var(--gs-surface)); }
button { min-height:44px; min-width:44px; padding:6px 8px; border:0; border-radius:3px; background:transparent; color:var(--reader-text-sub, var(--gs-ink-2)); font:inherit; font-size:12px; cursor:pointer; }
button[aria-pressed=true] { color:var(--reader-accent-text, var(--gs-mint-ink)); background:var(--reader-bg-page, var(--gs-mint-wash)); font-weight:700; }
strong { display:block; margin-bottom:10px; font-size:17px; line-height:1.6; }
p { margin:6px 0; max-width:52em; font-size:16px; line-height:1.85; white-space:pre-line; overflow-wrap:break-word; line-break:strict; text-wrap:pretty; }
.synopsis-secondary { color:var(--reader-text-sub, var(--gs-ink-3)); font-size:15px; }
.synopsis-notice { font-size:12px; color:var(--reader-text-sub, var(--gs-ink-3)); }
/* Waiting for the translation: keep the source text's space so nothing jumps, but do not show it. */
.is-pending .synopsis-primary, .is-pending .synopsis-secondary, .is-title-pending { visibility:hidden; }
:focus-visible { outline:2px solid var(--reader-accent-text, var(--gs-mint)); outline-offset:2px; }
.synopsis-toggle { display:none; }
@media(max-width:620px) { .story-synopsis-card { padding:12px 14px; } strong { font-size:16px; } p { font-size:15px; } .synopsis-secondary { font-size:14px; } }
@media(max-width:760px) {
  .synopsis-toggle { display:inline-flex; align-items:center; min-height:40px; padding:0; color:var(--reader-accent-text, var(--gs-mint-ink)); }
  .is-collapsed .synopsis-primary { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; line-clamp:2; overflow:hidden; }
  .is-collapsed .synopsis-secondary { display:none; }
}
.reader-row .story-synopsis-card { background:var(--reader-sheet,var(--reader-bg-card)); border:1px solid var(--reader-border); border-radius:var(--gs-radius-surface); box-shadow:var(--gs-current-shadow); padding:14px 16px; }
.reader-row .synopsis-heading > span { color:var(--reader-text-sub); font-size:var(--gs-text-meta); letter-spacing:normal; }
.reader-row .synopsis-heading > span::before { content:''; display:inline-block; width:5px; height:5px; margin-right:6px; vertical-align:middle; background:var(--gs-mint); border-radius:50%; }
.reader-row .synopsis-primary { font-size:var(--gs-text-body); line-height:1.75; }
</style>
