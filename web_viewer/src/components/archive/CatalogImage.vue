<template>
  <img :key="current" :src="current" @error="onError" />
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { catalogThumbKey } from '../../../shared/portal/CatalogThumbnails.js'

const props = defineProps({ src: String, thumbnail: Boolean })
const emit = defineEmits(['error'])
const fallback = ref(false)
const current = computed(() => {
  const key = props.thumbnail && !fallback.value && props.src?.startsWith('/') && catalogThumbKey(props.src.slice(1))
  return key ? '/' + key : props.src
})
watch(() => [props.src, props.thumbnail], () => { fallback.value = false })
function onError(event) {
  if (current.value !== props.src) fallback.value = true
  else emit('error', event)
}
</script>
