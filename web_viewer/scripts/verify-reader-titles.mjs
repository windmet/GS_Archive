import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { createReaderTitleRepository } from '../src/data/ReaderTitleRepository.js'
import { createBoundedTextTransport } from '../src/utils/BoundedTextTransport.js'
import { readerHeadingOwner, readerChapterLabel, readerSegmentLabel, readerStoryTitle, readerTitle, validateReaderTitles, validateReaderTitleShard, READER_TITLE_BYTE_BUDGET } from '../src/presentation/ReaderTitle.js'
const indexBytes = fs.readFileSync(new URL('../public/translations/zh-CN/reader-titles.json',import.meta.url))
const index = validateReaderTitles(JSON.parse(indexBytes))
const payloads = new Map([['/reader-titles.json', indexBytes]])
assert.ok(indexBytes.length < READER_TITLE_BYTE_BUDGET, 'optional title index stays below 128 KiB')
for (const [key, descriptor] of Object.entries(index.shards || {})) {
  const bytes = fs.readFileSync(new URL(`../public/translations/zh-CN/${descriptor.file}`,import.meta.url))
  payloads.set(`/${descriptor.file}`,bytes)
  assert.ok(bytes.length < READER_TITLE_BYTE_BUDGET, 'each optional binding shard stays below 128 KiB')
  assert.equal(bytes.length, descriptor.bytes)
  assert.equal(`sha256:${createHash('sha256').update(bytes).digest('hex')}`,descriptor.sha256)
  const shard = validateReaderTitleShard(JSON.parse(bytes),index,key)
  for (const [id, binding] of Object.entries(shard.documents)) {
    assert.ok(!Object.hasOwn(index.documents,id),'a document has only one binding')
    index.documents[id]=binding
  }
}
const manifest = JSON.parse(fs.readFileSync(new URL('../public/data/reading/manifest.json',import.meta.url)))
// The reader looks titles up before substituting the user's producer name.
const ready = manifest.entries.filter(entry => entry.status === 'ready')
for (const [domain, expected] of [['birthday', 152], ['card_scenarios', 340]]) {
  const entries = ready.filter(entry => entry.domain === domain)
  assert.equal(entries.length, expected)
  for (const entry of entries) {
    const binding = index.documents[entry.document_id]
    assert.equal(binding.opening.source.split('\n')[0], entry.title)
    assert.equal(readerTitle(index, entry, entry.title), binding.opening.text.split('\n')[0])
    assert.equal(readerTitle(index, entry, entry.title, 'ja-JP'), entry.title)
    assert.equal(readerTitle(index, {...entry,sha256:'stale'}, entry.title), entry.title)
    assert.equal(readerTitle(index, entry, 'unrelated'), 'unrelated')
  }
}
for (const entry of ready) {
  const owner = readerHeadingOwner(entry, ready)
  const binding = index.documents[owner.document_id]
  assert.ok(binding && binding.revision === owner.sha256, entry.document_id)
  assert.equal(owner.logical_id, entry.logical_id)
  assert.equal(owner.title, entry.title)
  const text = readerTitle(index, owner, entry.title)
  assert.ok(text && !/[ぁ-ヿ]/u.test(text.replaceAll('●●●●プロデューサー','')), entry.document_id)
}
// A telephone has a separate communication title. Never confuse it with the
// opening line that remains available to fallbacks and source projections.
const contexts = JSON.parse(fs.readFileSync(new URL('../src/data/readerContext.json',import.meta.url)))
const callTitles = JSON.parse(fs.readFileSync(new URL('../public/translations/zh-CN/archive-general/card-lines.json',import.meta.url))).entries['call-title'].title
for (const entry of ready) {
  if (entry.domain === 'card_scenarios') {
    const [speaker, source] = contexts.calls[entry.source_file]
    assert.ok(speaker && callTitles[source], entry.document_id)
  }
  if (entry.domain === 'event') {
    const binding = index.documents[readerHeadingOwner(entry, ready).document_id]
    assert.equal(contexts.events[entry.logical_id], (binding.record || index.titles[binding.title]).source)
  }
  if (entry.domain === 'idol_story') assert.ok(contexts.personal[entry.directory_id]?.[1])
}
assert.equal(callTitles[contexts.calls['001tom_307_2_3_001_07_09_a.json'][1]], '抓住胜利！')
const winter = ready.find(entry => entry.document_id === '1_x_021jun_1_8_021_01')
const producer = {entry:winter, label:'プロデューサー 誕生日エピソード'}
assert.equal(readerSegmentLabel(producer, null, 'zh-CN'), '制作人生日问候')
assert.equal(readerSegmentLabel(producer, null, 'ja-JP'), producer.label)
const extra = {label:'新年の抱負',title:'新年の抱負'}
assert.equal(readerChapterLabel(extra, 'zh-CN'), '')
assert.equal(readerSegmentLabel({...extra,entry:{domain:'extra'}}, () => '新年的抱负', 'zh-CN'), '新年的抱负')
const seasonal = manifest.entries.filter(entry=>entry.domain==='seasonal')
assert.equal(seasonal.length,306)
assert(seasonal.every(entry=>index.documents[entry.document_id]?.record?.unit_id.startsWith('metadata:v1:seasonal-title:title:')),'all seasonal metadata headings have explicit source-bound translations')
for(const entry of seasonal)assert.equal(readerTitle(index,{...entry,domain:'main'},entry.title),entry.title,'seasonal metadata never leaks to another domain')
for(const entry of seasonal) {
  assert.equal(readerTitle(index,{document_id:entry.document_id,sha256:entry.sha256},entry.title),index.documents[entry.document_id].record.text,'seasonal directory and chapter-picker projections use the same source-bound translation')
  const changed=`${entry.title}（改）`
  assert.equal(readerTitle(index,{...entry,title:changed},changed),changed,'a changed manifest title cannot reuse the old metadata translation even at the same Reader revision')
}
const seasonalRecord=index.documents[seasonal[0].document_id].record
assert.throws(()=>validateReaderTitles({...index,documents:{[seasonal[0].document_id]:{revision:seasonal[0].sha256,record:{...seasonalRecord,source_hash:'sha256:'+'0'.repeat(64)}}}}),'metadata identity must match its source hash')
for (const id of Object.keys(index.documents)) {
  const entry = manifest.entries.find(item=>item.document_id===id)
  const binding = index.documents[id], translated = binding.record || index.titles[binding.title]
  if (!translated) {
    assert.ok(binding.opening, `${id}: binding without title must carry an opening line`)
    continue
  }
  if (entry.domain === 'work' && translated.source === 'お仕事開始') {
    assert.equal(binding.opening.source.split('\n')[0], entry.title)
    assert.equal(readerTitle(index,entry,entry.title), binding.opening.text.split('\n')[0])
  } else assert.equal(readerTitle(index,entry,entry.title),translated.text)
  if (binding.record) {
    if (binding.record.unit_id.startsWith('metadata:v1:seasonal-title:title:')) {
      assert.equal(entry.domain,'seasonal')
      assert.equal(binding.record.source,entry.title)
      assert.equal(binding.record.source_hash,`sha256:${createHash('sha256').update(entry.title).digest('hex')}`)
      assert.equal(Object.hasOwn(binding,'title'),false)
    } else {
    // A document named by its opening title row: the chapter title the page passes binds too.
    const row = JSON.parse(fs.readFileSync(new URL(`../public/data/reading/${entry.file}`,import.meta.url))).rows.find(item=>item.text_ref?.unit_id===binding.record.unit_id)
    assert.equal(row?.kind,'title',`${id}: inline title is the document's own title row`)
    assert.equal(row.source_text,binding.record.source)
    assert.equal(readerTitle(index,entry,binding.record.source),binding.record.text)
    assert.equal(Object.hasOwn(binding,'title'),false,'an inline title does not also point into the shared list')
    }
  }
  assert.equal(readerTitle(index,entry,entry.title,'ja-JP'),entry.title,'Japanese metadata uses the source heading without changing story reading mode')
  assert.equal(readerTitle(index,{...entry,sha256:'sha256:'+'0'.repeat(64)},entry.title),entry.title,'new document revision does not reuse stale metadata')
  assert.equal(readerTitle(index,entry,'different source'),'different source','same ID cannot translate a different title')
}
assert.equal(readerTitle(index,{document_id:'untranslated'},'原文'),'原文')
assert.throws(()=>validateReaderTitles({...index,documents:{bad:{revision:'invalid',title:0}}}))
assert.throws(()=>validateReaderTitles({...index,documents:{bad:{revision:'sha256:'+'0'.repeat(64),title:0,record:index.titles[0]}}}),'a binding is shared or inline, not both')
assert.throws(()=>validateReaderTitles({...index,documents:{bad:{revision:'sha256:'+'0'.repeat(64),record:{source:'x',text:''}}}}),'an inline title is a full title record')
assert.ok(Object.values(index.documents).filter(binding=>binding.record).length>=500,'documents named by their opening title row are bound')
// Pages that know only the story file (the portal) bind by story id plus the exact source title.
for (const title of index.titles) {
  const story = title.unit_id.split(':')[2]
  assert.equal(readerStoryTitle(index, `${story}.json`, title.source), title.text, `${story}: story-file binding`)
  assert.equal(readerStoryTitle(index, `${story}.json`, `${title.source}x`), `${title.source}x`, 'a different source title keeps its text')
  assert.equal(readerStoryTitle(index, 'other_story.json', title.source), title.source, 'another story does not borrow the title')
  assert.equal(readerStoryTitle(index, `${story}.json`, title.source, 'ja-JP'), title.source, 'the Japanese UI keeps the source')
}
console.log(`Reader translated headings: ${index.titles.length} titles, ${Object.keys(index.documents).length} exact revision bindings, conservative fallback`)

