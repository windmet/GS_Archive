// Entity head shells: a copy of the built index.html per idol (/idols/<id>/index.html, and its 事务所 /office/<id>/ and
// 通信 /mobile/<id>/), unit
// (/units/<code>/index.html), card (/cards/<resource_id>/index.html), song (/songs/<song_code>/index.html) and event
// (/events/<410001 | 10019>/index.html) and gasha (/gashas/<210003 | ticket-…>/index.html), plus one per section root
// (/cards/index.html, /items/index.html, …), whose <head> carries that page's title, description, canonical and Open Graph
// tags. The body and scripts are untouched, so the SPA boots as usual and reads the path locator. Link
// previews (X, Discord, LINE) and crawlers that do not run JavaScript see the entity instead of the generic page.
//   node scripts/generate-entity-head-shells.mjs [--dist=.analysis/build-check] [--origin=https://…] [--check]
// Static HTML is zh-CN (docs/GS_ARCHIVE_PORTAL_STATIC_ROUTE_PLAN_20261012.md §0.1). Names come from the same
// sources the app uses: bootstrap idols for identity and units, zh-CN entity translations for display names,
// the card index and the zh-CN card title overlay for cards, the song catalog for songs, and the event supplement
// index, event media and the archive manifest's legacy event ids for events (song and event titles are not
// translated anywhere in the app).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { archiveCardName, archiveSongChartName, archiveSongStageName, archiveEntityTitle, archiveIdolPlaceName, archiveTabSectionTitle } from '../src/presentation/ArchiveDocumentTitle.js'
import { PUBLIC_PATH_ROUTES, SECTION_PATH_ROUTES, ARCHIVE_SECTION_PATHS, publicRoutePath, publicRouteQueryDefaults } from '../src/core/publicRoutes.js'
import { eventTitle } from '../src/presentation/EventTitle.js'
import { translatedGashaName } from '../src/data/gashaTicketCatalog.js'
import { SONG_PERFORMER_SCOPES } from '../src/presentation/SongPresentation.js'
import { eventKindLabels, historicalDate } from '../src/presentation/DomainPresentation.mjs'
import { PORTAL_PRELOAD, readModelPreloadLink } from './lib/portal-preload.mjs'
import { STORY_KINDS } from '../src/core/archiveSections.js'
import { STORY_DOMAIN_LABELS } from '../src/data/storyCatalog.js'
import { storyCollectionTitle, seasonalCampaignTitle } from '../src/presentation/StoryPageTitle.js'
import { matchingCandidate } from './lib/archive-bootstrap-plugin.mjs'
import { loadArchiveSources } from './lib/archive-sources.mjs'

