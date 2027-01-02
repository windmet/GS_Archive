import { STORY_KINDS, storyKindAliases } from '../core/archiveSections.js'
import { songMatchesIdol, storyMatchesIdol, idolEventIds, eventMatchesIdol, cardAttribute } from './CatalogIdolScope.js'
import { getCardIconUrl, getCardLandscapeUrl, getCardLandscapeThumbUrl, getCardLargeImageUrl, getCardPortraitUrl, getCardPortraitThumbUrl } from '../utils/CardAssetResolver.js'
import { getCharaIconUrl } from '../utils/AssetResolver.js'
import { eventKindLabels, historicalDate } from './DomainPresentation.mjs'


// The Portal footprint line: one count per domain, worded for the whole archive or for one idol. Exported so the
// overview can hold the same four slots while the counts load (no layout shift when they arrive).
export const PORTAL_FOOTPRINT_IDS = Object.freeze(['cards', 'songs', 'stories', 'events'])
export function portalFootprintLabel(id, preferred = false) {
  return (preferred
    ? { cards: '卡片', songs: '相关歌曲', stories: '出场故事', events: '活动足迹' }
    : { cards: '卡片', songs: '歌曲', stories: '可读故事', events: '活动记录' })[id] || id
}

export const PORTAL_SEARCH_DOMAINS = Object.freeze(['cards', 'stories', 'songs', 'idols'])
const IDOL_CODE = /^\d{3}[a-z0-9]{3}$/i
const CARD_CODE = /^\d{3}[a-z0-9]{3}_[a-z0-9_]+$/i
const SONG_CODE = /^[a-z0-9_]+$/i
const FILE = /^[a-z0-9_]+\.json$/i
const text = value => typeof value === 'string' ? value : ''
const nonempty = value => Boolean(text(value).trim())
const integer = value => Number.isInteger(value) && value >= 0 ? value : null
const normalizeSearch = value => text(value).normalize('NFKC').toLocaleLowerCase().replace(/\s+/gu, ' ').trim()
const sourceText = (callback, source, ...args) => typeof callback === 'function' ? text(callback(source, ...args)) || source : source
const safeAssetUrl = value => typeof value === 'string' && /^\/assets\/[a-zA-Z0-9_./-]+\.(?:png|webp|jpg|jpeg)$/u.test(value) && !value.includes('..')
const storyLabels = { main: '主线剧情', event: '活动剧情', unit_story: STORY_KINDS.unit_story.label, idol_story: STORY_KINDS.idol_story.label,
  card_scenarios: STORY_KINDS.card_scenarios.label, work: STORY_KINDS.work.label, birthday: '生日档案', extra: '额外剧情' }

function requireValue(condition, message) {
  if (!condition) throw new TypeError(`Portal read model: ${message}`)
}

function identities(bootstrap) {
  requireValue(Array.isArray(bootstrap?.idols), 'formal idol directory is missing')
  const result = new Map()
  for (const idol of bootstrap.idols) {
    requireValue(IDOL_CODE.test(idol?.id || '') && !result.has(idol.id), 'formal idol identity is invalid or duplicated')
    result.set(idol.id, idol)
  }
  return result
}

function domainCount(bootstrap, domain) {
  if (domain === 'idols') return Array.isArray(bootstrap?.idols) ? bootstrap.idols.length : null
  return integer(bootstrap?.counts?.[{ cards: 'canonical_cards', stories: 'catalog_story_entries', songs: 'primary_songs' }[domain]])
}

function detailDescriptor(bootstrap, domain, descriptor, id) {
  requireValue(/^[a-f0-9]{64}$/u.test(bootstrap?.release || ''), 'a pinned release is required')
  requireValue(descriptor?.kind === `${domain}.detail` && /^[a-f0-9]{64}$/u.test(descriptor?.sha256 || '') &&
    Number.isInteger(descriptor?.bytes) && descriptor.bytes > 0 &&
    typeof descriptor.url === 'string' && new RegExp(`^/_catalog/v/${bootstrap.release}/${domain}/detail/[a-f0-9]+\\.json$`, 'u').test(descriptor.url),
  `${domain} detail descriptor for ${id} is not pinned to its domain and release`)
  if (descriptor.expectedId !== undefined) requireValue(String(descriptor.expectedId) === id, `${domain} descriptor identity differs from its row`)
}

