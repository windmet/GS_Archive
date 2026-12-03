import { STORY_KINDS } from '../core/archiveSections.js'
import { Languages, UserRound, Briefcase, Cake, Sparkles, CalendarRange, Ticket, BookMarked } from '@lucide/vue'
// Phone calls (the card_scenarios domain) belong to 通信, not here; they stay searchable as 电话.
export const storyGateways = Object.freeze([
  {id:'external_story_resources',label:STORY_KINDS.external.label,icon:Languages,unit:'条',action:'external-resources',summary:'社区整理投稿的中文剧情阅读与视频索引'},
  // Event stories and the unit prequels (第零话) have their own catalogs; the Portal overview links them here too.
  {id:'event',label:'活动剧情',icon:Ticket,action:'event-story',summary:'历次游戏活动主篇与联动话目'},
  {id:'unit_story',label:STORY_KINDS.unit_story.label,icon:BookMarked,action:'unit-story',summary:'16 个组合各自的相遇与结成前传（第零话）'},
  {id:'idol_story',label:STORY_KINDS.idol_story.label,icon:UserRound,action:'idol-story',summary:'49 位偶像各自的多章节成长剧情与后日谈通信'},
  {id:'work',label:STORY_KINDS.work.label,icon:Briefcase,unit:'人',action:'work',summary:'各偶像「工作（お仕事）」短剧情与场景台词语音'},
  {id:'birthday',label:'生日剧情',icon:Cake,action:'birthday',summary:'49 位偶像与制作人生日的历年祝贺短篇'},
  {id:'extra',label:'额外剧情',icon:Sparkles,summary:'周年纪念、新年贺词、愚人节、FES 与 ProMi 联动特别篇'},
  {id:'seasonal_campaign',label:'季节企划',icon:CalendarRange,unit:'组',action:'seasonal',summary:'2022–2023 情人节收礼与白色情人节回礼全记录'},
])
export function storyGatewayCount(gateway, entries, counts={}) {
  const field={'external-resources':'externalResourceCount',seasonal:'seasonalCount',work:'workCount','idol-story':'idolStoryCount',birthday:'birthdayCount'}[gateway.action]
  // Birthday counts its logical records; without the count it falls back to its own published files.
  if (gateway.action === 'birthday' && !counts.birthdayCount) return entries.filter(row=>row.domain===gateway.id).length
  return field ? counts[field] ?? null : entries.filter(row=>row.domain===gateway.id).length
}
/** A gateway's caveat: the birthday records that open a personal-story Small Talk. */
export function storyGatewayNote(gateway, counts={}) {
  return gateway.action === 'birthday' && counts.birthdayCount && counts.birthdaySharedCount
    ? `其中 ${counts.birthdaySharedCount} 篇与个人剧情共享` : ''
}
