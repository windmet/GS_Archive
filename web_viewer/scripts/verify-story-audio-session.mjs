import { until } from './repair/helpers.mjs'
import { setStoryRuntimePaused } from '../src/core/story-runtime/StoryPausePolicy.js'
import { StoryClock } from '../src/core/story-runtime/StoryClock.js'
import { EffectScheduler } from '../src/core/story-runtime/EffectScheduler.js'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { StoryAudioSession } from '../src/core/story-runtime/StoryAudioSession.js'
import { useVoicePlayer } from '../src/core/useVoicePlayer.js'
import { useStepSceneEffects } from '../src/core/useStepSceneEffects.js'
import { AudioManager } from '../src/core/AudioManager.js'
import { AMBIENCE_DUCK_CURVE, AMBIENCE_RESTORE_CURVE } from '../src/core/story-runtime/storyAmbienceCurves.js'
import { useArchiveNavigationState } from '../src/core/useArchiveNavigationState.js'
import {
  isKnownDanglingStoryVoice,
  knownDanglingStoryVoiceCount,
} from '../src/data/knownDanglingStoryVoices.js'

class FakeAudioParam {
  constructor(value = 1) { this.value = value }
  setValueAtTime(value) { this.value = value }
  linearRampToValueAtTime(value) { this.value = value }
}

class FakeNode {
  constructor() {
    this.connections = []
    this.disconnected = false
  }
  connect(node) { this.connections.push(node); return node }
  disconnect() { this.disconnected = true }
}

class FakeGain extends FakeNode {
  constructor() { super(); this.gain = new FakeAudioParam() }
}

class FakeSource extends FakeNode {
  constructor() {
    super()
    this.playbackRate = new FakeAudioParam()
    this.started = false
    this.stopped = false
  }
  start() { this.started = true }
  stop() { this.stopped = true; this.onended?.() }
}

class FakeAudioContext {
  constructor() {
    this.currentTime = 0
    this.state = 'suspended'
    this.destination = new FakeNode()
    this.gains = []
    this.sources = []
    this.closeCount = 0
    this.suspendCount = 0
  }
  createGain() { const gain = new FakeGain(); this.gains.push(gain); return gain }
  createBuffer() { return {} }
  createBufferSource() { const source = new FakeSource(); this.sources.push(source); return source }
  async decodeAudioData() { return {} }
  async resume() { this.state = 'running' }
  async suspend() { this.suspendCount++; this.state = 'suspended' }
  async close() { this.state = 'closed'; this.closeCount++ }
}

let contextFactoryCalls = 0
const context = new FakeAudioContext()
const session = new StoryAudioSession({
  contextFactory: () => { contextFactoryCalls++; return context },
  masterVolume: 0.8,
  busVolumes: { bgm: 0.7, ambient: 0.6, voice: 1, se: 0.5 },
})

assert.equal(session.ensureContext(), context)
assert.equal(session.ensureContext(), context)
assert.equal(contextFactoryCalls, 1, 'one story session must create exactly one AudioContext')
assert.equal(context.gains.length, 5, 'master plus four named buses must be created')
assert.deepEqual(session.inspect().buses, { bgm: 0.7, ambient: 0.6, voice: 1, se: 0.5 })

session.unlockFromUserGesture()
await Promise.resolve()
assert.equal(context.state, 'running')
assert.equal(context.sources.length, 1, 'unlock must schedule one silent source')

const voiceSource = new FakeSource()
const seSource = new FakeSource()
const releaseVoice = session.registerSource(voiceSource, { bus: 'voice', kind: 'dialogue', cue: 'voice-a' })
session.registerSource(seSource, { bus: 'se', kind: 'one-shot', cue: 'cloth' })
assert.equal(session.inspect().active_sources, 2)
assert.deepEqual(session.inspect().sources.map(({ bus, kind, cue }) => ({ bus, kind, cue })), [
  { bus: 'voice', kind: 'dialogue', cue: 'voice-a' },
  { bus: 'se', kind: 'one-shot', cue: 'cloth' },
])

context.currentTime = 2
assert.equal(session.currentTime(), 2)
session.setRate(2)
context.currentTime = 3
assert.equal(session.currentTime(), 4, 'logical audio time must integrate the active rate')
assert.equal(voiceSource.playbackRate.value, 2)
assert.equal(seSource.playbackRate.value, 2)

