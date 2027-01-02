import { playerHeadings } from '../src/presentation/PlayerHeadings.js'
import { readerTitle } from '../src/presentation/ReaderTitle.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { readerLocation, birthdayIdentity } from '../src/core/ReaderIdentity.js'
import { readerChapterNavigation, idolStoryChapterNavigation } from '../src/core/ReaderChapterNavigation.js'
import { selectCollectionContinuation } from '../src/core/PlayerEntryRequest.js'
import { readerPosition } from '../src/presentation/ReaderControls.js'
import { readingBranchTree, nodeMedium, branchNote } from '../src/presentation/ReadingBranchTabs.js'
import { projectReadingChoiceRows } from '../src/presentation/ReadingChoiceMetadata.js'
import { buildStoryCatalog } from '../src/data/archiveSelectors.js'
import { buildStoryCollections } from '../src/data/storyCollections.js'
import { buildExtraStoryDomainIdentity, buildBirthdayStoryDomainIdentity } from '../src/data/storyDomainIdentityIndex.js'
import { buildIdolStoryPage } from '../src/data/idolCommunicationSelectors.js'

const read = file => JSON.parse(fs.readFileSync(new URL('../public/data/' + file, import.meta.url)))
const master = name => read('masterdata/' + name + '.json')
const entries = read('reading/manifest.json').entries.filter(e => e.status === 'ready')
const raw = master('story_catalog'), units = master('idol_unit_dictionary'), mobile = master('mobile_archive_index')
const semantics = master('birthday_story_semantic_index'), idolEpisodes = master('idol_episode_index')
const birthdayDomain = buildBirthdayStoryDomainIdentity(raw, units, master('speaker_dictionary'), semantics)
const catalog = buildStoryCatalog(raw, master('story_presentation_index'))
const collections = buildStoryCollections(raw, catalog, {birthdayDomain,idolEpisodes}).filter(c => c.domain === 'birthday')
let birthdays = 0, personal = 0, forks = 0, calls = 0, retry = 0, shared = 0, terminal = 0
const phoneIds = new Set()
for (const collection of collections) {
  const chapters = collection.chapters.map(ch => ({ ...ch,label:'renamed' }))
  const formal = chapters.filter(ch => !ch.canonicalRelation)
  for (const chapter of formal) {
    const file = chapter.episodes[0].file
    const doc = entries.find(e => e.domain === 'birthday' && e.source_file === file)
    const identity = semantics.by_episode_id[chapter.id]
    assert.equal(readerLocation(doc.document_id).storySection, collection.subject.code)
    assert.equal(readerLocation(doc.document_id).story,file)
    assert.equal(birthdayIdentity(chapter).year,identity.series_number)
    const expected = formal.filter(ch => semantics.by_episode_id[ch.id].target === identity.target)
    const nav = readerChapterNavigation({...collection,chapters}, entries, doc.document_id)
    assert.deepEqual(nav.chapters.map(ch=>ch.id), expected.map(ch=>ch.id))
    const queue = selectCollectionContinuation({...collection,chapters},file)
    assert.equal(queue.nextChapter?.id,expected[expected.indexOf(chapter)+1]?.id)
    birthdays++
  }
  if (collection.subject.kind !== 'idol') continue
  const code = collection.subject.code
  const page = buildIdolStoryPage(idolEpisodes, mobile, catalog, units, code, birthdayDomain)
  const readingEntries = entries.filter(e => e.domain === 'idol_story' && readerLocation(e.document_id).idol === code)
  for (const entry of readingEntries) {
    const location = readerLocation(entry.document_id)
    const section = page.sections.find(s => String(s.id) === location.storySection)
    const episode = section.episodes.find(ep => String(ep.id) === location.episode)
    assert.equal(episode.file || episode.compiled_file, entry.source_file)
    const nav = idolStoryChapterNavigation({view:{page,readingEntries}},entry.document_id)
    if (page.sections.length > 1) {
      assert.equal(nav.chapterId, String(section.id))
      assert.ok(nav.chapters.every(ch => ch.documentId && ch.storyFile))
    } else assert.equal(nav,null)
    personal++
  }
}
for (const entry of entries) {
  if (entry.domain === 'event' || entry.domain === 'idol_story') {
    const members = entries.filter(e => entry.directory_id ? e.directory_id === entry.directory_id : e.logical_id === entry.logical_id)
      .sort((a,b) => a.directory_order - b.directory_order)
    const ordinal = Number(entry.episode_label.match(/\d+$/u)?.[0])
    const expected = !ordinal ? '' : ordinal + ' / ' + (entry.domain === 'event' ? 10 : members.filter(e => e.logical_id === entry.logical_id).length)
    assert.equal(readerPosition(members.map(entry => ({entry})),members.indexOf(entry)),expected,entry.document_id)
  }
  const isCall = entry.domain === 'card_scenarios'
  const rows = projectReadingChoiceRows(read('reading/' + entry.file)).map(item => ({ ...item,phoneHeading:isCall }))
  for (const node of readingBranchTree(rows)) {
    if (isCall) assert.equal(nodeMedium(node),'',entry.document_id)
    if (node.kind !== 'branch') continue
    if (isCall) { calls++; phoneIds.add(entry.document_id) }
    else if (node.options[0].choice.row.presentation) assert.equal(nodeMedium(node),node.options[0].choice.row.presentation)
    forks++
    for (const option of node.options) {
      const note = branchNote(option)
      if (option.retry) { assert.match(note,/重答/); retry++ }
      else if (option.terminal) { assert.match(note,/结束/); terminal++ }
      else if (option.shared) { assert.match(note,/相同/); shared++ }
      else assert.equal(note,'')
    }
  }
}
assert.deepEqual([birthdays,personal,forks,calls,phoneIds.size,retry],[152,491,452,257,246,1])
assert.ok(shared && terminal)
console.log('Reader identity, chapter membership, progress and branch semantics verified', {birthdays,personal,forks,calls,retry,shared,terminal})

