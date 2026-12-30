import assert from 'node:assert/strict'
import { createDraw } from '../src/presentation/PortalDraw.js'
import drawIndex from '../src/presentation/portalDrawIndex.json' with { type: 'json' }
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { ARCHIVE_NAVIGATION, archiveSectionForRoute, buildArchiveSourceQuery, buildArchiveUrl, buildPortalReturnQuery, readArchiveRoute, readArchiveSourceRoute, readHomeReturnRoute, readPortalReturnRoute } from '../src/core/archiveRoute.js'
import { useArchiveNavigationState } from '../src/core/useArchiveNavigationState.js'
import { createArchiveNavigationCoordinator } from '../src/core/ArchiveNavigationCoordinator.js'
import { isDirectScenarioEntry } from '../src/core/PlayerEntryRequest.js'
import { ARCHIVE_NAVIGATION_GROUPS, buildNavigationGroups } from '../src/core/archiveNavigationGroups.js'

// Seven reader destinations; readers never see the build-status section, maintainers get it as an eighth.
const maintainerGroups = buildNavigationGroups(true)
const readerGroups = buildNavigationGroups(false)
assert.deepEqual(readerGroups.map(group => group.label), ['剧情与通信', '偶像与卡片', '歌曲与配乐', '活动与卡池', '图鉴', 'LIVE', '摄影工作台'])
assert.deepEqual(readerGroups.map(group => group.items.length), [2, 2, 2, 2, 6, 1, 1])
assert.deepEqual(maintainerGroups.map(group => group.label), ['剧情与通信', '偶像与卡片', '歌曲与配乐', '活动与卡池', '图鉴', 'LIVE', '摄影工作台', '资源'])
assert.ok(!readerGroups.some(group => group.items.some(item => item.id === 'resources')))
assert.ok(readerGroups.every(group => group.items.every(item => item.label !== group.label || group.items.length === 1)), 'a destination never lists a section with its own name')
assert.deepEqual(ARCHIVE_NAVIGATION_GROUPS.map(group => group.items.length), [2, 2, 2, 2, 6, 1, 1], 'default module export is the reader view')
assert.deepEqual(maintainerGroups.flatMap(group => group.items.map(item => item.id)).sort(), ARCHIVE_NAVIGATION.filter(item => item.id !== 'home').map(item => item.id).sort())

for (const query of [
  '?home_idol=003hok&home_cue=voice&home_costume=model',
  '?view=cards&idol=001tom&rarity=SSR&q=Jupiter',
  '?view=card_detail&card=001tom_ssr01&parent=event_detail&event=410018',
  '?view=story_collection&story_type=main&story_section=101',
  '?view=song_detail&song=grwsml&parent=unit_detail&unit=01jup',
  '?view=mobile_archive&idol=001tom&mobile_mode=phone',
]) {
  const source = readArchiveRoute(`http://localhost/${query}`)
  const nav = useArchiveNavigationState()
  nav.view.value = 'portal'
  nav.portalFrom.value = buildPortalReturnQuery(source)
  const portal = readArchiveRoute(buildArchiveUrl('http://localhost/?runtimeDebug=1&scenario=stale.json', nav.currentArchiveRoute()))
  assert.equal(portal.view, 'portal')
  // Detail pages published at a path (card, song) return as their identity; their own source rides along.
  const returned = readPortalReturnRoute(portal.portalFrom)
  assert.deepEqual(returned, readArchiveRoute(buildArchiveUrl('http://localhost/', source)), `return must retain ${query}`)
  for (const key of ['card', 'song']) if (source[key]) assert.equal(returned[key], source[key], `return keeps the ${key}`)
  const url = buildArchiveUrl('http://localhost/', portal)
  assert.equal(url.searchParams.has('scenario'), false)
  assert.deepEqual(readArchiveRoute(url), portal, 'refresh/share retains return context')
  nav.view.value = 'cards'
  assert.equal('portalFrom' in nav.currentArchiveRoute(), false, 'return context cannot leak to destination')
}
for (const bad of ['https://example.com/', '//example.com/', '?view=player&scenario=a.json', '?file=a', '?view=player&card=a&voice=b', '?view=spine_lab', '?view=portal&portal_from=%3Fview%3Dportal', '?' + 'q'.repeat(8193)]) {
  assert.equal(readPortalReturnRoute(bad).view, 'home')
}
assert.equal(readArchiveRoute('http://localhost/?view=portal').view, 'portal')
assert.equal(buildArchiveUrl('http://localhost/?view=portal&portal_from=x', { view: 'cards' }).searchParams.has('portal_from'), false)
assert.deepEqual(ARCHIVE_NAVIGATION.map(item=>item.id),
  ['home','stories','songs','scores','idols','cards','gashas','interactions','events','collections','honors','currencies','costumes','photos','unused','live','studio','resources'],
  'desktop taxonomy includes the published event, collection, photo resource, unused voice archive, LIVE and photo studio destinations')