// Real transport + real repository: the portal loads no document-binding shards;
// reading pages load only their needed buckets and preserve integrity/fallback.
const calls = [], url = 'https://titles.test/reader-titles.json?rev=fixture'
let corrupt = false, held = false, release
const transport = createBoundedTextTransport({ maxBytes: READER_TITLE_BYTE_BUDGET,
  fetchImpl: async request => {
    const pathname = new URL(request).pathname
    calls.push(pathname)
    if (held && pathname !== '/reader-titles.json') await new Promise(resolve => { release = resolve })
    const bytes = payloads.get(pathname)
    assert.ok(bytes, `unexpected title request ${pathname}`)
    return new Response(corrupt ? Buffer.concat([bytes,Buffer.from(' ')]) : bytes,
      {headers:{'content-type':'application/json'}})
  },
})
const makeRepository = () => createReaderTitleRepository({url,transport,
  digest: async bytes => `sha256:${createHash('sha256').update(bytes).digest('hex')}`})
const repository = makeRepository()
const shell = await repository.loadIndex()
assert.deepEqual(calls,['/reader-titles.json'])
assert.equal(Object.keys(shell.documents).length,0,'story-only consumers do not eagerly load all bindings')
const ids = Object.keys(index.documents)
const first = ids[0]
const bound = await repository.loadDocument(first)
assert.deepEqual(bound.documents[first],index.documents[first])
assert.equal(calls.length,2,'a reading entry loads exactly one binding shard')
await repository.loadDocument(first)
assert.equal(calls.length,2,'the same binding is reused')
const other = ids.find(id => repository.needsDocument(id))
assert.ok(other,'real corpus spans multiple shards')
const combined = await repository.loadDocument(other)
assert.deepEqual(combined.documents[first],index.documents[first],'loading another shard retains prior bindings')
assert.deepEqual(combined.documents[other],index.documents[other])
const concurrent = makeRepository()
await concurrent.loadIndex()
await Promise.all([concurrent.loadDocument(first),concurrent.loadDocument(other)])
const concurrentIndex = await concurrent.loadDocument(first)
assert.deepEqual(concurrentIndex.documents[first],index.documents[first])
assert.deepEqual(concurrentIndex.documents[other],index.documents[other],'concurrent shards cannot overwrite each other')