await session.pause('overlay')
await session.pause('visibility')
assert.equal(context.state, 'suspended')
let resumedVoice = false
const awaitingVoice = session.waitUntilRunning().then(() => { resumedVoice = true })
const cancelledVoice = new AbortController()
const abandoned = session.waitUntilRunning({ signal: cancelledVoice.signal })
cancelledVoice.abort()
await assert.rejects(abandoned, { name: 'AbortError' })
await session.resume('overlay')
assert.equal(resumedVoice, false, 'a voice that finished loading waits for all pause reasons')
assert.equal(context.state, 'suspended', 'remaining pause reasons must keep the context suspended')
await session.resume('visibility')
await awaitingVoice
assert.equal(resumedVoice, true)
assert.equal(context.state, 'running')

releaseVoice()
releaseVoice()
assert.equal(session.inspect().active_sources, 1, 'source release must be idempotent')
assert.equal(session.setBusVolume('se', 0.25), 0.25)
assert.equal(session.inspect().buses.se, 0.25)

await session.dispose()
await session.dispose()
assert.equal(context.closeCount, 1, 'dispose must close the shared context exactly once')
assert.equal(session.inspect().disposed, true)

const voiceContext = new FakeAudioContext()
voiceContext.state = 'running'
const voiceSession = new StoryAudioSession({ contextFactory: () => voiceContext })
const playing = { value: false }
const voicePlayer = useVoicePlayer({
  spineStageRef: { value: null },
  currentStep: { value: {} },
  currentStepIndex: { value: 0 },
  compiledData: { value: {} },
  isPlaying: playing,
  audioSession: voiceSession,
})
const prepared = { voice: 'voice-a', audioBuffer: {}, step: { chara_id: null } }
await voicePlayer.playPreparedVoice(prepared)
const firstVoiceSource = voiceContext.sources.at(-1)
await voicePlayer.playPreparedVoice({ ...prepared, voice: 'voice-b' })
firstVoiceSource.onended?.()
assert.equal(voiceSession.inspect().active_sources, 1, 'an old onended callback must not release the new voice source')
assert.equal(playing.value, true, 'an old onended callback must not mark the new voice as ended')
await voicePlayer.playVoice()
assert.equal(voiceSession.inspect().active_sources, 0, 'entering a step without voice must stop the previous dialogue source')
assert.equal(voicePlayer.getVoiceState(), 'idle')
voicePlayer.dispose()
await voiceSession.dispose()

class FakeTimerQueue {
  constructor() { this.nextId = 1; this.callbacks = new Map() }
  set(callback) { const id = this.nextId++; this.callbacks.set(id, callback); return id }
  clear(id) { this.callbacks.delete(id) }
  flush() {
    const callbacks = [...this.callbacks.values()]
    this.callbacks.clear()
    for (const callback of callbacks) callback()
  }
}

