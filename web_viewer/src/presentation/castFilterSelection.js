/**
 * Pure helpers for unit-grouped tristate cast filtering and smart active-token collapsing.
 */

function normalizeQuery(query) {
  return String(query || '').trim().toLowerCase()
}

/**
 * Group idol directory entries by unit in roster order while keeping each unit's full member IDs
 * intact for parent tristate calculation even when a search query filters visible members.
 *
 * @param {Array} idols
 * @param {Function} idolName
 * @param {Function} idolSearch
 * @param {string} query
 * @returns {Array<{ unit: string, allIds: string[], idols: Array }>}
 */
export function buildCastUnitGroups(idols = [], idolName = idol => idol?.name || '', idolSearch = () => '', query = '') {
  const needle = normalizeQuery(query)
  const unitBuckets = []
  const byUnit = new Map()

  for (const idol of idols) {
    if (!idol?.id) continue
    const unit = idol.unitName || '315 STARS'
    let bucket = byUnit.get(unit)
    if (!bucket) {
      bucket = { unit, allIds: [], allIdols: [] }
      byUnit.set(unit, bucket)
      unitBuckets.push(bucket)
    }
    bucket.allIds.push(idol.id)
    bucket.allIdols.push(idol)
  }

  const groups = []
  for (const bucket of unitBuckets) {
    const unitMatches = needle && bucket.unit.toLowerCase().includes(needle)
    const matched = !needle || unitMatches
      ? bucket.allIdols
      : bucket.allIdols.filter(idol => {
        const displayName = typeof idolName === 'function' ? idolName(idol.id) : ''
        const extraSearch = typeof idolSearch === 'function' ? idolSearch(idol.id) : ''
        const haystack = [displayName, idol.name, idol.kana, extraSearch, bucket.unit]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return haystack.includes(needle)
      })
    if (matched.length) {
      groups.push({
        unit: bucket.unit,
        allIds: bucket.allIds,
        idols: matched,
      })
    }
  }
  return groups
}

/**
 * Compute tristate selection status for a unit given the currently selected idol IDs.
 *
 * @param {string[]} unitIds
 * @param {string[]} selectedIds
 * @returns {'none' | 'some' | 'all'}
 */
export function unitSelectionState(unitIds = [], selectedIds = []) {
  if (!unitIds.length || !selectedIds.length) return 'none'
  const selected = new Set(selectedIds)
  let hit = 0
  for (const id of unitIds) {
    if (selected.has(id)) hit++
  }
  if (hit === 0) return 'none'
  return hit === unitIds.length ? 'all' : 'some'
}

/**
 * Toggle an entire unit's members in/out of the selected idol ID list (OR multi-select).
 *
 * @param {string[]} unitIds
 * @param {string[]} selectedIds
 * @returns {string[]}
 */
export function toggleUnitSelection(unitIds = [], selectedIds = []) {
  if (!unitIds.length) return [...selectedIds]
  const state = unitSelectionState(unitIds, selectedIds)
  if (state === 'all') {
    const unitSet = new Set(unitIds)
    return selectedIds.filter(id => !unitSet.has(id))
  }
  const selectedSet = new Set(selectedIds)
  return [...selectedIds, ...unitIds.filter(id => !selectedSet.has(id))]
}

/**
 * Summarize selected idol IDs into display tokens, collapsing full-unit selections into a single
 * unit token (`Jupiter（全员）`) while splitting partial selections into individual idol tokens.
 *
 * @param {string[]} selectedIds
 * @param {Array} idolDirectory
 * @param {Function} idolName
 * @returns {Array<{ kind: 'unit' | 'idol', key: string, prefix?: string, label: string, idol: Object | null, idolIds: string[] }>}
 */
export function summarizeCastTokens(selectedIds = [], idolDirectory = [], idolName = id => id) {
  if (!selectedIds.length) return []
  const selectedSet = new Set(selectedIds)
  const consumed = new Set()
  const unitBuckets = []
  const byUnit = new Map()

  for (const idol of idolDirectory) {
    if (!idol?.id) continue
    const unit = idol.unitName || '315 STARS'
    let bucket = byUnit.get(unit)
    if (!bucket) {
      bucket = { unit, idols: [] }
      byUnit.set(unit, bucket)
      unitBuckets.push(bucket)
    }
    bucket.idols.push(idol)
  }

  const tokens = []
  for (const bucket of unitBuckets) {
    const unitIds = bucket.idols.map(idol => idol.id)
    if (unitIds.length > 0 && unitIds.every(id => selectedSet.has(id))) {
      tokens.push({
        kind: 'unit',
        key: `unit:${bucket.unit}`,
        prefix: '组合',
        label: `${bucket.unit}（全员）`,
        idol: null,
        idolIds: unitIds,
      })
      for (const id of unitIds) consumed.add(id)
      continue
    }
    for (const idol of bucket.idols) {
      if (!selectedSet.has(idol.id)) continue
      consumed.add(idol.id)
      tokens.push({
        kind: 'idol',
        key: `idol:${idol.id}`,
        label: (typeof idolName === 'function' ? idolName(idol.id) : '') || idol.name || idol.id,
        idol,
        idolIds: [idol.id],
      })
    }
  }

  for (const id of selectedIds) {
    if (consumed.has(id)) continue
    consumed.add(id)
    tokens.push({
      kind: 'idol',
      key: `idol:${id}`,
      label: (typeof idolName === 'function' ? idolName(id) : '') || id,
      idol: null,
      idolIds: [id],
    })
  }
  return tokens
}