/** The client validates the envelope/hash; this validates the four core index data and page descriptors. */
export function portalSearchPageDescriptors(bootstrap, domain, indexData) {
  requireValue(PORTAL_SEARCH_DOMAINS.includes(domain), 'unsupported search domain')
  requireValue(/^[a-f0-9]{64}$/u.test(bootstrap?.release || ''), 'a pinned release is required')
  requireValue(bootstrap?.domains?.[domain]?.kind === `${domain}.index`, `${domain} index kind is invalid`)
  requireValue(integer(indexData?.count) !== null && indexData.count === domainCount(bootstrap, domain), `${domain} directory count differs from bootstrap`)
  requireValue(integer(indexData?.searchCount) !== null && indexData.searchCount === indexData.count,
    `${domain} full search count differs from its directory`)
  requireValue(Array.isArray(indexData.searchPages) && (indexData.searchCount === 0 ? indexData.searchPages.length === 0 : indexData.searchPages.length > 0),
    `${domain} search pages are missing`)
  const urls = new Set()
  for (const descriptor of indexData.searchPages) {
    requireValue(descriptor?.kind === `${domain}.search` && /^[a-f0-9]{64}$/u.test(descriptor?.sha256 || '') &&
      Number.isInteger(descriptor?.bytes) && descriptor.bytes > 0 &&
      typeof descriptor.url === 'string' && new RegExp(`^/_catalog/v/${bootstrap.release}/${domain}/search/[a-z0-9_-]+\\.json$`, 'u').test(descriptor.url) &&
      !urls.has(descriptor.url), `${domain} search descriptor is invalid or duplicated`)
    urls.add(descriptor.url)
  }
  return [...indexData.searchPages]
}

function rowIdentity(domain, row, directory) {
  if (domain === 'cards') {
    requireValue(CARD_CODE.test(row?.resource_id || '') && IDOL_CODE.test(row?.character_id || '') &&
      row.resource_id.startsWith(`${row.character_id}_`) && directory.has(row.character_id) &&
      (row.id === undefined || row.id === row.resource_id), 'card identity and owner do not match')
    return row.resource_id
  }
  if (domain === 'songs') {
    requireValue(SONG_CODE.test(row?.song_code || '') && (row.id === undefined || row.id === row.song_code), 'song identity is invalid')
    return row.song_code
  }
  if (domain === 'idols') {
    requireValue(directory.has(row?.id) && nonempty(row?.name) && row.name === directory.get(row.id).name,
      'idol search identity/name differs from formal directory')
    return row.id
  }
  requireValue(nonempty(row?.id) && FILE.test(row?.file || '') && row.id === row.file &&
    Object.hasOwn(storyLabels, row?.domain) && typeof row.exists === 'boolean' &&
    (typeof row.sectionId === 'string' || Number.isInteger(row.sectionId)), 'story identity/file/domain is invalid')
  return row.id
}

/** Validate after flattening every selected search page; no partial count is called complete. */
export function validatePortalSearchRows(domain, rows, bootstrap, { expectedCount } = {}) {
  requireValue(PORTAL_SEARCH_DOMAINS.includes(domain) && Array.isArray(rows), 'search rows must belong to one core domain')
  if (expectedCount !== undefined) requireValue(integer(expectedCount) !== null && rows.length === expectedCount, `${domain} search row count is incomplete`)
  const directory = identities(bootstrap), ids = new Set()
  for (const row of rows) {
    const id = rowIdentity(domain, row, directory)
    requireValue(!ids.has(id), `${domain} search row identity is duplicated`)
    ids.add(id)
    detailDescriptor(bootstrap, domain, row.detail, id)
  }
  return rows
}

