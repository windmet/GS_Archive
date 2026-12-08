/**
 * AssetResolver — single source of truth for all asset URL resolution.
 *
 * All path/URL logic lives here. When deploying to a CDN or R2 storage,
 * only this file needs to change (e.g., prepend a base URL).
 *
 * Asset directory structure (expected in /public/assets/):
 *   assets/bg/{bgId}.png
 *   assets/audio/bgm/{bgmId}.ogg    (proxied via Vite dev middleware)
 *   assets/audio/se/{cueName}.ogg   (proxied — searches sfx/telephone/system dirs)
 *   assets/audio/ambient/{cue}.ogg  (proxied — strips _t suffix for file lookup)
 *   assets/spine/{modelId}/comu.atlas
 *   assets/spine/{modelId}/comu.skel
 *   assets/spine/{modelId}/faces/{faceName}.png
 *   assets/voice/{voiceFile}
 */

const ASSET_BASE = '/assets'
export const SILHOUETTE_ONLY_MODEL_IDS = Object.freeze([
  '102sha_001_00',
  '103kur_001_00',
  '104omn_001_00',
  '231sub_001_00',
  '242sub_001_00',
])
const SILHOUETTE_ONLY_MODELS = new Set(SILHOUETTE_ONLY_MODEL_IDS)

export function getRawBackgroundCandidateId() {
  if (typeof window === 'undefined') return ''
  return new URLSearchParams(window.location.search).get('raw_bg_candidate') || ''
}

export function hasRawAudioCandidate(kind, cue) {
  if (typeof window === 'undefined') return false
  const requested = new URLSearchParams(window.location.search)
    .getAll('raw_audio_candidate')
    .flatMap(value => value.split(','))
  return requested.includes(`${kind}:${cue}`)
}

export function getRawBgmProbeId() {
  if (typeof window === 'undefined') return ''
  const cue = new URLSearchParams(window.location.search).get('raw_bgm_probe') || ''
  return /^[a-z0-9_]+$/i.test(cue) && hasRawAudioCandidate('bgm', cue) ? cue : ''
}

export function getBgUrl(bgId) {
  return getRawBackgroundCandidateId() === bgId
    ? `${ASSET_BASE}/bg-candidate/${bgId}.png`
    : `${ASSET_BASE}/bg/${bgId}.png`
}

/** A song's full mix (the exact song3_<code> cue of its RAW ACB), the file the song page and LIVE stage play. */
export function getSongFullMixUrl(songCode) {
  return `${ASSET_BASE}/live-chibi/music/${songCode}.m4a`
}

export function getBgmUrl(bgmId) {
  if (hasRawAudioCandidate('bgm', bgmId)) return `${ASSET_BASE}/audio-candidate/bgm/${bgmId}.m4a`
  // A story that plays a song plays the song3_<code> cue: the same full mix, not a converted BGM file.
  const songCode = /^song3_([a-z0-9]+)$/.exec(bgmId)?.[1]
  return songCode ? getSongFullMixUrl(songCode) : `${ASSET_BASE}/audio/bgm/${bgmId}.ogg`
}

/**
 * Sound effect (SE) — footsteps, phone rings, door knocks, etc.
 * The dev middleware searches sfx/, telephone/, and system/ directories.
 */
export function getSeUrl(cueName) {
  return hasRawAudioCandidate('se', cueName)
    ? `${ASSET_BASE}/audio-candidate/se/${cueName}.m4a`
    : `${ASSET_BASE}/audio/se/${cueName}.ogg`
}

/**
 * Ambient/environmental audio — background atmosphere (cafe, rain, traffic, etc.)
 * The dev middleware handles _t suffix stripping for file lookup.
 */
export function getAmbientUrl(cueName) {
  return hasRawAudioCandidate('ambient', cueName)
    ? `${ASSET_BASE}/audio-candidate/ambient/${cueName}.m4a`
    : `${ASSET_BASE}/audio/ambient/${cueName}.ogg`
}

export function getSongUrl(songCode, fallbackUrl) {
  const cue = songCode ? `song3_${songCode}` : ''
  return cue && hasRawAudioCandidate('song', cue)
    ? `${ASSET_BASE}/audio-candidate/song/${cue}.m4a`
    : fallbackUrl
}