export const DEFAULT_ORIGIN = 'https://gs-archive-preview.pages.dev'
const SITE = 'GS Archive'
const routeFor = view => PUBLIC_PATH_ROUTES.find(route => route.view === view)
const accepts = (view, id) => {
  const route = routeFor(view)
  const segment = route.toPath ? route.toPath(id) : id
  return route.pattern.test(segment) && (route.fromPath ? route.fromPath(segment) : segment) === id
}
export const eventPathSegment = routeFor('event_detail').toPath
// Section roots (archiveRoute.js SECTION_PATH_ROUTES): the view whose section name titles the page, and what it lists.
const SECTION_DESCRIPTIONS = Object.freeze({
  idols: { description: 'SideM GROWING STARS 全部偶像一览：按组合浏览档案、卡片与剧情。' },
  units: { description: 'SideM GROWING STARS 全部组合一览：成员、团体剧情、活动与歌曲。' },
  cards: { description: 'SideM GROWING STARS 全部卡片一览：按偶像、稀有度与属性筛选，查看卡面、技能与获得方式。' },
  songs: { description: 'SideM GROWING STARS 全部歌曲一览：演唱成员、试听、谱面与相关活动。' },
  events: { description: 'SideM GROWING STARS 历史活动一览：活动剧情、报酬卡与参加偶像。' },
  gashas: { description: 'SideM GROWING STARS 历史卡池一览：开放时间、Pickup 卡片与抽取道具。' },
  stories: { description: 'SideM GROWING STARS 剧情一览：主线、活动、个人剧情、生日与季节企划。' },
  items: { description: 'SideM GROWING STARS 道具图鉴：用途、获得来源与相关卡片。' },
  honors: { description: 'SideM GROWING STARS 称号图鉴：获得条件与相关偶像、组合。' },
  currencies: { description: 'SideM GROWING STARS 货币：星钻、金币、记忆之星等的获得来源与用途。' },
  costumes: { description: 'SideM GROWING STARS 服装图鉴：全部衣装缩略图、所属偶像与穿着的卡片。' },
  photos: { description: 'SideM GROWING STARS 摄影资源：服装、背景、滤镜与贴纸素材。' },
  live: { description: 'SideM GROWING STARS LIVE：浏览歌曲谱面与2D舞台。' },
  studio: { description: 'SideM GROWING STARS 摄影工作台：使用服装、背景与装饰素材制作画面。' },
  'studio/edit': { description: 'SideM GROWING STARS 摄影编辑器：选择地点与人物，在素材、画布与检查器中编辑构图。' },
  about: { description: '关于 SideM GROWING STARS 资料馆：收录范围、资料来源与使用说明。' },
  search: { description: 'SideM GROWING STARS 全站搜索：检索偶像、组合、卡片、歌曲、活动、卡池、剧情与图鉴档案。' },
  status: { description: 'SideM GROWING STARS 资料馆资源状态：查看收录与可用情况。' },
  scores: { description: 'SideM GROWING STARS 剧情配乐：剧情中的背景音乐、剧中歌曲、环境音与音效，以及使用它们的剧情。' },
  unused: { description: 'SideM GROWING STARS 其他语音：事务所系统语音、登录标题呼号，以及游戏内留有音频但未使用的语音。' },
})
export const SECTION_SHELLS = Object.freeze(Object.fromEntries(SECTION_PATH_ROUTES.map(route => {
  const storyTitle = route.storyKind && (STORY_KINDS[route.storyKind]?.label || STORY_DOMAIN_LABELS[route.storyKind])
  const description = route.storyKind ? `SideM GROWING STARS ${storyTitle}：浏览已收录的剧情与相关档案。` : SECTION_DESCRIPTIONS[route.prefix]?.description
  if (!description) throw new Error(`Section ${route.prefix} has no head shell`)
  return [route.prefix, Object.freeze({ view: route.view, kind: route.implied.collection_kind, description,
    title: storyTitle || archiveTabSectionTitle(route.view, route.implied.collection_kind) })]
})))

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])
}

function headTags({ title, description, url, image, type }) {
  const e = escapeHtml
  return [
    `<title>${e(title)}</title>`,
    `<meta name="description" content="${e(description)}" />`,
    `<link rel="canonical" href="${e(url)}" />`,
    `<meta property="og:type" content="${e(type)}" />`,
    `<meta property="og:site_name" content="${SITE}" />`,
    `<meta property="og:locale" content="zh_CN" />`,
    `<meta property="og:title" content="${e(title)}" />`,
    `<meta property="og:description" content="${e(description)}" />`,
    `<meta property="og:url" content="${e(url)}" />`,
    `<meta property="og:image" content="${e(image)}" />`,
    `<meta name="twitter:card" content="summary" />`,
  ].map(tag => `    ${tag}`).join('\n')
}

function withHead(template, tags, preloads = [], release = '') {
  const titles = template.match(/<title>[\s\S]*?<\/title>/g) || []
  if (titles.length !== 1) throw new Error(`index.html must have exactly one <title>, found ${titles.length}`)
  if ((template.match(/<\/head>/g) || []).length !== 1) throw new Error('index.html must have exactly one </head>')
  const preloadTags = [...new Set(preloads)].map(url => `    ${readModelPreloadLink(url, release)}`).join('\n')
  const block = preloadTags ? `${tags}\n${preloadTags}` : tags
  // An entity page never opens on the Portal, so it preloads none of the Portal's files.
  return template.replace(/[ \t]*<title>[\s\S]*?<\/title>\r?\n?/, '')
    .replace(PORTAL_PRELOAD, '')
    .replace(/<link data-portal-asset [^>]+>\r?\n?/g, '')
    .replace('</head>', `${block}\n  </head>`)
}