// The Portal draws card art at thumbnail size while the card detail page keeps the
// original PNG. `url` is therefore the thumbnail where one exists and `full` keeps
// the full-resolution URL for the detail page, fallbacks and verifiers.
function cardImage(row, thumbnail = false) {
  const state = row.asset_status
  if (!state || typeof state !== 'object') return null
  const types = thumbnail ? ['icon', 'portrait', 'large', 'landscape'] : ['portrait', 'large', 'landscape', 'icon']
  const resolvers = { icon: getCardIconUrl, portrait: getCardPortraitUrl, large: getCardLargeImageUrl, landscape: getCardLandscapeUrl }
  const thumbResolvers = { portrait: getCardPortraitThumbUrl, landscape: getCardLandscapeThumbUrl }
  for (const kind of types) {
    for (const variant of row.single_state === true ? ['base', 'p'] : ['p', 'base']) {
      if (state[`${variant === 'p' ? 'awakened' : 'normal'}_${kind}`] !== true) continue
      const url = resolvers[kind](row.resource_id, variant === 'p')
      if (!safeAssetUrl(url)) continue
      const thumb = thumbResolvers[kind]?.(row.resource_id, variant === 'p')
      return { url: safeAssetUrl(thumb) ? thumb : url, full: url, kind: `card_${kind}`, variant, status: 'available' }
    }
  }
  return null
}

function cardLandscape(row) {
  const status = row.asset_status
  if (!['awakened_landscape', 'normal_landscape'].some(key => status?.[key] === true)) return null
  const awakened = status.awakened_landscape === true
  const url = getCardLandscapeUrl(row.resource_id, awakened)
  const thumb = getCardLandscapeThumbUrl(row.resource_id, awakened)
  return { url: safeAssetUrl(thumb) ? thumb : url, full: url, kind: 'card_landscape', variant: awakened ? 'p' : 'base', status: 'available' }
}

function songImage(row) {
  return safeAssetUrl(row.jacket_url) ? { url: row.jacket_url, kind: 'song_jacket', status: 'catalogued' } : null
}

function idolDisplay(id, directory, idolName) {
  const fallback = text(directory.get(id)?.name)
  return typeof idolName === 'function' ? text(idolName(id, fallback)) || fallback : fallback
}

function cardTarget(row) {
  return { domain: 'cards', view: 'card_detail', cardId: row.resource_id, idolCode: row.character_id }
}
function songTarget(row) { return { domain: 'songs', view: 'song_detail', songCode: row.song_code } }
function storyTarget(row) {
  return { domain: 'stories', view: 'story_detail', storyId: row.id, file: row.file,
    storyDomain: row.domain, sectionId: String(row.sectionId) }
}

function boundImage(binding, kind) {
  if (!safeAssetUrl(binding?.url) || binding.status === 'file-not-found') return null
  const verified = binding.status === 'verified-local-file' ||
    (/^[a-f0-9]{64}$/u.test(binding.sha256 || '') && Number.isFinite(binding.width) && binding.width > 0 &&
      Number.isFinite(binding.height) && binding.height > 0)
  return verified ? { ...binding, kind, status: binding.status || 'catalogued' } : null
}

/** Only explicitly promoted original character art may become the portal portrait. */
export function portalIdolPortrait(registry, idolCode, theme = 'story_visual') {
  const story = theme === 'story_visual' && (registry?.entries || []).find(row => row.kind === 'story_visual' && row.idol_code === idolCode &&
    row.asset_url === `/assets/stories/characters/image_chara_story_visual_${idolCode}.png` &&
    row.unity_object?.asset_name === `image_chara_story_visual_${idolCode}` &&
    row.master_evidence?.identity_scope === 'master_idol' && row.master_evidence.compiled_files?.every(file=>file.startsWith(`1_2_${idolCode}_`)) &&
    /^[a-f0-9]{64}$/.test(row.output?.sha256 || '') && row.output.width > 0 && row.output.height > 0 &&
    row.raw_source?.sha256 && row.master_evidence?.compiled_files?.length)
  if (story) return {url:story.asset_url,width:story.output.width,height:story.output.height,kind:'story_visual'}
  const entry = (registry?.entries || []).find(row => row.kind === 'birthday_visual' && row.idol_code === idolCode &&
    (row.asset_url === `/assets/stories/birthday/image_chara_birthday_visual_${idolCode}.png` ||
      (['012yus', '013kys'].includes(idolCode) && row.asset_url === '/assets/stories/birthday/image_chara_birthday_visual_012yus-013kys.png' &&
        row.shared_identity_ids?.length === 2 && row.shared_identity_ids.includes('012yus') && row.shared_identity_ids.includes('013kys'))) &&
    /^[a-f0-9]{64}$/u.test(row.output?.sha256 || '') && row.output.width > 0 && row.output.height > 0 &&
    row.raw_source?.sha256 && row.master_evidence?.compiled_files?.length)
  return entry ? { url: entry.asset_url, width: entry.output.width, height: entry.output.height,kind:'birthday_visual' } : null
}