// Exercise raw queue names from the real catalog, including the completion card
// for 040ren. Changing presentation must never rewrite playback targets.
const translations = file => JSON.parse(fs.readFileSync(new URL('../public/translations/zh-CN/' + file, import.meta.url)))
const index = translations('reader-titles.json')
for (const {file} of Object.values(index.shards)) Object.assign(index.documents,translations(file).documents)
const translate = (entry,source) => readerTitle(index,entry,source)
let previews = 0
const extras = new Set()
for (const collection of buildStoryCollections(raw,catalog,{birthdayDomain,idolEpisodes,extraDomain:buildExtraStoryDomainIdentity(raw)})) {
  if (!['birthday','extra'].includes(collection.domain)) continue
  for (const chapter of collection.chapters.filter(ch => !ch.canonicalRelation)) {
    const episode = chapter.episodes[0]
    const queue = selectCollectionContinuation(collection,episode.file)
    const snapshot = {currentKey:'active',entries:[{...episode,entryKey:'active'}]}
    const target = queue.nextChapter && {kind:'chapter',...queue.nextChapter}
    const before = JSON.stringify([snapshot,target])
    const labels = playerHeadings(snapshot,queue,target,'zh-CN',translate)
    for (const label of [labels.position.title,labels.snapshot.entries[0].label,labels.nextTarget?.preview]) {
      if (label) assert.doesNotMatch(label,/[ぁ-ヿ]/u,episode.file)
    }
    assert.equal(JSON.stringify([snapshot,target]),before)
    if (collection.domain === 'extra') extras.add(episode.file)
    if (collection.domain === 'birthday' && target?.available) {
      previews++
      assert.equal(labels.position.badge,'第1年')
      assert.match(labels.nextTarget.preview,/制作人生日.*第2年$/)
      if (collection.subject.code === '040ren') assert.equal(labels.nextTarget.preview,'制作人生日 · 第2年')
    }
  }
}
assert.equal(previews,51)
assert.equal(extras.size,45)
console.log('ADV title projections verified', {previews,extras:extras.size})