// idols: bootstrap `idols[]` ({ id, name, kana, unitCode, unitName }); idolNames: { [id]: zh-CN display name };
// cards: card index rows ({ resource_id, character_id, rarity, title }); cardTitles: { [source title]: zh-CN };
// songs: song catalog rows ({ song_code, title, jacket_url, performance_mapping });
// events: publishedEvents() rows ({ id, code, title, kind, openAt, image }).
// gashas: publishedGashas() rows ({ id, name, openAt, image }); sections: include the section root shells.
// entityPreloads: optional { [shellPath]: string[] } of pinned /_catalog/v/<release>/...json URLs.
export function renderEntityHeadShells({ template, idols, idolNames = {}, cards = [], cardTitles = {}, songs = [], stageSongCodes = [], events = [], gashas = [], storySources = null, sections = false, origin = DEFAULT_ORIGIN, entityPreloads = null, release = '' }) {
  const base = origin.replace(/\/$/, '')
  const display = idol => idolNames[idol.id] || idol.name
  const shells = []
  const units = new Map()
  const preloadsFor = shellPath => (entityPreloads && Array.isArray(entityPreloads[shellPath])) ? entityPreloads[shellPath] : []
  const pushShell = (shell) => {
    shells.push({ ...shell, html: withHead(template, headTags(shell.tags), preloadsFor(shell.path), release) })
  }
  if (stageSongCodes.some(code => !songs.some(song => song.song_code === code))) throw new Error('Stage song is not published')
  for (const idol of idols) {
    if (!accepts('idol_detail', idol.id)) throw new Error(`Unexpected idol id ${idol.id}`)
    const name = display(idol)
    const aside = [idol.name && idol.name.replace(/\s+/g, '') !== name.replace(/\s+/g, '') ? idol.name : '', idol.unitName || ''].filter(Boolean)
    const location = `/idols/${idol.id}/`
    pushShell({
      path: `idols/${idol.id}/index.html`,
      kind: 'idol', id: idol.id, url: base + location,
      tags: {
        title: archiveEntityTitle(name),
        description: `${name}${aside.length ? `（${aside.join('，')}）` : ''}的卡牌、剧情、歌曲与相关档案。`,
        url: base + location,
        image: `${base}/assets/idols/icons/image_chara_icon_${idol.id}.png`,
        type: 'profile',
      },
    })
    // The idol's 事务所 (only idols the home lists) and 通信 (every idol), named as their tabs (archiveIdolPlaceName).
    for (const place of [
      idol.home_available !== false && { kind: 'office', view: 'home', description: `${name}的事务所：立绘、服装与事务所语音。` },
      { kind: 'mobile', view: 'mobile_archive', description: `${name}的通信：个人聊天、电话通信、组合聊天与随机话题。` },
    ].filter(Boolean)) {
      const placeLocation = `/${place.kind}/${idol.id}/`
      pushShell({
        path: `${place.kind}/${idol.id}/index.html`,
        kind: place.kind, id: idol.id, url: base + placeLocation,
        tags: {
          title: archiveEntityTitle(archiveIdolPlaceName(place.view, name)),
          description: place.description,
          url: base + placeLocation,
          image: `${base}/assets/idols/icons/image_chara_icon_${idol.id}.png`,
          type: 'website',
        },
      })
    }
    if (idol.unitCode) {
      if (!units.has(idol.unitCode)) units.set(idol.unitCode, { code: idol.unitCode, name: idol.unitName || idol.unitCode, members: [] })
      units.get(idol.unitCode).members.push(name)
    }
  }
  for (const unit of units.values()) {
    if (!accepts('unit_detail', unit.code)) throw new Error(`Unexpected unit code ${unit.code}`)
    const location = `/units/${unit.code}/`
    pushShell({
      path: `units/${unit.code}/index.html`,
      kind: 'unit', id: unit.code, url: base + location,
      tags: {
        title: archiveEntityTitle(unit.name),
        description: `${unit.name}（${unit.members.join('、')}）的成员、卡牌、剧情与歌曲档案。`,
        url: base + location,
        image: `${base}/assets/units/logos/image_unit_logo_${unit.code}.png`,
        type: 'website',
      },
    })
  }
  const idolById = new Map(idols.map(idol => [idol.id, idol]))
  for (const card of cards) {
    if (!accepts('card_detail', card.resource_id)) throw new Error(`Unexpected card id ${card.resource_id}`)
    const idol = idolById.get(card.character_id)
    if (!idol) throw new Error(`Card ${card.resource_id} has no idol ${card.character_id}`)
    const title = cardTitles[card.title] || card.title
    const name = archiveCardName(title, display(idol))
    const location = `/cards/${card.resource_id}/`
    pushShell({
      path: `cards/${card.resource_id}/index.html`,
      kind: 'card', id: card.resource_id, url: base + location,
      tags: {
        title: archiveEntityTitle(name),
        description: `${display(idol)}的${card.rarity}卡片「${title}」${title !== card.title ? `（${card.title}）` : ''}：卡面、技能、语音与相关剧情。`,
        url: base + location,
        image: `${base}/assets/cards/icons/image_card_icon_${card.resource_id}.png`,
        type: 'website',
      },
    })
  }
  for (const song of songs) {
    if (!accepts('song_detail', song.song_code)) throw new Error(`Unexpected song code ${song.song_code}`)
    if (!song.title) throw new Error(`Song ${song.song_code} has no title`)
    if (!/^\/assets\/songs\/[a-z0-9_]+\.png$/.test(song.jacket_url || '')) throw new Error(`Song ${song.song_code} has no jacket`)
    // Same performer label as the song catalogue: the confirmed unit, else the special-lineup scope.
    const mapping = song.performance_mapping || {}
    const unit = mapping.confirmed_unit?.unit_name || ''
    const scope = unit ? '' : SONG_PERFORMER_SCOPES[mapping.performer_scope]?.[0] || ''
    const location = `/songs/${song.song_code}/`
    pushShell({
      path: `songs/${song.song_code}/index.html`,
      kind: 'song', id: song.song_code, url: base + location,
      tags: {
        title: archiveEntityTitle(song.title),
        description: `${unit ? `${unit}演唱的` : ''}歌曲「${song.title}」${scope ? `（${scope}）` : ''}：演唱成员、试听、谱面与相关剧情。`,
        url: base + location,
        image: base + song.jacket_url,
        type: 'website',
      },
    })
    const chartLocation = publicRoutePath(routeFor('chart_lab'), { song: song.song_code })
    if (!chartLocation) throw new Error(`Unexpected chart song code ${song.song_code}`)
    pushShell({
      path: `${chartLocation.slice(1)}index.html`, kind: 'chart', id: song.song_code, url: base + chartLocation,
      tags: {
        title: archiveEntityTitle(archiveSongChartName(song.title)),
        description: `歌曲「${song.title}」的谱面预览：难度、透视轨道与长轨图、声音和自动演示。`,
        url: base + chartLocation, image: base + song.jacket_url, type: 'website',
      },
    })
    if (stageSongCodes.includes(song.song_code)) {
      const stageLocation = publicRoutePath(routeFor('chibi_stage'), { song: song.song_code })
      pushShell({ path: `${stageLocation.slice(1)}index.html`, kind: 'stage', id: song.song_code, url: base + stageLocation,
        tags: {
          title: archiveEntityTitle(archiveSongStageName(song.title)),
          description: `歌曲「${song.title}」的2D舞台：编舞版本、出演成员、衣装与画面设置。`,
          url: base + stageLocation, image: base + song.jacket_url, type: 'website',
        },
      })
    }
  }
  for (const event of events) {
    if (!accepts('event_detail', event.id)) throw new Error(`Unexpected event id ${event.id}`)
    if (!event.title) throw new Error(`Event ${event.id} has no title`)
    if (!/^\/assets\/domain-images\/event\/[a-z0-9_/]+\.png$/.test(event.image || '')) throw new Error(`Event ${event.id} has no image`)
    const location = `/events/${eventPathSegment(event.id)}/`
    pushShell({
      path: `events/${eventPathSegment(event.id)}/index.html`,
      kind: 'event', id: event.id, url: base + location,
      tags: {
        title: archiveEntityTitle(event.title),
        // Seventeen 315 CARNIVAL events share one title; the start date tells them apart. Reprints say 復刻 in the title.
        description: `${eventKindLabels[event.kind] || ''}活动「${event.title}」，${historicalDate(event.openAt)}开始：活动剧情、报酬卡与参加偶像。`,
        url: base + location,
        image: base + event.image,
        type: 'website',
      },
    })
  }
  for (const gasha of gashas) {
    if (!accepts('gasha_detail', gasha.id)) throw new Error(`Unexpected gasha id ${gasha.id}`)
    if (!gasha.name) throw new Error(`Gasha ${gasha.id} has no name`)
    if (!/^\/assets\/[a-z0-9_/.-]+\.(png|jpg|webp)$/i.test(gasha.image || '')) throw new Error(`Gasha ${gasha.id} has no image`)
    const location = `/gashas/${gasha.id}/`
    pushShell({
      path: `gashas/${gasha.id}/index.html`,
      kind: 'gasha', id: gasha.id, url: base + location,
      tags: {
        title: archiveEntityTitle(gasha.name),
        description: `卡池「${gasha.name}」${gasha.openAt ? `，${historicalDate(gasha.openAt)}开放` : ''}：Pickup 卡片、开放时间与抽取道具。`,
        url: base + location,
        image: base + gasha.image,
        type: 'website',
      },
    })
  }
  if (storySources) {
    const addStory = (view, params, id, title, description, image = '') => {
      const location = PUBLIC_PATH_ROUTES.filter(route => route.view === view).map(route => publicRoutePath(route, params)).find(Boolean)
      if (!location || !title) throw new Error(`Invalid story head identity or title: ${view} ${id}`)
      pushShell({ path: `${location.slice(1)}index.html`, kind: view, id, url: base + location,
        tags: { title: archiveEntityTitle(title), description, url: base + location,
          image: base + (image.startsWith('/assets/') ? image : '/assets/brand/image_chara_icon_producer.png'), type: 'website' } })
    }
    for (const collection of storySources.collections) {
      const title = storyCollectionTitle(collection, code => idolNames[code] || '')
      addStory('story_collection', { story_type: collection.domain, story_section: collection.sectionId }, collection.id,
        title, collection.description || `${title}：已收录的章节、剧情阅读与播放。`, collection.visualUrl || '')
    }
    for (const campaign of storySources.campaigns) {
      const title = seasonalCampaignTitle(campaign)
      addStory('seasonal_campaign', { story_section: campaign.id }, campaign.id, title, `${title}：季节企划的参与者、交换记录与剧情。`)
    }
    for (const idol of idols) for (const view of ['idol_story_archive', 'work_archive']) {
      const title = archiveIdolPlaceName(view, display(idol))
      addStory(view, { idol: idol.id }, idol.id, title, `${title}：已收录的剧情、阅读与播放。`, `/assets/idols/icons/image_chara_icon_${idol.id}.png`)
    }
  }
  if (sections) for (const prefix of ARCHIVE_SECTION_PATHS) {
    const section = SECTION_SHELLS[prefix]
    if (!section) throw new Error(`Section ${prefix} has no head shell`)
    const location = `/${prefix}/`
    pushShell({
      path: `${prefix}/index.html`,
      kind: 'section', id: prefix, url: base + location,
      tags: {
        title: archiveEntityTitle(section.title),
        description: section.description,
        url: base + location,
        image: `${base}/assets/brand/image_chara_icon_producer.png`,  // the site icon, as index.html
        type: 'website',
      },
    })
  }
  return shells
}

