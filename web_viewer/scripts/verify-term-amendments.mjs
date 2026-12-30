// Term backfills (translation/studio/amendments/*-terms.json) must stay replayable: every story edit
// undoes to its logged base bytes, every TM edit is live and source-bound, and each edit names
// approved registry terms whose forbidden renderings it no longer contains.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { loadTermAmendments, catalogueBeforeTermAmendments, memoryBeforeTermAmendments } from './lib/term-amendments.mjs'
import { loadStoryAdditionAmendments } from './lib/story-addition-amendments.mjs'
import { readMemory } from './lib/translation-memory.mjs'
import { loadTermRegistry, matchable } from './lib/term-registry.mjs'
import { validateStoryTranslationOverlay } from '../src/localization/story/TranslationRepository.js'
import { validateProducerAddressingOverlay } from '../src/localization/story/ProducerAddressing.js'

const amendments = loadTermAmendments()
assert(amendments.length, 'No term amendments found')
const registry = loadTermRegistry()
const approved = new Map(registry.terms.filter(entry => entry.status === 'approved').map(entry => [entry.id, entry]))
const forbiddenOf = id => { const entry = approved.get(id); return [...(entry.forbidden_zh || []), ...(entry.family || []).flatMap(form => form.forbidden_zh || [])] }
const checkEdit = (edit, label) => {
  assert.notEqual(edit.before, edit.after, `No-op term edit ${label}`)
  assert(edit.terms?.length, `Term edit names no terms ${label}`)
  for (const id of edit.terms) {
    assert(approved.has(id), `Term edit names an unapproved term ${id} ${label}`)
    for (const bad of forbiddenOf(id)) assert(!edit.after.includes(bad), `Term edit keeps forbidden ${bad} ${label}`)
  }
}

// Content first, so a bad edit is named for what it says rather than for failing to replay.
for (const amendment of amendments) {
  for (const record of amendment.story) for (const edit of record.edits) checkEdit(edit, edit.unit_id)
  for (const edit of amendment.memory) checkEdit(edit, edit.key)
}

let story = 0
// A catalogue amended by several files replays through every newer file first, so each record is
// checked against the chain that ends at its own file.
for (const [index, amendment] of amendments.entries()) for (const record of amendment.story) {
  const bytes = fs.readFileSync(`public/translations/zh-CN/scenarios/${record.scenario_id}.json`)
  const chain = [amendment, ...amendments.slice(index + 1)]
  catalogueBeforeTermAmendments(record.scenario_id, bytes, chain)
  // A forged before text, or drifted live bytes, must not reconstruct.
  const forged = structuredClone(amendment)
  forged.story.find(item => item.scenario_id === record.scenario_id).edits[0].before += '别的文字'
  assert.throws(() => catalogueBeforeTermAmendments(record.scenario_id, bytes, [forged, ...chain.slice(1)]), `forged before accepted ${record.scenario_id}`)
  assert.throws(() => catalogueBeforeTermAmendments(record.scenario_id, Buffer.from(`${bytes} `), chain), `drifted bytes accepted ${record.scenario_id}`)
  story += record.edits.length
}

const memory = readMemory(process.cwd())
memoryBeforeTermAmendments(memory)
let tm = 0
for (const amendment of amendments) for (const edit of amendment.memory) {
  const entry = memory.get(edit.key)
  assert.equal(entry.kind, edit.kind, `Term edit kind drift ${edit.key}`)
  assert.equal(entry.field, edit.field, `Term edit field drift ${edit.key}`)
  tm++
}
const drifted = new Map(memory)
const [first] = amendments[0].memory
drifted.set(first.key, { ...memory.get(first.key), translation: `${first.after}。` })
assert.throws(() => memoryBeforeTermAmendments(drifted), 'a TM entry edited after the backfill must not replay')

