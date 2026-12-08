export const EXTRA_STORY_GROUPS = Object.freeze([
  { id: 'fes', label: 'GROWING FES 联动' },
  { id: 'milestone', label: '周年纪念' },
  { id: 'holiday', label: '新年贺词' },
])

export const EXTRA_STORY_GUIDE = Object.freeze({
  '601': {
    group: 'holiday',
    categoryLabel: '新年贺词',
    summary: '2022 年迎春公开的 315 事务所全员新年问候与新年抱负。',
  },
  '602': {
    group: 'april_fools',
    categoryLabel: '愚人节特别篇',
    summary: '2022 年 4 月 1 日限时公开的前后篇特别企划，前篇结尾可直达限定曲演出。',
  },
  '603': {
    group: 'promi',
    categoryLabel: '线下活动联动',
    summary: '2022 年 3 月 ProMi 线下运动会第二天夜里公开的 16 人后夜谈。',
  },
  '604': {
    group: 'fes',
    categoryLabel: 'FES 联动',
    summary: 'C.FIRST 出演大型游戏活动前的 GROWING FES 联动剧情。',
  },
  '605': {
    group: 'milestone',
    categoryLabel: '1 周年纪念',
    summary: '开服一周年纪念企划，记录迈向 315 ALLSTARS 纪念 Live 的 20 日篇章。',
  },
  '606': {
    group: 'fes',
    categoryLabel: 'FES 联动',
    summary: '若里春名、牙崎涟、葛之叶雨彦参与星座占卜企划的 FES 联动剧情。',
  },
  '607': {
    group: 'fes',
    categoryLabel: 'FES 联动',
    summary: '伊集院北斗、天道辉、舞田类奔赴年末合同 Live 的 FES 联动剧情。',
  },
  '608': {
    group: 'holiday',
    categoryLabel: '新年贺词',
    summary: '2023 年元旦起按公开顺序收录的 16 组偶像与事务所职员新年问候。',
  },
  '609': {
    group: 'fes',
    categoryLabel: 'FES 联动',
    summary: '投入艺术风格新企划的偶像们的 GROWING FES 联动剧情。',
  },
  '610': {
    group: 'april_fools',
    categoryLabel: '愚人节特别篇',
    summary: '2023 年 4 月 1 日再度公开的前后篇愚人节特别剧情，同样关联限定曲 Live。',
  },
})

export function extraStoryGuideFor(masterId) {
  return EXTRA_STORY_GUIDE[String(masterId || '')] || {
    group: 'other',
    categoryLabel: '特别剧情',
    summary: '',
  }
}
