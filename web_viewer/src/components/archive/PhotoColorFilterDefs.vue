<template>
  <svg class="photo-color-filter-defs" width="0" height="0" aria-hidden="true" focusable="false">
    <defs>
      <filter
        v-for="entry in entries"
        :id="entry.filterId"
        :key="entry.resourceId"
        color-interpolation-filters="sRGB"
      >
        <feColorMatrix type="matrix" :values="entry.svgValues" />
      </filter>
    </defs>
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import { studioFilterEntries } from '../../core/PictureStudioPolicy.mjs'

const props = defineProps({
  prefix: { type: String, default: 'gs-photo-filter' },
})
const entries = computed(() => studioFilterEntries(props.prefix))
</script>

<style scoped>
.photo-color-filter-defs { position: absolute; width: 0; height: 0; overflow: hidden; pointer-events: none; }
</style>