export function getSpineAtlasUrl(modelId) {
  return `${ASSET_BASE}/spines/${modelId}/comu.atlas`
}

export function getSpineSkelUrl(modelId) {
  return `${ASSET_BASE}/spines/${modelId}/comu.skel`
}

/**
 * Face texture URL for spine models.
 * Actual files on disk: image_photo_face_icon_{modelId}_{faceName}.png
 * e.g. image_photo_face_icon_001tom_002_00_face_joy.png
 */
export function getSpineFaceUrl(modelId, faceName) {
  return `${ASSET_BASE}/spines/${modelId}/faces/image_photo_face_icon_${modelId}_${faceName}.png`
}

/**
 * Resolve the full URL for a voice file.
 * Some scenario data stores short filenames (e.g. "a1001.m4a") while the
 * actual file on disk has a scenario prefix (e.g. "1_1_001_03_a1001.m4a").
 * The prefix is derived from the scenario_id: the last 4 underscore-delimited tokens.
 *
 * Voice files containing underscores (e.g. "2_1_001_01_00_09.m4a")
 * are already fully qualified and used as-is.
 *
 * @param {string} voiceFile - raw voice field from scenario data
 * @param {string} [scenarioId] - scenario_id, used to derive prefix for short names
 * @returns {string} resolved asset URL
 */
function collapseDuplicatedVoicePrefix(filename) {
  const extensionIndex = filename.lastIndexOf('.')
  const stem = extensionIndex >= 0 ? filename.slice(0, extensionIndex) : filename
  const extension = extensionIndex >= 0 ? filename.slice(extensionIndex) : ''
  const parts = stem.split('_')
  for (let width = 2; width * 2 < parts.length; width += 1) {
    if (parts.slice(0, width).join('_') === parts.slice(width, width * 2).join('_')) {
      return `${parts.slice(width).join('_')}${extension}`
    }
  }
  return filename
}

function expandVoiceAliases(filename) {
  // Valentine gift cues carry the shared bank's name before their published cue name.
  const published = filename.replace(/^5_01_999_(22|23)_(5_01_\d{3}_\1_[bc]\d+\.m4a)$/, '$2')
  const aliases = published === filename ? [filename] : [published, filename]
  const add = value => {
    if (value && !aliases.includes(value)) aliases.push(value)
  }
  const transforms = [
    value => value.replace(/_t\d+_/gi, '_'),
    value => value.replace(/_([a-z])_\1(?=\d)/gi, '_$1'),
    value => value.replace(/^5_01_999_\d+_5_01_/, '5_01_'),
    collapseDuplicatedVoicePrefix,
  ]

  for (let index = 0; index < aliases.length; index += 1) {
    for (const transform of transforms) add(transform(aliases[index]))
  }
  return aliases
}

function scenarioVoicePrefixes(scenarioId, voiceFile) {
  if (!scenarioId) return []
  const parts = String(scenarioId).replace(/^scenario_/, '').split('_')
  const prefixes = []
  const add = value => {
    if (value.length && !prefixes.some(prefix => prefix.join('_') === value.join('_'))) prefixes.push(value)
  }

  // Synthetic archive ids such as 3_x_001tom_3_1_001 retain the source
  // category and idol code before the real audio-bank prefix.
  if (/^[34]$/i.test(parts[0]) && parts[1] === 'x' && /^\d{3}[a-z]{3}$/i.test(parts[2])) {
    add(parts.slice(3))
  }
  if (/^\d{3}[a-z]{3}$/i.test(parts[0])) add(parts.slice(1))
  if (/^[a-z]$/i.test(parts.at(-1)) && String(voiceFile).startsWith(parts.at(-1))) {
    add(parts.slice(0, -1))
    add(parts.slice(-5, -1))
  }
  add(parts.slice(-4))
  add(parts)
  return prefixes
}

export function resolveVoiceFilenameCandidates(voiceFile, scenarioId) {
  if (!voiceFile) return []
  const raw = String(voiceFile)
  const baseNames = raw.includes('_')
    ? [raw]
    : scenarioVoicePrefixes(scenarioId, raw).map(prefix => `${prefix.join('_')}_${raw}`)
  if (!baseNames.length) baseNames.push(raw)
  return [...new Set(baseNames.flatMap(expandVoiceAliases))]
}

