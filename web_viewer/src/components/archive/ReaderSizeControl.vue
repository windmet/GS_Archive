<template>
  <GsSegmented aria-label="正文字号" :options="sizes" :model-value="readerSize" @update:model-value="setReaderSize" />
</template>
<script setup>
import GsSegmented from '../gs/GsSegmented.vue'
import { READER_SIZES, readerSize, setReaderSize } from '../../presentation/ReaderTheme.js'

const [compact, standard, comfortable] = READER_SIZES
const sizes = [
  { value:compact, label:'紧凑' },
  { value:standard, label:'标准' },
  { value:comfortable, label:'舒适' },
]
</script>