// Every gasha with a detail page: the read model's announcements (gasha_index.gashas) and the ticket-only pools the
// catalogue adds from gasha-ticket-evidence.json. Names are the zh-CN pool names the gasha page shows.
export function publishedGashas(gashaIndex, ticketEvidence) {
  const gashas = [
    ...gashaIndex.gashas.map(gasha => ({ id: String(gasha.id), source: gasha.display_name, openAt: gasha.start_at || 0, image: gasha.banner_url })),
    ...ticketEvidence.rows.filter(row => !row.matched_ids.length).map(row => ({ id: row.id, source: row.source_name,
      openAt: row.wiki_pools?.[0]?.start_at || 0, image: row.tickets[0]?.image?.url || '' })),
  ].map(({ source, ...gasha }) => ({ ...gasha, name: translatedGashaName(source, 'zh-CN') || source }))
  if (new Set(gashas.map(gasha => gasha.id)).size !== gashas.length) throw new Error('Duplicate gasha id')
  return gashas
}

// The event catalogue the read model publishes (readmodels/lib/domain_expansion.mjs): one row per supplement
// entry; theater and tour events keep their legacy id from the archive manifest, the rest are event:<code>.
// The banner is the image; the two Whiteday events have none and use their logo.
export function publishedEvents(supplementIndex, eventMedia, manifest) {
  const legacy = new Map((manifest.unit_event_relations || []).map(row => [String(row.event_code), String(row.event_id)]))
  const verified = image => image?.status === 'verified-local-file' ? image.url : ''
  const events = supplementIndex.entries.map(event => {
    const media = eventMedia.entries[`event:${event.id}`]
    return { id: legacy.get(event.eventCode) || `event:${event.eventCode}`, code: event.eventCode, title: eventTitle(event.name, 'zh-CN'), kind: event.eventKind,
      openAt: event.term?.openAt || 0,
      image: verified(media?.banner) || verified(media?.logo) }
  })
  if (new Set(events.map(event => event.id)).size !== events.length) throw new Error('Duplicate event id')
  return events
}

