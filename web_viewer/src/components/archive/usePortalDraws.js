import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { getCardPortraitThumbUrl, getCardPortraitUrl } from '../../utils/CardAssetResolver.js'
import { createDraw, storyGroup } from '../../presentation/PortalDraw.js'
import index from '../../presentation/portalDrawIndex.json' with { type: 'json' }

const cards = Object.entries(index.portraits).flatMap(([key, ids]) => {
  const [rarity, variant] = key.split(':')
  return ids.map(id => ({ id, rarity, awakened: variant === 'p' }))
})
const stories = index.ranges.flatMap(({ group, page, start, count }) =>
  Array.from({ length: count }, (_, i) => ({ group, page, offset: start + i })))

export function usePortalDraws(props) {
  const globalCardFan = shallowRef([])
  const drawnStory = shallowRef(null)
  const pickCards = createDraw(12)
  const pickStory = createDraw(16)
  const active = computed(() => props.mode === 'global' && props.previewStories.length > 0)
  let owner, timer

  function shuffleCards() {
    globalCardFan.value = pickCards(cards, 3).map(({ id, rarity, awakened }) => ({
      id, rarity, image: { url: getCardPortraitThumbUrl(id, awakened), full: getCardPortraitUrl(id, awakened) },
    }))
  }

  function cancelStory() {
    clearTimeout(timer)
    owner?.abort()
  }

  async function draw(group) {
    if (!active.value || document.hidden) return
    const [pick] = pickStory(group ? stories.filter(row => row.group === group) : stories)
    owner = new AbortController()
    const { signal } = owner
    try {
      const story = await props.loadStoryPreview(pick.page, pick.offset, signal)
      if (signal.aborted) return
      if (storyGroup(story) !== pick.group) throw Error('Portal preview category mismatch')
      drawnStory.value = story
    } catch {
      if (signal.aborted) return
      // A missing catalogue page must not take the rest of the portal down.
      const fallback = props.previewStories.filter(row =>
        (!group || storyGroup(row) === group) && row.id !== drawnStory.value?.id)
      if (fallback.length) drawnStory.value = fallback[Math.floor(Math.random() * fallback.length)]
    }
  }

  function shuffleStory(group = '') {
    cancelStory()
    timer = setTimeout(() => draw(group), 150)
  }

  function syncDraws() {
    if (document.hidden) {
      cancelStory()
      return
    }
    if (!active.value) return
    if (!globalCardFan.value.length) shuffleCards()
    if (!drawnStory.value) void draw('')
  }
  watch(active, enabled => {
    if (enabled) syncDraws()
    else {
      cancelStory()
      globalCardFan.value = []
      drawnStory.value = null
    }
  })
  onMounted(() => {
    document.addEventListener('visibilitychange', syncDraws)
    syncDraws()
  })
  onBeforeUnmount(() => {
    cancelStory()
    document.removeEventListener('visibilitychange', syncDraws)
  })
  return { globalCardFan, shuffleCards, drawnStory, shuffleStory }
}
