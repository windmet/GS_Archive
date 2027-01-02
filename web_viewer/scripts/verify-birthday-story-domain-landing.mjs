import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildStoryCatalog } from '../src/data/archiveSelectors.js'
import { birthdayConnections, isProducerBirthdayChapter } from '../src/data/birthdayTimeline.js'
import { buildIdolStoryPage, groupMobileScenarios } from '../src/data/idolCommunicationSelectors.js'
import { buildStoryCollections } from '../src/data/storyCollections.js'
import { buildBirthdayStoryDomainIdentity } from '../src/data/storyDomainIdentityIndex.js'
import { buildBirthdayStoryDomainIdentity as legacyBirthday } from '../fixtures/story-catalog/legacy-domain-identity-v0.mjs'
import { readArchiveRoute } from '../src/core/archiveRoute.js'
import { verifyStoryLandingNavigation } from './lib/story-navigation-harness.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const readText = relative => readFile(path.join(root, relative), 'utf8')
const readJson = relative => readText(relative).then(JSON.parse)
const [master, birthdaySemantic, presentation, idolEpisodes, idolUnit, speakerDictionary, appSource, catalogSource] = await Promise.all([
  readJson('public/data/masterdata/story_master_index.json'),
  readJson('public/data/masterdata/birthday_story_semantic_index.json'),
  readJson('public/data/masterdata/story_presentation_index.json'),
  readJson('public/data/masterdata/idol_episode_index.json'),
  readJson('public/data/masterdata/idol_unit_dictionary.json'),
  readJson('public/data/masterdata/speaker_dictionary.json'),
  readText('src/App.vue'),
  readText('src/components/archive/ArchiveStoryCatalog.vue'),
])

const route = readArchiveRoute('http://localhost/?view=story_catalog&story_type=birthday&q=冬馬&unit_filter=01jup&rarity=SSR')
assert.equal(route.view, 'story_catalog')
assert.equal(route.storyType, 'birthday')
assert.equal(route.storyMode, 'portal')
assert.equal(route.query, '冬馬')
assert.equal(route.unitFilter, '01jup')
assert.equal(route.rarity, 'SSR')

const collectionRoute = readArchiveRoute('http://localhost/?view=story_collection&story_type=birthday&story_section=001tom&q=冬馬')
assert.equal(collectionRoute.view, 'story_collection')
assert.equal(collectionRoute.storyType, 'birthday')
assert.equal(collectionRoute.storySection, '001tom')
assert.equal(collectionRoute.query, '冬馬')

const catalogData = await readJson('public/data/masterdata/story_catalog.json')
const birthday = buildBirthdayStoryDomainIdentity(catalogData, idolUnit, speakerDictionary, birthdaySemantic)
assert.deepEqual(birthday, legacyBirthday(master, idolUnit, speakerDictionary, birthdaySemantic))
assert.deepEqual(buildBirthdayStoryDomainIdentity(catalogData, idolUnit, speakerDictionary), legacyBirthday(master, idolUnit, speakerDictionary))
assert.equal(birthday.meta.collectionCount, 51)
assert.equal(birthday.meta.logicalEntryCount, 181)
assert.equal(birthday.meta.resolvedIdolEntryCount, 176)
assert.equal(birthday.meta.resolvedNpcEntryCount, 3)
assert.equal(birthday.meta.sharedSubjectEntryCount, 2)
assert.equal(birthday.meta.unresolvedEntryCount, 0)
assert.equal(birthday.meta.crossDomainSharedFileCount, 29)

const catalog = buildStoryCatalog(await readJson('public/data/masterdata/story_catalog.json'), presentation)
const collections = buildStoryCollections(await readJson('public/data/masterdata/story_catalog.json'), catalog, { birthdayDomain: birthday, idolEpisodes })
  .filter(collection => collection.domain === 'birthday')
assert.equal(collections.length, 51)
assert.equal(collections.reduce((sum, collection) => sum + collection.chapterCount, 0), 181)
assert.equal(collections.reduce((sum, collection) => sum + collection.playableChapterCount, 0), 181)

