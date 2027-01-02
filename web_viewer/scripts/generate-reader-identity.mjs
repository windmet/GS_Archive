import fs from 'node:fs'
import assert from 'node:assert/strict'
import { buildBirthdayStoryDomainIdentity } from '../src/data/storyDomainIdentityIndex.js'

const read = file => JSON.parse(fs.readFileSync(new URL('../public/data/' + file + '.json', import.meta.url)))
const master = file => read('masterdata/' + file)
const entries = read('reading/manifest').entries.filter(entry => entry.status === 'ready')
const birthday = buildBirthdayStoryDomainIdentity(master('story_catalog'), master('idol_unit_dictionary'),
  master('speaker_dictionary'), master('birthday_story_semantic_index'))
const birthdays = {}, documents = {}, extra = {}
for (const entry of entries.filter(e => e.domain === 'extra')) {
  extra[entry.source_file] = {document_id:entry.document_id, sha256:entry.sha256}
}
for (const { masterId, subject, series, compiledFile } of birthday.logicalEntries) {
  assert.ok(subject.code && ['producer', 'idol'].includes(series.target) && series.seriesNumber > 0)
  assert.ok(!birthdays[masterId])
  birthdays[masterId] = { code:subject.code, target:series.target, year:series.seriesNumber }
  for (const entry of entries.filter(e => e.domain === 'birthday' && e.source_file === compiledFile)) {
    assert.ok(!documents[entry.document_id])
    documents[entry.document_id] = { birthday:masterId, file:compiledFile }
  }
}
for (const idol of master('idol_episode_index').chapters) {
  for (const section of idol.sections) for (const ep of section.episodes) {
    const matches = entries.filter(e => e.domain === 'idol_story' && e.directory_id === 'idol-story-section:' + section.id &&
      e.parent_file === ep.compiled_file && e.source_file === 'episodes/' + ep.resource_id + '.json')
    if (!matches.length && !ep.compiled_exists) continue
    assert.equal(matches.length, 1, 'Ambiguous personal story ' + ep.id)
    const id = matches[0].document_id
    assert.ok(!documents[id])
    documents[id] = { idol:idol.idol_code, section:String(section.id), episode:String(ep.id), file:matches[0].source_file }
  }
}
for (const entry of entries) if (['birthday','idol_story'].includes(entry.domain)) assert.ok(documents[entry.document_id], entry.document_id)
const file = new URL('../src/data/readerIdentity.json', import.meta.url)
const group = items => Object.entries(items).map(([id,value]) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(value)).join(',\n')
const output = '{\n  "birthdays": {\n' + group(birthdays) + '\n  },\n  "documents": {\n' + group(documents) + '\n  },\n  "extra": {\n' + group(extra) + '\n  }\n}\n'
if (process.argv.includes('--check')) assert.equal(fs.readFileSync(file,'utf8') === output, true, 'Regenerate reader identity')
else fs.writeFileSync(file,output)
console.log('Reader identity:', Object.keys(birthdays).length, 'birthday entries,', Object.keys(documents).length, 'document routes')