export function portalEventRole(detail, eventId, idolCode) {
  if (!idolCode || detail?.id !== eventId || detail.view?.identity?.id !== eventId) return ''
  const rewards = detail.view.rewards
  const ownedCards = (rewards?.cards || []).filter(card => card.character_id === idolCode)
  for (const card of ownedCards) {
    if ((card.methods || []).some(method => method.kind === 'point' && (rewards.general || []).some(row =>
      row.key === method.key && ['point', 'repeated'].includes(row.scope) && row.product?.kind === 'card' &&
      row.product.target?.card === card.card_resource_id && [row.totalPoint, row.intervalPoint].some(Number.isFinite)))) return '累计 PT 报酬'
  }
  if (ownedCards.length) return '活动报酬卡'
  if (detail.view.exchangeRewards?.cards?.some(card => card.character_id === idolCode)) return '兑换报酬'
  return ''
}

function songStageTarget(row, manifest, unitCode) {
  if (manifest === null || manifest === undefined) return null
  requireValue(manifest.schemaVersion === 1 && manifest.timeUnit === 'ms' && manifest.songs &&
    typeof manifest.songs === 'object' && !Array.isArray(manifest.songs), 'stage manifest shape is invalid')
  const entries = manifest.songs[row.song_code]
  if (!Array.isArray(entries)) return null
  const ids = new Map()
  for (const group of Object.values(manifest.songs)) {
    for (const entry of Array.isArray(group) ? group : []) {
      if (typeof entry?.id === 'string') ids.set(entry.id, (ids.get(entry.id) || 0) + 1)
    }
  }
  const eligible = entries.filter(entry => SONG_CODE.test(entry?.id || '') && ids.get(entry.id) === 1 &&
    typeof entry.variant === 'string' && ['choreography_candidate', 'special_single'].includes(entry.stageKind) &&
    /^[a-f0-9]{64}$/u.test(entry.entrySha256 || '') &&
    entry.url === `/data/song_timelines/entries/${entry.id}.json`)
  const preferred = unitCode ? eligible.filter(entry => entry.variant === unitCode) : []
  const base = eligible.filter(entry => entry.variant === '')
  const candidates = preferred.length ? preferred : base
  if (candidates.length !== 1) return null
  return { songCode: row.song_code, choreographyId: candidates[0].id }
}

function validateEventRows(rows, bootstrap) {
  requireValue(Array.isArray(rows), 'event overview rows must be an array')
  const ids = new Set()
  for (const row of rows) {
    requireValue(typeof row?.id === 'string' && /^(?:\d+|event:\d+)$/u.test(row.id) && row.id === String(row.event_id) &&
      /^\d+$/u.test(row.event_code || '') && nonempty(row.title) && !ids.has(row.id), 'event identity is invalid or duplicated')
    if (row.id.startsWith('event:')) requireValue(row.id === `event:${row.event_code}`, 'historical event identity differs from its source code')
    ids.add(row.id)
    detailDescriptor(bootstrap, 'events', row.detail, row.id)
  }
}

function preferredStats(preferredId, detail) {
  if (detail !== null && detail !== undefined) requireValue(detail.id === preferredId && detail.view?.profile?.idol_code === preferredId,
    'preferred statistics belong to a different idol')
  const stats = detail?.view?.stats
  return [['cards', '卡片'], ['stories', STORY_KINDS.idol_story.label], ['chats', '个人聊天'], ['phones', STORY_KINDS.card_scenarios.label]]
    .map(([id, label]) => ({ id, label, value: integer(stats?.[id]) }))
}