const mobile = await readJson('public/data/masterdata/mobile_archive_index.json')
const chats = groupMobileScenarios(mobile.scenarios.filter(item => item.kind === 'unit_talk'))
const timelines = []
for (const collection of collections.filter(item => item.subject.kind === 'idol')) {
  const code = collection.subject.code
  const page = buildIdolStoryPage(idolEpisodes, mobile, catalog, idolUnit, code, birthday)
  const links = birthdayConnections(collection, page, chats)
  assert.equal(Object.keys(links).length, page.sectionCount, code)
  for (const chapter of collection.chapters) {
    const link = links[chapter.id]
    if (isProducerBirthdayChapter(chapter)) {
      assert.equal(link, undefined)
      continue
    }
    timelines.push(link)
    assert.equal(link.section.open_at, chapter.releaseAt)
    const intro = chapter.canonicalRelation?.episodeNames.length || 0
    assert.equal(link.relation.episodeId, link.section.episodes[intro].id)
    assert.equal(link.section.episodes[intro].name, 'エピソード1')
    if (intro) {
      assert.equal(link.chat, null)
      assert.equal(link.call.release_condition.param_a, link.section.episodes.at(-1).id)
      assert.equal(link.call.release_condition.type, 203)
      assert.equal(chapter.canonicalRelation.episodeId, link.section.episodes[0].id)
    } else {
      assert.equal(link.chat.idol_code, code)
      assert.equal(link.chat.term.start_at, chapter.releaseAt)
      assert.equal(link.call, undefined)
      if (code === '013kys') assert.equal(link.chat.id, 20010050101)
    }
  }
}
assert.equal(timelines.length, 78)
assert.equal(timelines.filter(row => row.chat).length, 49)
assert.equal(new Set(timelines.filter(row => row.chat).map(row => row.chat.id)).size, 48)
assert.equal(timelines.filter(row => row.call).length, 29)
assert.equal(collections.flatMap(item => item.chapters).filter(isProducerBirthdayChapter).length, 102)

const toma = collections.find(collection => collection.sectionId === '001tom')
assert.equal(toma.title, '天ヶ瀬 冬馬 生日剧情')
assert.equal(toma.chapterCount, 4)
assert.deepEqual(
  [...new Set(toma.chapters.map(chapter => chapter.label))].sort(),
  [
    '第1年 · 偶像生日祝福',
    '第2年 · 个人故事共享入口',
    '制作人生日问候 · 第1年',
    '制作人生日问候 · 第2年',
  ].sort(),
)
assert.equal(toma.officialBirthdayLabel, '3月3日')
assert.equal(toma.officialBirthdayEvidence, 'table_86_announcement')
const kyosuke = collections.find(collection => collection.sectionId === '013kys')
assert.equal(kyosuke.officialBirthdayLabel, '7月7日')
assert.equal(kyosuke.officialBirthdayEvidence, 'table_78_schedule')
const ken = collections.find(collection => collection.sectionId === '101ken')
assert.equal(ken.subject.kind, 'npc')
assert.equal(ken.title, '山村 賢 生日剧情')
assert.equal(ken.chapterCount, 3)
assert.equal(ken.officialBirthdayLabel, '7月2日')
const commonProducerBirthday = collections.find(collection => collection.sectionId === 'producer_birthday_common')
assert.equal(commonProducerBirthday.title, '制作人生日公共篇')
assert.equal(commonProducerBirthday.chapterCount, 2)
assert.equal(commonProducerBirthday.subject.resolution, 'table_80_character_set_unassigned')

const sharedChapters = collections.flatMap(collection => collection.chapters)
  .filter(chapter => chapter.domainMemberships.length > 1)
assert.equal(sharedChapters.length, 29)
assert.ok(sharedChapters.every(chapter => chapter.domainMemberships.includes('idol_story')))
assert.ok(sharedChapters.every(chapter => chapter.file && chapter.episodes[0].file === chapter.file))

assert.match(appSource, /:birthday-domain="birthdayStoryDomain"/)
assert.match(appSource, /<ArchiveStoryCollection[\s\S]*?:idol-name="idolDisplayName"/,
  'story chapter CAST names follow the interface language')
await verifyStoryLandingNavigation(appSource, 'birthday', birthday)
assert.match(catalogSource, /mode === 'portal' && domain === 'birthday'/)
assert.match(catalogSource, /card\.subject\.kind === 'shared' \? '公共篇'/)
assert.match(catalogSource, /class="story-row birthday-row"/)
// Idols are listed by their display name in the reader's language, like every other page.
assert.match(catalogSource, /card\.subject\.kind === 'idol' && props\.idolName\(card\.subject\.code\)/)
assert.match(await readText('src/styles/archive-story.css'), /@container story-page \(max-width: 560px\)[\s\S]+\.story-page \.story-rows \{ grid-template-columns:1fr; \}/)

console.log('Birthday story domain landing: 51 collections, 181 logical records, 2 unassigned producer-birthday entries and 29 cross-domain files verified')
