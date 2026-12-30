<template>
  <section class="producer-setting" aria-label="P 名字设置">
    <label :for="inputId">P 名字 <small>剧情、首页与卡面共用</small></label>
    <input :id="inputId" :value="producerName" type="text" maxlength="100" autocomplete="off" placeholder="例如 windmet（不用加 P）" @input="saveProducerName($event.target.value)" />
    <p class="producer-preview" :lang="preview.lang" :class="{ 'is-pending': preview.pending }" aria-live="polite">{{ reflowArchiveText(preview.text) }}</p>
    <small>输入即保存到此浏览器。留空保留原文占位；语音不变。</small>
  </section>
</template>
<script setup>
import { computed, useId } from 'vue'
import { producerName, saveProducerName } from '../../utils/LanguageStore.js'
import { archiveLineText } from './useArchiveNamedText.js'
import { reflowArchiveText } from '../../presentation/ArchiveText.js'
import { PRODUCER_NAME_SAMPLE } from './producerNameSample.js'
const inputId = useId()
const preview = computed(() => archiveLineText('card-lines', [['card-touch', 'text']], PRODUCER_NAME_SAMPLE))
</script>
<style scoped>
.producer-setting { display: grid; gap: var(--gs-space-3); padding: 0; border: 0; border-radius: 0; background: transparent; color: var(--gs-ink-2); }
label { color: var(--gs-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-medium); }
label small { margin-left: var(--gs-space-2); font-weight: var(--gs-weight-regular); }
input { width: 100%; min-height: var(--gs-control-touch); box-sizing: border-box; padding: var(--gs-space-2) var(--gs-space-3); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-field); background: var(--gs-surface); color: var(--gs-ink); font: inherit; font-size: var(--gs-text-subtitle); }
input:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.producer-preview { margin: 0; padding: var(--gs-space-2) 0 var(--gs-space-2) var(--gs-space-4); border-left: 2px solid var(--gs-mint); overflow-wrap: anywhere; line-height: 1.7; font-size: var(--gs-text-ui); }
small { color: var(--gs-ink-3); font-size: var(--gs-text-meta); line-height: 1.6; }
.is-pending { visibility: hidden; }
</style>
