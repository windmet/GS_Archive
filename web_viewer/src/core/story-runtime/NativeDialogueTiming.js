import { normalizeLegacyDialogue } from '../../localization/story/LegacyDialogueAdapter.js'
import { renderProducerAddressing } from '../../localization/story/ProducerAddressing.js'

// AdventureBalloonTextPanel.UpdateText.MoveNext (0x2002be0). A newline
// waits 300 ms against the same start time as the 80 ms character check.
// The plain string is indexed by C# char, including silent punctuation.
// Only the reveal is speed-scaled. The final 1.5 s is measured in Time.time.
export function nativeDialogueTiming(dialogue, producerName = '') {
  const { source } = normalizeLegacyDialogue(dialogue)
  const text = renderProducerAddressing(source, producerName, { locale: 'ja' })
    .replace(/<\/?(?:b|i|size|color|material)(?:=[^>]*)?>/gi, '')
    .replace(/\r\n?/g, '\n')
  if (!text) return null
  const breaks = text.split('\n').length - 1
  return { revealMs: (text.length - breaks) * 80 + breaks * 300, holdMs: 1500 }
}