const originalFetch = globalThis.fetch
const originalWindow = globalThis.window
// Leaving the audible home for the portal can dispose its voice owner while
// fetch or decode is pending. A late result must be discarded without errors.
for (const phase of ['fetch', 'decode']) {
  const ctx = new FakeAudioContext()
  const session = new StoryAudioSession({ contextFactory: () => ctx })
  let release, decodes = 0
  const pending = new Promise(resolve => { release = resolve })
  ctx.decodeAudioData = async () => { decodes++; if (phase === 'decode') await pending; return { duration: 1 } }
  const errors = [], oldError = console.error
  console.error = (...args) => errors.push(args)
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async () => {
    if (phase === 'fetch') await pending
    return { ok: true, headers: new Map(), arrayBuffer: async () => new ArrayBuffer(2000) }
  }
  const player = useVoicePlayer({ spineStageRef: { value: null }, currentStep: { value: { dialogue: { voice: 'portal-exit' } } }, currentStepIndex: { value: 0 }, compiledData: { value: {} }, isPlaying: { value: false }, audioSession: session })
  try {
    const preparation = player.prepareVoice({ includeLip: false })
    if (phase === 'decode') { await until(() => decodes > 0); assert.equal(decodes, 1) }
    player.dispose()
    release()
    assert.equal(await preparation, null)
    assert.equal(decodes, phase === 'fetch' ? 0 : 1)
    assert.deepEqual(errors, [], 'disposed voice owner must not log a decode failure')
  } finally {
    console.error = oldError
    globalThis.fetch = originalFetch
    if (originalWindow === undefined) delete globalThis.window
    else globalThis.window = originalWindow
    await session.dispose()
  }
}
{
  const ctx = new FakeAudioContext()
  let fetches = 0
  let decodes = 0
  ctx.decodeAudioData = async () => { decodes++; return { duration: 1, length: 48000, numberOfChannels: 2 } }
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async () => {
    fetches++
    return { ok: true, headers: new Map(), arrayBuffer: async () => new ArrayBuffer(2000) }
  }
  const session = new StoryAudioSession({ contextFactory: () => ctx })
  const player = useVoicePlayer({
    spineStageRef: { value: null }, currentStep: { value: {} }, currentStepIndex: { value: 0 },
    compiledData: { value: {} }, isPlaying: { value: false }, audioSession: session,
  })
  try {
    const step = { dialogue: { voice: 'repeat-voice' } }
    const first = await player.prepareVoice({ step, scenarioId: 'story-a', includeLip: false })
    assert.equal(player.hasDecodedVoice(step, 'story-a'), true)
    const repeated = await player.prepareVoice({ step, scenarioId: 'story-a', includeLip: false })
    assert.equal(repeated.audioBuffer, first.audioBuffer, 'same story voice should reuse decoded audio')
    assert.equal(fetches, 1)
    assert.equal(player.getDiagnostics().attempt.cache, 'decoded')
    assert.equal(player.getDiagnostics().attempt.decoded.channels, 2)
    assert.equal(decodes, 1)
    await player.prepareVoice({ step, scenarioId: 'story-b', includeLip: false })
    assert.equal(fetches, 2, 'different story source must not reuse a voice with the same name')
    for (let index = 0; index < 12; index++) {
      await player.prepareVoice({ step: { dialogue: { voice: `other-${index}` } }, scenarioId: 'story-a', includeLip: false })
    }
    assert.equal(player.hasDecodedVoice(step, 'story-a'), false, 'evicted voice cannot skip visual hold')
    await player.prepareVoice({ step, scenarioId: 'story-a', includeLip: false })
    assert.equal(fetches, 15, 'oldest decoded voice should be evicted after twelve entries')
    ctx.decodeAudioData = async () => { decodes++; return { duration: 1, length: 2_000_000, numberOfChannels: 2 } }
    for (const voice of ['large-a', 'large-b', 'large-c']) {
      await player.prepareVoice({ step: { dialogue: { voice } }, scenarioId: 'story-a', includeLip: false })
    }
    const afterLargeVoices = fetches
    await player.prepareVoice({ step: { dialogue: { voice: 'large-a' } }, scenarioId: 'story-a', includeLip: false })
    assert.equal(fetches, afterLargeVoices + 1, 'PCM byte budget must evict an older large buffer before the twelve-entry limit')
    ctx.decodeAudioData = async () => { decodes++; return { duration: 1, length: 9_000_000, numberOfChannels: 2 } }
    const hugeStep = { dialogue: { voice: 'oversized' } }
    await player.prepareVoice({ step: hugeStep, scenarioId: 'story-a', includeLip: false })
    await player.prepareVoice({ step: hugeStep, scenarioId: 'story-a', includeLip: false })
    assert.equal(fetches, afterLargeVoices + 3, 'an individual buffer larger than the budget must play without being retained')
  } finally {
    player.dispose()
    await session.dispose()
    globalThis.fetch = originalFetch
    if (originalWindow === undefined) delete globalThis.window
    else globalThis.window = originalWindow
  }
}
{
  const ctx = new FakeAudioContext()
  ctx.decodeAudioData = async () => ({ duration: 1, length: 48000, numberOfChannels: 1 })
  const session = new StoryAudioSession({ contextFactory: () => ctx })
  const step = { dialogue: { voice: 'race-same-voice' }, lipSync: false }
  const currentStep = { value: step }
  const currentStepIndex = { value: 0 }
  let releaseFetch
  const pendingFetch = new Promise(resolve => { releaseFetch = resolve })
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async () => {
    await pendingFetch
    return { ok: true, headers: new Map(), arrayBuffer: async () => new ArrayBuffer(2000) }
  }
  const player = useVoicePlayer({ spineStageRef: { value: null }, currentStep, currentStepIndex,
    compiledData: { value: { scenario_id: 'voice-race' } }, isPlaying: { value: false }, audioSession: session })
  try {
    const first = player.playVoice()
    currentStep.value = { dialogue: {} }
    currentStepIndex.value = 1
    player.stopCurrentVoice('left-before-fetch')
    player.resetVoiceDedup()
    currentStep.value = step
    currentStepIndex.value = 0
    const second = player.playVoice()
    releaseFetch()
    assert.deepEqual(await Promise.all([first, second]), [false, true],
      'a late same-voice request from the old visit must not play into the new visit')
    assert.equal(session.inspect().active_sources, 1, 'only the newest visit may create a voice source')

    let releaseReplay
    const pendingReplay = new Promise(resolve => { releaseReplay = resolve })
    globalThis.fetch = async () => {
      await pendingReplay
      return { ok: true, headers: new Map(), arrayBuffer: async () => new ArrayBuffer(2000) }
    }
    const replay = player.replayVoiceDetached({ dialogue: { voice: 'backlog-stale' }, lipSync: false })
    player.stopCurrentVoice('backlog-closed')
    releaseReplay()
    assert.equal(await replay, false, 'closing the backlog must invalidate its pending detached replay')
    assert.equal(session.inspect().active_sources, 0)
  } finally {
    player.dispose()
    await session.dispose()
    globalThis.fetch = originalFetch
    if (originalWindow === undefined) delete globalThis.window
    else globalThis.window = originalWindow
  }
}
{
  const played = []
  const prepared = { voice: 'prepared-voice', audioBuffer: {} }
  const index = { value: 0 }
  const effects = useStepSceneEffects({
    currentStepIndex: index, isLastStep: { value: false }, historyStack: { value: [] },
    spineStageRef: { value: null }, audioManager: { inspect: () => ({}) },
    voicePlayer: { playPreparedVoice: value => played.push(['prepared', value]), playVoice: () => played.push(['fetch']) },
    resetVoiceDedup: () => {}, takePreparedVoice: step => step?.step_id === 1 ? prepared : null,
  })
  try {
    effects.handleStepChange({ step_id: 1, type: 'adv', entry_snapshot: {} }, null)
    assert.deepEqual(played, [['prepared', prepared]], 'playable step must use the voice prepared by its readiness gate')
    index.value = 1
    effects.handleStepChange({ step_id: 2, type: 'adv', entry_snapshot: {} }, null)
    assert.deepEqual(played, [['prepared', prepared], ['fetch']], 'non-gated voice remains compatible')
  } finally { effects.cleanup() }
}
// Soft voice jobs must be cancellable through lip loading, not only audio bytes.
{
  const ctx = new FakeAudioContext()
  ctx.decodeAudioData = async () => ({ duration: 1, length: 48000, numberOfChannels: 1 })
  const session = new StoryAudioSession({ contextFactory: () => ctx })
  const currentStep = { value: { dialogue: { voice: 'soft-voice', lip: { path: 'adxlip/qa.json' } } } }
  const statuses = []
  let lipStarted = false, lipAborted = false
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async (url, { signal } = {}) => {
    if (url.includes('/lipsync/')) {
      lipStarted = true
      return new Promise((resolve, reject) => signal.addEventListener('abort', () => {
        lipAborted = true; reject(signal.reason)
      }, { once: true }))
    }
    return { ok: true, headers: new Map(), arrayBuffer: async () => new ArrayBuffer(2000) }
  }
  const playing = { value: false }
  const player = useVoicePlayer({ spineStageRef: { value: null }, currentStep,
    currentStepIndex: { value: 0 }, compiledData: { value: {} }, isPlaying: playing,
    audioSession: session, voiceTimeoutMs: 30, onStateChange: state => statuses.push(state) })
  try {
    const pending = player.playVoice()
    await until(() => lipStarted)
    assert.equal(await pending, true, 'audio starts while the parallel lip request remains stalled')
    assert.equal(player.getVoiceState(), 'playing', 'optional lip must not gate playable audio')
    player.stopCurrentVoice('next-dialogue')
    assert.equal(await pending, true)
    assert.equal(lipAborted, true)
    assert.equal(player.getVoiceState(), 'idle')
    assert.equal(playing.value, false)
    assert.equal(session.inspect().active_sources, 0)
    assert.ok(statuses.includes('preparing'))
    player.resetVoiceDedup()
    assert.equal(await player.playVoice(), true, 'a stalled optional lip cannot prevent voice playback')
    assert.equal(player.getVoiceState(), 'playing')
    assert.equal(session.inspect().active_sources, 1)
  } finally {
    player.dispose(); await session.dispose(); globalThis.fetch = originalFetch
    if (originalWindow === undefined) delete globalThis.window
    else globalThis.window = originalWindow
  }
}

globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })
try {
  assert.equal(knownDanglingStoryVoiceCount, 12)
  assert.equal(isKnownDanglingStoryVoice('1_1_007sai_01_1_1_007_01', 'c1004'), true)
  assert.equal(isKnownDanglingStoryVoice('1_1_007sai_01_1_1_007_01', 'c1004.m4a'), true)
  assert.equal(isKnownDanglingStoryVoice('1_1_007sai_01_1_1_007_01', 'c1005'), false)
  let danglingFetchCalls = 0
  globalThis.fetch = async () => {
    danglingFetchCalls++
    return { ok: false, status: 404, headers: new Map(), arrayBuffer: async () => new ArrayBuffer(0) }
  }
  const danglingPlayer = useVoicePlayer({
    spineStageRef: { value: null },
    currentStep: { value: { dialogue: { voice: 'c1004.m4a' } } },
    currentStepIndex: { value: 5 },
    compiledData: { value: { scenario_id: '1_1_007sai_01_1_1_007_01' } },
    isPlaying: { value: false },
    audioSession: new StoryAudioSession({ contextFactory: () => new FakeAudioContext() }),
  })
  assert.equal(await danglingPlayer.prepareVoice(), null)
  assert.equal(danglingFetchCalls, 0, 'known RAW-authored dangling voices must not make guaranteed 404 requests')
  danglingPlayer.dispose()

  const soakContext = new FakeAudioContext()
  soakContext.state = 'running'
  const soakSession = new StoryAudioSession({ contextFactory: () => soakContext })
  const timers = new FakeTimerQueue()
  const audioManager = new AudioManager({
    audioSession: soakSession,
    setTimer: callback => timers.set(callback),
    clearTimer: timer => timers.clear(timer),
  })

  let controlFetchCalls = 0
  globalThis.fetch = async () => {
    controlFetchCalls++
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }
  }
  await audioManager.preloadSE('00_action_volume_down_sebgm')
  await audioManager.playSE('00_action_volume_down_sebgm')
  await audioManager.playSE('00_action_volume_default_sebgm')
  assert.equal(controlFetchCalls, 0, 'non-waveform ACB action cues must not request audio files')
  assert.deepEqual(audioManager.inspect().non_waveform_control_cues, [
    '00_action_volume_default_sebgm',
    '00_action_volume_down_sebgm',
  ])

  // Exercise the same pause policy used by StoryViewer, with real scheduler/session.
  const reasons = new Set()
  const cues = new EffectScheduler({ clock: new StoryClock(), requestFrame: () => 1, cancelFrame: () => {} })
  cues.start()
  await audioManager.playBgm('continuous', 0)
  await audioManager.playAmbient('continuous-room', 0)
  const continuousSources = [...soakContext.sources]
  for (let step = 0; step < 30; step++) {
    await setStoryRuntimePaused({ reasons, cues, audioSession: soakSession }, 'buffering', true)
    assert.equal(cues.inspect().running, false, 'waiting must freeze new cue scheduling')
    assert.equal(reasons.has('buffering'), true)
    assert.equal(soakContext.state, 'running')
    await setStoryRuntimePaused({ reasons, cues, audioSession: soakSession }, 'buffering', false)
    assert.equal(cues.inspect().running, true)
  }
  assert.equal(soakContext.suspendCount, 0, '30 waiting/playable transitions must not suspend BGM')
  assert.ok(continuousSources.every(source => !source.stopped))
  await setStoryRuntimePaused({ reasons, cues, audioSession: soakSession }, 'buffering', true)
  await setStoryRuntimePaused({ reasons, cues, audioSession: soakSession }, 'visibility', true)
  await setStoryRuntimePaused({ reasons, cues, audioSession: soakSession }, 'buffering', false)
  assert.equal(cues.inspect().running, false, 'ready must not clear visibility pause')
  assert.equal(soakContext.state, 'suspended')
  await setStoryRuntimePaused({ reasons, cues, audioSession: soakSession }, 'visibility', false)
  assert.equal(soakContext.state, 'running')
  await cues.cancelAll()

  for (let index = 0; index < 100; index++) {
    await audioManager.playBgm(`bgm-${index % 3}`, 0.01)
    await audioManager.playAmbient(`ambient-${index % 4}`, 0.01, (index % 10) / 10)
    timers.flush()
    assert.ok(soakSession.inspect().active_sources <= 2, `cycle ${index}: steady-state sources must remain bounded`)
    assert.equal(audioManager.inspect().cleanup_timers, 0, `cycle ${index}: cleanup timers must settle`)

    if (index % 10 === 0) {
      const snapshot = audioManager.captureState()
      audioManager.stopBgm(0.01)
      audioManager.stopAmbient(0.01)
      await audioManager.restoreState(snapshot, { fadeTime: 0.01 })
      timers.flush()
      assert.deepEqual(audioManager.captureState(), snapshot, `cycle ${index}: capture/restore must be exact`)
      assert.ok(soakSession.inspect().active_sources <= 2, `cycle ${index}: restore sources must settle`)
    }

    await soakSession.pause('visibility')
    await soakSession.pause('overlay')
    await soakSession.resume('visibility')
    assert.equal(soakContext.state, 'suspended')
    await soakSession.resume('overlay')
    assert.equal(soakContext.state, 'running')
  }

  const raceContext = new FakeAudioContext()
  raceContext.state = 'running'
  const raceSession = new StoryAudioSession({ contextFactory: () => raceContext })
  const raceManager = new AudioManager({ audioSession: raceSession })
  const pendingResponses = []
  globalThis.fetch = () => new Promise(resolve => pendingResponses.push(resolve))
  const oldBgm = raceManager.playBgm('old-bgm', 0)
  const newBgm = raceManager.playBgm('new-bgm', 0)
  pendingResponses[1]({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })
  await newBgm
  pendingResponses[0]({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })
  await oldBgm
  assert.equal(raceManager.captureState().bgm.cue, 'new-bgm', 'late stale BGM load must not replace the newest cue')
  assert.equal(raceSession.inspect().active_sources, 1, 'stale BGM load must not create a source')

  const oldAmbient = raceManager.playAmbient('old-ambient', 0)
  const newAmbient = raceManager.playAmbient('new-ambient', 0)
  pendingResponses[3]({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })
  await newAmbient
  pendingResponses[2]({ ok: false })
  await oldAmbient
  assert.equal(raceManager.captureState().ambient.cue, 'new-ambient', 'late stale Ambient load must not replace the newest cue')
  assert.equal(raceSession.inspect().active_sources, 2, 'one BGM and one Ambient source must remain')

  // Web Audio rejects any automation event inside an active setValueCurveAtTime
  // span. Skipping a text cut (ambience duck curve) into a step that stops,
  // replaces or re-levels the ambience used to throw from inside the readiness
  // listener and block the step as a missing background (1_1_012_03 step 69).
  class CurveAudioParam extends FakeAudioParam {
    constructor(value, { hold = true } = {}) {
      super(value)
      this.events = []
      if (!hold) this.cancelAndHoldAtTime = undefined
    }
    _reject(time) {
      if (this.events.some(e => e.curve && time > e.time && time < e.time + e.duration)) {
        throw Object.assign(new Error(`automation at ${time} overlaps setValueCurveAtTime`), { name: 'NotSupportedError' })
      }
    }
    setValueAtTime(value, time) { this._reject(time); super.setValueAtTime(value); this.events.push({ time }) }
    linearRampToValueAtTime(value, time) { this._reject(time); super.linearRampToValueAtTime(value); this.events.push({ time }) }
    setValueCurveAtTime(values, time, duration) {
      this._reject(time); this._reject(time + duration)
      this.value = values.at(-1); this.events.push({ time, duration, curve: true })
    }
    cancelScheduledValues(time) { this.events = this.events.filter(e => e.time < time && !(e.curve && e.time + e.duration > time)) }
    cancelAndHoldAtTime(time) {
      this.events = this.events.filter(e => e.time <= time).map(e => e.curve && e.time + e.duration > time ? { ...e, duration: time - e.time } : e)
    }
  }
  for (const hold of [true, false]) {
    const curveContext = new FakeAudioContext()
    curveContext.state = 'running'
    curveContext.createGain = function () { const gain = new FakeGain(); gain.gain = new CurveAudioParam(1, { hold }); this.gains.push(gain); return gain }
    const curveManager = new AudioManager({ audioSession: new StoryAudioSession({ contextFactory: () => curveContext }) })
    globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })
    const label = hold ? 'cancelAndHoldAtTime' : 'cancelScheduledValues fallback'
    await curveManager.playAmbient('ambi_shop_mall', 0.5, 1)
    curveContext.currentTime = 1
    curveManager.setAmbientCurve(AMBIENCE_DUCK_CURVE)
    curveContext.currentTime = 1.3
    assert.doesNotThrow(() => curveManager.setAmbientCurve(AMBIENCE_RESTORE_CURVE), `${label}: a new curve must replace an active duck curve`)
    curveManager.setAmbientCurve(AMBIENCE_DUCK_CURVE)
    curveContext.currentTime = 1.5
    assert.doesNotThrow(() => curveManager.setAmbientVolume(0.4), `${label}: re-levelling must truncate an active duck curve`)
    curveManager.setAmbientCurve(AMBIENCE_DUCK_CURVE)
    curveContext.currentTime = 1.7
    await assert.doesNotReject(curveManager.playAmbient('ambi_room', 0.5, 1), `${label}: a crossfade must truncate an active duck curve`)
    curveManager.setAmbientCurve(AMBIENCE_DUCK_CURVE)
    curveContext.currentTime = 2
    assert.doesNotThrow(() => curveManager.stopAmbient(), `${label}: stopping must truncate an active duck curve`)
    assert.equal(curveManager.captureState().ambient, null)
  }

  const probeContext = new FakeAudioContext()
  probeContext.state = 'running'
  const probeSession = new StoryAudioSession({ contextFactory: () => probeContext })
  const probeManager = new AudioManager({ audioSession: probeSession })
  let probeUrl = null
  globalThis.window = {
    location: {
      search: '?raw_audio_candidate=bgm%3Abgm_main_christmas_day_a&raw_bgm_probe=bgm_main_christmas_day_a',
    },
  }
  globalThis.fetch = async url => {
    probeUrl = url
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }
  }
  await probeManager.playBgm('usual_day', 0)
  assert.equal(
    probeUrl,
    '/assets/audio-candidate/bgm/bgm_main_christmas_day_a.m4a',
    'the explicit BGM probe must route through the matching RAW candidate',
  )
  assert.equal(
    probeManager.captureState().bgm.cue,
    'bgm_main_christmas_day_a',
    'runtime diagnostics must report the effective RAW probe cue',
  )
  globalThis.window.location.search = '?raw_audio_candidate=se%3Awaribashi'
  await probeManager.playSE('waribashi')
  assert.equal(
    probeUrl,
    '/assets/audio-candidate/se/waribashi.m4a',
    'the explicit SE candidate must route through the reconstructed RAW cue',
  )

  audioManager.dispose()
  timers.flush()
  await soakSession.dispose()
  raceManager.dispose()
  await raceSession.dispose()
  probeManager.dispose()
  await probeSession.dispose()
  assert.equal(soakSession.inspect().active_sources, 0)
  assert.equal(raceSession.inspect().active_sources, 0)
} finally {
  globalThis.fetch = originalFetch
  if (originalWindow === undefined) delete globalThis.window
  else globalThis.window = originalWindow
}