export function buildPortalDesktopOverview({ bootstrap, cards = [], songs = [], stories = [], events = [], stageManifest = null,
  preferredIdol = null, preferredDetail = null, idolName, cardTitle, songTitle, storyTitle, storySummary, eventTitle,
  loading = false, error = '', available = {}, portraits = null, eventDetails = [], storyCollections = [], units = [], cardFacets = null, gatewayCounts = {} } = {}) {
  const directory = identities(bootstrap)
  const preferredId = typeof preferredIdol === 'string' ? preferredIdol : preferredIdol?.id || ''
  requireValue(!preferredId || directory.has(preferredId), 'preferred idol is outside the formal directory')
  validatePortalSearchRows('cards', cards, bootstrap)
  validatePortalSearchRows('songs', songs, bootstrap)
  validatePortalSearchRows('stories', stories, bootstrap)
  validateEventRows(events, bootstrap)
  const stats = preferredStats(preferredId, preferredDetail)
  const preferred = directory.get(preferredId)
  const selectedCards = preferredId ? cards.filter(row => row.character_id === preferredId) : cards
  const rarityOrder = { SSR: 0, SR: 1, R: 2, N: 4 }
  const previewCards = [...selectedCards].sort((left, right) => (rarityOrder[left.rarity] ?? 3) - (rarityOrder[right.rarity] ?? 3))
  const relatedSong = row => Boolean(preferredId && songMatchesIdol(row, preferred))
  const previewSongs = preferredId ? songs.filter(relatedSong) : songs
  const relatedStory = row => Boolean(preferredId && storyMatchesIdol(row, preferred))
  const readableStories = stories.filter(row => row.exists === true)
  const previewStories = preferredId ? readableStories.filter(relatedStory) : readableStories
  const relatedEventIds = idolEventIds(preferredDetail)
  const relatedEvent = row => eventMatchesIdol(row, preferred, relatedEventIds)
  const previewEvents = (preferredId ? events.filter(relatedEvent) : [...events])
    .sort((a, b) => (b.release_at || 0) - (a.release_at || 0) || a.id.localeCompare(b.id))
  const collections = {
    cards: previewCards.map(row => ({ id: row.resource_id, title: sourceText(cardTitle, text(row.title) || text(row.title_full)),
      idolName: idolDisplay(row.character_id, directory, idolName), idolCode: row.character_id, unitCode: text(directory.get(row.character_id)?.unitCode), unitName: text(directory.get(row.character_id)?.unitName), rarity: text(row.rarity), image: cardImage(row),
      landscape: cardLandscape(row),
      attribute: cardAttribute(row, cardFacets, bootstrap.release),
      target: cardTarget(row) })),
    songs: previewSongs.map(row => ({ id: row.song_code, title: sourceText(songTitle, text(row.title)),
      unitName: text(row.performance?.unitName), performanceKind: text(row.performance?.scope), image: songImage(row), target: songTarget(row),
      performerLabel: !preferredId && row.performance?.scope === 'configurable_formation' ? '315 ALL STARS' : '',
      performers: (row.performance?.performers || []).filter(person => directory.has(person.id))
        .map(person => ({ id: person.id, name: idolDisplay(person.id, directory, idolName) })),
      relationLabel: preferredId && (row.performance?.performers || []).some(person => person.id === preferredId) ? '演唱成员' : preferredId ? '组合歌曲' : '',
      isPreferredRelated: relatedSong(row), stageTarget: songStageTarget(row, stageManifest, text(preferred?.unitCode)) })),
    stories: previewStories.map(row => ({ id: row.id, domain: row.domain, title: sourceText(storyTitle, text(row.title)),
      subtitle: [text(row.domainLabel) || storyLabels[row.domain], text(row.episodeLabel) || text(row.subtitle),
        Array.isArray(row.domainAliases) && row.domainAliases.length ? '生日共享' : ''].filter(Boolean).join(' · '),
      summary: sourceText(storySummary, text(row.preplaySynopsis?.text)),
      cast: [...new Set(row.characters || [])].filter(id => directory.has(id))
        .map(id => ({ id, name: idolDisplay(id, directory, idolName), accentColor: directory.get(id).color || '' })),
      image: boundImage(row.image, 'story_cover') || boundImage(row.resources?.hero, 'story_cover'), target: storyTarget(row) })),
    events: previewEvents.map(row => ({ id: row.id, title: sourceText(eventTitle, text(row.title)),releaseAt:row.release_at,date:historicalDate(row.release_at),
      subtitle: [eventKindLabels[row.eventKind], row.isReprint === true ? '复刻' : '',
        Number.isFinite(row.release_at) && new Date(row.release_at * 1000).getUTCFullYear() > 2000 &&
          new Date(row.release_at * 1000).getUTCFullYear() < 2099 ? historicalDate(row.release_at) : ''].filter(Boolean).join(' · '),
      relationLabel: preferredId ? portalEventRole(eventDetails.find(detail => detail.id === row.id), row.id, preferredId) ||
        (row.resources?.storyCast?.includes(preferredId) ? '剧情登场' : '活动关联') : '',
      image: boundImage(row.resources?.hero, 'event_banner') || boundImage(row.image, 'event_banner'),
      target: { domain: 'events', view: 'event_detail', eventId: row.id } })),
  }
  const footprints = [['cards', cards], ['songs', songs], ['stories', readableStories], ['events', events]]
    .map(([id, rows]) => ({ id, label: portalFootprintLabel(id, Boolean(preferredId)),
      value: loading || available[id] === false || (id === 'events' && preferredId && !preferredDetail) ? null : collections[id].length,
      total: loading || available[id] === false ? null : rows.length }))
  return {
    counts: [['cards', '卡片'], ['stories', '故事条目'], ['songs', '歌曲'], ['idols', '偶像']]
      .map(([id, label]) => ({ id, label, value: domainCount(bootstrap, id) })),
    units: [...new Set([...directory.values()].map(idol => idol.unitCode).filter(Boolean))].map(code => ({
      id: code, title: text([...directory.values()].find(idol => idol.unitCode === code)?.unitName),
      color: /^#[a-f0-9]{6}$/i.test(units.find(row=>row.catalog?.unit?.unit_code===code)?.catalog.unit.unit_color || '') ? units.find(row=>row.catalog?.unit?.unit_code===code).catalog.unit.unit_color : '#33a8a5',
      members: [...directory.values()].filter(idol => idol.unitCode === code).map(idol => ({id: idol.id, name: idolDisplay(idol.id, directory, idolName), color: idol.color})),
      target: {domain:'units',view:'unit_detail',unitCode:code},
    })),
    mainCollections: storyCollections.filter(row => row.domain === 'main').map(row => ({
      id: row.id, title: row.title, chapterCount: row.chapterCount, episodeCount: row.episodeCount,
      image: safeAssetUrl(row.visualUrl) ? {url:row.visualUrl,kind:'story_cover',status:'catalogued'} : null,
      target: row.chapterCount > 0 ? {domain:'collections',view:'story_collection',collectionId:row.id,storyDomain:row.domain,sectionId:row.sectionId} : null,
    })),
    eventYears: [...new Set(events.filter(row => Number.isFinite(row.release_at) && row.release_at > 0).map(row => new Date(row.release_at * 1000).getUTCFullYear()))].sort().filter(year => year > 2000 && year < 2099).map(year => {
      const rows = events.filter(row => new Date(row.release_at * 1000).getUTCFullYear() === year).sort((a,b) => a.release_at-b.release_at)
      return {year,count:rows.length,from:historicalDate(rows[0].release_at),to:historicalDate(rows.at(-1).release_at),
        previews: rows.slice(0,2).map(row => collections.events.find(event => event.id === row.id)).filter(Boolean)}
    }),
    preferredStats: stats,
    gatewayCounts,
    scopeId: preferredId, collections, footprints,
    portrait: portalIdolPortrait(portraits, preferredId),
    kana: text(preferredDetail?.view?.profile?.name_fields?.kana),
    birthday: text(preferredDetail?.view?.profile?.birthday || preferredIdol?.birthday),
    preferredUnitName: text(preferred?.unitName),
    preferredUnitCode: text(preferred?.unitCode),
    unitCount: [...directory.values()].every(idol => nonempty(idol.unitCode))
      ? new Set([...directory.values()].map(idol => idol.unitCode)).size : null,
    cards: collections.cards.slice(0, 3),
    songs: preferredId ? collections.songs : collections.songs.slice(0, 4),
    stories: collections.stories.slice(0, 4),
    events: collections.events.slice(0, 3),
    loading: loading === true, error: text(error),
  }
}

