import fs from 'node:fs/promises'
import path from 'node:path'
import { createArchiveAssetResolver } from './lib/archive-assets.mjs'
import { ensureCatalogThumb } from './lib/catalog-thumbs.mjs'
import { runPool, shutdownEncoderPool } from './lib/lossless-webp.mjs'
import { catalogThumbKey, catalogSourceKey } from '../shared/portal/CatalogThumbnails.js'
import { resolvePreviewObjectKey } from '../shared/deploy/PreviewAssetTransform.js'
import assert from 'node:assert/strict'

// Incremental staging without walking the entire media corpus. Upload only the new output directory.
const [models, out] = process.argv.slice(2)
assert(models && out, 'Provide model root and a new staging directory')
const root = path.resolve(import.meta.dirname, '..')
const resolver = createArchiveAssetResolver()
const sources = new Map()
for (const dir of ['assets/events/banners', 'assets/gasha', 'assets/gasha-pool']) {
  for (const name of await fs.readdir(path.join(root, 'public', dir))) {
    const key = dir + '/' + name
    if (catalogThumbKey(key)) sources.set(key, path.join(root, 'public', key))
  }
}
const { release } = JSON.parse(await fs.readFile(path.join(models, 'bootstrap.inline.json')))
assert.match(release, /^[0-9a-f]{64}$/)
const events = path.join(models, 'pages/_catalog/v', release, 'events')
for (const file of await fs.readdir(events, { recursive: true })) {
  if (!file.endsWith('.json')) continue
  JSON.parse(await fs.readFile(path.join(events, file)), (_, value) => {
    if (typeof value === 'string' && value.startsWith('/assets/domain-images/') && catalogThumbKey(value.slice(1))) {
      sources.set(value.slice(1), resolver.domainImagePath(value.slice('/assets/domain-images/'.length)))
    }
    return value
  })
}
await fs.mkdir(out)
try {
  await runPool([...sources], 4, async ([key, source]) => {
    const thumb = catalogThumbKey(key)
    assert.equal(catalogSourceKey(thumb), key)
    assert.equal(resolvePreviewObjectKey(thumb), thumb)
    const cached = await ensureCatalogThumb(root, thumb, source)
    const target = path.join(out, thumb)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.copyFile(cached, target, fs.constants.COPYFILE_EXCL)
  })
} finally {
  shutdownEncoderPool()
}
console.log('Staged catalog thumbnails:', sources.size)