for (const portalFrom of ['', '?view=cards&rarity=SSR&q=Jupiter']) {
  const portalSource = buildArchiveSourceQuery({ view: 'portal', portalFrom })
  const detail = readArchiveRoute(buildArchiveUrl('http://localhost/', {
    view: 'idol_detail', idol: '002sht', category: 'idol', sourceRoute: portalSource,
  }))
  assert.equal(detail.sourceRoute, portalSource, 'idol detail keeps a bounded Portal source on refresh')
  const restored = readArchiveSourceRoute(detail.sourceRoute)
  assert.equal(restored.view, 'portal')
  assert.equal(restored.portalFrom, portalFrom ? buildPortalReturnQuery(readPortalReturnRoute(portalFrom)) : '',
    'returning to Portal keeps its own normalized original source')
}
assert.equal(readArchiveSourceRoute('?view=portal&portal_from=%3Fview%3Dportal').portalFrom,
  '?view=home', 'nested Portal return cannot recurse')
for (const destination of [
  { view: 'welcome' },
  { view: 'idol_picker', pickTarget: 'profile' },
  { view: 'song_catalog' },
]) {
  const route = readArchiveRoute(buildArchiveUrl('http://localhost/', {
    ...destination, sourceRoute: '?view=portal&portal_from=%3Fview%3Dcards%26rarity%3DSSR',
  }))
  assert.equal(readArchiveSourceRoute(route.sourceRoute).view, 'portal', `${destination.view} retains Portal origin after refresh`)
  assert.equal(readPortalReturnRoute(readArchiveSourceRoute(route.sourceRoute).portalFrom).rarity, 'SSR')
}

const app = readFileSync(new URL('../src/App.vue', import.meta.url), 'utf8')
const restoreContext = {
  userPreferences: {value:{portalDefaultScope:"favorite"}},
  archiveBootstrap: {idols:[{id:"001tom"}]},
  isDirectScenarioEntry,
  ...useArchiveNavigationState(),
  navigation: createArchiveNavigationCoordinator(),
  currentScenario: { value: { steps: ['previous playback payload'] } },
  loadingPurpose: { value: 'archive-data' },
  captureActiveArchiveView: () => {},
  primeArchiveRouteComponent: () => {},
}
restoreContext.playbackController = { reset: () => { restoreContext.currentScenario.value = null } }
vm.runInNewContext(app.match(/async function applyArchiveRoute\([^]*?\n\}/)[0], restoreContext)
await restoreContext.applyArchiveRoute({ view: 'portal', portalFrom: '?view=cards&idol=001tom' })
assert.equal(restoreContext.view.value, 'portal')
assert.equal(restoreContext.currentScenario.value, null, 'history entry into portal releases retained playback payload')
assert.equal(restoreContext.portalFrom.value, '?view=cards&idol=001tom')
restoreContext.userPreferences.value.portalDefaultScope = 'all'
await restoreContext.applyArchiveRoute({view:'portal'})
assert.equal(restoreContext.portalScope.value,'all','bare portal follows saved default scope')
await restoreContext.applyArchiveRoute({view:'portal',portalScope:'001tom'})
assert.equal(restoreContext.portalScope.value,'001tom','explicit temporary lens wins over default')
// No loaders or media globals were provided: this early restoration path is isolated.
const appScript = parse(app).descriptor.scriptSetup.content
const portalBinding = parseScript(appScript,{sourceType:'module'}).program.body
  .filter(node=>node.type==='VariableDeclaration').flatMap(node=>node.declarations)
  .find(node=>node.id.type==='ObjectPattern'&&node.id.properties.some(property=>property.key.name==='openArchivePortal'))
assert.ok(portalBinding, 'App binds portal navigation')
const bindPortalNavigation = context => vm.runInNewContext(appScript.slice(portalBinding.init.start,portalBinding.init.end),{...context,usePortalNavigation})
const nav = useArchiveNavigationState()
nav.view.value = 'cards'
nav.currentCharacterId.value = '001tom'
nav.filterQuery.value = 'Jupiter'
const navigation = createArchiveNavigationCoordinator()
let release, published = 0
const context = {
  ...nav, navigation, loading: { value: false }, beginPendingRoute: () => {},
  buildPortalReturnQuery, readPortalReturnRoute,
  archiveBootstrap: {idols:[{id:"001tom"}]}, homeVisits: new Map(),
  archiveShellVisible: { value: true },
  archiveDataReady: { value: true },
  loadCardCatalog: async () => [],
  pendingLegacyNavigation: 0,
  legacyEntryStatus: { value: '' },
  commitView: view => { navigation.invalidate(); nav.view.value = view },
  syncArchiveRoute: () => { published++ },
  applyArchiveRoute: route => navigation.run(async intent => {
    await new Promise(resolve => { release = resolve })
    if (intent.isCurrent()) nav.view.value = route.view
  }, { restoring: true }),
}
const loadCalls = []
for (const name of ['loadHomeIdol','loadIdolDetail','loadUnitCatalog','loadUnitDetail','loadGashaCatalog',
  'loadGashaDetail','loadCardDetail','loadEventDetail','loadSeasonalDetail','loadWorkDetail','loadIdolStoryDetail',
  'loadCollectionDetail','loadStoryReadModelDetail','ensureSongCatalog','loadSongDetail']) context[name] = async (...args) => {
  loadCalls.push([name,...args]); return {id:args[0],name}
}
for (const name of ['idolReadModelDetail','unitReadModelDetail','gashaReadModelDetail','cardReadModelDetail',
  'eventReadModelDetail','seasonalReadModelDetail','workReadModelDetail','idolStoryReadModelDetail',
  'collectionReadModelDetail','songReadModelDetail']) context[name] = {value:null}
