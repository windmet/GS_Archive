import { createPortalRepository, portalDisplayOverview } from '../../data/PortalRepository.js'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { buildPortalDesktopOverview, buildPortalSearchResults, PORTAL_SEARCH_DOMAINS, portalSearchPageDescriptors, validatePortalSearchRows } from '../../presentation/ArchivePortalPresentation.js'
import { useLocalizedStoryText } from './useReaderTitles.js'

// Portal data is independent of catalogue filters and never owns a player detail.
export function useArchivePortalData({ view, bootstrap, client, preferredIdol, scope = ref(''), searchQuery = ref(''),
  loadCards,
  idolName, idolSearch, cardTitle, cardSearch, songTitle }) {
  const storyText = useLocalizedStoryText()
  const loading = ref(false), error = ref('')
  const expandingCards = ref(false), expandingStories = ref(false), loadingMobileComm = ref(false)
  const query = searchQuery, searchLoading = ref(false), searchError = ref('')
  const rowsByDomain = shallowRef({})
  let disposed = false, revision = 0, searchRevision = 0, timer, searchController
  let expandedCardsRevision = -1, expandedStoriesRevision = -1, loadedMobileCommRevision = -1
  // An empty scope follows the favorite; 'all' explicitly selects the whole archive.
  const scopeIdol = computed(() => scope.value === '' ? preferredIdol.value : bootstrap.idols.find(row => row.id === scope.value) || null)
  const preferredCode = computed(() => scopeIdol.value?.id || '')
  function selectScope(code) {
    if (code !== '' && !bootstrap.idols.some(row => row.id === code)) return
    if (!code) { scope.value = 'all'; return }
    scope.value = code === preferredIdol.value?.id ? '' : code
  }
  const repository = createPortalRepository({bootstrap,client})
  const projection = shallowRef(null)
  const mobileCommDetail = shallowRef(null)
  let overviewController
  const overview = computed(() => ({...portalDisplayOverview(projection.value, {idolName,cardTitle}),
    loading:loading.value,error:error.value,expandingCards:expandingCards.value,expandingStories:expandingStories.value,
    mobileComm:mobileCommDetail.value,loadingMobileComm:loadingMobileComm.value}))
  const portalEventRows = computed(() => [
    ...(projection.value?.collections?.events || []),
    ...(projection.value?.almanac?.months ? Object.values(projection.value.almanac.months).flatMap(month => month?.events || []) : []),
  ])
  const search = computed(() => ({ query: query.value, loading: searchLoading.value,
    error: searchError.value, results: buildPortalSearchResults({ query: query.value,
      rowsByDomain: rowsByDomain.value, bootstrap, eventRows: portalEventRows.value, idolName, idolSearch, cardTitle, cardSearch, songTitle, storyTitle: storyText.title }) }))
  function stopOverview() {
    ++revision
    overviewController?.abort()
    overviewController = null
    expandingCards.value = false
    expandingStories.value = false
    loadingMobileComm.value = false
    mobileCommDetail.value = null
    expandedCardsRevision = -1
    expandedStoriesRevision = -1
    loadedMobileCommRevision = -1
  }
  async function refresh() {
    stopOverview()
    if (view.value !== 'portal' || disposed) return
    const ticket = revision, code = preferredCode.value
    const owner = overviewController = new AbortController()
    projection.value = null; loading.value = true; error.value = ''
    try {
      const data = await repository.loadScope(code || 'all', {signal:owner.signal,priority:'foreground'})
      if (disposed || owner.signal.aborted || ticket !== revision) return
      projection.value = data.overview
      // The almanac's gasha openings are their own file: the month shows at once and the pools follow.
      // almanacGashas stays undefined while loading, null when the release has none or it failed.
      if (data.overview.almanac) repository.loadAlmanacGashas({signal:owner.signal,priority:'background'}).catch(() => null)
        .then(almanacGashas => { if (!disposed && ticket === revision && projection.value) projection.value = {...projection.value, almanacGashas} })
    } catch (cause) {
      if (disposed || owner.signal.aborted || ticket !== revision) return
      error.value = '门户资料暂时无法读取，可直接进入各目录或重试。'
    } finally { if (!disposed && ticket === revision) loading.value = false }
  }
  async function loadStoryPreview(page, offset, signal) {
    const options = { signal, priority: 'background' }
    const index = await client.load(bootstrap.domains.stories, options)
    const { rows } = await client.load(index.pages[page], options)
    const row = rows[offset]
    if (!row?.exists) throw Error('Unavailable portal preview')
    const preview = buildPortalDesktopOverview({ bootstrap, stories: [row], idolName })
    return preview.collections.stories[0]
  }
  async function expandCardPool() {
    const ticket = revision, owner = overviewController
    if (!projection.value || !owner || owner.signal.aborted || expandedCardsRevision === ticket || expandingCards.value) return
    expandingCards.value = true
    try {
      const rows = await loadCards({signal:owner.signal,priority:'background'})
      if (disposed || ticket !== revision || owner.signal.aborted) return
      const selected = preferredCode.value ? rows.filter(row => row.character_id === preferredCode.value) : rows
      const pool = buildPortalDesktopOverview({bootstrap,cards:selected,cardTitle,idolName}).collections.cards
        .map(row => ({...row,attribute:rows.find(source => source.resource_id === row.id)?.attribute || ''}))
      projection.value = {...projection.value,collections:{...projection.value.collections,cards:pool}}
      expandedCardsRevision = ticket
    } catch (cause) { if (!owner.signal.aborted && ticket === revision) error.value = '卡面探索暂时无法读取，请重试。' }
    finally { if (!disposed && ticket === revision) expandingCards.value = false }
  }
  async function expandStoryPool() {
    const ticket = revision, owner = overviewController
    if (!projection.value || !owner || owner.signal.aborted || expandedStoriesRevision === ticket || expandingStories.value) return
    if (!bootstrap.domains?.stories) return
    expandingStories.value = true
    try {
      const index = await client.load(bootstrap.domains.stories, { signal: owner.signal, priority: 'background' })
      const descriptors = portalSearchPageDescriptors(bootstrap, 'stories', index)
      const pages = await Promise.all(descriptors.map(descriptor => client.load(descriptor, { signal: owner.signal, priority: 'background' })))
      if (disposed || ticket !== revision || owner.signal.aborted) return
      const rows = pages.flatMap(page => page.rows || [])
      validatePortalSearchRows('stories', rows, bootstrap, { expectedCount: index.searchCount })
      const { storyEventResources } = await import('../../data/eventResourceGraph.js')
      const enriched = rows.map(row => {
        const resource = row.domain === 'event' ? storyEventResources(row) : null
        return resource?.storyFile === row.file ? { ...row, image: resource.hero } : row
      })
      const pool = buildPortalDesktopOverview({ bootstrap, stories: enriched, preferredIdol: preferredCode.value, idolName }).collections.stories
      projection.value = { ...projection.value, collections: { ...projection.value.collections, stories: pool } }
      expandedStoriesRevision = ticket
    } catch (cause) { if (!owner.signal.aborted && ticket === revision) error.value = '剧情目录暂时无法读取，请重试。' }
    finally { if (!disposed && ticket === revision) expandingStories.value = false }
  }
  async function loadMobileComm() {
    const ticket = revision, owner = overviewController, code = preferredCode.value
    if (!projection.value || !owner || owner.signal.aborted || loadedMobileCommRevision === ticket || loadingMobileComm.value || !code) return
    if (!bootstrap.domains?.['mobile-idols']) return
    loadingMobileComm.value = true
    try {
      const index = await client.load(bootstrap.domains['mobile-idols'], { signal: owner.signal, priority: 'background' })
      const pages = await Promise.all(index.pages.map(descriptor => client.load(descriptor, { signal: owner.signal, priority: 'background' })))
      const rows = pages.flatMap(page => page.rows || [])
      const row = rows.find(entry => entry.id === code)
      if (!row?.detail) throw new Error(`Missing mobile-idols detail for ${code}`)
      const detail = await client.load({ ...row.detail, expectedId: code }, {
        signal: owner.signal,
        priority: 'background',
        expectedId: code,
        validate: data => {
          if (!Array.isArray(data.view?.personalBundles) || !Array.isArray(data.view?.phoneBundles)) {
            throw new Error('mobile-idols detail shape mismatch')
          }
        },
      })
      if (disposed || ticket !== revision || owner.signal.aborted) return
      mobileCommDetail.value = detail.view
      loadedMobileCommRevision = ticket
    } catch (cause) {
      if (!disposed && !owner.signal.aborted && ticket === revision) mobileCommDetail.value = null
    } finally {
      if (!disposed && ticket === revision) loadingMobileComm.value = false
    }
  }
  async function loadSearch(ticket) {
    searchController?.abort(); searchController = new AbortController()
    const signal = searchController.signal
    searchLoading.value = true; searchError.value = ''
    try {
      const entries = await Promise.all(PORTAL_SEARCH_DOMAINS.map(async domain => {
        const index = await client.load(bootstrap.domains[domain], { signal, priority: 'background' })
        const descriptors = portalSearchPageDescriptors(bootstrap, domain, index)
        const pages = await Promise.all(descriptors.map(descriptor => client.load(descriptor, { signal, priority: 'background' })))
        const rows = pages.flatMap(page => page.rows || [])
        validatePortalSearchRows(domain, rows, bootstrap, { expectedCount: index.searchCount })
        return [domain, rows]
      }))
      if (disposed || ticket !== searchRevision) return
      rowsByDomain.value = Object.fromEntries(entries)
    } catch (cause) {
      if (disposed || signal.aborted || ticket !== searchRevision) return
      searchError.value = '搜索资料暂时无法读取，请重试。'
    } finally { if (!disposed && ticket === searchRevision) searchLoading.value = false }
  }
  function updateSearch(value) {
    const next = String(value || '').slice(0, 120)
    if (next === query.value && searchError.value && next.trim()) { void loadSearch(++searchRevision); return }
    query.value = next
  }
  watch(query, value => {
    const ticket = ++searchRevision
    clearTimeout(timer); searchController?.abort()
    searchLoading.value = false; searchError.value = ''
    if (!value.trim() || Object.keys(rowsByDomain.value).length === PORTAL_SEARCH_DOMAINS.length) return
    if (view.value !== 'portal') return
    searchLoading.value = true
    timer = setTimeout(() => { void loadSearch(ticket) }, 220)
  })
  // One portal at every width: phones load the same overview as desktops.
  watch([view, preferredCode], () => {
    stopOverview()
    if (view.value === 'portal') {
      void refresh()
      if (query.value.trim() && Object.keys(rowsByDomain.value).length !== PORTAL_SEARCH_DOMAINS.length) {
        clearTimeout(timer)
        searchLoading.value = true
        timer = setTimeout(() => { void loadSearch(++searchRevision) }, 220)
      }
    }
    else { projection.value = null; rowsByDomain.value = {}; loading.value = false; clearTimeout(timer); ++searchRevision; searchController?.abort(); searchLoading.value = false }
  })
  onMounted(() => { if (view.value === 'portal') void refresh() })
  onBeforeUnmount(() => {
    disposed = true; stopOverview(); ++searchRevision; clearTimeout(timer); searchController?.abort()
  })
  return { scopeIdol, selectScope, overview, search, updateSearch, refresh, loadStoryPreview, expandCardPool, expandStoryPool, loadMobileComm }
}
