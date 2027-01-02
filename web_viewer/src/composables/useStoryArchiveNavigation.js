import { computed } from 'vue'
import { withStoryText } from '../localization/story/StoryTextReadiness.js'

export function useStoryArchiveNavigation({
  loading, filterQuery, currentStoryDomain, currentStoryMode, currentStorySection, currentStoryFile,
  currentCharacterId, currentWorkMode, currentEpisodeId, currentMobileScenarioId, storyCollectionParentView,
  currentMobileMode, mobileUnitReadModelDetail, mobileIdolReadModelDetail,
  seasonalReadModelCatalog, seasonalReadModelDetail, seasonalReadModelStatus,
  workReadModelCatalog, workReadModelDetail, workReadModelStatus,
  idolStoryReadModelCatalog, idolStoryReadModelDetail, idolStoryReadModelStatus,
  navigation, archiveBootstrap, readModelClient, prepareArchivePage, captureDetailSource, commitView, commitArchiveSelection,
  openIdolPicker, openStoryCatalog, openProjectedCollection, loadScenario, startEpisodeQueue }) {
  let pendingSeasonalNavigation = 0
  let pendingWorkNavigation = 0
  let pendingIdolStoryNavigation = 0

  // The seasonal page is the ledger of all four campaigns; a selected campaign (story_section) only
  // highlights its column and adds that campaign's source evidence.
  const currentSeasonalPage = computed(() => seasonalReadModelDetail.value &&
    seasonalReadModelDetail.value.id === currentStorySection.value ? seasonalReadModelDetail.value.view : null)
  const currentSeasonalCampaign = computed(() => currentSeasonalPage.value?.campaign || null)
  let seasonalLedger = null

  const currentWorkIdol = computed(() => workReadModelDetail.value?.id === currentCharacterId.value
    ? workReadModelDetail.value.view.idol : null)

  const currentIdolStoryPage = computed(() => idolStoryReadModelDetail.value?.id === currentCharacterId.value
    ? idolStoryReadModelDetail.value.view.page : null)

  async function loadSeasonalCatalog(options = navigation.getLoadOptions?.() || {}) {
    if (seasonalReadModelCatalog.value) return seasonalReadModelCatalog.value
    return (async () => {
        const index = await readModelClient.load(archiveBootstrap.domains.seasonal, options)
        const pages = await Promise.all(index.pages.map(descriptor => readModelClient.load(descriptor, options)))
        const rows = pages.flatMap(page => page.rows || [])
        if (rows.length !== index.count || new Set(rows.map(row => row.id)).size !== rows.length ||
          rows.some(row => !row.detail || !row.name || !Number.isInteger(row.year) ||
            !['valentine', 'white_day'].includes(row.season)))
          throw new Error('Seasonal catalog count or switch fields mismatch')
        options.signal?.throwIfAborted()
        seasonalReadModelCatalog.value = rows
        return rows
    })()
  }

  async function loadSeasonalLedger(rows, options = navigation.getLoadOptions?.() || {}) {
    if (seasonalLedger) return seasonalLedger
    const index = await readModelClient.load(archiveBootstrap.domains['seasonal-ledger'], options)
    const pages = await Promise.all(index.pages.map(descriptor => readModelClient.load(descriptor, options)))
    const row = pages.flatMap(page => page.rows || []).find(entry => entry.id === 'all')
    if (!row?.detail) throw new Error('Seasonal ledger missing from its directory')
    const detail = await readModelClient.load({ ...row.detail, expectedId: 'all' }, { ...options, expectedId: 'all', validate: data => {
      const ledger = data.view?.ledger
      if (!Array.isArray(ledger?.campaigns) || !Array.isArray(ledger.participants) ||
        ledger.campaigns.length !== rows.length || ledger.campaigns.some(campaign => !rows.some(entry => entry.id === campaign.id)))
        throw new Error('Seasonal ledger shape or campaign identity mismatch')
    } })
    options.signal?.throwIfAborted()
    seasonalLedger = detail.view.ledger
    return seasonalLedger
  }

  // The ledger alone, for the Reader's participant chapters.
  async function loadSeasonalLedgerOnly(options = navigation.getLoadOptions?.() || {}) {
    return loadSeasonalLedger(await loadSeasonalCatalog(options), options)
  }

  // No (or an unknown) campaign is the whole ledger; a known one also loads its source evidence.
  async function loadSeasonalDetail(requestedId = '', options = navigation.getLoadOptions?.() || {}) {
    const rows = await loadSeasonalCatalog(options)
    if (!rows.length) throw new Error('No seasonal campaigns available')
    const row = rows.find(entry => entry.id === requestedId) || null
    const [ledger, leaf] = await Promise.all([loadSeasonalLedger(rows, options),
      row && readModelClient.load({...row.detail,expectedId: row.id}, { ...options, expectedId: row.id, validate: data => {
        if (data.view?.campaign?.id !== row.id || data.view.campaign.year !== row.year ||
          data.view.campaign.season !== row.season || !Array.isArray(data.view.campaign.participants))
          throw new Error('Seasonal campaign identity or shape mismatch')
      } })])
    const episodes = [...ledger.campaigns.flatMap(campaign => campaign.introduction),
      ...ledger.participants.flatMap(participant => Object.values(participant.episodes).flat())]
    return withStoryText('seasonal', { id: row?.id || '', view: { ledger, campaign: leaf?.view.campaign || null,
      sourceEvidence: leaf?.view.sourceEvidence || null,
      documentIds: episodes.map(episode => episode.reading?.document_id).filter(Boolean) } }, options)
  }

  async function loadWorkCatalog(options = navigation.getLoadOptions?.() || {}) {
    if (workReadModelCatalog.value) return workReadModelCatalog.value
    return (async () => {
        const index = await readModelClient.load(archiveBootstrap.domains.work, options)
        const pages = await Promise.all(index.pages.map(descriptor => readModelClient.load(descriptor, options)))
        const rows = pages.flatMap(page => page.rows || [])
        const expected = archiveBootstrap.idols.map(idol => idol.id)
        if (rows.length !== index.count || rows.length !== expected.length ||
          rows.some((row, position) => row.id !== expected[position] || row.idol_code !== row.id ||
            !row.display_name || !row.work_type_name || !row.detail))
          throw new Error('Work catalog identity or switch fields mismatch')
        options.signal?.throwIfAborted()
        workReadModelCatalog.value = rows
        return rows
    })()
  }

  async function loadWorkReadModel(id, options) {
    const row = (await loadWorkCatalog(options)).find(entry => entry.id === id)
    if (!row) throw new Error(`Unavailable work idol: ${id}`)
    return readModelClient.load({...row.detail,expectedId: id}, { ...options, expectedId: id, validate: data => {
      if (data.view?.idol?.idol_code !== id || !Array.isArray(data.view.idol.short_stories) ||
        !Array.isArray(data.view.idol.scene_lines) || !Array.isArray(data.view?.sourceEvidence?.entries) ||
        !Array.isArray(data.view?.readingEntries))
        throw new Error('Work detail identity or shape mismatch')
    } })
  }

  async function loadWorkDetail(id, options = navigation.getLoadOptions?.() || {}) {
    return withStoryText('work', await loadWorkReadModel(id, options), options)
  }

  // The idol profile's 关联资料 row counts the same detail the work page opens (cached by the client).
  async function loadWorkSummary(id, options = navigation.getLoadOptions?.() || {}) {
    const { idol } = (await loadWorkReadModel(id, options)).view
    return { id, stories: idol.short_stories.length, lines: idol.scene_lines.length }
  }

  async function loadIdolStoryCatalog(options = navigation.getLoadOptions?.() || {}) {
    if (idolStoryReadModelCatalog.value) return idolStoryReadModelCatalog.value
    return (async () => {
        const index = await readModelClient.load(archiveBootstrap.domains['idol-stories'], options)
        const pages = await Promise.all(index.pages.map(descriptor => readModelClient.load(descriptor, options)))
        const rows = pages.flatMap(page => page.rows || [])
        const expected = archiveBootstrap.idols.map(idol => idol.id)
        if (rows.length !== index.count || rows.length !== expected.length ||
          rows.some((row, position) => row.id !== expected[position] || row.idolCode !== row.id ||
            !row.idolName || !Number.isInteger(row.sectionCount) || !Number.isInteger(row.episodeCount) || !row.detail))
          throw new Error('Idol story catalog identity or switch fields mismatch')
        options.signal?.throwIfAborted()
        idolStoryReadModelCatalog.value = rows
        return rows
    })()
  }

  async function loadIdolStoryDetail(id, options = navigation.getLoadOptions?.() || {}) {
    const row = (await loadIdolStoryCatalog(options)).find(entry => entry.id === id)
    if (!row) throw new Error(`Unavailable idol story: ${id}`)
    return withStoryText('idol_story', await readModelClient.load({...row.detail,expectedId: id}, { ...options, expectedId: id, validate: data => {
      if (data.view?.page?.idol_code !== id || !Array.isArray(data.view.page.sections) ||
        !Array.isArray(data.view?.readingEntries))
        throw new Error('Idol story detail identity or shape mismatch')
    } }), options)
  }

  function openSeasonalCampaign(campaignId = '', participantCode = '') {
    const request = ++pendingSeasonalNavigation
    navigation.invalidate()
    const revision = navigation.getRevision()
    seasonalReadModelStatus.value = '正在读取季节企划…'
    loading.value = true
    return prepareArchivePage('seasonal_campaign', loadSeasonalDetail(campaignId)).then(detail => {
      if (request !== pendingSeasonalNavigation || revision !== navigation.getRevision() || navigation.isDisposed()) return
      seasonalReadModelDetail.value = detail
      seasonalReadModelStatus.value = ''
      captureDetailSource()
      currentStoryDomain.value = 'seasonal_campaign'
      currentStoryMode.value = 'portal'
      currentStorySection.value = detail.id
      currentCharacterId.value = participantCode
      commitView('seasonal_campaign')
    }).catch(error => {
      if (request !== pendingSeasonalNavigation || revision !== navigation.getRevision()) return
      loading.value = false
      console.error('[SeasonalReadModel] Failed to load campaign:', error)
      seasonalReadModelStatus.value = '季节企划暂时无法读取，请重试。'
    })
  }

  function selectSeasonalCampaign(campaignId) {
    const request = ++pendingSeasonalNavigation
    navigation.invalidate()
    const revision = navigation.getRevision()
    seasonalReadModelStatus.value = '正在切换季节企划…'
    loading.value = true
    return prepareArchivePage('seasonal_campaign', loadSeasonalDetail(campaignId)).then(detail => {
      if (request !== pendingSeasonalNavigation || revision !== navigation.getRevision() || navigation.isDisposed()) return
      seasonalReadModelDetail.value = detail
      seasonalReadModelStatus.value = ''
      currentStorySection.value = detail.id
      commitArchiveSelection()
    }).catch(error => {
      if (request !== pendingSeasonalNavigation || revision !== navigation.getRevision()) return
      loading.value = false
      console.error('[SeasonalReadModel] Failed to switch campaign:', error)
      seasonalReadModelStatus.value = '企划切换失败，请重试。'
    })
  }

  function selectSeasonalParticipant(code = '') {
    if (currentCharacterId.value === code) return
    currentCharacterId.value = code
    commitArchiveSelection()
  }

  function playSeasonalCampaignStory(file) {
    if (file) loadScenario(file, 'seasonal_campaign')
  }

  function playSeasonalParticipant(episodes) {
    const queue = []
    for (const episode of episodes || []) {
      const file = episode?.reading?.source_file || episode?.compiled_file
      if (!episode?.playable || !file) continue
      queue.push({ id: file, file, exists: true, title: episode.title, label: episode.label || '' })
    }
    if (queue.length) startEpisodeQueue(queue, 0, 'seasonal_campaign', { entryIntent: 'chapter' })
  }

  // storyFile opens the page on that story (a search hit); the page shows its idol's first story otherwise.
  function openWorkArchive(idolCode = '', storyFile = '') {
    if (!archiveBootstrap.idols.some(idol => idol.id === idolCode)) return openIdolPicker('work')
    const request = ++pendingWorkNavigation
    navigation.invalidate()
    const revision = navigation.getRevision()
    workReadModelStatus.value = '正在读取工作剧情…'
    loading.value = true
    return prepareArchivePage('work_archive', loadWorkDetail(idolCode)).then(detail => {
      if (request !== pendingWorkNavigation || revision !== navigation.getRevision() || navigation.isDisposed()) return
      workReadModelDetail.value = detail
      workReadModelStatus.value = ''
      captureDetailSource()
      currentStoryDomain.value = 'work'
      currentStoryFile.value = typeof storyFile === 'string' ? storyFile : ''
      currentWorkMode.value = 'stories'
      currentStoryMode.value = 'portal'
      currentStorySection.value = ''
      currentCharacterId.value = idolCode
      commitView('work_archive')
    }).catch(error => {
      if (request !== pendingWorkNavigation || revision !== navigation.getRevision()) return
      loading.value = false
      console.error('[WorkReadModel] Failed to open idol:', error)
      workReadModelStatus.value = '工作剧情暂时无法读取，请重试。'
    })
  }

  function selectWorkIdol(idolCode) {
    if (!archiveBootstrap.idols.some(idol => idol.id === idolCode)) return
    const request = ++pendingWorkNavigation
    navigation.invalidate()
    const revision = navigation.getRevision()
    workReadModelStatus.value = '正在切换工作剧情…'
    loading.value = true
    return prepareArchivePage('work_archive', loadWorkDetail(idolCode)).then(detail => {
      if (request !== pendingWorkNavigation || revision !== navigation.getRevision() || navigation.isDisposed()) return
      workReadModelDetail.value = detail
      workReadModelStatus.value = ''
      currentCharacterId.value = idolCode
      currentStoryFile.value = ''
      commitArchiveSelection()
    }).catch(error => {
      if (request !== pendingWorkNavigation || revision !== navigation.getRevision()) return
      loading.value = false
      console.error('[WorkReadModel] Failed to switch idol:', error)
      workReadModelStatus.value = '工作剧情切换失败，请重试。'
    })
  }

  function setWorkMode(mode) {
    if (!['stories', 'lines'].includes(mode) || currentWorkMode.value === mode) return
    currentWorkMode.value = mode
    currentStoryFile.value = ''
    commitArchiveSelection()
  }

  function playWorkStory(file) {
    if (file) loadScenario(file, 'work_archive')
  }

  function openIdolStoryArchive(idolCode = '') {
    if (!archiveBootstrap.idols.some(idol => idol.id === idolCode)) return openIdolPicker('story')
    const request = ++pendingIdolStoryNavigation
    navigation.invalidate()
    const revision = navigation.getRevision()
    idolStoryReadModelStatus.value = '正在读取个人剧情…'
    loading.value = true
    return prepareArchivePage('idol_story_archive', loadIdolStoryDetail(idolCode)).then(detail => {
      if (request !== pendingIdolStoryNavigation || revision !== navigation.getRevision() || navigation.isDisposed()) return
      idolStoryReadModelDetail.value = detail
      idolStoryReadModelStatus.value = ''
      captureDetailSource()
      filterQuery.value = ''
      currentStoryDomain.value = 'idol_story'
      currentStoryMode.value = 'portal'
      currentStorySection.value = ''
      currentEpisodeId.value = ''
      currentCharacterId.value = idolCode
      currentMobileScenarioId.value = ''
      commitView('idol_story_archive')
    }).catch(error => {
      if (request !== pendingIdolStoryNavigation || revision !== navigation.getRevision()) return
      loading.value = false
      console.error('[IdolStoryReadModel] Failed to open idol:', error)
      idolStoryReadModelStatus.value = '个人剧情暂时无法读取，请重试。'
    })
  }

  function selectIdolStory(idolCode) {
    if (!archiveBootstrap.idols.some(idol => idol.id === idolCode)) return
    const request = ++pendingIdolStoryNavigation
    navigation.invalidate()
    const revision = navigation.getRevision()
    idolStoryReadModelStatus.value = '正在切换个人剧情…'
    loading.value = true
    return prepareArchivePage('idol_story_archive', loadIdolStoryDetail(idolCode)).then(detail => {
      if (request !== pendingIdolStoryNavigation || revision !== navigation.getRevision() || navigation.isDisposed()) return
      idolStoryReadModelDetail.value = detail
      idolStoryReadModelStatus.value = ''
      currentCharacterId.value = idolCode
      currentStorySection.value = ''
      currentEpisodeId.value = ''
      currentMobileScenarioId.value = ''
      commitArchiveSelection()
    }).catch(error => {
      if (request !== pendingIdolStoryNavigation || revision !== navigation.getRevision()) return
      loading.value = false
      console.error('[IdolStoryReadModel] Failed to switch idol:', error)
      idolStoryReadModelStatus.value = '个人剧情切换失败，请重试。'
    })
  }

  async function openBirthdayIdolStory(relation) {
    if (!relation?.idolCode || !archiveBootstrap.idols.some(idol => idol.id === relation.idolCode)) return
    return navigation.run(async intent => {
      loading.value = true
      const detail = await prepareArchivePage('idol_story_archive', loadIdolStoryDetail(relation.idolCode))
      if (!intent.isCurrent()) return
      if (!detail.view.page) return
      // A catalog link knows the chapter only by its compiled file.
      const sectionId = relation.sectionId || (relation.compiledFile && detail.view.page.sections.find(section =>
        section.episodes.some(episode => episode.compiled_file === relation.compiledFile))?.id)
      idolStoryReadModelDetail.value = detail
      captureDetailSource()
      currentStoryDomain.value = 'idol_story'
      currentStoryMode.value = 'portal'
      currentCharacterId.value = relation.idolCode
      currentStorySection.value = String(sectionId || '')
      currentEpisodeId.value = String(relation.episodeId || '')
      currentStoryFile.value = ''
      storyCollectionParentView.value = ''
      commitView('idol_story_archive')
    })
  }

  function openIdolBirthdayArchive({ target, openAt } = {}) {
    if (!currentCharacterId.value) return
    return openProjectedCollection({ domain: 'birthday', section: currentCharacterId.value,
      parent: 'idol_story_archive', birthdayTarget: target, birthdayAt: openAt })
  }

  function playIdolStorySection(section) {
    const queue = section?.episodes || []
    if (queue[0]?.exists && queue[0].file) startEpisodeQueue(queue, 0, 'idol_story_archive', { entryIntent: 'chapter' })
  }

  function playIdolStoryEpisode({ section, episode }) {
    const queue = section?.episodes || []
    const index = queue.findIndex(candidate => candidate.id === episode?.id && candidate.exists && candidate.file)
    if (index >= 0) startEpisodeQueue(queue, index, 'idol_story_archive')
  }

  async function openMobileIdolStory(episodeId) {
    const refs = currentMobileMode.value === 'unit' ? mobileUnitReadModelDetail.value?.view?.episodeRefs : mobileIdolReadModelDetail.value?.view?.episodeRefs
    const relation = (refs || []).find(entry => Number(entry.id) === Number(episodeId))
    if (!relation) return
    if (!relation.idolCode) return
    const revision = navigation.getRevision()
    loading.value = true
    let detail
    try { detail = await prepareArchivePage('idol_story_archive', loadIdolStoryDetail(relation.idolCode)) }
    catch (error) {
      if (revision !== navigation.getRevision()) return
      loading.value = false
      console.error('[IdolStoryReadModel] Failed to open mobile relation:', error)
      idolStoryReadModelStatus.value = '个人剧情暂时无法读取，请重试。'
      return
    }
    if (revision !== navigation.getRevision() || navigation.isDisposed()) return
    idolStoryReadModelDetail.value = detail
    captureDetailSource()
    currentStoryDomain.value = 'idol_story'
    currentStoryMode.value = 'portal'
    currentCharacterId.value = relation.idolCode
    currentStorySection.value = String(relation.sectionId)
    currentEpisodeId.value = String(episodeId)
    currentMobileScenarioId.value = ''
    commitView('idol_story_archive')
  }

  function goBackFromSeasonalCampaign() {
    currentStoryDomain.value = ''
    currentStorySection.value = ''
    return openStoryCatalog()
  }

  function goBackFromWorkArchive() {
    currentStoryDomain.value = ''
    currentCharacterId.value = ''
    return openStoryCatalog()
  }

  function goBackFromIdolStoryArchive() {
    currentCharacterId.value = ''
    return openStoryCatalog()
  }

  function invalidateStoryArchiveNavigation() {
    ++pendingSeasonalNavigation
    ++pendingWorkNavigation
    ++pendingIdolStoryNavigation
  }

  async function prepareStoryArchiveRoute(route, { isCurrent }) {
    if (route.view === 'seasonal_campaign' || (route.view === 'player' && route.returnView === 'seasonal_campaign')) {
      try {
        const detail = await loadSeasonalDetail(route.storySection)
        if (!isCurrent()) return null
        seasonalReadModelDetail.value = detail
        route = { ...route, storySection: detail.id }
        seasonalReadModelStatus.value = ''
      } catch (error) {
        if (!isCurrent()) return null
        console.error('[SeasonalReadModel] Failed to restore campaign:', error)
        seasonalReadModelStatus.value = '季节企划暂时无法读取，请稍后重试。'
        route = { view: 'portal' }
      }
    }
    if ((route.view === 'work_archive' || (route.view === 'player' && route.returnView === 'work_archive')) && route.idol) {
      try {
        const detail = await loadWorkDetail(route.idol)
        if (!isCurrent()) return null
        workReadModelDetail.value = detail
        workReadModelStatus.value = ''
      } catch (error) {
        if (!isCurrent()) return null
        console.error('[WorkReadModel] Failed to restore idol:', error)
        workReadModelStatus.value = '工作剧情暂时无法读取，请稍后重试。'
        route = { view: 'idol_picker', pickTarget: 'work' }
      }
    }
    if ((route.view === 'idol_story_archive' || (route.view === 'player' && route.returnView === 'idol_story_archive')) && route.idol) {
      try {
        const detail = await loadIdolStoryDetail(route.idol)
        if (!isCurrent()) return null
        idolStoryReadModelDetail.value = detail
        idolStoryReadModelStatus.value = ''
      } catch (error) {
        if (!isCurrent()) return null
        console.error('[IdolStoryReadModel] Failed to restore idol:', error)
        idolStoryReadModelStatus.value = '个人剧情暂时无法读取，请稍后重试。'
        route = { view: 'idol_picker', pickTarget: 'story' }
      }
    }
    return isCurrent() ? route : null
  }

  return {
    currentSeasonalPage, currentSeasonalCampaign, currentWorkIdol, currentIdolStoryPage,
    openSeasonalCampaign, selectSeasonalCampaign, selectSeasonalParticipant, playSeasonalCampaignStory, playSeasonalParticipant,
    openWorkArchive, selectWorkIdol, setWorkMode, playWorkStory,
    openIdolStoryArchive, selectIdolStory, openBirthdayIdolStory, openIdolBirthdayArchive,
    playIdolStorySection, playIdolStoryEpisode, openMobileIdolStory,
    loadSeasonalCatalog, loadSeasonalDetail, loadSeasonalLedgerOnly, loadWorkCatalog, loadWorkDetail, loadWorkSummary, loadIdolStoryCatalog, loadIdolStoryDetail,
    goBackFromSeasonalCampaign, goBackFromWorkArchive, goBackFromIdolStoryArchive,
    invalidateStoryArchiveNavigation, prepareStoryArchiveRoute,
  }
}