Object.assign(context, bindPortalNavigation(context))
context.openArchivePortal()
assert.equal(nav.view.value, 'portal')
const captured = nav.portalFrom.value
assert.ok(captured, 'opening the portal captures its source route')
context.openArchivePortal()
assert.equal(nav.portalFrom.value, captured, 'reopening cannot overwrite return context')
let pending = context.closeArchivePortal()
await new Promise(resolve => setImmediate(resolve))
navigation.invalidate()
nav.view.value = 'gashas'
release()
await pending
assert.equal(nav.view.value, 'gashas')
assert.equal(published, 0, 'obsolete close cannot rewrite newer navigation')
pending = context.closeArchivePortal()
await new Promise(resolve => setImmediate(resolve))
release()
await pending
assert.equal(nav.view.value, 'cards')
assert.equal(published, 1)
nav.view.value = 'portal'
nav.portalFrom.value = ''
await context.closeArchivePortal()
assert.equal(nav.view.value, 'portal', 'root Portal has no synthetic return action')
assert.equal(published, 1)
// All detail-preparation branches still call their boundary and publish to the original ref.
for (const [route, loader, detail, args] of [
  [{view:'home',homeIdol:'001tom'},'loadHomeIdol',null,['001tom']],
  [{view:'idol_detail',idol:'001tom'},'loadIdolDetail','idolReadModelDetail',['001tom']],
  [{view:'unit_catalog'},'loadUnitCatalog',null,[]],
  [{view:'unit_detail',unit:'1'},'loadUnitDetail','unitReadModelDetail',['1']],
  [{view:'gashas'},'loadGashaCatalog',null,[]],
  [{view:'gasha_detail',gasha:'1'},'loadGashaDetail','gashaReadModelDetail',['1']],
  [{view:'card_detail',card:'001tom_n01'},'loadCardDetail','cardReadModelDetail',['001tom_n01']],
  [{view:'event_detail',event:'event:10020'},'loadEventDetail','eventReadModelDetail',['event:10020']],
  [{view:'seasonal_campaign',storySection:'1'},'loadSeasonalDetail','seasonalReadModelDetail',['1']],
  [{view:'work_archive',idol:'001tom'},'loadWorkDetail','workReadModelDetail',['001tom']],
  [{view:'idol_story_archive',idol:'001tom'},'loadIdolStoryDetail','idolStoryReadModelDetail',['001tom']],
  [{view:'story_collection',storyType:'main',storySection:'102'},'loadCollectionDetail','collectionReadModelDetail',['main','102']],
  [{view:'song_catalog',query:'BRAND'},'ensureSongCatalog',null,[]],
  [{view:'song_detail',song:'brnfld'},'loadSongDetail','songReadModelDetail',['brnfld']],
]) {
  let applied
  const scope={...context, applyArchiveRoute:async value=>{applied=value}}
  nav.portalFrom.value=buildPortalReturnQuery(route)
  loadCalls.length=0
  await bindPortalNavigation(scope).closeArchivePortal()
  assert.deepEqual(loadCalls,[[loader,...args]])
  assert.equal(applied.view,route.view)
  if(detail)assert.equal(context[detail].value?.name,loader, 'prepared detail is published to its owner')
}
// Leaving while return data loads must not bring the user back to the old source.
{
  let finishLoad, applied = 0
  nav.portalFrom.value=buildPortalReturnQuery({view:'song_catalog'})
  const scope={...context,ensureSongCatalog:()=>new Promise(resolve=>{finishLoad=resolve}),applyArchiveRoute:async()=>{applied++}}
  const pending=bindPortalNavigation(scope).closeArchivePortal()
  navigation.invalidate()
  finishLoad()
  await pending
  assert.equal(applied,0,'a superseded data load cannot restore the old source')
}
console.log('Portal navigation: preserved contexts, safe deep links, refresh, no nesting and obsolete-close suppression passed')

