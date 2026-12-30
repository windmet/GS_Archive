export const CATALOG_WIDTH = 360
export const CATALOG_QUALITY = 80
const prefix = `assets/catalog-thumbs/w${CATALOG_WIDTH}-q${CATALOG_QUALITY}/`
// Small pool logos and 200px backdrops stay at native resolution.
const source = /^assets\/(?:events\/banners\/image_home_announce_event_\d+_\d+\.png|gasha\/image_home_announce_gasha_\d+_\d+\.png|gasha-pool\/\d+-bg\.webp|domain-images\/event\/(?:theater|tour|collection|valentine|whiteday)\/\d+\/(?:temporary\/image_event_kv_top|permanent\/image_event_banner)_\d+\.png)$/

export function catalogThumbKey(key) {
  return source.test(key) ? prefix + key.slice(7).replace(/\.png$/, '.webp') : null
}

export function catalogSourceKey(key) {
  if (!key.startsWith(prefix)) return null
  const relative = key.slice(prefix.length)
  const original = 'assets/' + (relative.startsWith('gasha-pool/') ? relative : relative.replace(/\.webp$/, '.png'))
  return catalogThumbKey(original) === key ? original : null
}