// The published card catalog leaves out the tutorial copies (card_id 9xxxxxx), which reuse a real card's
// resource_id; every remaining resource_id is unique.
export function publishedCards(cardIndex) {
  const cards = cardIndex.cards.filter(card => card.card_id < 9000000)
  if (new Set(cards.map(card => card.resource_id)).size !== cards.length) throw new Error('Duplicate card resource_id')
  return cards
}

// Read the same release as the code bootstrap. Candidate JSON is verified before its titles reach HTML.
export function loadStoryHeadSources(candidate, bootstrap) {
  const actual = JSON.parse(readFileSync(path.join(candidate, 'bootstrap.inline.json'), 'utf8'))
  if (actual.release !== bootstrap.release) throw new Error('Story head candidate release mismatch')
  const load = descriptor => {
    if (!descriptor?.url?.startsWith(`/_catalog/v/${bootstrap.release}/`) || descriptor.url.includes('..')) throw new Error('Invalid story head descriptor')
    const bytes = readFileSync(path.join(candidate, 'pages', descriptor.url.slice(1)))
    if (createHash('sha256').update(bytes).digest('hex') !== descriptor.sha256) throw new Error(`Story head checksum mismatch: ${descriptor.url}`)
    const envelope = JSON.parse(bytes)
    if (envelope.release !== bootstrap.release || envelope.kind !== descriptor.kind || envelope.schema_version !== 1) throw new Error('Story head envelope mismatch')
    return envelope.data
  }
  const rows = domain => {
    const index = load(actual.domains[domain]), result = index.pages.flatMap(page => load(page).rows)
    if (result.length !== index.count || new Set(result.map(row => row.id)).size !== result.length) throw new Error(`Story head ${domain} inventory mismatch`)
    return result
  }
  const collections = rows('collections').map(row => {
    const data = load(row.detail), collection = data.view?.collection
    if (data.id !== row.id || collection?.id !== row.id || collection.domain !== row.domain || collection.sectionId !== row.sectionId) throw new Error('Story collection head identity mismatch')
    return collection
  })
  const campaigns = rows('seasonal').map(row => {
    const data = load(row.detail), campaign = data.view?.campaign
    if (data.id !== row.id || campaign?.id !== row.id) throw new Error('Seasonal head identity mismatch')
    return campaign
  })
  for (const domain of ['idol-stories', 'work']) {
    const ids = rows(domain).map(row => row.id).sort(), expected = bootstrap.idols.map(idol => idol.id).sort()
    if (JSON.stringify(ids) !== JSON.stringify(expected)) throw new Error(`${domain} head idols differ from the candidate`)
  }
  return { collections, campaigns }
}

