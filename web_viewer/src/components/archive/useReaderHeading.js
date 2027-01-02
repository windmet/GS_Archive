import { computed } from 'vue'
import metadata from '../../data/readerContext.json' with {type:'json'}
import { uiLocale } from '../../utils/LanguageStore.js'
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import { archiveLineText } from './useArchiveNamedText.js'
import { useReaderTitle } from './useReaderTitles.js'

export function useReaderHeading(entry, source, directory, props) {
  const mode = computed(() => props.mode)
  const fallback = useReaderTitle(entry, source, directory, mode)
  const call = computed(() => entry.value?.domain === 'card_scenarios' && metadata.calls[entry.value.source_file])
  const line = computed(() => call.value && archiveLineText('card-lines', [['call-title', 'title']],
    call.value[1], mode.value === 'original' ? 'ja-JP' : uiLocale.value))
  const titlePending = computed(() => line.value ? line.value.pending : fallback.pending.value)
  const eventTitle = computed(() => entry.value?.domain === 'event' && metadata.events[entry.value.logical_id])
  const originalTitle = computed(() => presentProducerAddressingText(call.value?.[1] || eventTitle.value || source.value, 'ja'))
  const title = computed(() => mode.value === 'original' || uiLocale.value === 'ja-JP'
    ? originalTitle.value : line.value?.text || fallback.value)
  const name = raw => props.idolNameFromSource?.(raw) || raw
  const context = computed(() => {
    const e = entry.value
    if (call.value) return { label: name(call.value[0]) + ' · 电话通信', call: true }
    if (e?.domain === 'idol_story') {
      const section = metadata.personal[e.directory_id]
      if (section) return { label: name(section[0]) + ' · ' + chapterLabel(section[1]), personal: true }
    }
    if (e?.domain === 'extra') return { extra:true }
    if (e?.domain === 'event') return { label: e.title === title.value ? '' : e.title, event: true }
    if (e?.domain === 'work') {
      const scene = metadata.work[e.source_file]
      if (scene) return { label: name(scene[0]) + (scene[1] === 'scene_line' ? ' · 场景台词' : ' · 工作剧情') }
    }
    return {}
  })
  return { title, titlePending, originalTitle, context }
}
