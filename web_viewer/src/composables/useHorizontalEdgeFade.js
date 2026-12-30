import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'

/**
 * Tracks horizontal overflow on a scrollable strip and sets `data-fade`
 * to `none` | `left` | `right` | `both` so CSS mask-image can reveal scrollability
 * without abruptly clipping glyphs at the container edge.
 */
export function useHorizontalEdgeFade(elRef, watchSources = []) {
  let observer = null
  let bound = null

  function update() {
    const el = elRef.value
    if (!el?.dataset) return
    const max = el.scrollWidth - el.clientWidth
    if (max <= 1) {
      el.dataset.fade = 'none'
      return
    }
    const left = el.scrollLeft > 1
    const right = max - el.scrollLeft > 1
    el.dataset.fade = left && right ? 'both' : left ? 'left' : right ? 'right' : 'none'
  }

  function bind() {
    const el = elRef.value
    if (bound === el) {
      update()
      return
    }
    if (bound) {
      bound.removeEventListener?.('scroll', update)
      observer?.unobserve?.(bound)
      bound = null
    }
    if (!el) return
    bound = el
    el.addEventListener?.('scroll', update, { passive: true })
    if (typeof ResizeObserver !== 'undefined') {
      observer ||= new ResizeObserver(update)
      observer.observe(el)
    }
    update()
  }

  onMounted(() => nextTick(bind))
  watch(elRef, () => nextTick(bind), { flush: 'post' })
  if (watchSources.length) {
    watch(watchSources, () => nextTick(update), { flush: 'post' })
  }
  onBeforeUnmount(() => {
    bound?.removeEventListener?.('scroll', update)
    observer?.disconnect?.()
    bound = null
    observer = null
  })

  return { updateEdgeFade: update }
}
