import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolveStoryText } from '../src/localization/story/StoryTextResolver.js'
import { validateStoryTranslationOverlay } from '../src/localization/story/TranslationRepository.js'
import { validateReaderTitles, validateReaderTitleShard, readerTitleShardKey, READER_TITLE_BYTE_BUDGET, READER_TITLE_SHARD_COUNT } from '../src/presentation/ReaderTitle.js'
const root = new URL('../public/',import.meta.url)
const hash = bytes => `sha256:${createHash('sha256').update(bytes).digest('hex')}`
const manifest = JSON.parse(await fs.readFile(new URL('data/reading/manifest.json',root),'utf8'))
const profileOverlay = JSON.parse(await fs.readFile(new URL('translations/zh-CN/archive-general/profiles.json',root),'utf8'))
const seasonalTitles = profileOverlay.entries['seasonal-title']?.title || {}
const events = {}
const titles = [], translated = new Map(), chosen = new Map(), ownTitles = new Map(), openings = new Map()
// A work row shows its document's opening line outside the Reader. Its translation rides in the
// document's title shard, which the work page already loads, so the list never downloads documents.
const OPENING_DOMAINS = new Set(['work', 'birthday', 'card_scenarios'])
const loadOverlay = async catalogId => {
  let overlay
  try { overlay = JSON.parse(await fs.readFile(new URL(`translations/zh-CN/scenarios/${catalogId}.json`,root),'utf8')) }
  catch(error) { if(error.code === 'ENOENT') return null; throw error }
  if (!validateStoryTranslationOverlay(overlay,{scenarioId:catalogId,locale:'zh-CN'}).valid) throw Error(`Invalid overlay ${catalogId}`)
  return overlay
}
const translatedRow = (row, overlay) => {
  const view = resolveStoryText({source:row.source_text,textRef:row.text_ref,overlayEntry:overlay.entries[row.text_ref?.unit_id],preferences:{story_content_mode:'translation'}})
  return view.translation.available ? {source:row.source_text,text:view.primary.text,source_hash:row.text_ref.source_hash,unit_id:row.text_ref.unit_id} : null
}
// A document is named by the title row that matches its manifest title. Where none does (extra and
// some event documents carry a synopsis line as their manifest title), its opening title row
// (cmd-000000) names it instead, bound to that document alone.
const leadingTitle = /:cmd-0+:title:000$/u
for (const entry of manifest.entries) {
  const bytes = await fs.readFile(new URL(`data/reading/${entry.file}`,root))
  if (hash(bytes) !== entry.sha256) throw Error(`Stale Reader ${entry.document_id}`)
  const document = JSON.parse(bytes)
  const titleRows = document.rows.filter(row => row.kind === 'title')
  if (entry.status === 'ready' && OPENING_DOMAINS.has(entry.domain)) {
    const opening = document.rows.find(row => row.kind === 'dialogue' || row.kind === 'narration')
    const overlay = opening && await loadOverlay(document.text_catalog_id || document.scenario_id)
    // The overlay text is kept as written (P-name slots unrendered): the page renders it with the
    // reader's own P name through resolveStoryText, as the Reader does.
    const record = overlay && translatedRow(opening, overlay)
    if (record) openings.set(entry.document_id, {...record, text:overlay.entries[opening.text_ref.unit_id].text})
  }
  if (entry.domain === 'event' && entry.episode_label === 'プロローグ') {
    if (!titleRows[0]?.source_text || events[entry.logical_id]) throw Error('Invalid event heading: ' + entry.logical_id)
    events[entry.logical_id] = titleRows[0].source_text
  }
  const exact = titleRows.find(row => row.source_text === entry.title)
  const row = exact || titleRows.find(row => leadingTitle.test(row.text_ref?.unit_id || ''))
  const key = exact || !row ? entry.logical_id : `document:${entry.document_id}`
  chosen.set(entry.document_id, { key, source: row ? row.source_text : entry.title })
  // A seasonal metadata heading has no invented story-text identity. It binds the
  // exact original through the existing General TM namespace and this document revision.
  if (entry.domain === 'seasonal' && seasonalTitles[entry.title]) {
    const sourceHash = hash(entry.title)
    ownTitles.set(entry.document_id, {source:entry.title,text:seasonalTitles[entry.title],source_hash:sourceHash,
      unit_id:`metadata:v1:seasonal-title:title:${sourceHash.slice(7)}`})
    continue
  }
  if (!row) continue
  const overlay = await loadOverlay(document.text_catalog_id || document.scenario_id)
  const record = overlay && translatedRow(row, overlay)
  if (!record) continue
  if (key.startsWith('document:')) { ownTitles.set(entry.document_id, record); continue }
  const existing = translated.get(key)
  if (existing !== undefined && JSON.stringify(titles[existing]) !== JSON.stringify(record) && titles[existing].text !== record.text) throw Error(`Ambiguous chapter title ${key}`)
  if (existing === undefined) { translated.set(key,titles.length); titles.push(record) }
}
const documents = {}
for (const entry of manifest.entries) {
  const { key, source } = chosen.get(entry.document_id)
  const opening = openings.has(entry.document_id) ? {opening:openings.get(entry.document_id)} : {}
  const title = translated.get(key)
  if (ownTitles.has(entry.document_id)) documents[entry.document_id] = {revision:entry.sha256,record:ownTitles.get(entry.document_id),...opening}
  else if (title !== undefined && titles[title].source === source) documents[entry.document_id] = {revision:entry.sha256,title,...opening}
  else if (opening.opening) documents[entry.document_id] = {revision:entry.sha256,...opening}
}
const payloads = {}, shards = {}
for (let n = 0; n < READER_TITLE_SHARD_COUNT; n++) {
  const key = n.toString(16).padStart(2, '0')
  const shardDocuments = Object.fromEntries(Object.entries(documents).filter(([id]) => readerTitleShardKey(id) === key))
  const text = `${JSON.stringify({schema_version:1,locale:'zh-CN',key,documents:shardDocuments},null,2)}\n`
  const bytes = Buffer.byteLength(text)
  if (bytes >= READER_TITLE_BYTE_BUDGET) throw Error(`Reader title shard ${key} exceeds byte budget`)
  shards[key] = {file:`reader-titles/${key}.json`,sha256:hash(text),bytes}
  payloads[key] = text
}
const index = validateReaderTitles({schema_version:2,locale:'zh-CN',titles,documents:{},shards})
for (const [key, text] of Object.entries(payloads)) validateReaderTitleShard(JSON.parse(text), index, key)
const output = `${JSON.stringify(index,null,2)}\n`
if (Buffer.byteLength(output) >= READER_TITLE_BYTE_BUDGET) throw Error('Reader title index exceeds byte budget')
const target = new URL('translations/zh-CN/reader-titles.json',root)
if (process.argv.includes('--check')) {
  if(await fs.readFile(target,'utf8') !== output) throw Error('Reader title index differs from bound sources')
} else await fs.writeFile(target,output)
if (!process.argv.includes('--check')) await fs.mkdir(new URL('translations/zh-CN/reader-titles/',root),{recursive:true})
for (const [key, text] of Object.entries(payloads)) {
  const file = new URL(`translations/zh-CN/${shards[key].file}`,root)
  if (process.argv.includes('--check')) {
    if (await fs.readFile(file,'utf8') !== text) throw Error(`Reader title shard ${key} differs from bound sources`)
  } else await fs.writeFile(file,text)
}
console.log(`Reader titles: ${titles.length} translated titles, ${Object.keys(documents).length} document bindings, ${openings.size} opening lines, ${Buffer.byteLength(output)} bytes (${fileURLToPath(target)})`)

