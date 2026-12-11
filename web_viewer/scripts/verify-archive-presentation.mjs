import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-sfc'
import { parseExpression } from '@babel/parser'
import { baseParse, parserOptions } from '@vue/compiler-dom'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { buildSongPresentation } from '../src/presentation/SongPresentation.js'
import { cardScenarioTitle } from '../src/presentation/CardPresentation.js'
import { buildSeasonalLedger } from '../readmodels/lib/seasonal_ledger.mjs'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const json = path => JSON.parse(read(`public/data/${path}`))
// compiled/index.json is gitignored corpus; it only supplies group titles. Without it (CI) the
// projection runs with an empty index and every assertion below still applies.
const compiledIndex = () => existsSync(new URL('../public/data/compiled/index.json', import.meta.url)) ? json('compiled/index.json')
  : (console.log('compiled/index.json not mounted: group titles fall back to source names'), { characters: [], categories: [] })
const catalog = json('song_catalog.json')
const identity = json('masterdata/idol_unit_dictionary.json')
const manifest = json('archive_manifest.json')
const playback = json('song_playback_audio.json')
const experiments = json('song_experimental_audio.json')
const before = JSON.stringify([catalog, identity, manifest, playback, experiments])
const presentations = Object.values(catalog.songs).map(song => buildSongPresentation(song, identity, {
  playbackTrack: playback.songs[song.song_code], audioExperiment: experiments.songs[song.song_code], manifest,
}))
const byId = Object.fromEntries(presentations.map(song => [song.id, song]))
assert.equal(byId.brndnf.unit.displayName, 'Jupiter')
assert.equal(byId.brndnf.attributeLabel, 'Intelli')
assert.equal(byId.drvalv.attributeLabel, 'ALL')
assert.ok(presentations.every(song => ['Physical', 'Intelli', 'Mental', 'ALL'].includes(song.attributeLabel)))
assert.equal(buildSongPresentation({ ...catalog.songs.brndnf, attribute: undefined }, identity).attributeLabel, '待确认')
// Booklet 2.0: the stage door sits at the console's foot as 「2D 舞台」 (「社长特别演出」 for the special single);
// a loaded five-slot lineup rides along through the same button (「2D 舞台 · 带编成」).
const songDetailSource = read('src/components/archive/ArchiveSongDetail.vue')
assert.match(songDetailSource, /class="song-console-links"[\s\S]{0,400}\{\{ stageLabel \}\}/)
assert.match(songDetailSource, /'2D 舞台 · 带编成'[\s\S]{0,160}'社长特别演出' : '2D 舞台'/)
assert.match(read('src/components/archive/ArchiveSongDetail.vue'), /openStage\(lineupStageTarget \|\| \{ songCode: song\.id, choreographyId: song\.stageCandidate\.id \}\)/, 'stage navigation preserves its own source identity')
assert.equal(byId.brndnf.performers[0].displayName, '天ヶ瀬 冬馬')
assert.equal(byId.brndnf.performers[0].reference.unitName, 'Jupiter')
assert.equal(byId.brndnf.performers[0].reference.imageCandidates[0].kind, 'idol_icon')
assert.equal(byId.drvalv.unit, null, 'a special selector is never interpreted as a unit')
assert.equal(byId.drvalv.performers.length, 0, 'vocal resources are not a confirmed performer lineup')
assert.equal(byId.drvalv.audioGroups[0].entries[0].id, '01jup', 'resource alias resolves to canonical route identity')
assert.equal(byId.drvalv.audioGroups[0].title, '收录组合 / 关联组合')
assert.match(byId.drvalv.audioGroups[0].note, /演唱试听.*组合.*组合档案/)
assert.equal(byId.drvalv.playback.experiment.solo_tracks['001tom'].displayName, '天ヶ瀬 冬馬')
assert.equal(byId.flslgt.performers.length, 4)
assert.equal(byId.anwhre.performers.length, 5, 'special lineup retains its explicit five performers')
assert.equal(byId.anwhre.unit, null, 'special lineup is not assigned a single unit')
assert.equal(byId.drvalv.audioGroups.find(group => group.title === '个人声部').entries.length, 49)
assert.equal(byId.drv999.unit, null)
assert.equal(byId.drv999.scopeLabel, '特别演出')
assert.ok(byId.hrkzbn.movies.length)
assert.equal(byId.hrkzbn.technicalEvidence.catalog.movies[0].movie_offset, 220)
for (const result of presentations) {
  assert.deepEqual(result.technicalEvidence.catalog, catalog.songs[result.id])
  assert.equal(result.playback.track?.url, playback.songs[result.id]?.url)
  for (const entry of [...result.performers, ...result.audioGroups.flatMap(group => group.entries)]) {
    assert.ok(entry.displayName)
    assert.notEqual(entry.displayName, entry.id)
    if (entry.reference) assert.equal(entry.reference.idolCode, entry.id)
  }
}
const missing = buildSongPresentation({ ...catalog.songs.brndnf, performance_mapping: {
  confirmed_unit: { unit_code: '999bad' }, performer_idol_codes: ['999bad'],
} }, {})
assert.equal(missing.unit.actionable, false)
assert.equal(missing.unit.displayName, '组合待确认')
assert.equal(missing.performers[0].actionable, false)
assert.equal(missing.performers[0].displayName, '姓名待确认')
assert.equal(missing.performers[0].reference.imageCandidates.length, 0)
assert.equal(missing.playbackLabel, '暂未提供试听', 'resource counts do not promise playable media')
assert.equal(before, JSON.stringify([catalog, identity, manifest, playback, experiments]), 'projection never mutates evidence')

