// Story addition amendments (translation/studio/amendments/*-additions.json) record newly
// translated units appended to previously reviewed catalogues (such as _22_e / _23_b gift
// reactions) so historical receipt verifiers can strip them cleanly before replaying term and
// spacing amendments back to the original review receipts.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'

const ROOT = new URL('../../', import.meta.url)
const FOLDER = new URL('translation/studio/amendments/', ROOT)
const digest = bytes => `sha256:${createHash('sha256').update(bytes).digest('hex')}`
const serialize = value => `${JSON.stringify(value, null, 2)}\n`

let cached
/** All story addition amendment files, oldest first. */
export function loadStoryAdditionAmendments() {
  if (!cached) {
    const files = fs.existsSync(FOLDER) ? fs.readdirSync(FOLDER).filter(file => /-additions\.json$/u.test(file)).sort() : []
    cached = files.map(file => ({ file, ...JSON.parse(fs.readFileSync(new URL(file, FOLDER), 'utf8')) }))
    for (const amendment of cached) assert.equal(amendment.schema, 'GS-STORY-ADDITION-AMENDMENT-V1', amendment.file)
  }
  return cached
}

/** Undoes a single story-addition record from current catalogue bytes. */
export function undoStoryAdditionRecord(scenarioId, current, record) {
  assert.equal(digest(current), record.amended_sha256, `Story-addition-amended catalogue changed: ${scenarioId}`)
  const overlay = JSON.parse(current)
  assert.equal(overlay.scenario_id, scenarioId)
  for (const added of record.added_units) {
    const entry = overlay.entries[added.unit_id]
    assert(entry, `Story addition names a missing unit: ${added.unit_id}`)
    assert.equal(entry.source_hash, added.source_hash, `Story addition source drift: ${added.unit_id}`)
    assert(typeof entry.text === 'string' && entry.text.length > 0, `Story addition has empty text: ${added.unit_id}`)
    assert.equal(entry.status, 'draft', `Story addition expected draft status: ${added.unit_id}`)
    delete overlay.entries[added.unit_id]
  }
  const previous = Buffer.from(serialize(overlay))
  assert.equal(digest(previous), record.base_sha256, `Pre-addition catalogue cannot be reconstructed: ${scenarioId}`)
  return previous
}

/** Story catalogue bytes as they were before every story addition amendment (newest undone first). */
export function catalogueBeforeStoryAdditions(scenarioId, bytes, amendments = loadStoryAdditionAmendments()) {
  let current = bytes
  for (const amendment of [...amendments].reverse()) {
    const record = amendment.catalogues.find(item => item.scenario_id === scenarioId)
    if (!record) continue
    current = undoStoryAdditionRecord(scenarioId, current, record)
  }
  return current
}