// Two-way visit contexts retain the selected lens and search while preventing nested cross-page cycles.
const homeFrame = {view:'home',homeIdol:'007kei',homeCue:'2_1_007_01_00_09',homeCostume:'007kei_002_00'}
const portalFrame = {view:'portal',portalFrom:buildPortalReturnQuery(homeFrame),portalScope:'040ren',portalQuery:'K.now O.nly'}
const visitingHome = readArchiveRoute(buildArchiveUrl('http://localhost/',{...homeFrame,homeIdol:'040ren',homeFrom:buildArchiveUrl('http://localhost/',portalFrame).search}))
const returnedPortal = readHomeReturnRoute(visitingHome.homeFrom)
assert.equal(returnedPortal.portalScope,'040ren')
assert.equal(returnedPortal.portalQuery,'K.now O.nly')
assert.equal(readPortalReturnRoute(returnedPortal.portalFrom).homeCue, homeFrame.homeCue)
assert.equal(readPortalReturnRoute(buildPortalReturnQuery(visitingHome)).homeFrom, undefined)
for (const bad of ['https://example.com/','//example.com/','?view=home','?view=player','?'+'x'.repeat(8193)]) assert.equal(readHomeReturnRoute(bad),null)
for (let i=0;i<50;i++) {
  const safePortal = { ...portalFrame, portalFrom:buildPortalReturnQuery(visitingHome) }
  const safeHome = readArchiveRoute(buildArchiveUrl('http://localhost/',{...visitingHome,homeFrom:buildArchiveUrl('http://localhost/',safePortal).search}))
  assert.ok(safeHome.homeFrom.length < 1000, 'repeated visits stay bounded without exponential nesting')
}
console.log('Home/Portal contexts: lens, query, cue/costume, explicit all-view, refresh, local-only bounded return passed')
// Items and honors share the collection catalogue page but are separate destinations.
assert.equal(archiveSectionForRoute({ view: 'collection_catalog', collection: { kind: 'items' } }), 'collections')
assert.equal(archiveSectionForRoute({ view: 'collection_catalog', collection: { kind: 'honors' } }), 'honors')
assert.equal(archiveSectionForRoute({ view: 'collection_catalog', entity: 'honor:1' }), 'honors', 'an honor deep link highlights 称号')
import { usePortalNavigation } from '../src/composables/usePortalNavigation.js'
import { parse } from '@vue/compiler-sfc'
import { parse as parseScript } from '@babel/parser'

// The address always names the portal lens, so a shared link opens the same view for anyone; a lens equal to
// what following the favorite shows is restored as that default, so a refreshed page keeps following.
const shownNav = useArchiveNavigationState({ portalScopeShown: () => '040ren' })
shownNav.view.value = 'portal'
assert.equal(buildArchiveUrl('http://localhost/', shownNav.currentArchiveRoute()).searchParams.get('portal_scope'), '040ren', 'a following lens is written out')
shownNav.portalScope.value = 'all'
assert.equal(buildArchiveUrl('http://localhost/', shownNav.currentArchiveRoute()).searchParams.get('portal_scope'), 'all', 'an explicit lens wins')
assert.match(app, /useArchiveNavigationState\(\{ portalScopeShown: \(\) => preferredArchiveIdol\.value\?\.id \|\| 'all' \}\)/, 'App names the lens an empty scope shows')
restoreContext.preferredArchiveIdol = { value: { id: '001tom' } }
restoreContext.archiveBootstrap.idols.push({ id: '040ren' })
restoreContext.userPreferences.value.portalDefaultScope = 'favorite'
await restoreContext.applyArchiveRoute({ view: 'portal', portalScope: '001tom' })
assert.equal(restoreContext.portalScope.value, '', 'the favorite lens read back from the address keeps following')
await restoreContext.applyArchiveRoute({ view: 'portal', portalScope: '040ren' })
assert.equal(restoreContext.portalScope.value, '040ren', 'another idol stays a temporary lens')
await restoreContext.applyArchiveRoute({ view: 'portal', portalScope: 'all' })
assert.equal(restoreContext.portalScope.value, 'all', 'the all-archive lens stays explicit while a favorite exists')
restoreContext.preferredArchiveIdol = { value: null }
await restoreContext.applyArchiveRoute({ view: 'portal', portalScope: 'all' })
assert.equal(restoreContext.portalScope.value, '', 'without a favorite the all-archive address is the default view')