export function getVoiceUrlCandidates(voiceFile, scenarioId) {
  return resolveVoiceFilenameCandidates(voiceFile, scenarioId)
    .map(filename => `${ASSET_BASE}/voice/${filename}`)
}

export function getVoiceUrl(voiceFile, scenarioId) {
  return getVoiceUrlCandidates(voiceFile, scenarioId)[0] || `${ASSET_BASE}/voice/${voiceFile}`
}

/**
 * Original game lip-sync scale JSON.
 * Compiled scenarios store paths such as:
 *   adxlip/001tom/2_1_001_01/2_1_001_01_00_09.json
 */
export function getLipSyncUrl(lipPath) {
  if (!lipPath) return ''
  const clean = String(lipPath).replace(/^\/+/, '')
  return `${ASSET_BASE}/lipsync/${clean}`
}

/**
 * Per-character mouth configuration (idolmouthsetting).
 * Maps each expression to its open/close mouth scale and attachment names.
 */
export function getMouthSettingUrl(idolId) {
  return `/data/idolsetting/mouth/idol_mouth_stg_${idolId}.json`
}

// Costume prefab root y and texture-figure rects (scripts/build-idol-figure-placement.py).
export const getFigurePlacementUrl = () => '/data/idolsetting/idol_figure_placement.json'
export const getCostumeDictionaryUrl = () => '/data/masterdata/costume_dictionary.json'
export const getIdolMotionSettingUrl = () => '/data/idolsetting/motion/idol_motion_index.json'

/**
 * Mobile phone UI assets are shared with the asset plan, which enumerates them
 * as dependencies. Both resolve through one module so discovery cannot drift
 * from what the scenes actually request.
 */
export {
  characterMobileBackgroundUrl as getMobileBgUrl,
  mobileIconUrl as getMobileIconUrl,
  unitMobileBgUrl as getUnitMobileBgUrl,
  emojiUrl as getEmojiUrl,
  stampUrl as getStampUrl,
} from '../../shared/story/CommunicationUiAssets.js'

export function getCharaIconUrl(charaId) {
  return `${ASSET_BASE}/idols/icons/image_chara_icon_${charaId}.png`
}

// The game's autograph (image_chara_signs): white strokes with a grey outline, used as a mask.
export function getCharaSignUrl(charaId) {
  return `${ASSET_BASE}/idols/signs/image_chara_sign_${charaId}.png`
}

export function getUnitLogoUrl(unitId) {
  return `${ASSET_BASE}/units/logos/image_unit_logo_${unitId}.png`
}

export function getBrandMarkUrl() {
  return `${ASSET_BASE}/brand/image_logo_imas_M_mark.png`
}

// 关于本站: the owner's GitHub avatar (a 128px snapshot; GitHub's image host is unreliable from mainland China) and the QQ group code.
export function getOwnerAvatarUrl() {
  return `${ASSET_BASE}/brand/owner-avatar.webp`
}

export function getQqGroupQrUrl() {
  return `${ASSET_BASE}/brand/qq-group-qr.png`
}

export function getPortalBackgroundUrl() {
  return `${ASSET_BASE}/portal/image_mobile_background_common.png`
}

export function getEventBannerUrl(eventCode) {
  return `${ASSET_BASE}/events/banners/image_home_announce_event_${eventCode}_01.png`
}

/**
 * Effect textures (bg effects like cameraflare spritesheets).
 * Frame-based effects follow the pattern: {effectName}_{frameIndex}.png
 */
export function getEffectUrl(effectName, frameIndex) {
  return `/data/fx_extracted/${effectName}_${frameIndex}.png`
}

/**
 * Silhouette PNG URLs for NPC/non-idol characters that have no Spine model.
 */
export function getSilhouetteUrl(modelId) {
  return `${ASSET_BASE}/silhouette/${modelId}.png`
}

/**
 * Models with an audited PNG stage portrait and no corresponding Spine rig.
 * Keep this explicit so the runtime does not probe known-missing Spine URLs
 * before using the deliberate fallback.
 */
export function isSilhouetteOnlyModel(modelId) {
  return SILHOUETTE_ONLY_MODELS.has(String(modelId || ''))
}
