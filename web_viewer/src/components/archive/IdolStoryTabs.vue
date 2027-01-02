<template>
  <GsTabs aria-label="剧情与生日" :model-value="active" :options="options" @update:model-value="emit('select', $event)" />
</template>

<script setup>
import { computed } from 'vue'
import GsTabs from '../gs/GsTabs.vue'

const props = defineProps({ active: String, personal: Boolean })
const emit = defineEmits(['select'])
const options = computed(() => [
  ...(props.personal ? [{ value: 'personal', label: '个人剧情' }] : []),
  { value: 'idol', label: '生日档案' },
  { value: 'producer', label: '制作人生日' },
])
</script>
