import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolveStoryText } from '../src/localization/story/StoryTextResolver.js'
import { validateStoryTranslationOverlay } from '../src/localization/story/TranslationRepository.js'
import { readingSynopsisRow } from '../src/presentation/StorySynopsis.js'

const STORY_SYNOPSIS_BYTE_BUDGET = 128 * 1024
const root = new URL('../public/', import.meta.url)
const hash = bytes => `sha256:${createHash('sha256').update(bytes).digest('hex')}`
const manifest = JSON.parse(await fs.readFile(new URL('data/reading/manifest.json', root), 'utf8'))

const overlays = new Map()
const synopsesMap = new Map()

async function loadOverlay(catalogId) {
  if (overlays.has(catalogId)) return overlays.get(catalogId)
  let overlay = null
  try {
    overlay = JSON.parse(await fs.readFile(new URL(`translations/zh-CN/scenarios/${catalogId}.json`, root), 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  if (overlay && !validateStoryTranslationOverlay(overlay, { scenarioId: catalogId, locale: 'zh-CN' }).valid) {
    throw Error(`Invalid overlay ${catalogId}`)
  }
  overlays.set(catalogId, overlay)
  return overlay
}

for (const entry of manifest.entries) {
  const bytes = await fs.readFile(new URL(`data/reading/${entry.file}`, root))
  if (hash(bytes) !== entry.sha256) throw Error(`Stale Reader ${entry.document_id}`)
  const document = JSON.parse(bytes)
  const row = readingSynopsisRow(document)
  if (!row) continue
  const storyId = document.text_catalog_id || document.scenario_id
  if (!storyId || synopsesMap.has(storyId)) continue
  const overlay = await loadOverlay(storyId)
  if (!overlay) continue
  const overlayEntry = overlay.entries?.[row.text_ref.unit_id]
  const view = resolveStoryText({
    source: row.source_text,
    textRef: row.text_ref,
    overlayEntry,
    preferences: { story_content_mode: 'translation' },
  })
  if (view.translation.available && overlayEntry?.text) {
    synopsesMap.set(storyId, overlayEntry.text)
  }
}

const synopses = Object.fromEntries([...synopsesMap.entries()].sort(([a], [b]) => a.localeCompare(b)))
const payload = { schema_version: 1, locale: 'zh-CN', synopses }
const output = `${JSON.stringify(payload, null, 2)}\n`
if (Buffer.byteLength(output) >= STORY_SYNOPSIS_BYTE_BUDGET) {
  throw Error(`Story synopses index exceeds byte budget (${Buffer.byteLength(output)} bytes)`)
}

const target = new URL('translations/zh-CN/story-synopses.json', root)
if (process.argv.includes('--check')) {
  if (await fs.readFile(target, 'utf8') !== output) {
    throw Error('Story synopses index differs from bound sources')
  }
} else {
  await fs.writeFile(target, output)
}

console.log(`Story synopses: ${synopsesMap.size} translated synopses, ${Buffer.byteLength(output)} bytes (${fileURLToPath(target)})`)