let disabledContextFactoryCalls = 0
let disabledFetchCalls = 0
const disabledSession = new StoryAudioSession({
  disabled: true,
  contextFactory: () => { disabledContextFactoryCalls++; return new FakeAudioContext() },
})
const disabledManager = new AudioManager({ audioSession: disabledSession })
const disabledVoicePlayer = useVoicePlayer({
  spineStageRef: { value: null },
  currentStep: { value: { dialogue: { voice: 'disabled-voice' } } },
  currentStepIndex: { value: 0 },
  compiledData: { value: { scenario_id: 'disabled-scenario' } },
  isPlaying: { value: false },
  audioSession: disabledSession,
})
globalThis.fetch = async () => {
  disabledFetchCalls++
  return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }
}
try {
  assert.equal(disabledSession.ensureContext(), null)
  assert.equal(disabledSession.unlockFromUserGesture(), null)
  assert.equal(disabledVoicePlayer.ensureAudioCtx(), null)
  assert.equal(disabledVoicePlayer.unlockAudioContext(), null)
  assert.equal(await disabledVoicePlayer.prepareVoice(), null)
  assert.equal(await disabledVoicePlayer.playVoice(), false)
  assert.equal(await disabledVoicePlayer.replayVoiceDetached({ dialogue: { voice: 'disabled-backlog' } }), false)
  assert.equal(await disabledManager.preloadSE('disabled-se'), null)
  await disabledManager.playSE('disabled-se')
  await disabledManager.playBgm('disabled-bgm')
  await disabledManager.playAmbient('disabled-ambient')
  assert.equal(disabledContextFactoryCalls, 0, 'disabled mode must not create an AudioContext')
  assert.equal(disabledFetchCalls, 0, 'disabled mode must not fetch voice, BGM, ambient, lip or SE assets')
  assert.equal(disabledSession.inspect().active_sources, 0)
  assert.equal(disabledSession.inspect().disabled, true)
  assert.equal(disabledManager.inspect().disabled, true)

  {
    let scheduledCallback = null
    function browserLikeSetTimer(callback) {
      assert.equal(this, undefined, 'browser timer must be called without an AudioManager receiver')
      scheduledCallback = callback
      return 'browser-timer'
    }
    function browserLikeClearTimer() {
      assert.equal(this, undefined, 'browser clearTimer must be called without an AudioManager receiver')
    }
    const timerManager = new AudioManager({
      audioSession: disabledSession,
      setTimer: browserLikeSetTimer,
      clearTimer: browserLikeClearTimer,
    })
    const timer = timerManager._scheduleCleanup(() => {}, 10)
    assert.equal(timer, 'browser-timer')
    assert.equal(typeof scheduledCallback, 'function')
    timerManager.dispose()
  }
} finally {
  globalThis.fetch = originalFetch
  disabledVoicePlayer.dispose()
  disabledManager.dispose()
  await disabledSession.dispose()
}

