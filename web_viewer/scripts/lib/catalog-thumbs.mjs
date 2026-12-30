import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { encodeLosslessWebp } from './lossless-webp.mjs'
import { catalogSourceKey, CATALOG_WIDTH, CATALOG_QUALITY } from '../../shared/portal/CatalogThumbnails.js'

const pending = new Map()
export async function ensureCatalogThumb(root, key, source) {
  if (!catalogSourceKey(key)) throw new Error('Invalid catalog thumbnail key')
  const target = path.join(root, '.analysis', 'catalog-cache', key)
  if (pending.has(target)) return pending.get(target)
  const job = (async () => {
    const input = await fs.stat(source)
    const cached = await fs.stat(target).catch(error => {
      if (error.code !== 'ENOENT') throw error
    })
    if (cached?.size && cached.mtimeMs >= input.mtimeMs) return target
    await fs.mkdir(path.dirname(target), { recursive: true })
    const temp = target + '.' + randomUUID() + '.webp'
    try {
      await encodeLosslessWebp({ source, target: temp, lossy: true, width: CATALOG_WIDTH, quality: CATALOG_QUALITY, method: 4 })
      await fs.rename(temp, target)
      return target
    } finally {
      await fs.rm(temp, { force: true })
    }
  })()
  pending.set(target, job)
  try { return await job } finally { pending.delete(target) }
}
