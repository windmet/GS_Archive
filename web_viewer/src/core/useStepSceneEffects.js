import { finiteBranchNextIndex } from '../../shared/story/FiniteBranchFlow.js'
import { getAutoAdvanceTiming } from '../utils/StoryStepFlow.js'
import { createNativeCutWait, nativeWaitSeconds } from './story-runtime/NativeCutWait.js'

import { getStepSceneState } from './story-runtime/StepSceneState.js'
import {
  AMBIENCE_DUCK_CURVE,
  AMBIENCE_DUCKED_LEVEL,
  AMBIENCE_RESTORE_CURVE,
} from './story-runtime/storyAmbienceCurves.js'

// Client StoryView.PlayView ducks ambience (AmbienceDucking) when a Title, TimeText or
// Text cut is shown, and StoryPhone.OpenPhone ducks after _mobileAmbienceDuckingTime.
const TEXT_DUCK_STEPS = new Set(['adv', 'title', 'text_time'])
const PHONE_DUCK_STEPS = new Set(['talk', 'call', 'talk_stamp'])
const MOBILE_AMBIENCE_DUCKING_TIME = 0.5

export function useStepSceneEffects({
  currentStepIndex,
  isLastStep,
  historyStack,
  spineStageRef,
  audioManager,
  voicePlayer,
  takePreparedVoice = () => null,
  resetVoiceDedup,
  onEpisodeEnd,
  isAutoBlocked = () => false,
  beforeAutoAdvance = () => {},
  beforeStepChange = () => {},
  getScenario = () => null,
  getStartIndex = () => 0,
  holdNativeCut,
  onMessageDelivered = () => {},
  getRate = () => 1,
}) {
  const transitionWait = createNativeCutWait()
  let deliver = null
  // StoryView.OnChangeSpeedValue updates StoryPhone, but not AdventureTimePanel.
  function setTransitionRate(rate) {
    transitionWait.setRate(transitionWait.step?.type === 'text_time' ? 1 : rate)
  }
  function revealMessage() {
    if (!deliver) return false
    transitionWait.cancel()
    deliver()
    return true
  }
  let _fadeAutoSeq = 0
  let _lastEnvCue = null
  let _lastBgmId = null
  // Client StoryView waits `time` seconds from the cut start before ambience/BGM
  // play/stop (WaitSound). Pending waits are dropped on the next step, which then
  // reconciles against what is actually playing.
  let _audioWaits = []
  // StoryView.ambienceVolume: Normal / Ducking. AmbienceDucking is a no-op once ducked;
  // new ambience resets it (CoPlayAmbienceSound).
  let _ambienceDucked = false

  function duckAmbience(seconds) {
    if (_ambienceDucked) return
    _ambienceDucked = true
    // With nothing playing only the state changes; the next ambience restores from it.
    afterAudioWait(seconds, () => {
      const observed = audioManager.inspect?.()
      if (observed && !observed.ambient_cue && !observed.has_ambient_source) return
      audioManager.setAmbientCurve?.(AMBIENCE_DUCK_CURVE)
    })
  }

  function clearAudioWaits() {
    for (const timer of _audioWaits) clearTimeout(timer)
    _audioWaits = []
  }

  function afterAudioWait(seconds, action) {
    const ms = Number(seconds) > 0 ? Number(seconds) * 1000 : 0
    if (!ms) return action()
    _audioWaits.push(setTimeout(action, ms))
  }

  function clearFadeAutoAdvance() {
    deliver = null
    _fadeAutoSeq++
    transitionWait.cancel()
  }

  function handleStepChange(newStep, oldStep, { restore = false, deliveryMs = null } = {}) {
    console.log('[Audio] watch(currentStep) fired:', oldStep?.dialogue?.voice, '->', newStep?.dialogue?.voice)
    clearFadeAutoAdvance()

    const episodeChanged = oldStep && newStep && oldStep.episode_index !== newStep.episode_index
    if (episodeChanged) {
      spineStageRef.value?.manager?.cancelAllSpineTweens?.()
    }

    clearAudioWaits()
    const sceneState = getStepSceneState(newStep)
    const wait = seconds => (restore ? 0 : seconds)
    // `environmental.volume`, `environmental_duck_target` and `bgm_stop_fade` in older
    // compiled data hold the client's start times (vals[3] / vals[0]), not volumes or
    // fade lengths, so they are never applied as volume.
    const env = sceneState?.environmental
    const envCue = env?.cue
    const observedAudio = audioManager.inspect?.()
    const activeEnvCue = observedAudio ? observedAudio.ambient_cue : _lastEnvCue
    const hasAmbientSource = observedAudio ? observedAudio.has_ambient_source : Boolean(_lastEnvCue)
    const textStep = TEXT_DUCK_STEPS.has(newStep?.type) || PHONE_DUCK_STEPS.has(newStep?.type)
    // Text handling precedes the cut's sound list in PlayView.
    if (restore) {
      _ambienceDucked = textStep
    } else if (TEXT_DUCK_STEPS.has(newStep?.type)) {
      duckAmbience(0)
    } else if (PHONE_DUCK_STEPS.has(newStep?.type)) {
      duckAmbience(MOBILE_AMBIENCE_DUCKING_TIME)
    }
    if (sceneState?.environmental_ducking_delay != null && !restore) {
      duckAmbience(sceneState.environmental_ducking_delay)
    }
    if (envCue && envCue !== activeEnvCue) {
      _lastEnvCue = envCue
      const startDucked = Boolean(env?.ducking_completed) || (restore && _ambienceDucked)
      const restoring = !startDucked && _ambienceDucked
      _ambienceDucked = startDucked
      afterAudioWait(wait(env?.delay), () => audioManager.playAmbient(envCue, 0.5,
        startDucked || restoring ? AMBIENCE_DUCKED_LEVEL : 1,
        { curve: restoring ? AMBIENCE_RESTORE_CURVE : null, cue: env?.cue_name }))
    } else if (!envCue && (activeEnvCue || hasAmbientSource)) {
      _lastEnvCue = null
      afterAudioWait(wait(sceneState?.environmental_stop_delay), () => audioManager.stopAmbient())
    }

    const bgmId = sceneState?.bgm
    const bgmStopDelay = sceneState?.bgm_stop_delay ?? sceneState?.bgm_stop_fade
    const activeBgmId = observedAudio ? observedAudio.bgm_cue : _lastBgmId
    const hasBgmSource = observedAudio ? observedAudio.has_bgm_source : Boolean(_lastBgmId)
    if (bgmId && bgmId !== activeBgmId) {
      _lastBgmId = bgmId
      afterAudioWait(wait(sceneState?.bgm_delay), () => audioManager.playBgm(bgmId))
    } else if (!bgmId && (activeBgmId || hasBgmSource)) {
      _lastBgmId = null
      afterAudioWait(wait(bgmStopDelay), () => audioManager.stopBgm(1.0))
    }

    const autoAdvance = restore ? null : getAutoAdvanceTiming(newStep)
    let afterDelivery = null
    if (autoAdvance) {
      const autoSeq = _fadeAutoSeq
      const autoStepIndex = currentStepIndex.value
      // A transition can be the exit of a choice. The adjacent step may
      // belong to an unselected answer, including its pre_wait.
      const scenario = getScenario()
      const target = finiteBranchNextIndex(scenario, autoStepIndex)
      const endsHere = isLastStep.value || target < getStartIndex()
      const isCurrent = () => autoSeq === _fadeAutoSeq && currentStepIndex.value === autoStepIndex
      const advance = () => {
        if (!isCurrent()) return
        beforeAutoAdvance()
        if (endsHere) {
          onEpisodeEnd?.()
          return
        }
        if (autoAdvance.pushHistory) historyStack.value.push(autoStepIndex)
        beforeStepChange(target)
        currentStepIndex.value = target
        resetVoiceDedup()
      }
      const attemptAutoAdvance = () => {
        if (!isCurrent()) return
        if (isAutoBlocked()) {
          transitionWait.start(newStep, 0.05, attemptAutoAdvance)
          return
        }
        // WaitAnimationEnd precedes NextCutWaitCoroutine. A longer cue
        // must not consume the next cut's wait. A tap can clear that wait.
        const hold = nativeWaitSeconds(scenario?.steps, autoStepIndex, endsHere ? -1 : target)
        if (hold > 0) holdNativeCut({ step: newStep, manual: false }, hold, advance)
        else if (endsHere && deliveryMs != null) {
          // A range can end directly on a stamp. Let it paint before the
          // completion panel covers it, even when there is no following cut.
          transitionWait.start(newStep, 1, advance)
        } else advance()
      }
      if (deliveryMs != null) {
        // The archive stamp duration is a legacy fallback, not an extra hold.
        afterDelivery = attemptAutoAdvance
      } else {
        transitionWait.setRate(newStep.type === 'text_time' ? 1 : getRate())
        transitionWait.start(newStep, autoAdvance.delayMs / 1000, attemptAutoAdvance)
      }
    }

    if (!restore && deliveryMs != null) {
      deliver = () => {
        deliver = null
        onMessageDelivered()
        afterDelivery?.()
      }
      transitionWait.setRate(getRate())
      transitionWait.start(newStep, deliveryMs / 1000, deliver)
    }

    if (!restore) {
      const prepared = takePreparedVoice(newStep, currentStepIndex.value)
      const work = prepared ? voicePlayer?.playPreparedVoice?.(prepared) : voicePlayer?.playVoice?.()
      void Promise.resolve(work).catch(error => console.warn('[Voice] Playback failed:', error))
    }
  }

  function cleanup() {
    clearFadeAutoAdvance()
    clearAudioWaits()
  }

  function inspect() {
    return { timer_pending: Number(transitionWait.pending), audio_waits_pending: _audioWaits.length }
  }

  return {
    transitionWait,
    setTransitionRate,
    revealMessage,
    clearFadeAutoAdvance,
    handleStepChange,
    inspect,
    cleanup,
  }
}
