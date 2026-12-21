/**
 * Client cut waits (data_pipeline/sidem_scenario/native_cuts.py).
 *
 * In StoryView a `wait` closes its cut, and a cut holding only a wait keeps the
 * screen as it is for that long (NextCutWaitCoroutine) before the next cut
 * plays. The compiler records those cuts as `post_wait` on the step before them,
 * or `pre_wait` on the step they lead into (a jump label or a part start).
 * A tap during the wait clears it (OnClickBackgroundPanel zeroes StoryView+0xe4),
 * and so does skip.
 */

const seconds = value => {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : 0
}

/** Seconds to hold between leaving `fromIndex` and entering `toIndex`. */
export function nativeWaitSeconds(steps, fromIndex, toIndex) {
  return seconds(steps?.[fromIndex]?.post_wait) + seconds(steps?.[toIndex]?.pre_wait)
}

/** One pending wait at a time, owned by the step it was started from. */
export function createNativeCutWait({ setTimer = setTimeout, clearTimer = clearTimeout,
  now = () => performance.now(), onChange = () => {} } = {}) {
  let pending = null, paused = false, rate = 1
  function stopClock() {
    if (pending?.timer == null) return
    clearTimer(pending.timer)
    pending.timer = null
    pending.remaining = Math.max(0, pending.remaining - (now() - pending.startedAt) * rate)
  }
  function schedule() {
    const entry = pending
    if (!entry || paused) return
    entry.startedAt = now()
    const timer = setTimer(() => {
      if (entry !== pending || entry.timer !== timer) return
      pending = null
      onChange()
      entry.resume()
    }, entry.remaining / rate)
    entry.timer = timer
  }
  function cancel() {
    if (!pending) return false
    stopClock()
    pending = null
    onChange()
    return true
  }
  return {
    get pending() { return pending != null },
    get step() { return pending?.step ?? null },
    start(step, seconds, resume) {
      cancel()
      pending = { step, seconds, remaining: seconds * 1000, resume }
      schedule()
      onChange()
    },
    setPaused(value) {
      if (paused === value) return
      stopClock()
      paused = value
      schedule()
    },
    setRate(value) {
      if (rate === value || !(value > 0)) return
      stopClock()
      rate = value
      schedule()
    },
    cancel,
    inspect() { return pending ? { pending: true, seconds: pending.seconds } : { pending: false } },
  }
}
