import delays from './storyMessageDelays.json' with { type: 'json' }

// TextCommandData.SetCommandData (0x211a8a4) reads Values[3] for both
// talk_text and talk_stamp. The delay precedes delivery, not the next cut.
export function messageDelayMs(step, random = Math.random) {
  if (step?.type !== 'talk' && step?.type !== 'talk_stamp') return null
  const evidence = step.evidence
  const row = delays[evidence?.source_file?.replace(/^assets\/resources\//, '')]
  const ms = row?.[evidence?.command_end]
  // Missing archive evidence is distinct from an explicit zero, or the
  // client's negative sentinel (StoryPhone.DurationCoroutine, 0x22b93d4).
  if (!Number.isFinite(ms)) return null
  return ms < 0 ? 1000 + random() * 500 : ms
}