// One name per destination: navigation entry, breadcrumb root and browser tab agree, and every portal
// directory entry has its own glyph.
assert.equal(ARCHIVE_SECTIONS.stories.label, '剧情')
assert.equal(ARCHIVE_SECTIONS.home.label, '事务所')
for (const [view, section] of [['story_catalog', 'stories'], ['idols', 'idols'], ['unit_catalog', 'units'], ['cards', 'cards'], ['song_catalog', 'songs'],
  ['event_catalog', 'events'], ['gashas', 'gashas'], ['photo_catalog', 'photos'], ['unused_archive', 'unused'], ['score_archive', 'scores']]) {
  const crumbs = buildArchiveBreadcrumbs({ view, category: view === 'idols' ? 'idol' : view === 'cards' ? 'cards' : '' })
  assert.deepEqual(crumbs.map(item => item.label), [ARCHIVE_SECTIONS.portal.label, ARCHIVE_SECTIONS[section].label], `${view} breadcrumb`)
  // 图鉴's categories read as the category, then the page they share.
  const tabName = ['photo_catalog', 'unused_archive'].includes(view) ? `${ARCHIVE_SECTIONS[section].label} · 图鉴` : ARCHIVE_SECTIONS[section].label
  assert.equal(archiveDocumentTitle(view), `${tabName} · GROWING STARS 资料馆`, `${view} browser tab`)
}
for (const item of ARCHIVE_NAVIGATION) assert.equal(item.label, ARCHIVE_SECTIONS[item.id].label, `${item.id} navigation label`)
assert.deepEqual(buildArchiveBreadcrumbs({ view: 'picture_studio' }).map(item => item.label), ['资料馆', '摄影工作台'], 'the studio hangs from the root')
const iconSource = readFileSync(new URL('../src/components/archive/archiveNavigationIcons.js', import.meta.url), 'utf8')
for (const item of ARCHIVE_NAVIGATION_GROUPS.flatMap(group => group.items)) assert.match(iconSource, new RegExp(`[\\s,{]${item.id}\\s*:`), `${item.id} has a directory glyph`)
// Desktop sidebar: an explicit 资料馆 entry, and each root page names its group's other pages beside its title.
const shellSource = readFileSync(new URL('../src/components/archive/ArchiveShell.vue', import.meta.url), 'utf8')
assert.match(shellSource, /id: 'portal', label: sectionLabel\('portal'\), icon: LayoutGrid, target: 'portal'/, 'sidebar lists 资料馆 as an entry')
assert.doesNotMatch(shellSource + app, /siblingSections|archive-sibling-switch|root-section/, 'the title row no longer names the group beside the title: the sidebar holds every destination')
assert.match(shellSource, /props\.breadcrumbs\.slice\(1, -1\)/, 'the title row lists only the parents between the archive and the page')
assert.match(shellSource, /\['idols', 'units', 'cards'\]/, '偶像 / 组合 / 卡片 sit together in the sidebar')
// 图鉴 is one sidebar entry that opens a menu of its categories; it never navigates by itself (no remembered target).
assert.match(shellSource, /id: 'collection', label: group\.label, icon: Box, menu: true/, '图鉴 is a menu entry, not a link')
assert.doesNotMatch(shellSource, /lastCollection|archive-collection-last|target: lastCollection/, '图鉴 has no remembered target to jump to')
assert.match(shellSource, /@click="item\.menu \? flyout = flyout \? null : \$event\.currentTarget : emit\('navigate', item\.target\)"/, 'a menu entry toggles its menu instead of navigating')
assert.match(shellSource, /:aria-haspopup="item\.menu && 'menu'"/, 'the menu entry says it opens a menu')
assert.match(shellSource, /defineAsyncComponent\(\(\) => import\('\.\/ArchiveFlyoutMenu\.vue'\)\)/, 'the menu is a lazy chunk')
assert.match(readFileSync(new URL('../src/components/archive/ArchiveFlyoutMenu.vue', import.meta.url), 'utf8'), /ARCHIVE_NAVIGATION_GROUPS\.find\(entry => entry\.id === 'collection'\)/, 'the menu lists the 图鉴 group from the one navigation dictionary')
assert.match(app, /else if \(section === 'units'\) openUnitCatalog\(\)/, '组合 in the switch opens the unit directory')
// Phone bar 2+1: the two homes, then one cell that opens the drawer and otherwise names the current section.
const barItems = shellSource.match(/const mobileNavigation = computed\(\(\) => \[([\s\S]*?)\n\]\)/)?.[1] || ''
assert.deepEqual([...barItems.matchAll(/\{ id: '(\w+)'/g)].map(match => match[1]), ['home', 'portal'], 'the bar holds the two homes and nothing else')
assert.match(shellSource, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/, 'the bar has three equal cells')
assert.match(shellSource, /<span class="archive-switch-label">\{\{ drawerCell\.label \}\}<component :is="drawerOpen \? ChevronDown : ChevronUp"/, 'the third cell keeps the tab layout; a caret that flips with the drawer marks it')
assert.match(shellSource, /\.archive-switch-caret \{ position: absolute;/, 'the caret does not push the label off centre')
assert.match(shellSource, /if \(drawerOpen\.value\) return \{ label: '收起'/, 'the open drawer turns the third cell into 收起')
assert.match(shellSource, /section !== 'home' && section !== 'portal' && sectionLabel\(section\)\)[\s\S]{0,40}return \{ label: sectionLabel\(section\), icon: archiveNavigationIcons\[section\]/, 'away from the homes the third cell names the current section')
assert.match(shellSource, /return \{ label: '栏目', icon: Menu/, 'on the homes the third cell says 栏目')
assert.match(shellSource, /:aria-expanded="drawerOpen"/, 'the third cell reports the drawer state')
// The drawer loads on first open and shows the sidebar's own destination groups.
assert.match(shellSource, /defineAsyncComponent\(\(\) => import\('\.\/ArchiveNavigationDrawer\.vue'\)\)/, 'the drawer is a lazy chunk')
assert.doesNotMatch(shellSource, /^import ArchiveNavigationDrawer/m, 'the drawer is not in the startup bundle')
assert.match(shellSource, /<ArchiveNavigationDrawer v-if="drawerOpen"[^>]*:groups="navigationGroups"/, 'the drawer renders only while open, from the sidebar groups')
const drawerSource = readFileSync(new URL('../src/components/archive/ArchiveNavigationDrawer.vue', import.meta.url), 'utf8')
assert.doesNotMatch(drawerSource, /archiveRoute|archiveNavigationGroups/, 'the drawer keeps no destination list of its own')
assert.match(drawerSource, /@keydown\.esc\.prevent="emit\('close'\)"/, 'Esc closes the drawer')
assert.match(drawerSource, /class="archive-drawer gs-enter-sheet"/, 'the drawer rises smoothly as a bottom sheet')
assert.match(drawerSource, /useSheetDrag\(sheet,/, 'the drawer supports swipe-to-dismiss gestures')
assert.match(drawerSource, /class="drawer-search"/, 'the drawer offers direct full-site search')
assert.match(drawerSource, /<slot name="identity" \/>/, 'the drawer hosts the inline 担当 identity strip')
assert.match(shellSource, /<Transition name="gs-overlay">\s*<ArchiveNavigationDrawer v-if="drawerOpen"/, 'the drawer leaves with a smooth fade')
const gridSource = readFileSync(new URL('../src/components/archive/ArchiveDirectoryGrid.vue', import.meta.url), 'utf8')
assert.doesNotMatch(drawerSource + gridSource, /border(?:-top|-bottom|-block)?: 1px solid/, 'no rules in the drawer or the directory grid')
assert.doesNotMatch(gridSource, /archiveRoute|archiveNavigationGroups/, 'the grid keeps no destination list of its own')
assert.match(gridSource, /\{ id: 'core', label: '资料目录'[\s\S]*\{ id: 'collection', label: '图鉴'[\s\S]*\{ id: 'tools', label: '工具'/, 'three sections: 资料目录, 图鉴, 工具')
assert.match(gridSource, /\.directory-cells \{ display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\); \}/, 'four columns of cells')
assert.match(gridSource, /min-height: 66px;/, 'cells are 66px tall')
assert.match(gridSource, /\.directory-cells button\.active \{ background: var\(--gs-current-bg-inset\); \}/, 'the current destination sits on the inset slice, as in the sidebar')
assert.match(gridSource, /<ArrowUpRight v-if="section\.id === 'tools'"/, 'the two tools end in ↗')
assert.match(drawerSource, /props\.keyboard \? current \|\| sheet\.value\?\.querySelector\('button'\) : sheet\.value/, 'a tap focuses the sheet, not the first cell; the keyboard lands on the current cell')
assert.match(shellSource, /drawerByKeyboard\.value = event\?\.detail === 0/, 'the shell tells keyboard opens from taps')
assert.match(shellSource, /provide\('openNavigationDrawer', openNavigationDrawer\)/, 'the shell lends its one drawer to the archive home')
// The brand is the sidebar's fold switch (11-10), not a second way to the portal; a landscape phone (forced rail) lifts
// the sidebar over the page (peek) instead of being stuck on icons, and the old foot toggle is gone.
assert.match(shellSource, /class="archive-brand"[^>]*:aria-expanded="sidebarExpanded"[^>]*@click="toggleSidebar"/, 'the brand folds and unfolds the sidebar')
assert.doesNotMatch(shellSource, /class="archive-brand"[^>]*navigate/, 'the brand no longer navigates')
assert.doesNotMatch(shellSource, /archive-sidebar-toggle/, 'one fold switch, not two')
assert.match(shellSource, /if \(forcedRail\.value\) \{ peekOpen\.value = !peekOpen\.value; return \}/, 'the forced rail peeks instead of refusing')
assert.match(shellSource, /\.is-peek \{ --archive-sidebar: 58px; \}/, 'peek keeps the rail track, so the page does not move')
assert.match(shellSource, /\(drawerOpener\?\.isConnected \? drawerOpener : drawerToggle\.value\)\?\.focus\(\)/, 'Esc returns focus to whichever control opened the drawer')
// Footer stays focused on 关于本站 (and maintainer resources when enabled), without an awkward 回到页顶 link.
assert.match(drawerSource, /<p class="archive-drawer-footer">[\s\S]*?sectionLabel\('about'\)[\s\S]*?<\/p>/, 'the footer offers 关于本站')
assert.doesNotMatch(drawerSource, /回到页顶/, 'the navigation drawer does not carry a scroll-to-top link')
// Bauhaus Portal layout: both views use a symmetric Hero + Mosaic top row; redundant ArchiveDirectoryGrid and
// The same random value should still produce fresh hands, including at pool exhaustion.
{
  const ids = Object.values(drawIndex.portraits).flat()
  assert.equal(new Set(ids).size, ids.length)
  const draw = createDraw(12, () => 0)
  const hands = Array.from({ length: 5 }, () => draw(ids, 3))
  assert.equal(new Set(hands.flat()).size, 15)
  assert.deepEqual(draw([], 3), [])
  assert.equal(new Set(draw(ids.slice(0, 2), 3)).size, 2)
  const stories = drawIndex.ranges.flatMap(({ group, page, start, count }) =>
    Array.from({ length: count }, (_, i) => ({ group, key: page + '/' + (start + i) })))
  assert.equal(new Set(stories.map(s => s.key)).size, stories.length)
  const pick = createDraw(16, () => 0.999999)
  assert.equal(pick(stories)[0], stories.at(-1))
  for (const group of ['main', 'event', 'personal', 'other']) {
    const pool = stories.filter(row => row.group === group)
    const draws = Array.from({ length: 17 }, () => pick(pool)[0])
    assert.equal(new Set(draws).size, 17)
    assert.ok(draws.every(row => row.group === group))
  }
}

// PortalCardBento showcases are retired from the Portal overview in favor of PortalBauhausMosaic and PortalAlmanacHero.
const overviewSource = readFileSync(new URL('../src/components/archive/ArchivePortalOverview.vue', import.meta.url), 'utf8')
assert.doesNotMatch(overviewSource, /<ArchiveDirectoryGrid\b/, 'Portal overview no longer embeds a duplicate directory grid')
assert.doesNotMatch(overviewSource, /<PortalCardBento\b/, 'Portal overview retired the standalone card bento showcase')
assert.match(overviewSource, /<PortalAlmanacHero\b/, 'global Portal elevates 315 岁时记 to the top Hero half')
assert.equal((overviewSource.match(/<PortalBauhausMosaic\b/g) || []).length, 2, 'both idol and global Portal views render the Bauhaus geometric mosaic')
// A category tap must not request the workspace scroll owned by the heading button.
{
  const mosaic = parse(readFileSync(new URL('../src/components/archive/PortalBauhausMosaic.vue', import.meta.url), 'utf8')).descriptor
  const select = mosaic.scriptSetup.content.match(/function selectStoryGroup\(groupId\) \{[^]*?\n\}/)[0]
  for (const mode of ['global', 'idol']) {
    const calls = []
    vm.runInNewContext(select + "\nselectStoryGroup('event')", {
      props: { mode }, localStoryGroup: {}, storySnippetIndex: {},
      shuffleStory: group => calls.push(['draw', group]), emit: (...args) => calls.push(args),
    })
    assert.deepEqual(calls, [[mode === 'global' ? 'draw' : 'select-story-group', 'event']])
  }
  assert.match(mosaic.template.content, /<button[^>]*class="story-overview-link"[^>]*@click="emit\('select-panel', 'story'\)"/)
}
const featuredIdx = overviewSource.indexOf('class="overview-panel overview-featured"')
const unitHubIdx = overviewSource.indexOf('class="overview-panel overview-unit-hub"')
assert.ok(featuredIdx > 0 && unitHubIdx > featuredIdx, 'all-archive view: top Hero + Mosaic comes before the unit hub')
// Phone layout at every width from 320 to 760, and in a narrowed desktop window: centred, one hero column,
// and the same side margin as the other pages.
const tokenSource = readFileSync(new URL('../src/styles/GS_UI_TOKENS.css', import.meta.url), 'utf8')
assert.match(tokenSource, /@media \(max-width: 760px\) \{ \[data-archive-scroll-container\] \{ scrollbar-gutter: stable both-edges; \} \}/, 'a classic scrollbar reserves both sides in the phone layout')
const phoneOverview = overviewSource.slice(overviewSource.lastIndexOf('@media (max-width:760px)'))
assert.match(phoneOverview, /\.portal-overview \{ padding:var\(--gs-space-3\) var\(--gs-space-5\) /, 'the portal keeps the 16px side margin of the other pages')
assert.match(phoneOverview, /\.overview-personal \{ display:flex;align-items:stretch; \}/, 'the hero stays one column at every phone width')
assert.match(readFileSync(new URL('../src/components/archive/ArchiveDirectoryGrid.vue', import.meta.url), 'utf8'), /<span>全部栏目<\/span>/, 'the directory grid eighth cell remains 全部栏目 inside the drawer')
console.log('Navigation naming: one dictionary for entries, breadcrumbs and tabs; portal lens always in the address; phone 2+1 bar, lazy drawer and Bauhaus portal passed')
import { ARCHIVE_SECTIONS } from '../src/core/archiveSections.js'
import { buildArchiveBreadcrumbs } from '../src/core/archiveRoute.js'
import { archiveDocumentTitle } from '../src/presentation/ArchiveDocumentTitle.js'
// 315 岁时记 replaced the 运营轨迹 timeline (10-30): the Portal keeps no fallback column and no producer for it;
// prepare-pages-package refuses a release whose all-idol scope lacks the almanac.
const portalOverviewSource = readFileSync(new URL('../src/components/archive/ArchivePortalOverview.vue', import.meta.url), 'utf8')
assert.doesNotMatch(portalOverviewSource, /运营轨迹|overview-timeline|portalTimeline/, 'the Portal has no timeline fallback beside the almanac')
assert.doesNotMatch(readFileSync(new URL('../src/presentation/PortalBento.js', import.meta.url), 'utf8'), /portalTimeline/, 'the timeline producer is retired')
assert.match(readFileSync(new URL('./prepare-pages-package.mjs', import.meta.url), 'utf8'), /verify-portal-almanac\.mjs/, 'every Pages package checks the almanac first')

// Dedicated /search/ route and multi-domain search engine (idols, units, events, gashas, collection).
{
  const { buildPublicArchiveUrl } = await import('../src/core/archiveRoute.js')
  const { buildExtendedDomainResults } = await import('../src/presentation/ArchiveGlobalSearch.js')
  const searchRoute = readArchiveRoute('http://localhost/search/?q=%E5%86%AC%E9%A9%AC&search_domain=events')
  assert.equal(searchRoute.view, 'search')
  assert.equal(searchRoute.query, '冬马')
  assert.equal(searchRoute.searchDomain, 'events')
  const searchUrl = buildPublicArchiveUrl('http://localhost/', searchRoute)
  assert.equal(searchUrl.pathname, '/search/')
  assert.equal(searchUrl.searchParams.get('q'), '冬马')
  assert.equal(searchUrl.searchParams.get('search_domain'), 'events')
  assert.equal(archiveDocumentTitle('search'), '全站搜索 · GROWING STARS 资料馆')
  const bootstrap = {
    release: '0'.repeat(64),
    idols: [{ id: '001tom', name: '天ヶ瀬 冬馬', kana: 'あまがせ とうま', unitId: 1, unitCode: '01jup', unitName: 'Jupiter', color: '#f32836' }],
  }
  const storyDetail = { kind: 'stories.detail', sha256: '0'.repeat(64), bytes: 128, url: `/_catalog/v/${bootstrap.release}/stories/detail/00.json` }
  const results = buildExtendedDomainResults({
    query: 'jupiter',
    bootstrap,
    rowsByDomain: {
      events: [{ id: '410001', event_code: '10001', title: 'Jupiter Live Event', eventKind: 'theater', release_at: 1650000000, image: { url: '/assets/domain-images/event/theater/10001/permanent/image_event_banner_10001.png', status: 'verified-local-file' } }],
      stories: [
        { id: '1_4_001_00.json', file: '1_4_001_00.json', domain: 'main', sectionId: '101', exists: true, title: 'Jupiter Main', characters: ['001tom'], detail: storyDetail },
        { id: '1_3_10001_01.json', file: '1_3_10001_01.json', domain: 'event', sectionId: '10001', exists: true, title: 'Jupiter Event Story', characters: ['001tom'], detail: storyDetail },
        { id: '1_1_001jup_01_1_1_001_01.json', file: '1_1_001jup_01_1_1_001_01.json', domain: 'unit_story', sectionId: '1', unitId: '1', exists: true, title: 'Jupiter Unit', characters: ['001tom'], detail: storyDetail },
        { id: '1_2_001tom_01_1_2_001_01.json', file: '1_2_001tom_01_1_2_001_01.json', domain: 'idol_story', sectionId: '001tom', exists: true, title: 'Jupiter Idol Story', characters: ['001tom'], detail: storyDetail },
        { id: '5_00_000_22_5_00_000_22.json', file: '5_00_000_22_5_00_000_22.json', domain: 'extra', sectionId: '', exists: true, title: 'Jupiter New Year', characters: ['101ken'], detail: storyDetail },
        { id: '5_03_000_22.json', file: '5_03_000_22.json', domain: 'extra', sectionId: '', exists: true, title: 'Jupiter April Fools', characters: ['001tom'], detail: storyDetail },
      ],
      gashas: [{ id: '210003', display_name: 'Jupiter Pickup', category: 'standard_pickup', start_at: 1650000000, derived_pickup_cards: [] }],
      items: [{ id: '10101', nameJa: 'Jupiter Badge', displayName: 'Jupiter Badge' }],
    },
  })
  assert.equal(results.idols.length, 1)
  assert.equal(results.units.length, 1)
  assert.equal(results.events.length, 1)
  assert.equal(results.stories.length, 6)
  assert.equal(results.stories[0].image?.url, '/assets/stories/main/image_story_main_button_01.png')
  assert.equal(results.stories[1].image?.url, '/assets/domain-images/event/theater/10001/permanent/image_event_banner_10001.png')
  assert.equal(results.stories[2].image?.url, '/assets/stories/units/image_unit_story_button_01jup.png')
  assert.equal(results.stories[3].avatar?.idolCode, '001tom')
  assert.equal(results.stories[3].image?.url, '/assets/idols/icons/image_chara_icon_001tom.png')
  assert.equal(results.stories[4].image?.url, '/assets/stories/extra/image_extra_banner_1010010.png')
  assert.equal(results.stories[5].image, null)
  assert.equal(results.gashas.length, 1)
  assert.equal(results.collection.length, 1)
  assert.equal(results.collection[0].target.entityKey, 'item:10101')
  console.log('Global search route (/search/) and 8-group domain matching passed')
}