// Keep original metadata available even in Japanese mode without loading the
// full communication and idol masters. Translations stay in the existing shards.
const master = async name => JSON.parse(await fs.readFile(new URL(`data/masterdata/${name}_index.json`, root), 'utf8'))
const calls = {}, personal = {}, work = {}
for (const call of Object.values((await master('mobile_archive')).scenarios)) {
  if (call.kind !== 'idol_phone' || !call.compiled_file) continue
  if (calls[call.compiled_file]) throw Error('Ambiguous call: ' + call.compiled_file)
  calls[call.compiled_file] = [call.idol_name, call.title]
}
for (const idol of (await master('idol_episode')).chapters) {
  for (const section of idol.sections) personal['idol-story-section:' + section.id] = [idol.idol_name, section.name]
}
for (const idol of (await master('work_story')).idols) {
  for (const scene of [...idol.scene_lines, ...idol.short_stories]) {
    if (scene.compiled_file) work[scene.compiled_file] = [idol.display_name, scene.kind]
  }
}
for (const entry of manifest.entries.filter(entry => entry.status === 'ready')) {
  const context = {card_scenarios:calls[entry.source_file], idol_story:personal[entry.directory_id], work:work[entry.source_file]}
  if (Object.hasOwn(context, entry.domain) && !context[entry.domain]?.every(Boolean)) throw Error('Missing reader context: ' + entry.document_id)
}
const contextFile = new URL('../src/data/readerContext.json',import.meta.url)
const contextText = JSON.stringify({events, calls, personal, work}, null, 2) + '\n'
if (process.argv.includes('--check')) {
  if (await fs.readFile(contextFile,'utf8') !== contextText) throw Error('Reader contexts differ from source metadata')
} else await fs.writeFile(contextFile,contextText)