const additions = loadStoryAdditionAmendments()
const episodeCache = new Map()
const loadEpisode = partId => {
  if (!episodeCache.has(partId)) {
    episodeCache.set(partId, JSON.parse(fs.readFileSync(`public/data/compiled/episodes/${partId}.json`, 'utf8')))
  }
  return episodeCache.get(partId)
}
const compact = text => String(text).normalize('NFKC').replace(/\s+/gu, '')
const approvedChecks = []
for (const entry of registry.terms.filter(item => item.status === 'approved')) {
  for (const form of [entry, ...(entry.family || [])]) {
    const forbidden = [...(form.forbidden_zh || []), ...(form === entry ? [] : entry.forbidden_zh || [])]
    const src = form.src.filter(matchable)
    if (src.length && forbidden.length) {
      approvedChecks.push({ id: entry.id, src, forbidden, speakers: entry.scope?.speakers || null })
    }
  }
}

let additionCatalogues = 0
let additionUnits = 0
let compiledChecked = 0
let compiledSkipped = 0
for (const [index, amendment] of additions.entries()) {
  const chain = [amendment, ...additions.slice(index + 1)]
  const newerTerms = amendments.filter(item => item.file > amendment.file)
  for (const record of amendment.catalogues) {
    const bytes = fs.readFileSync(`public/translations/zh-CN/scenarios/${record.scenario_id}.json`)
    catalogueBeforeTermAmendments(record.scenario_id, bytes, newerTerms, chain)
    assert.throws(() => catalogueBeforeTermAmendments(record.scenario_id, Buffer.from(`${bytes} `), newerTerms, chain), `drifted addition bytes accepted ${record.scenario_id}`)
    const overlay = JSON.parse(bytes)
    const validation = validateStoryTranslationOverlay(overlay, { scenarioId: record.scenario_id, locale: 'zh-CN' })
    assert(validation.valid, `Invalid overlay ${record.scenario_id}: ${validation.errors.join('; ')}`)
    for (const added of record.added_units) {
      const entry = overlay.entries[added.unit_id]
      assert(entry, `Added unit ${added.unit_id} missing in ${record.scenario_id}`)
      assert.equal(entry.source_hash, added.source_hash, `Overlay source_hash mismatch for ${added.unit_id}`)
      const translated = entry.text
      assert(typeof translated === 'string' && translated.length > 0, `Empty translation for ${added.unit_id}`)
      if (added.reused_from) {
        const reused = overlay.entries[added.reused_from]
        assert(reused, `Reused unit ${added.reused_from} missing in ${record.scenario_id}`)
        assert.equal(reused.source_hash, added.source_hash, `Reused source_hash mismatch for ${added.unit_id}`)
        assert.equal(translated, reused.text, `Reused text mismatch for ${added.unit_id}`)
      }
      const episodePath = `public/data/compiled/episodes/${added.part_id}.json`
      if (fs.existsSync(episodePath)) {
        const episode = loadEpisode(added.part_id)
        const step = episode.steps.find(item => item.dialogue?.text_ref?.unit_id === added.unit_id)
        assert(step, `Added unit ${added.unit_id} missing from compiled episode ${added.part_id}`)
        assert.equal(step.dialogue.text_ref.source_hash, added.source_hash, `Source hash mismatch for ${added.unit_id}`)
        assert(validateProducerAddressingOverlay(step.dialogue.source_text, translated), `Producer addressing mismatch for ${added.unit_id}`)
        const speakerId = step.dialogue.speaker_identity?.entity_id || step.chara_id || ''
        const sourceCompact = compact(step.dialogue.source_text)
        for (const check of approvedChecks) {
          if (check.speakers && !check.speakers.includes(speakerId)) continue
          if (!check.src.some(src => sourceCompact.includes(compact(src)))) continue
          for (const bad of check.forbidden) {
            assert(!translated.includes(bad), `Added unit ${added.unit_id} uses forbidden rendering "${bad}" for ${check.id}`)
          }
        }
        compiledChecked++
      } else {
        compiledSkipped++
      }
      additionUnits++
    }
    additionCatalogues++
  }
}

console.log(`Term amendments: ${amendments.length} file(s), ${story} story units and ${tm} TM entries replay to their pre-backfill bytes; no edit keeps a forbidden rendering; ${additions.length} addition file(s), ${additionCatalogues} catalogues, ${additionUnits} added units verified${compiledSkipped ? ` (${compiledChecked} compiled checked, ${compiledSkipped} skipped in source-only mode)` : ''}`)
