// resources.assets TimeAnimation (1151), legacy clip, 100 frames at 60 Hz.
export const TIME_CAPTION_MS = 100 * 1000 / 60

export function isTransitionStep(step) {
  return step?.type === 'fadeout' ||
    step?.type === 'fadein' ||
    step?.type === 'fadecolor' ||
    step?.type === 'slidein' ||
    step?.type === 'slideout' ||
    step?.type === 'text_time' ||
    step?.type === 'text_disable' ||
    (step?.type === 'stage' && step?.auto_advance !== false) ||
    (step?.type === 'talk_stamp' && step?.auto_advance !== false)
}

export function getAutoAdvanceTiming(step) {
  if (!step?.type) return null

  // StoryScreenMask.CoFadeColorAlpha and BackgroundChange.PlayMove
  // wait for the authored delay, then animate for the authored duration.
  // WaitAnimationEnd checks completion without an extra tail.
  if (step.type === 'fadeout' || step.type === 'fadein' || step.type === 'fadecolor') {
    const sf = step?.state?.screen_fade
    const duration = Number(sf?.duration ?? 0.5) + Number(sf?.delay ?? 0)
    return { delayMs: duration * 1000, pushHistory: true }
  }

  if (step.type === 'slidein' || step.type === 'slideout') {
    const slide = step?.state?.screen_slide
    const duration = Number(slide?.duration ?? 0.5) + Number(slide?.delay ?? 0)
    return { delayMs: duration * 1000, pushHistory: false }
  }

  if (step.type === 'text_disable') {
    const duration = Math.max(0.2, Number(step.duration || 0.6))
    return { delayMs: duration * 1000 + 80, pushHistory: false }
  }

  if (step.type === 'text_time') {
    return { delayMs: TIME_CAPTION_MS, pushHistory: false }
  }

  if (step.type === 'talk_stamp' && step.auto_advance !== false) {
    const duration = Math.max(0.2, Number(step.duration || 1.0))
    return { delayMs: duration * 1000, pushHistory: true }
  }

  if (step.type === 'stage' && step.auto_advance !== false) {
    const duration = Math.max(0.05, Number(step.duration || 0.6))
    return { delayMs: duration * 1000, pushHistory: true }
  }

  return null
}
