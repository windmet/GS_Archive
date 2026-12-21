import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { computed, ref } from 'vue'
import { createNativeCutWait, nativeWaitSeconds } from '../src/core/story-runtime/NativeCutWait.js'
import { finiteBranchNextIndex, finiteChoiceTargetIndex } from '../shared/story/FiniteBranchFlow.js'
import { messageDelayMs } from '../src/core/story-runtime/NativeMessageTiming.js'
import { nativeDialogueTiming } from '../src/core/story-runtime/NativeDialogueTiming.js'
import { PlaybackModeController } from '../src/core/story-runtime/PlaybackModeController.js'
import { useStepSceneEffects } from '../src/core/useStepSceneEffects.js'

// Wait-only client cuts (compiled post_wait / pre_wait) hold the screen between
// steps. Runs the production StoryViewer handlers with controlled timers.
const source = readFileSync(new URL('../src/core/StoryViewer.vue', import.meta.url), 'utf8')
const handlers = ['goNext', 'tapNext', 'holdNativeCut', 'leaveStep', 'onChoice', 'commitChoice'].map(name => {
  const match = source.match(new RegExp(`\\nfunction ${name}\\([^]*?\\n\\}`))
  assert.ok(match, name)
  return match[0]
}).join('\n')
assert.match(source, /hasBlockingAuto:[^\n]*nativeCutWait\.pending/, 'auto mode waits out a cut wait')
const watcher = source.match(/watch\(currentStep, \(newStep, oldStep\) => \{([\s\S]*?)\n\}\)/)[1]
assert.match(watcher, /nativeCutWait\.cancel\(\)/, 'a step change drops the wait it was holding')
assert.match(source, /onBeforeUnmount\(\(\) => \{[^]*?nativeCutWait\.cancel\(\)/, 'unmount drops a pending wait')
assert.match(source, /getScenario: \(\) => compiledData\.value/, 'transition timers see the holds')

const timers = new Map()
let serial = 0
const setTimer = (fn, ms) => { timers.set(++serial, { fn, ms }); return serial }
const clearTimer = id => timers.delete(id)
const fire = () => { const due = [...timers.values()]; timers.clear(); due.forEach(t => t.fn()) }
const delays = () => [...timers.values()].map(t => t.ms)

function viewer(steps) {
  const index = ref(0)
  const log = []
  const ctx = {
    devMode: ref(false), releaseSoakRecorder: { record() {} },
    compiledData: ref({ steps }), currentStepIndex: index, currentStep: computed(() => steps[index.value]),
    storySpeed: ref(1), autoEnabled: ref(false), autoHeld: ref(false),
    episodeFinished: ref(false), backlogOpen: ref(false), menuOpen: ref(false), viewingOfferOpen: ref(false),
    runtimeReadinessStatus: ref('playable'), titlePaused: ref(false), titleAnimationPending: ref(false),
    titleAdvancePending: null, setTitleAnimationPending() {}, runtimePauseReasons: new Set(),
    storyRuntimeCues: { hasNonSkippable: () => false, cancelCurrentStep() {}, settleCurrentStep: () => false },
    _stopCurrentVoice() {}, markStepRead() {}, recordHistoryStep() {}, leaveRestoredScene() {}, finishEpisode() { log.push('finish') },
    isLastStep: computed(() => index.value === steps.length - 1),
    advanceStep() { index.value++; return true },
    navigateChoice(option) { log.push(option.label); index.value = finiteChoiceTargetIndex({ steps }, index.value, option) },
    playbackController: { skipEnabled: false },
    clearFadeAutoAdvance() {}, nativeCutWait: createNativeCutWait({ setTimer, clearTimer }),
    nativeWaitSeconds, finiteBranchNextIndex, finiteChoiceTargetIndex,
  }
  vm.runInNewContext(handlers, ctx)
  return { ctx, index, log }
}

// A pause freezes the unconsumed part of an authored wait. Only the
// current timer may commit, even if an old callback races a speed change.
{
  let time = 0, commits = 0
  const wait = createNativeCutWait({ setTimer, clearTimer, now: () => time })
  wait.start({}, 1, () => commits++)
  const stale = [...timers.values()][0].fn
  time = 300
  wait.setPaused(true)
  assert.equal(timers.size, 0)
  time = 3300
  wait.setRate(2)
  wait.setPaused(false)
  assert.deepEqual(delays(), [350])
  stale()
  assert.equal(commits, 0)
  fire()
  assert.equal(commits, 1)
}

{
  const timing = text => nativeDialogueTiming({ text, text_cn: '译文' })
  assert.deepEqual(timing('いいですね！'), { revealMs: 480, holdMs: 1500 })
  assert.deepEqual(timing('…　。\n！'), { revealMs: 620, holdMs: 1500 })
  assert.deepEqual(timing('<color=red>あ</color>\r\nい'), { revealMs: 460, holdMs: 1500 })
  assert.equal(timing('あ'.repeat(120)).revealMs, 9600, 'no web-only eight second cap')
  assert.equal(timing(''), null)
  const sample = JSON.parse(readFileSync(new URL('../public/data/compiled/episodes/1_2_038_01_a.json', import.meta.url), 'utf8'))
  const step = sample.steps[7]
  assert.equal(step.dialogue.speaker, '<P>')
  assert.deepEqual(nativeDialogueTiming(step.dialogue), { revealMs: 3900, holdMs: 1500 })
  for (const [rate, expected] of [[1, 5400], [1.5, 4100], [2, 3450]]) {
    let time = 0, advances = 0
    const controller = new PlaybackModeController({
      getStep: () => step, getReadingTime: item => nativeDialogueTiming(item.dialogue),
      onAdvance: () => { advances++ }, now: () => time, setTimer, clearTimer,
    })
    controller.setRate(rate)
    controller.setAuto(true)
    fire()
    assert.equal(controller.inspect().auto_ready_at, expected)
    time = expected - 1
    fire()
    assert.equal(advances, 0)
    time++
    fire()
    assert.equal(advances, 1)
    controller.dispose()
  }
}

// Speech and text run concurrently. An early voice end leaves the rest of
// the balloon time, a late voice end must not start another reading period.
for (const voiceEnd of [400, 4100]) {
  const step = { type: 'adv', dialogue: { text: 'いいですね！', voice: 'sample' } }
  let time = 0, advances = 0
  const controller = new PlaybackModeController({
    getStep: () => step, getReadingTime: item => nativeDialogueTiming(item.dialogue),
    getVoiceState: () => time < voiceEnd ? 'playing' : 'ended',
    onAdvance: () => { advances++ }, now: () => time, setTimer, clearTimer,
  })
  controller.setAuto(true)
  fire()
  const expected = Math.max(1980, voiceEnd)
  time = expected - 1
  fire()
  assert.equal(advances, 0)
  time++
  fire()
  assert.equal(advances, 1)
  controller.dispose()
}

const adv = (id, extra = {}) => ({ step_id: id, type: 'adv', dialogue: { text: `line ${id}` }, ...extra })
{
  // post_wait of the step left + pre_wait of the step entered, then advance.
  const { ctx, index } = viewer([adv(1, { post_wait: 0.5 }), adv(2, { pre_wait: 0.25 }), adv(3)])
  assert.equal(ctx.goNext('user'), 'held')
  assert.equal(index.value, 0, 'the screen stays on the line during the wait')
  assert.deepEqual(delays(), [750])
  assert.equal(ctx.goNext('auto'), 'blocked', 'auto mode waits it out')
  fire()
  assert.equal(index.value, 1)
  assert.equal(ctx.goNext('user'), 'advanced', 'no hold between steps without waits')
}
{
  // A tap during the wait clears it (OnClickBackgroundPanel).
  const { ctx, index } = viewer([adv(1, { post_wait: 2 }), adv(2)])
  assert.equal(ctx.goNext('user'), 'held')
  assert.equal(ctx.goNext('user'), 'advanced')
  assert.equal(index.value, 1)
  assert.equal(timers.size, 0, 'the cleared wait leaves no timer behind')
}
{
  // Story speed shortens the wait (NextCutWaitCoroutine counts deltaTime×speed).
  const { ctx } = viewer([adv(1, { post_wait: 0.5 }), adv(2, { pre_wait: 0.25 }), adv(3)])
  ctx.storySpeed.value = 2
  assert.equal(ctx.goNext('user'), 'held')
  assert.deepEqual(delays(), [375])
  timers.clear()
}
{
  // While auto runs, the first tap on a line holds it there and the next tap moves on
  // (OnClickBackgroundPanel isAutoStop); without auto a tap moves on at once.
  const { ctx, index } = viewer([adv(1), adv(2), adv(3)])
  assert.equal(ctx.tapNext(), 'advanced')
  assert.equal(index.value, 1)
  ctx.autoEnabled.value = true
  assert.equal(ctx.tapNext(), 'held')
  assert.equal(ctx.autoHeld.value, true)
  assert.equal(index.value, 1, 'the held line stays')
  assert.equal(ctx.tapNext(), 'advanced')
  assert.equal(index.value, 2)
}
{
  // The second tap drops the hold at once, even when a cut wait now holds the screen.
  const { ctx, index } = viewer([adv(1, { post_wait: 1 }), adv(2)])
  ctx.autoEnabled.value = true
  assert.equal(ctx.tapNext(), 'held')
  assert.equal(ctx.tapNext(), 'held', 'the cut wait after the line runs')
  assert.equal(ctx.autoHeld.value, false)
  fire()
  assert.equal(index.value, 1)
}
{
  // A tap during a cut wait clears the wait even while auto runs.
  const { ctx, index } = viewer([adv(1, { post_wait: 2 }), adv(2)])
  ctx.goNext('user')
  ctx.autoEnabled.value = true
  assert.equal(ctx.tapNext(), 'advanced')
  assert.equal(index.value, 1)
  assert.equal(ctx.autoHeld.value, false)
  assert.equal(timers.size, 0)
}
{
  // Skip mode never holds.
  const { ctx, index } = viewer([adv(1, { post_wait: 2 }), adv(2)])
  assert.equal(ctx.goNext('skip'), 'advanced')
  assert.equal(index.value, 1)
  assert.equal(timers.size, 0)
}
{
  // An open menu keeps the wait pending; the story resumes after it closes.
  const { ctx, index } = viewer([adv(1, { post_wait: 1 }), adv(2)])
  ctx.goNext('user')
  ctx.menuOpen.value = true
  fire()
  assert.equal(index.value, 0)
  assert.equal(ctx.nativeCutWait.pending, true)
  ctx.menuOpen.value = false
  fire()
  assert.equal(index.value, 1)
}
{
  // A wait started from a step no longer shown does nothing.
  const { ctx, index, log } = viewer([adv(1, { post_wait: 1 }), adv(2), adv(3), adv(4)])
  ctx.goNext('user')
  index.value = 2
  fire()
  assert.equal(index.value, 2)
  assert.deepEqual(log, [])
}
{
  // The last step's hold runs before the episode ends.
  const { ctx, log } = viewer([adv(1, { post_wait: 1 })])
  assert.equal(ctx.goNext('user'), 'held')
  assert.deepEqual(log, [])
  fire()
  assert.deepEqual(log, ['finish'])
}
{
  // A choice holds before the branch it picks (talk branches open with label + wait).
  const choice = { step_id: 1, type: 'choice', options: [{ label: 'a', target_step_id: 2 }, { label: 'b', target_step_id: 3 }] }
  const steps = [choice, adv(2, { pre_wait: 2 }), adv(3)]
  let run = viewer(steps)
  run.ctx.onChoice(choice.options[0])
  assert.deepEqual(run.log, [], 'the choice commits after the wait')
  assert.deepEqual(delays(), [2000])
  fire()
  assert.deepEqual(run.log, ['a'])
  assert.equal(run.index.value, 1)
  run = viewer(steps)
  run.ctx.onChoice(choice.options[0])
  run.ctx.onChoice(choice.options[1])
  assert.deepEqual(run.log, ['a'], 'choosing again skips the wait with the first pick')
  assert.equal(timers.size, 0)
  run = viewer(steps)
  run.ctx.goNext('user')
  assert.deepEqual(run.log, [], 'the background tap is still blocked on a choice')
  run.ctx.onChoice(choice.options[0])
  assert.equal(run.ctx.goNext('user'), 'advanced', 'a tap during the choice wait commits it')
  assert.deepEqual(run.log, ['a'])
  run = viewer(steps)
  run.ctx.playbackController.skipEnabled = true
  run.ctx.onChoice(choice.options[0])
  assert.deepEqual(run.log, ['a'], 'skip commits at once')
  assert.equal(timers.size, 0)
}

// Auto mode stays blocked while the wait is pending.
{
  const wait = createNativeCutWait({ setTimer, clearTimer })
  let advances = 0
  const controller = new PlaybackModeController({
    getStep: () => ({ type: 'adv', dialogue: { text: 'x' } }), getVoiceState: () => 'idle',
    hasBlockingAuto: () => wait.pending, onAdvance: () => { advances++; return 'advanced' },
    setTimer, clearTimer, now: () => 0,
  })
  wait.start({}, 1, () => {})
  controller.setAuto?.(true)
  for (const t of [...timers.values()].filter(t => t.ms !== 1000)) t.fn()
  assert.equal(advances, 0, 'auto does not advance while the cut wait is pending')
  timers.clear()
}

// Mask duration, longer concurrent cues and a following wait are distinct.
for (const [type, key, delay, rate] of [
  ['fadein', 'screen_fade', 0, 1], ['fadeout', 'screen_fade', 1, 2],
  ['slidein', 'screen_slide', 0, 1], ['slideout', 'screen_slide', 0, 2],
]) {
  const steps = [{ step_id: 1, type, state: { [key]: { duration: 0.5, delay } }, post_wait: 1 }, adv(2)]
  const savedSet = globalThis.setTimeout, savedClear = globalThis.clearTimeout
  globalThis.setTimeout = setTimer
  globalThis.clearTimeout = clearTimer
  try {
    const noop = () => {}
    const { ctx, index } = viewer(steps)
    ctx.storySpeed.value = rate
    let blocked = true
    const effects = useStepSceneEffects({ currentStepIndex: index, historyStack: ref([]), isLastStep: computed(() => false),
      spineStageRef: ref(null), audioManager: { stopBgm: noop, stopAmbient: noop }, voicePlayer: { playVoice: noop },
      resetVoiceDedup: noop, isAutoBlocked: () => blocked, getScenario: () => ({ steps }),
      holdNativeCut: ctx.holdNativeCut, getRate: () => rate,
    })
    ctx.clearFadeAutoAdvance = effects.clearFadeAutoAdvance
    timers.clear()
    effects.handleStepChange(steps[0])
    assert.deepEqual(delays(), [(500 + delay * 1000) / rate])
    fire()
    assert.deepEqual(delays(), [50 / rate])
    blocked = false
    fire()
    assert.equal(index.value, 0)
    assert.deepEqual(delays(), [1000 / rate], 'full wait begins after the last blocking cue')
    if (rate === 2) {
      ctx.autoEnabled.value = true
      assert.equal(ctx.tapNext(), 'advanced')
    } else fire()
    assert.equal(index.value, 1)
    assert.equal(timers.size, 0)
    index.value = 0
    effects.handleStepChange(steps[0])
    assert.equal(ctx.goNext('user'), 'held')
    assert.deepEqual(delays(), [1000 / rate], 'manual advance revokes the earlier transition timer')
    fire()
    assert.equal(index.value, 1)
  } finally {
    globalThis.setTimeout = savedSet
    globalThis.clearTimeout = savedClear
  }
}
// Real branch exits in this episode end on a text_disable transition.
// The other answers must never play, even with Auto off.
{
  const data = JSON.parse(readFileSync(new URL('../public/data/compiled/episodes/1_3_10002_01_d.json', import.meta.url), 'utf8'))
  const savedSet = globalThis.setTimeout, savedClear = globalThis.clearTimeout
  globalThis.setTimeout = setTimer
  globalThis.clearTimeout = clearTimer
  try {
    const noop = () => {}
    const { ctx, index } = viewer(data.steps)
    const captures = []
    const effects = useStepSceneEffects({
      currentStepIndex: index, historyStack: ref([]), isLastStep: ref(false),
      spineStageRef: ref(null), audioManager: { inspect: () => ({}), playAmbient: noop, playBgm: noop }, voicePlayer: { playVoice: noop },
      resetVoiceDedup: noop, getScenario: () => data, holdNativeCut: ctx.holdNativeCut,
      beforeStepChange: target => captures.push(target),
    })
    for (const exit of [12, 15, 18]) {
      index.value = exit
      effects.handleStepChange(data.steps[exit])
      fire()
      assert.equal(index.value, 19)
    }
    assert.deepEqual(captures, [19, 19, 19])
    data.steps[13].pre_wait = 4
    data.steps[19].pre_wait = 0.25
    index.value = 12
    effects.handleStepChange(data.steps[12])
    fire()
    assert.deepEqual(delays(), [250], 'wait belongs to the join, not the adjacent answer')
    fire()
    assert.equal(index.value, 19)
  } finally {
    globalThis.setTimeout = savedSet
    globalThis.clearTimeout = savedClear
  }
}

// The same TextAsset name and command number can belong to different idols.
{
  const load = name => JSON.parse(readFileSync(new URL('../public/data/compiled/' + name + '.json', import.meta.url), 'utf8')).steps
  const talk = load('episodes/1_3_10001_01_h')
  assert.deepEqual(talk.slice(43, 46).map(step => messageDelayMs(step)), [0, 500, 1000])
  assert.equal(messageDelayMs({ type: 'talk' }), null)
  // The standalone mobile documents are local media. Exercise their exact
  // published locators on CI, without requiring the ignored compiled corpus.
  const reply = id => ({ type: 'talk', evidence: {
    source_file: `scenariodata/${id}/scenario_2_3_001_01_09_a.json`, command_end: 14,
  } })
  assert.equal(messageDelayMs(reply('001tom_301')), 2000)
  assert.equal(messageDelayMs(reply('028soi_302')), 3000)
  const stamp = { type: 'talk_stamp', duration: 1, post_wait: 2, auto_advance: true,
    evidence: { source_file: 'scenariodata/048mom_302/scenario_2_3_048_02_09_a.json', command_end: 10 } }
  assert.equal(messageDelayMs(stamp), 2000)

  const savedSet = globalThis.setTimeout, savedClear = globalThis.clearTimeout
  globalThis.setTimeout = setTimer
  globalThis.clearTimeout = clearTimer
  try {
    const noop = () => {}
    const steps = [stamp, talk[45], adv(3)]
    const { ctx, index } = viewer(steps)
    ctx.storySpeed.value = 2
    let delivered = 0
    const effects = useStepSceneEffects({
      currentStepIndex: index, historyStack: ref([]), isLastStep: ref(false),
      spineStageRef: ref(null), audioManager: { inspect: () => ({}), playBgm: noop, playAmbient: noop },
      voicePlayer: { playVoice: noop }, resetVoiceDedup: noop, getScenario: () => ({ steps }),
      holdNativeCut: ctx.holdNativeCut, getRate: () => ctx.storySpeed.value,
      onMessageDelivered: () => { delivered++ },
    })
    ctx.stepSceneEffects = effects
    effects.handleStepChange(stamp, null, { deliveryMs: messageDelayMs(stamp) })
    assert.ok(delays().includes(1000))
    fire()
    assert.equal(delivered, 1)
    assert.equal(index.value, 0)
    assert.deepEqual(delays(), [1000], 'stamp post_wait starts after delivery')
    fire()
    assert.equal(index.value, 1)
    effects.handleStepChange(steps[1], stamp, { deliveryMs: messageDelayMs(steps[1]) })
    assert.equal(ctx.goNext('user'), 'settled')
    assert.equal(delivered, 2)
    fire()
    assert.equal(delivered, 2, 'tap reveals once, without skipping the line')
    assert.equal(index.value, 1)
    effects.handleStepChange(steps[1], stamp, { deliveryMs: 900, restore: true })
    assert.equal(effects.transitionWait.pending, false, 'history shows already delivered messages')
    const caption = { type: 'text_time', duration: 1.2 }
    steps[1] = caption
    effects.handleStepChange(caption)
    assert.ok(delays().some(ms => Math.abs(ms - 100000 / 60) < 0.01))
    effects.setTransitionRate(1.5)
    assert.ok(delays().some(ms => Math.abs(ms - 100000 / 60) < 0.01), 'clip ignores speed changes')
    effects.cleanup()
    assert.equal(timers.size, 0)
  } finally {
    globalThis.setTimeout = savedSet
    globalThis.clearTimeout = savedClear
  }
}

assert.match(watcher, /autoHeld\.value = false/, 'moving to another line drops the tap hold')
assert.match(source, /watch\(autoHeld, held => playbackController\?\.setPaused\('tap-hold', held\)\)/, 'the tap hold pauses auto')
assert.match(source, /@click="tapNext"/, 'the dialogue tap goes through tapNext')
console.log('Native cut wait runtime: hold, speed, tap hold, tap/skip/auto, pause, stale step, episode end, choice and transition timer passed')