// Guard rendered text, not keys, URLs or event payloads. Explicit technical slots are exempt.
// This is a bounded migrated-surface gate, not a claim about every archive page.
const technicalField = /(?:_(?:id|code)$|^(?:id|code|resourceId|classification_source|_source|raw_category|raw_selector|script_label|evidenceLabel|evidence|resource|cue)$)/
const namedProjections = new Set(['filterCount', 'tabCount', 'idolName', 'displayIdolName', 'characterName', 'formatDate', 'formatDateTime', 'formatNumber', 'formatDuration', 'formatTime', 'locationLabel', 'unlockText', 'unlockTitle', 'timeWindow', 'shortType', 'voiceSourceLabel', 'scenarioSubtitle'])
function technicalOutput(node) {
  if (!node) return false
  if (node.type === 'MemberExpression' || node.type === 'OptionalMemberExpression') return technicalField.test(node.property.name || node.property.value || '')
  if (node.type === 'Identifier') return technicalField.test(node.name)
  if (node.type === 'ConditionalExpression') return technicalOutput(node.consequent) || technicalOutput(node.alternate)
  if (node.type === 'LogicalExpression' || node.type === 'BinaryExpression') return technicalOutput(node.left) || technicalOutput(node.right)
  if (node.type === 'TemplateLiteral') return node.expressions.some(technicalOutput)
  if (node.type === 'CallExpression' || node.type === 'OptionalCallExpression') {
    // Named formatting/identity projections return user text or counts; their inputs are not outputs.
    if (namedProjections.has(node.callee.name)) return false
    return technicalOutput(node.callee.object) || node.arguments.some(technicalOutput)
  }
  if (node.type === 'ArrowFunctionExpression') return technicalOutput(node.body)
  if (node.type === 'ArrayExpression') return node.elements.some(technicalOutput)
  if (node.type === 'ObjectExpression') return node.properties.some(property => technicalOutput(property.value))
  return false
}
function leaks(template) {
  const failures = []
  function walk(node, technical = false) {
    const evidenceGuard = node.props?.some(prop => prop.name === 'if' && /^showEvidence\s*&&/.test(prop.exp?.content || ''))
    technical ||= node.tag === 'ArchiveTechnicalDetails' || evidenceGuard
    if (!technical && node.type === 5 && technicalOutput(parseExpression(node.content.content))) failures.push(node.content.content)
    for (const prop of node.props || []) {
      if (!technical && prop.name === 'bind' && ['title', 'alt', 'aria-label'].includes(prop.arg?.content) && prop.exp && technicalOutput(parseExpression(prop.exp.content))) failures.push(prop.exp.content)
    }
    if (!technical && node.type === 2 && /\b(?:RAW|ACB|cue|Confirmed|Derived)\b|表\s*46|字段\s*\d/.test(node.content)) failures.push(node.content)
    for (const child of node.children || []) walk(child, technical)
  }
  walk(baseParse(template, parserOptions))
  return failures
}
assert.ok(leaks('<p>{{ item.resource_id }}</p>').length)
assert.ok(leaks('<p>{{ item.id }}</p>').length)
assert.ok(leaks('<img :alt="item.resource_id" />').length)
assert.equal(leaks('<p>{{ resource.uploader.name }}</p>').length, 0)
assert.equal(leaks("<p>{{ item.resource_id ? '已收录' : '未收录' }}</p>").length, 0)
assert.equal(leaks('<button :key="item.id" @click="open(item.id)">{{ item.title }}</button>').length, 0)
assert.equal(leaks('<ArchiveTechnicalDetails><code>{{ item.resource_id }}</code></ArchiveTechnicalDetails>').length, 0)
const migrated = ['ArchiveSongDetail', 'ArchiveSongCatalog', 'ArchiveSongSinglePlayer', 'ArchiveSongVersionPanel', 'ArchiveSongAuditionConsole', 'ArchiveRelationList', 'ArchiveUnitDetail', 'ArchiveIdolDetail', 'ArchiveEventDetail', 'ArchiveGashaDetail', 'ArchiveGashaCatalog', 'ArchiveCardDetail', 'ArchiveMobileArchive', 'ArchiveSeasonalCampaign', 'ArchiveWorkStory', 'ArchiveStoryCatalog', 'ArchiveStoryCollection', 'ArchiveCardList', 'ArchiveIdolStory']
for (const name of migrated) {
  const source = read(`src/components/archive/${name}.vue`)
  assert.deepEqual(leaks(parse(source).descriptor.template.content), [], name)
  if (name.startsWith('ArchiveSong')) assert.ok(!source.includes('IdolNameMap'), `${name} must use canonical presentation identity`)
}

