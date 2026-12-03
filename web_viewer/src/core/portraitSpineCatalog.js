import { IDOL_ID_TO_NAME } from '../utils/IdolNameMap.js'
import catalogData from '../data/portraitSpineCatalog.json'

export const PORTRAIT_SPINE_MODELS = Object.freeze(catalogData.models || [])
export const PORTRAIT_BACKGROUNDS = Object.freeze(catalogData.backgrounds || [])

export function parsePortraitModelId(modelId = '') {
  const match = /^([0-9]{3}[a-z]{3})_([0-9]{3})_([0-9]{2})$/.exec(String(modelId).trim())
  if (match) {
    return { modelId, idolCode: match[1], costumeCode: match[2], variantCode: match[3] }
  }
  const prefix = String(modelId).split('_')[0] || modelId
  return { modelId, idolCode: prefix, costumeCode: '', variantCode: '' }
}

export function groupPortraitModelsByActor(models = PORTRAIT_SPINE_MODELS) {
  const byActor = new Map()
  for (const modelId of models) {
    const parsed = parsePortraitModelId(modelId)
    if (!byActor.has(parsed.idolCode)) byActor.set(parsed.idolCode, [])
    byActor.get(parsed.idolCode).push(parsed)
  }
  return byActor
}

export function isMainIdolPrefix(prefix = '') {
  return /^0\d{2}[a-z]{3}$/.test(prefix)
}

export function portraitActorFallbackName(prefix = '') {
  return IDOL_ID_TO_NAME[prefix] || prefix
}

export function classifyPortraitAnimations(animNames = []) {
  const faces = []
  const necks = []
  const lips = []
  const motions = []
  const others = []

  for (const name of animNames) {
    if (name.startsWith('face_')) faces.push(name)
    else if (name.startsWith('neck_')) necks.push(name)
    else if (name.startsWith('lip_') || name.startsWith('mouth_') || name === 'close_mouth') lips.push(name)
    else if (name.startsWith('eye_') || name === 'close_eye') others.push(name)
    else motions.push(name)
  }

  return { motions, faces, necks, lips, others }
}

export function filterPortraitBackgrounds(query = '', backgrounds = PORTRAIT_BACKGROUNDS) {
  const q = String(query || '').trim().toLowerCase()
  if (!q) return backgrounds
  return backgrounds.filter((id) => id.toLowerCase().includes(q))
}