const EXTRA_STORY_BANNER_PATTERNS = Object.freeze([
  [/^5_00_.*_22/u, '/assets/stories/extra/image_extra_banner_1010010.png'],
  [/^5_05_001_00/u, '/assets/stories/extra/image_extra_banner_1010040.png'],
  [/^5_05_002_00/u, '/assets/stories/extra/image_extra_banner_1010060.png'],
  [/^5_06_.*_22/u, '/assets/stories/extra/image_extra_banner_1010070.png'],
  [/^5_05_003_00/u, '/assets/stories/extra/image_extra_banner_1010080.png'],
  [/^5_00_.*_23/u, '/assets/stories/extra/image_extra_banner_1010090.png'],
  [/^5_05_004_00/u, '/assets/stories/extra/image_extra_banner_1010100.png'],
])

function storySearchVisual(row, { directory, unitCodeById, eventImageByCode }) {
  const sectionId = String(row.sectionId ?? '')
  if (row.domain === 'event') {
    const url = eventImageByCode.get(sectionId)
    return { image: url ? { url, kind: 'story_cover', status: 'catalogued' } : null, avatar: null }
  }
  if (row.domain === 'main') {
    const index = { '101': '01', '102': '02' }[sectionId]
    const url = index ? `/assets/stories/main/image_story_main_button_${index}.png` : ''
    return { image: safeAssetUrl(url) ? { url, kind: 'story_cover', status: 'catalogued' } : null, avatar: null }
  }
  if (row.domain === 'unit_story') {
    const unitCode = unitCodeById.get(String(row.unitId ?? ''))
    const url = unitCode ? `/assets/stories/units/image_unit_story_button_${unitCode}.png` : ''
    return { image: safeAssetUrl(url) ? { url, kind: 'story_cover', status: 'catalogued' } : null, avatar: null }
  }
  if (row.domain === 'extra') {
    const file = text(row.file)
    const match = EXTRA_STORY_BANNER_PATTERNS.find(([pattern]) => pattern.test(file))
    const url = match?.[1] || ''
    return { image: safeAssetUrl(url) ? { url, kind: 'story_cover', status: 'catalogued' } : null, avatar: null }
  }
  const chars = Array.isArray(row.characters) ? row.characters : []
  const isKnownPerson = code => typeof code === 'string' && (directory.has(code) || /^10[12][a-z]{3}$/i.test(code))
  const protagonist = (row.domain === 'idol_story' && directory.has(sectionId) ? sectionId : '') || chars.find(isKnownPerson) || ''
  if (!protagonist) return { image: null, avatar: null }
  const url = getCharaIconUrl(protagonist)
  return {
    image: safeAssetUrl(url) ? { url, kind: 'story_avatar', status: 'catalogued' } : null,
    avatar: { idolCode: protagonist, accentColor: directory.get(protagonist)?.color || '' },
  }
}