// Exercise real templates with production data; exclude closed technical details from normal text.
function publicText(html) {
  function collect(node) {
    if (node.tag === 'details') return ''
    return node.type === 2 ? node.content : (node.children || []).map(collect).join(' ')
  }
  return collect(baseParse(html, parserOptions))
}
const server = await createServer({ configFile: false, plugins: [vue()], optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { default: Detail } = await server.ssrLoadModule('/src/components/archive/ArchiveSongDetail.vue')
  for (const song of presentations) {
    const html = await renderToString(createSSRApp(Detail, { song }))
    assert.ok(!/\b\d{3}[a-z]{3}\b|表\s*46|\bRAW\b|\bACB\b/.test(publicText(html)), song.id)
    assert.ok(!html.includes('<pre'), `${song.id}: readers never receive raw evidence JSON`)
    assert.ok(!/<details[^>]*\sopen(?:[\s=>])/.test(html), 'evidence is closed by default')
  }
  // Raw evidence JSON dump is removed; ArchiveTechnicalDetails renders structured slot content only.
  const { default: Technical } = await server.ssrLoadModule('/src/components/archive/ArchiveTechnicalDetails.vue')
  const renderTechnical = (slot) => renderToString(createSSRApp({
    render: () => h(Technical, {}, slot ? { default: () => h('p', '来源说明') } : undefined),
  }))
  const bare = await renderTechnical(false)
  const withSlot = await renderTechnical(true)
  assert.ok(!bare.includes('data-technical-details'), 'no slot: nothing is rendered')
  assert.ok(withSlot.includes('data-technical-details') && withSlot.includes('来源说明') && !withSlot.includes('<pre'))
  globalThis.location = { search: '?maintainer=1' }
  try {
    const maintainerBare = await renderTechnical(false)
    assert.ok(!maintainerBare.includes('data-technical-details') && !maintainerBare.includes('<pre'), 'no raw JSON pre block even in maintainer mode')
  } finally { delete globalThis.location }
  async function checkPage(name, props, expected = []) {
    const { default: Component } = await server.ssrLoadModule(`/src/components/archive/${name}.vue`)
    const html = await renderToString(createSSRApp(Component, props))
    const visible = publicText(html)
    assert.ok(!/\b\d{3}[a-z]{3}\b|\bRAW\b|\bACB\b|Raw ·|\bDerived\b|\bConfirmed\b|LimitbreakItemId|resource_id|model_resource_id/.test(visible), `${name}: ${visible.slice(0, 200)}`)
    for (const text of expected) assert.ok(visible.includes(text), `${name}: ${text}`)
    assert.ok(!/<details[^>]*\sopen(?:[\s=>])/.test(html), `${name}: evidence closed by default`)
    return { html, visible }
  }
  const gashas = json('masterdata/gasha_index.json').gashas
  const idolName = code => identity.by_idol_code[code]?.display_name || '姓名待确认'
  for (const gasha of gashas) await checkPage('ArchiveGashaDetail', { gasha, idolName })
  const derivedGasha = gashas.find(gasha => gasha.derived_pickup_cards?.length)
  const projectedGasha = await checkPage('ArchiveGashaDetail', { gasha: derivedGasha, idolName }, ['推定的关联'])
  assert.ok(!projectedGasha.html.includes('data-technical-details'), 'gasha evidence stays hidden in normal reader mode')
  globalThis.location = { search: '?maintainer=1' }
  try {
    const maintainerGasha = await checkPage('ArchiveGashaDetail', { gasha: derivedGasha, idolName }, ['推定的关联'])
    assert.ok(maintainerGasha.html.includes('data-technical-details'), 'gasha evidence remains accessible in maintainer mode')
  } finally { delete globalThis.location }
  const { mergeCardDetail } = await import('../src/data/archiveSelectors.js')
  const cards = json('masterdata/card_index.json').cards
  const originalCards = JSON.stringify(cards)
  const scenarios = cards.flatMap(card => card.scenario_entries || [])
  for (const entry of scenarios) {
    assert.equal(cardScenarioTitle(entry), entry.display_title || entry['3'], `preserve published scenario title: ${entry.resource_id}`)
  }
  assert.equal(scenarios.filter(entry => !entry.display_title && entry._top_field === 43).length, 313)
  assert.equal(cardScenarioTitle({ _top_field: 32, '3': '[恒常SSR] INTERNAL_LABEL' }), '剧情标题待确认')
  assert.equal(cardScenarioTitle({ _top_field: 43, '3': 'known_resource', resource_id: 'known_resource' }), '剧情标题待确认')
  assert.equal(cardScenarioTitle({ _top_field: 43, '3': '正式标题', display_title: '展示标题' }), '展示标题')
  assert.equal(cardScenarioTitle({ compiled_summary: { title: '对白不是标题' } }), '剧情标题待确认')
  assert.equal(JSON.stringify(cards), originalCards, 'presentation must not rewrite raw evidence')
  const details = json('masterdata/card_detail_index.json')
  const merged = cards.map(card => mergeCardDetail(card, details))
  const cardSamples = [...new Set([
    merged[0], merged.find(card => card.single_state),
    merged.find(card => card.home_voice_cues?.length),
    merged.find(card => card.operational_voice_cues?.length),
    merged.find(card => card.voice_candidates?.unmapped_card_only?.length),
    merged.find(card => card.scenario_entries?.length),
  ].filter(Boolean))]
  for (const card of cardSamples) {
    const { html, visible } = await checkPage('ArchiveCardDetail', { card })
    assert.ok(!visible.includes('未归类卡面语音候选'))
    if (card.voice_candidates?.unmapped_card_only?.length) {
      const candidate = card.voice_candidates.unmapped_card_only[0]
      assert.ok(!html.includes(candidate))
      globalThis.location = { search: '?maintainer=1' }
      try { assert.ok((await checkPage('ArchiveCardDetail', { card })).html.includes(candidate)) }
      finally { delete globalThis.location }
    }
  }
  const sourceEvent = json('masterdata/event_index.json').events[0]
  await checkPage('ArchiveEventDetail', { view: {identity:{id:'test',eventCode:'test',title:'测试活动',kind:'theater'},period:{},media:{},provenance:{detailTable:113},rewards:{cards:[],general:[]},cast:[],cards:[],story:{entry:{event_id:'test',event_code:'test',title:'测试活动',exists:false}}} }, ['剧情暂未收录'])
  const seasonalLedger = buildSeasonalLedger(json('masterdata/seasonal_campaign_index.json'), json('reading/manifest.json').entries)
  for (const campaign of seasonalLedger.campaigns) await checkPage('ArchiveSeasonalCampaign', { page: { ledger: seasonalLedger }, focusId: campaign.id })
  for (const idol of json('masterdata/work_story_index.json').idols) await checkPage('ArchiveWorkStory', { idol })
  // The page takes read-model records; render it with the production projection so the
  // check cannot pass on an empty page (it used to receive a retired `archive` prop).
  const { buildMobileRecords } = await import('../readmodels/lib/mobile_projection.mjs')
  const mobileRecords = buildMobileRecords({
    mobileArchive: json('masterdata/mobile_archive_index.json'), randomTalkPresentation: json('masterdata/random_talk_presentation_index.json'),
    compiledIndex: compiledIndex(), idolUnit: identity, archiveManifest: manifest, cardIndex: { cards }, idolEpisode: json('masterdata/idol_episode_index.json'),
  }, await import('../src/data/idolCommunicationSelectors.js'))
  const idolData = mobileRecords.idolRecords.find(record => record.id === '001tom')
  const unitData = mobileRecords.unitRecords.find(record => record.id === '01jup')
  for (const mode of ['personal', 'phone', 'unit', 'random']) {
    const { visible } = await checkPage('ArchiveMobileArchive', { idolData, unitData, mode, selectedIdol: '001tom', selectedUnit: '01jup', idols: identity.idols, units: identity.units })
    assert.ok(visible.trim().length > 40, `ArchiveMobileArchive ${mode} renders content`)
  }
  const { buildStoryCatalog } = await import('../src/data/archiveSelectors.js')
  const { buildStoryCollections } = await import('../src/data/storyCollections.js')
  const { buildMainStoryDomainIdentity, buildExtraStoryDomainIdentity, buildBirthdayStoryDomainIdentity } = await import('../src/data/storyDomainIdentityIndex.js')
  const storyData = json('masterdata/story_catalog.json')
  const storyEntries = buildStoryCatalog(storyData, json('masterdata/story_presentation_index.json'))
  const mainDomain = buildMainStoryDomainIdentity(storyData)
  const extraDomain = buildExtraStoryDomainIdentity(storyData, json('masterdata/gasha_index.json'), json('masterdata/extra_story_visual_index.json'))
  const birthdayDomain = buildBirthdayStoryDomainIdentity(storyData, identity, json('masterdata/speaker_dictionary.json'), json('masterdata/birthday_story_semantic_index.json'))
  for (const domain of ['main', 'extra', 'birthday']) await checkPage('ArchiveStoryCatalog', { mode: 'portal', domain, mainDomain, extraDomain, birthdayDomain })
  const listResult = await checkPage('ArchiveStoryCatalog', { mode: 'search', entries: storyEntries, filteredTotal: storyEntries.length })
  assert.ok(!/\b1_\d_\d{3}_/.test(listResult.visible), 'resource identities stay out of search results')
  const { storyDiscoveryState } = await server.ssrLoadModule('/src/data/storyDiscoveryState.js')
  try {
    const scopedList = await checkPage('ArchiveStoryCatalog', {
      mode: 'search',
      allEntries: storyEntries,
      entries: storyEntries,
      filteredTotal: storyEntries.length,
      scopeIdol: { id: '001tom', name: '天瀬冬馬', unitName: 'Jupiter' },
      idolDirectory: [
        { id: '001tom', name: '天瀬冬馬', unitName: 'Jupiter' },
        { id: '002hok', name: '伊集院北斗', unitName: 'Jupiter' },
      ],
      idolName,
    })
    assert.ok(scopedList.visible.includes('清除全部') && scopedList.visible.includes(idolName('001tom')), 'idol-scoped search renders active filter token bar cleanly')
  } finally { storyDiscoveryState.idols = [] }
  for (const collection of buildStoryCollections(storyData, storyEntries, { extraDomain, birthdayDomain, idolEpisodes: json('masterdata/idol_episode_index.json') })) await checkPage('ArchiveStoryCollection', { collection })
  const cardList = await checkPage('ArchiveCardList', { cards: merged })
  assert.ok(!/\b\d{3}[a-z]{3}_(?:ssr|sr|r)\d/.test(cardList.visible), 'card list uses names')
  const { default: Relations } = await server.ssrLoadModule('/src/components/archive/ArchiveRelationList.vue')
  const items = [{ id: 'r', title: '测试活动', label: '活动', statusLabel: '可播放', evidenceLabel: 'Derived', evidence: 'relation_basis', resource: '1_3_source', payload: { preserved: true } }]
  const normal = await renderToString(createSSRApp(Relations, { items }))
  assert.ok(publicText(normal).includes('可播放'))
  assert.ok(!publicText(normal).includes('Derived'))
  assert.ok(!normal.includes('relation_basis') && !normal.includes('1_3_source'), 'relation evidence is hidden from readers')
  globalThis.location = { search: '?maintainer=1' }
  try {
    const maintainerView = await renderToString(createSSRApp(Relations, { items }))
    assert.ok(maintainerView.includes('relation_basis') && maintainerView.includes('1_3_source'), 'evidence remains accessible to maintainers')
  } finally { delete globalThis.location }
  const forced = await renderToString(createSSRApp(Relations, { items, showEvidence: true }))
  assert.ok(!forced.includes('1_3_source'))
  globalThis.location = { search: '?maintainer=1' }
  try {
    const technical = await renderToString(createSSRApp(Relations, { items, showEvidence: true }))
    assert.ok(publicText(technical).includes('Derived'))
    assert.ok(publicText(technical).includes('1_3_source'))
  } finally { delete globalThis.location }
} finally { await server.close() }
console.log(`Archive presentation verified: ${presentations.length} songs, canonical identity, capability boundaries, immutable evidence, default/technical rendering and ${migrated.length} template boundaries`)