export function storyHeadCandidate(root, explicit = '') {
  const bootstrap = JSON.parse(readFileSync(path.join(root, 'readmodels/bootstrap.inline.json'), 'utf8'))
  const candidate = explicit || process.env.SIDEM_READMODEL_CANDIDATE || matchingCandidate(loadArchiveSources().readmodelCandidatesRoot, bootstrap.release)
  if (!candidate) throw new Error(`No story head candidate for release ${bootstrap.release}`)
  return candidate
}

// Default stage ids come from the registry and must exist in both consumers'
// manifests. A chart alone does not establish a song's stage availability.
export function publishedStageSongCodes(timeline, choreography, songs) {
  const codes = Object.keys(timeline.songs || {}).sort()
  const expected = new Set(songs.map(song => song.song_code))
  const pairs = []
  for (const code of codes) {
    const rows = timeline.songs[code]
    if (!expected.has(code) || !Array.isArray(rows) || !rows.length) throw new Error('Stage song is not published or has no arrangements')
    const defaultId = publicRouteQueryDefaults(routeFor('chibi_stage'), { song: code }).stage
    if (!rows.some(row => row.id === defaultId)) throw new Error(`Stage default is unavailable: ${code}`)
    pairs.push(...rows.map(row => `${code}:${row.id}`))
  }
  const nativePairs = (choreography.index?.songs || []).map(row => `${row.songCode}:${row.id}`)
  if (!codes.length || new Set(pairs).size !== pairs.length ||
      JSON.stringify(pairs.sort()) !== JSON.stringify(nativePairs.sort())) throw new Error('Stage and timeline identities do not match')
  return codes
}