transport.clear(); corrupt = true
const retry = makeRepository()
// Corrupt only the shard; the root remains a valid descriptor.
corrupt = false; await retry.loadIndex(); corrupt = true
await assert.rejects(retry.loadDocument(first),/integrity mismatch/)
assert.equal(retry.needsDocument(first),true,'bad bytes do not publish a loaded shard')
corrupt = false
assert.deepEqual((await retry.loadDocument(first)).documents[first],index.documents[first],'failed metadata can be retried')

transport.clear(); held = true
const shared = makeRepository(); await shared.loadIndex()
const owner = new AbortController()
const cancelled = shared.loadDocument(first,{signal:owner.signal}), retained = shared.loadDocument(first)
await new Promise(resolve=>setTimeout(resolve,0))
owner.abort(); release()
await assert.rejects(cancelled,{name:'AbortError'})
assert.deepEqual((await retained).documents[first],index.documents[first],'one consumer leaving does not abort another')
held = false
assert.throws(()=>validateReaderTitles({...JSON.parse(indexBytes),shards:{}}),/shards/)
const unsafe = JSON.parse(indexBytes)
unsafe.shards['00'].file='../outside.json'
assert.throws(()=>validateReaderTitles(unsafe),/shard binding/)
const wrongBucket = JSON.parse(payloads.get('/reader-titles/00.json'))
wrongBucket.key='01'
assert.throws(()=>validateReaderTitleShard(wrongBucket,JSON.parse(indexBytes),'01'),/Misrouted/)
const oversized = createReaderTitleRepository({url,transport:createBoundedTextTransport({maxBytes:READER_TITLE_BYTE_BUDGET,
  fetchImpl:async()=>new Response(' ',{headers:{'content-length':String(READER_TITLE_BYTE_BUDGET+1)}})})})
await assert.rejects(oversized.loadIndex(),/byte budget/)
const synopsesBytes = fs.readFileSync(new URL('../public/translations/zh-CN/story-synopses.json', import.meta.url))
assert.ok(synopsesBytes.length < READER_TITLE_BYTE_BUDGET, 'optional story synopses index stays below 128 KiB')
const synopsesPayload = JSON.parse(synopsesBytes)
assert.equal(synopsesPayload.schema_version, 1)
assert.equal(synopsesPayload.locale, 'zh-CN')
const synopsisValues = Object.values(synopsesPayload.synopses || {})
assert.ok(synopsisValues.length >= 850, `expected at least 850 translated story synopses, got ${synopsisValues.length}`)
assert.ok(synopsisValues.every(text => typeof text === 'string' && text.trim().length > 0), 'every story synopsis entry is a non-empty string')
assert.ok(typeof synopsesPayload.synopses['1_4_001_00'] === 'string' && synopsesPayload.synopses['1_4_001_00'].length > 0, 'main prologue synopsis is indexed')
console.log(`Reader title shards: lazy fetch, exact bytes, retry, shared cancellation, preserved bindings, byte budgets, and ${synopsisValues.length} story synopses passed`)
