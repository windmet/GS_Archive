import { episodeStartIndex, episodeEndIndex, resolveStoryPlaybackWindow } from '../../shared/story/StoryPlaybackWindow.js'
import { computed } from 'vue'
import { isTransitionStep } from '../utils/StoryStepFlow.js'
import { createChoiceSelectionRecord } from '../localization/story/LegacyDialogueAdapter.js'
import { finiteBranchNextIndex, finiteChoiceTargetIndex } from '../../shared/story/FiniteBranchFlow.js'

export function useStoryNavigation({
  compiledData,
  currentStep,
  currentStepIndex,
  historyStack,
  selectedChoices,
  storyPreferences,
  updateStoryPreferences,
  startStep,
  initialStep,
  endStep,
  introStep = null,
  clearFadeAutoAdvance,
  ensureAudioCtx,
  resetVoiceDedup,
  beforeStepChange = () => {},
}) {
  const playbackWindow = computed(() => resolveStoryPlaybackWindow(compiledData.value, { startStep, initialStep, endStep, introStep }))
  const firstPlayableIndex = computed(() => playbackWindow.value.firstPlayableIndex)
  const navigationStartIndex = computed(() => playbackWindow.value.startIndex)
  const navigationEndIndex = computed(() => playbackWindow.value.endIndex)
  const navigationIntroIndex = computed(() => playbackWindow.value.introIndex ?? null)
  const isAtIntro = computed(() => navigationIntroIndex.value !== null && currentStepIndex.value === navigationIntroIndex.value)
  const isFirstStep = computed(() => {
    if (historyStack.value.length > 0) return false
    return isAtIntro.value || (navigationIntroIndex.value === null && currentStepIndex.value <= navigationStartIndex.value)
  })
  const isLastStep = computed(() => {
    if (!compiledData.value) return true
    if (isAtIntro.value) return false
    return currentStepIndex.value >= navigationEndIndex.value
      || finiteBranchNextIndex(compiledData.value, currentStepIndex.value) > navigationEndIndex.value
  })

  const currentEpisode = computed(() => {
    const episodes = compiledData.value?.episodes || []
    if (!episodes.length) return null
    const current = currentStepIndex.value
    return episodes.find(episode => {
      const first = episodeStartIndex(episode)
      const last = episodeEndIndex(episode)
      return first != null && last != null && current >= first && current <= last
    }) || null
  })

  const firstAvailableBg = computed(() => {
    if (!compiledData.value?.steps) return null
    for (const step of compiledData.value.steps.slice(navigationStartIndex.value, navigationEndIndex.value + 1)) {
      const background = step.entry_snapshot?.bg ?? step.state?.bg
      if (background) return background
    }
    return null
  })

  const langLabel = computed(() => {
    const preferences = storyPreferences.value
    if (preferences.story_content_mode === 'translation') return '中文'
    if (preferences.story_content_mode === 'bilingual') {
      return preferences.bilingual_primary === 'translation' ? 'CN+JP' : 'JP+CN'
    }
    return 'JP'
  })

  const LANG_CYCLE = ['original', 'translation', 'bilingual']
  function cycleLanguage() {
    const cur = storyPreferences.value.story_content_mode
    const idx = LANG_CYCLE.indexOf(cur)
    const storyContentMode = LANG_CYCLE[(idx + 1) % LANG_CYCLE.length]
    updateStoryPreferences({
      story_content_mode: storyContentMode,
      bilingual_primary: storyContentMode === 'translation' ? 'translation' : 'original',
    })
  }

  function applyStartStepIfNeeded() {
    if (!compiledData.value?.steps?.length) return
    currentStepIndex.value = playbackWindow.value.entryIndex
  }

  function goNext() {
    clearFadeAutoAdvance()
    ensureAudioCtx()
    if (isAtIntro.value) {
      const target = navigationStartIndex.value
      const step = compiledData.value?.steps?.[currentStepIndex.value]
      if (!isTransitionStep(step)) {
        historyStack.value.push(currentStepIndex.value)
      }
      beforeStepChange(target)
      currentStepIndex.value = target
      resetVoiceDedup()
      return true
    }
    if (!isLastStep.value) {
      // Enter every authored step. Transition timers carry the scene to the
      // next reading boundary without dropping its animations or silent text.
      const target = finiteBranchNextIndex(compiledData.value, currentStepIndex.value)
      if (target < navigationStartIndex.value || target > navigationEndIndex.value) return false
      const step = compiledData.value?.steps?.[currentStepIndex.value]
      if (!isTransitionStep(step)) {
        historyStack.value.push(currentStepIndex.value)
      }
      beforeStepChange(target)
      currentStepIndex.value = target
      resetVoiceDedup()
      return true
    }
    return false
  }

  function isWithinNavigationRange(candidate) {
    return Number.isInteger(candidate) && (
      candidate === navigationIntroIndex.value ||
      (candidate >= navigationStartIndex.value && candidate <= navigationEndIndex.value)
    )
  }

  function goPrev() {
    clearFadeAutoAdvance()
    ensureAudioCtx()
    if (historyStack.value.length > 0) {
      let target = historyStack.value.pop()
      while (target > navigationStartIndex.value && target !== navigationIntroIndex.value && isTransitionStep(compiledData.value?.steps?.[target])) {
        if (historyStack.value.length === 0) {
          target = Math.max(navigationStartIndex.value, target - 1)
          continue
        }
        target = historyStack.value.pop()
      }
      if (target !== navigationIntroIndex.value) target = Math.max(navigationStartIndex.value, target)
      beforeStepChange(target)
      currentStepIndex.value = target
      resetVoiceDedup()
    } else if (currentStepIndex.value > navigationStartIndex.value && !isAtIntro.value) {
      let target = currentStepIndex.value - 1
      while (target > navigationStartIndex.value && isTransitionStep(compiledData.value?.steps?.[target])) {
        target--
      }
      target = Math.max(navigationStartIndex.value, target)
      beforeStepChange(target)
      currentStepIndex.value = target
      resetVoiceDedup()
    }
  }

  function onChoice(opt) {
    clearFadeAutoAdvance()
    ensureAudioCtx()
    resetVoiceDedup()
    const selection = createChoiceSelectionRecord(opt, currentStep.value?.choice_id ?? null)
    if (selection.source_text || selection.option_id) {
      selectedChoices.set(currentStepIndex.value, selection)
    }
    const targetIndex = finiteChoiceTargetIndex(compiledData.value,currentStepIndex.value,opt)
    if (targetIndex === compiledData.value?.steps?.length && opt.target_kind === 'end') return 'finished'
    const targetStepId = targetIndex + 1
    if (Number.isFinite(targetStepId) && targetStepId - 1 >= navigationStartIndex.value && targetStepId - 1 <= navigationEndIndex.value) {
      historyStack.value.push(currentStepIndex.value)
      beforeStepChange(targetStepId - 1)
      currentStepIndex.value = targetStepId - 1
    }
  }

  function goToStep(index) {
    clearFadeAutoAdvance()
    if (compiledData.value && index >= navigationStartIndex.value && index <= navigationEndIndex.value) {
      historyStack.value.push(currentStepIndex.value)
      beforeStepChange(index)
      currentStepIndex.value = index
    }
  }

  function restoreToStep(index, { historyIndices = [] } = {}) {
    clearFadeAutoAdvance()
    ensureAudioCtx()
    if (!compiledData.value || !isWithinNavigationRange(index)) {
      return false
    }
    historyStack.value = historyIndices.filter(candidate => isWithinNavigationRange(candidate))
    beforeStepChange(index)
    currentStepIndex.value = index
    resetVoiceDedup()
    return true
  }

  return {
    isFirstStep,
    isLastStep,
    firstPlayableIndex,
    navigationStartIndex,
    navigationEndIndex,
    navigationIntroIndex,
    currentEpisode,
    firstAvailableBg,
    langLabel,
    cycleLanguage,
    applyStartStepIfNeeded,
    goNext,
    goPrev,
    onChoice,
    goToStep,
    restoreToStep,
  }
}