export function buildPortalSearchResults({ query = '', rowsByDomain = {}, bootstrap, eventRows = [], idolName, idolSearch,
  cardTitle, cardSearch, songTitle, storyTitle } = {}) {
  const terms = normalizeSearch(query).split(' ').filter(Boolean)
  if (!terms.length) return []
  const directory = identities(bootstrap), results = []
  const unitCodeById = new Map()
  for (const idol of directory.values()) {
    if (idol.unitId != null && idol.unitCode) unitCodeById.set(String(idol.unitId), idol.unitCode)
  }
  const eventImageByCode = new Map()
  for (const event of [...(Array.isArray(rowsByDomain.events) ? rowsByDomain.events : []), ...(Array.isArray(eventRows) ? eventRows : [])]) {
    const url = event?.image?.status === 'file-not-found' ? '' : text(event?.image?.url)
    if (!safeAssetUrl(url)) continue
    const code = event?.event_code != null && event.event_code !== ''
      ? String(event.event_code)
      : (/^(?:4|event:)(\d{5})$/u.test(String(event?.id || '')) ? String(event.id).replace(/^(?:4|event:)/u, '') : '')
    if (code && !eventImageByCode.has(code)) eventImageByCode.set(code, url)
  }
  for (const domain of PORTAL_SEARCH_DOMAINS) {
    const rows = rowsByDomain[domain] || []
    validatePortalSearchRows(domain, rows, bootstrap)
    for (const row of rows) {
      let result, searchable
      if (domain === 'cards') {
        const source = text(row.title) || text(row.title_full), label = sourceText(cardTitle, source)
        const owner = idolDisplay(row.character_id, directory, idolName)
        result = { key: `cards:${row.resource_id}`, domain, label, subtitle: [text(row.rarity), owner].filter(Boolean).join(' · '),
          image: cardImage(row, true), target: cardTarget(row) }
        searchable = [source, row.title_full, label, sourceText(cardSearch, source), owner,
          sourceText(idolSearch, row.character_id, text(directory.get(row.character_id)?.name)), row.rarity, row.resource_id]
      } else if (domain === 'songs') {
        const label = sourceText(songTitle, text(row.title)), unit = text(row.performance?.unitName)
        result = { key: `songs:${row.song_code}`, domain, label, subtitle: unit || '歌曲', image: songImage(row), target: songTarget(row) }
        searchable = [row.title, label, row.kana, row.song_code, unit,
          ...(Array.isArray(row.performance?.performers) ? row.performance.performers.flatMap(idol =>
            [text(idol.displayName), sourceText(idolName, text(idol.id), text(idol.displayName)), sourceText(idolSearch, text(idol.id), text(idol.displayName))]) : []),
          ...(Array.isArray(row.variants) ? row.variants.flatMap(variant => [text(variant.title), text(variant.song_code)]) : [])]
      } else if (domain === 'idols') {
        const metadata = directory.get(row.id), label = idolDisplay(row.id, directory, idolName)
        result = { key: `idols:${row.id}`, domain, label, subtitle: text(metadata.unitName),
          image: { url: getCharaIconUrl(row.id), kind: 'idol_icon', status: 'catalogued' },
          avatar: { idolCode: row.id, accentColor: metadata.color || '' },
          target: { domain: 'idols', view: 'idol_detail', idolCode: row.id } }
        searchable = [row.name, label, metadata.kana, metadata.unitName, row.id, sourceText(idolSearch, row.id, row.name)]
      } else {
        if (row.exists !== true) continue
        const source = text(row.title)
        const label = (typeof storyTitle === 'function' ? text(storyTitle(row.file, source, row.domain)) : '') || source
        const visual = storySearchVisual(row, { directory, unitCodeById, eventImageByCode })
        const protagonistName = visual.avatar?.idolCode ? idolDisplay(visual.avatar.idolCode, directory, idolName) : ''
        const domainLabel = storyLabels[row.domain] || ''
        const rawEp = text(row.episodeLabel)
        const rawSub = ['card_scenarios', 'work'].includes(row.domain) ? protagonistName : (rawEp || text(row.subtitle))
        result = { key: `stories:${row.id}`, domain, label,
          subtitle: [domainLabel, rawSub].filter(Boolean).join(' · '),
          storyDomain: row.domain, storyFile: row.file, domainLabel, episodeLabel: rawEp,
          rawSubtitle: text(row.subtitle), protagonistName,
          image: visual.image, ...(visual.avatar ? { avatar: visual.avatar } : {}),
          target: storyTarget(row) }
        searchable = [source, label, row.subtitle, row.episodeLabel, storyLabels[row.domain], ...storyKindAliases(row.domain), row.id, row.file,
          ...(Array.isArray(row.domainAliases) ? row.domainAliases : []),
          ...(Array.isArray(row.characters) ? row.characters.flatMap(id => directory.has(id)
            ? [idolDisplay(id, directory, idolName), text(directory.get(id).name), sourceText(idolSearch, id, text(directory.get(id).name))] : []) : [])]
      }
      const haystack = normalizeSearch(searchable.filter(value => typeof value === 'string').join(' '))
      if (terms.every(term => haystack.includes(term))) results.push(result)
    }
  }
  return results
}
