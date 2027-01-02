import { readArchiveSourceRoute } from './archiveRoute.js'

// Pure decision for "leave the Reader". The caller executes it (restoreDetailSource, applyArchiveRoute,
// history); branch order is user-visible and must stay as is.
//   { action: 'restore-source' } | { action: 'catalog' } | { action: 'route', route }
export function readerReturnDecision({
  detailSourceRoute, storyDomain, characterId, storyFile, workMode, storySection, episodeId, eventId, eventParentView, categoryId, unitCode,
  parent = null,
}) {
  // Legacy event Reader URLs stored the event's parent; newer URLs store the event itself.
  if (detailSourceRoute && (!eventId || ['event_detail', 'story_catalog'].includes(readArchiveSourceRoute(detailSourceRoute).view))) {
    return { action: 'restore-source' }
  }
  if (storyDomain === 'work' && characterId) {
    return { action: 'route', route: { view: 'work_archive', storyType: 'work', idol: characterId, story: storyFile, workMode } }
  }
  if (storyDomain === 'seasonal_campaign') {
    return { action: 'route', route: { view: 'seasonal_campaign', storyType: 'seasonal_campaign', storySection, idol: characterId } }
  }
  // An idol story is not a story collection; its page is addressed by idol, section and episode.
  if (storyDomain === 'idol_story' && characterId) {
    return { action: 'route', route: { view: 'idol_story_archive', storyType: 'idol_story', idol: characterId, storySection, episode: episodeId } }
  }
  if (eventId) {
    return { action: 'route', route: { view: 'event_detail', event: eventId, parentView: eventParentView, category: categoryId,
      unit: unitCode, sourceRoute: detailSourceRoute } }
  }
  // A Reader opened cold carries no parent identity of its own; the locator's canonical parent is the best known owner.
  if (!storySection && !storyFile) return parent?.view ? { action: 'route', route: { ...parent } } : { action: 'catalog' }
  return { action: 'route', route: { view: storySection ? 'story_collection' : 'story_detail', storyType: storyDomain, storySection, story: storyFile } }
}

// Match the destination used by closeStoryReader, including restored deep-link sources.
export function readerReturnLabel(decision, source) {
  const route = decision.action === 'restore-source' ? readArchiveSourceRoute(source) : decision.route
  if (decision.action === 'catalog') return '返回剧情目录'
  if (route?.view === 'work_archive') return route.workMode === 'lines' ? '返回场景台词' : '返回工作目录'
  if (route?.view === 'story_collection' && route.storyType === 'birthday') return '返回生日档案'
  return ({
    story_catalog: '返回剧情目录', story_collection: '返回剧情合集', story_detail: '返回剧情详情',
    idol_story_archive: '返回个人剧情', seasonal_campaign: '返回季节企划', event_detail: '返回活动档案',
  })[route?.view] || '返回来源页'
}