// Preload URLs for each entity shell so deep links fetch their pinned read-model JSONs alongside the entry script.
// Large catalog domains (e.g. cards with 13 pages) only preload their tiny index + the entity's own detail JSON.
export function loadEntityPreloads(candidate, bootstrap) {
  const actual = JSON.parse(readFileSync(path.join(candidate, 'bootstrap.inline.json'), 'utf8'))
  if (actual.release !== bootstrap.release) throw new Error('Entity preload candidate release mismatch')
  const release = bootstrap.release
  const load = descriptor => {
    if (!descriptor?.url?.startsWith(`/_catalog/v/${release}/`) || descriptor.url.includes('..')) throw new Error('Invalid entity preload descriptor')
    const bytes = readFileSync(path.join(candidate, 'pages', descriptor.url.slice(1)))
    if (createHash('sha256').update(bytes).digest('hex') !== descriptor.sha256) throw new Error(`Entity preload checksum mismatch: ${descriptor.url}`)
    const envelope = JSON.parse(bytes)
    if (envelope.release !== release || envelope.kind !== descriptor.kind || envelope.schema_version !== 1) throw new Error('Entity preload envelope mismatch')
    return envelope.data
  }
  const domainBundle = domain => {
    const descriptor = actual.domains[domain]
    if (!descriptor?.url) return null
    const index = load(descriptor)
    const pageDescriptors = Array.isArray(index.pages) ? index.pages : []
    const rows = pageDescriptors.flatMap(page => load(page).rows || [])
    return { indexUrl: descriptor.url, pageUrls: pageDescriptors.map(page => page.url), rows }
  }
  const preloads = {}
  const set = (shellPath, urls) => {
    const unique = [...new Set(urls.filter(Boolean))]
    for (const url of unique) readModelPreloadLink(url, release)
    preloads[shellPath] = unique
  }
  const storyPath = (view, params) => {
    const location = PUBLIC_PATH_ROUTES.filter(route => route.view === view).map(route => publicRoutePath(route, params)).find(Boolean)
    return location ? `${location.slice(1)}index.html` : null
  }

  // Single/double-page compact domains: index + catalog page(s) + entity detail.
  for (const [domain, shellPathOf, sectionPrefix] of [
    ['idols', row => `idols/${row.id}/index.html`, 'idols'],
    ['units', row => row.catalog?.unit?.unit_code ? `units/${row.catalog.unit.unit_code}/index.html` : null, 'units'],
    ['events', row => `events/${eventPathSegment(String(row.event_id ?? row.id))}/index.html`, 'events'],
    ['songs', row => row.song_code ? `songs/${row.song_code}/index.html` : null, 'songs'],
    ['gashas', row => row.id ? `gashas/${row.id}/index.html` : null, 'gashas'],
    ['mobile-idols', row => `mobile/${row.idolCode || row.id}/index.html`, null],
    ['idol-stories', row => storyPath('idol_story_archive', { idol: row.idolCode || row.id }), null],
    ['work', row => storyPath('work_archive', { idol: row.id }), null],
    ['seasonal', row => storyPath('seasonal_campaign', { story_section: row.id }), null],
    ['collections', row => storyPath('story_collection', { story_type: row.domain, story_section: row.sectionId }), null],
  ]) {
    const bundle = domainBundle(domain)
    if (!bundle) continue
    const baseUrls = [bundle.indexUrl, ...bundle.pageUrls]
    if (sectionPrefix) set(`${sectionPrefix}/index.html`, baseUrls)
    for (const row of bundle.rows) {
      const shellPath = shellPathOf(row)
      if (!shellPath) continue
      set(shellPath, [...baseUrls, row.detail?.url])
    }
  }

  // Office shells read only the single-file home domain index.
  if (actual.domains.home?.url) {
    load(actual.domains.home)
    for (const idol of bootstrap.idols || []) {
      if (idol.home_available !== false) set(`office/${idol.id}/index.html`, [actual.domains.home.url])
    }
  }

  // Cards domain has 13 catalog pages (~1 MB): preload ONLY cards/index.json + the card's own detail JSON.
  const cardsDescriptor = actual.domains.cards
  if (cardsDescriptor?.url) {
    const cardsIndex = load(cardsDescriptor)
    for (const page of cardsIndex.pages || []) {
      for (const row of load(page).rows || []) {
        const cardId = row.resource_id || row.id
        if (cardId && row.detail?.url) set(`cards/${cardId}/index.html`, [cardsDescriptor.url, row.detail.url])
      }
    }
  }

  return preloads
}

