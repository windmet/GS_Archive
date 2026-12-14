// node scripts/lib/portal-draw-index.mjs <read-model candidate root>
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { storyGroup } from '../../src/presentation/PortalDraw.js'

export function portalDrawIndex(root) {
  const read = file => JSON.parse(readFileSync(file, 'utf8'))
  const bootstrap = read(join(root, 'bootstrap.inline.json'))
  const load = descriptor => read(join(root, 'pages', descriptor.url)).data
  const pages = domain => load(bootstrap.domains[domain]).pages.map(page => load(page).rows)
  // Group portrait IDs by rarity and variant, so URLs are resolved only for the three visible cards.
  const portraits = {}
  for (const row of pages('cards').flat()) {
    const { normal_portrait, awakened_portrait } = row.asset_status
    if (!normal_portrait && !awakened_portrait) continue
    const awakened = awakened_portrait && !(row.single_state && normal_portrait)
    const key = row.rarity + (awakened ? ':p' : ':base')
    portraits[key] ||= []
    portraits[key].push(row.resource_id)
  }
  // Consecutive eligible rows share a range. Store neither synopsis text nor a second story catalogue.
  const ranges = []
  pages('stories').forEach((rows, page) => rows.forEach((row, offset) => {
    if (!row.exists) return
    const group = storyGroup(row)
    const last = ranges.at(-1)
    if (last && last.group === group && last.page === page && last.start + last.count === offset) last.count++
    else ranges.push({ group, page, start: offset, count: 1 })
  }))
  return { portraits, ranges }
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('../../src/presentation/portalDrawIndex.json', import.meta.url),
    JSON.stringify(portalDrawIndex(process.argv[2])) + '\n')
}