const [appSource, homeSource, viewerSource, voicePlayerSource, audioManagerSource] = await Promise.all([
  readFile(new URL('../src/App.vue', import.meta.url), 'utf8'),
  readFile(new URL('../src/components/archive/ArchiveImmersiveHome.vue', import.meta.url), 'utf8'),
  readFile(new URL('../src/core/StoryViewer.vue', import.meta.url), 'utf8'),
  readFile(new URL('../src/core/useVoicePlayer.js', import.meta.url), 'utf8'),
  readFile(new URL('../src/core/AudioManager.js', import.meta.url), 'utf8'),
])
assert.doesNotMatch(viewerSource, /prepareStepAudio:|voice-preparing|voicePending/, 'audio must not participate in scene readiness or frame hold')
assert.match(viewerSource, /runtimeReadinessStatus\.value !== 'playable'/, 'scene loading must reject manual advance')
assert.match(viewerSource, /new StoryAudioSession/)
assert.match(viewerSource, /voice_player: voicePlayer.getDiagnostics\(\)/)
assert.match(viewerSource, /setStoryRuntimePaused\(\{ reasons: runtimePauseReasons/)
assert.match(viewerSource, /new AudioManager\(\{ audioSession: storyAudioSession \}\)/)
assert.match(viewerSource, /audioSession: storyAudioSession/)
assert.match(viewerSource, /const NO_AUDIO = URL_FLAGS\.get\('noAudio'\) === '1'/)
assert.match(viewerSource, /const NO_VOICE = NO_AUDIO \|\| URL_FLAGS\.get\('noVoice'\) === '1'/)
assert.match(appSource, /const NO_AUDIO = URL_FLAGS\.get\('noAudio'\) === '1'/)
assert.match(appSource, /:no-audio="NO_AUDIO"/)
assert.match(appSource, /const\s*\{[^}]*\bview\b[^}]*\}\s*=\s*useArchiveNavigationState\((?:\{[^}]*\})?\)/, 'App takes view from the navigation state')
assert.equal(useArchiveNavigationState().view.value, '__boot__', 'startup must not mount audible home before route restoration')
// Route-specific loading is verified by verify-archive-startup-route. The
// audio safety boundary is the non-audible __boot__ view until restoration,
// not a global loading overlay (bootstrap routes deliberately avoid it).
assert.match(homeSource, /new StoryAudioSession\(\{ disabled: props\.noAudio, masterVolume: homeAudioPreferences\.master, busVolumes: homeAudioPreferences \}\)/)
assert.match(homeSource, /audioSession: homeAudioSession/)
assert.doesNotMatch(voicePlayerSource, /new \(window\.AudioContext/)
assert.doesNotMatch(audioManagerSource, /new \(window\.AudioContext/)

console.log('Story audio session verification passed.')
console.log('  100-cycle BGM/Ambient crossfade, capture/restore, visibility/overlay pause, stale voice/BGM/Ambient loads, bounded sources, timer cleanup and noAudio network isolation covered.')