export function loadEntitySources(root, { candidate = null } = {}) {
  const bootstrap = JSON.parse(readFileSync(path.join(root, 'readmodels/bootstrap.inline.json'), 'utf8'))
  const translations = JSON.parse(readFileSync(path.join(root, 'public/translations/zh-CN/entities/idols.json'), 'utf8'))
  const idolNames = Object.fromEntries(Object.entries(translations.entries || {}).map(([id, entry]) => [id, entry?.name]).filter(([, name]) => name))
  const cards = publishedCards(JSON.parse(readFileSync(path.join(root, 'public/data/masterdata/card_index.json'), 'utf8')))
  const cardTitles = JSON.parse(readFileSync(path.join(root, 'public/translations/zh-CN/archive-general/cards.json'), 'utf8')).entries?.card?.title || {}
  // Every song with a read-model detail page: the primaries listed in the catalogue and their variants.
  const songs = Object.values(JSON.parse(readFileSync(path.join(root, 'public/data/song_catalog.json'), 'utf8')).songs)
    .sort((a, b) => a.song_code.localeCompare(b.song_code))
  const json = file => JSON.parse(readFileSync(path.join(root, 'public/data', file), 'utf8'))
  const events = publishedEvents(json('masterdata/domains/event_supplement_index.json'), json('masterdata/domains/event_media.json'), json('archive_manifest.json'))
  const gashas = publishedGashas(json('masterdata/gasha_index.json'), json('editorial/gasha-ticket-evidence.json'))
  return { idols: bootstrap.idols, idolNames, cards, cardTitles, songs, stageSongCodes: publishedStageSongCodes(json('song_timelines/manifest.json'), json('stage-choreography-shards.json'), songs), primarySongs: bootstrap.counts?.primary_songs, events, gashas,
    ...(candidate ? { storySources: loadStoryHeadSources(candidate, bootstrap), entityPreloads: loadEntityPreloads(candidate, bootstrap) } : {}), sections: true, release: bootstrap.release }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const option = name => process.argv.slice(2).find(arg => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=')
  const dist = path.resolve(root, option('dist') || '.analysis/build-check')
  const origin = option('origin') || DEFAULT_ORIGIN
  const check = process.argv.includes('--check')
  const templatePath = path.join(dist, 'index.html')
  if (!existsSync(templatePath)) throw new Error(`No built index.html at ${templatePath}; run npm run build:check first`)
  const template = readFileSync(templatePath, 'utf8')
  const shells = renderEntityHeadShells({ template, ...loadEntitySources(root, { candidate: storyHeadCandidate(root, option('candidate')) }), origin })
  let stale = 0
  for (const shell of shells) {
    const file = path.join(dist, shell.path)
    if (check) { if (!existsSync(file) || readFileSync(file, 'utf8') !== shell.html) stale++; continue }
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, shell.html)
  }
  const count = kind => shells.filter(s => s.kind === kind).length
  if (check && stale) { console.error(`${stale}/${shells.length} entity head shells are missing or stale in ${dist}`); process.exitCode = 1 }
  else console.log(`Entity head shells ${check ? 'up to date' : 'written'}: ${count('idol')} idols + ${count('unit')} units + ${count('card')} cards + ${count('song')} songs + ${count('chart')} charts + ${count('stage')} stages + ${count('event')} events + ${count('gasha')} gashas + ${count('office')} offices + ${count('mobile')} mobile pages + ${count('section')} section roots + ${count('story_collection')} story collections + ${count('seasonal_campaign')} campaigns + ${count('idol_story_archive')} personal + ${count('work_archive')} work pages in ${path.relative(root, dist) || dist} (origin ${origin})`)
}
