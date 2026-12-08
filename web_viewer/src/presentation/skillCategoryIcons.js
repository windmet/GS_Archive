import scoreUpIcon from '../assets/skills/score_up.webp'
import lifeRecoveryIcon from '../assets/skills/life_recovery.webp'
import hanteiKyokaIcon from '../assets/skills/hantei_kyoka.webp'
import damageGuardIcon from '../assets/skills/damage_guard.webp'

const SKILL_CATEGORY_ICONS = Object.freeze({
  score_up: scoreUpIcon,
  life_recovery: lifeRecoveryIcon,
  hantei_kyoka: hanteiKyokaIcon,
  damage_guard: damageGuardIcon,
})

/** Resolve a card skill category icon key to its bundled client badge asset. */
export function skillCategoryIconUrl(iconKey) {
  return typeof iconKey === 'string' ? SKILL_CATEGORY_ICONS[iconKey] || '' : ''
}
