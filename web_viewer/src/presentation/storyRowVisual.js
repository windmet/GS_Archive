import { getUnitLogoUrl } from '../utils/AssetResolver.js'

export const STORY_UNIT_CODES = Object.freeze([
  '01jup', '02dra', '03alt', '04bei', '05w00', '06fra', '07sai', '08hig',
  '09shi', '10caf', '11mof', '12sem', '13the', '14fla', '15leg', '16cfi',
])

export const EXTRA_STORY_BANNER_PATTERNS = Object.freeze([
  [/^5_00_.*_22/u, '/assets/stories/extra/image_extra_banner_1010010.png'],
  [/^5_05_001_00/u, '/assets/stories/extra/image_extra_banner_1010040.png'],
  [/^5_05_002_00/u, '/assets/stories/extra/image_extra_banner_1010060.png'],
  [/^5_06_.*_22/u, '/assets/stories/extra/image_extra_banner_1010070.png'],
  [/^5_05_003_00/u, '/assets/stories/extra/image_extra_banner_1010080.png'],
  [/^5_00_.*_23/u, '/assets/stories/extra/image_extra_banner_1010090.png'],
  [/^5_05_004_00/u, '/assets/stories/extra/image_extra_banner_1010100.png'],
])

const IDOL_DOMAINS = new Set(['idol_story', 'work', 'birthday', 'card_scenarios'])

function resolveIdolOwner(entry, { sectionId, file, idolById }) {
  const cast = Array.isArray(entry?.cast) ? entry.cast : []
  const castById = new Map(cast.filter(row => row?.id).map(row => [row.id, row]))
  const lookup = code => {
    if (!code) return null
    const normalized = String(code)
    const fromMap = idolById?.get?.(normalized)
    const fromCast = castById.get(normalized)
    if (fromMap || fromCast || /^0\d{2}[a-z]{3}$/i.test(normalized)) {
      return { id: normalized, color: fromMap?.color || fromCast?.accentColor || '' }
    }
    return null
  }
  if (sectionId) {
    const match = lookup(sectionId)
    if (match) return match
  }
  const fileIdol = /(0\d{2}[a-z]{3})/i.exec(file)?.[1]?.toLowerCase()
  if (fileIdol) {
    const match = lookup(fileIdol)
    if (match) return match
  }
  for (const person of cast) {
    const match = lookup(person?.id)
    if (match) return match
  }
  for (const code of entry?.characters || []) {
    const fromMap = idolById?.get?.(code)
    if (fromMap) return { id: code, color: fromMap.color || '' }
  }
  return null
}

export function resolveStoryRowVisual(entry, { idolById = null, extraBannerByFile = null, eventCoverUrl = '' } = {}) {
  const file = String(entry?.file || entry?.target?.file || entry?.id || '')
  const domain = String(entry?.domain || entry?.target?.storyDomain || '')
  const sectionId = String(entry?.sectionId || entry?.target?.sectionId || '')
  const explicitCover = eventCoverUrl || (entry?.image?.status !== 'file-not-found' ? entry?.image?.url : '')
  if (explicitCover) return { kind: 'cover', src: explicitCover }

  if (domain === 'main') {
    const mainIndex = sectionId === '101' || /^1_4_001_/u.test(file)
      ? '01'
      : (sectionId === '102' || /^1_4_002_/u.test(file) ? '02' : '')
    if (mainIndex) return { kind: 'cover', src: `/assets/stories/main/image_story_main_button_${mainIndex}.png` }
  }

  if (domain === 'extra') {
    const bannerUrl = extraBannerByFile?.[file] || EXTRA_STORY_BANNER_PATTERNS.find(([pattern]) => pattern.test(file))?.[1] || ''
    if (bannerUrl) return { kind: 'cover', src: bannerUrl }
    return { kind: 'icon', icon: 'sparkles' }
  }

  if (domain === 'unit_story') {
    const unitNum = Number(entry?.unitId || sectionId || /^1_1_0?(\d+)/u.exec(file)?.[1] || 0)
    const unitCode = unitNum >= 1 ? STORY_UNIT_CODES[unitNum - 1] : ''
    if (unitCode) return { kind: 'unit', src: getUnitLogoUrl(unitCode) }
  }

  if (IDOL_DOMAINS.has(domain)) {
    const owner = resolveIdolOwner(entry, { sectionId, file, idolById })
    if (owner) return { kind: 'idol', idol: owner }
    if (domain === 'birthday') return { kind: 'icon', icon: 'cake' }
    if (domain === 'card_scenarios') return { kind: 'icon', icon: 'phone' }
  }

  return { kind: 'icon', icon: 'book' }
}
