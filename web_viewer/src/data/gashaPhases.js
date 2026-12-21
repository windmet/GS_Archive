// Final-day announcements in the archive are not catalogue rows.
// The preceding end is the exact start of the final phase (Japan time).
const phases = [
  ['1300011', '1300012', '300012', 1656828000],
  ['1300033', '1300035', '300032', 1664776800],
  ['1300067', '1300068', '300062', 1672552800],
  ['13000911', '13000912', '300092', 1679983200],
]
export function phaseFor(id) {
  return phases.find(([main, final]) => main === id || final === id)
}
export function withPhase(pool, id) {
  const phase = phaseFor(id)
  if (!phase) return pool
  const [main, final, code, end] = phase
  const common = { ...pool, phaseIds: [main, final], wholeEnd: end }
  if (main === id) return common
  return { ...common, id, announcement_id: Number(id), phase: 'final_day', code,
    start_at: pool.end_at, end_at: end, announce_movie: null,
    banner_file: 'image_home_announce_gasha_' + code + '_01.png',
    banner_url: '/assets/gasha/image_home_announce_gasha_' + code + '_01.png' }
}
