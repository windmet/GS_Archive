export function storyGroup(row) {
  if (['main', 'event'].includes(row.domain)) return row.domain
  return ['idol_story', 'card_scenarios', 'work', 'birthday'].includes(row.domain) ? 'personal' : 'other'
}

// A partial Fisher-Yates draw, excluding recent picks while leaving enough candidates for a full hand.
export function createDraw(historySize, random = Math.random) {
  let recent = []
  return (pool, size = 1) => {
    const count = Math.min(size, pool.length)
    const excluded = recent.filter(item => pool.includes(item))
    // When a category is small, let the oldest choices back in first.
    const skip = new Set(excluded.slice(Math.max(0, excluded.length + count - pool.length)))
    const available = pool.filter(item => !skip.has(item))
    const picks = []
    while (picks.length < count) {
      const index = Math.floor(random() * available.length)
      picks.push(available[index])
      available[index] = available.at(-1)
      available.pop()
    }
    if (historySize) recent = recent.concat(picks).slice(-historySize)
    return picks
  }
}
