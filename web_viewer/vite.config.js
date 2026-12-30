import { isWithdrawnExternalStoryKey } from './shared/deploy/ExternalStoryResourcePolicy.js'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'node:fs'
import path from 'node:path'
import { createArchiveAssetResolver } from './scripts/lib/archive-assets.mjs'
import { catalogSourceKey } from './shared/portal/CatalogThumbnails.js'
import { ensureCatalogThumb } from './scripts/lib/catalog-thumbs.mjs'
import { ensureCardArtThumb } from './scripts/lib/card-thumbs.mjs'
import { cardArtThumbSourceKey } from './shared/portal/CardArtThumbnails.js'
import { archiveBootstrapPlugin } from './scripts/lib/archive-bootstrap-plugin.mjs'
import { loadArchiveSources } from './scripts/lib/archive-sources.mjs'
import { publicCorpusPlugin } from './scripts/lib/public-corpus-plugin.mjs'

const assetResolver = createArchiveAssetResolver()
const STORY_CANDIDATE_ROOT = path.resolve(
  process.env.SIDEM_STORY_CANDIDATE_ROOT || '.analysis/raw-migration',
)
const CARD_CANDIDATE_ROOT = path.resolve(
  process.env.SIDEM_CARD_CANDIDATE_ROOT || '.analysis/raw-migration/card',
)
// public/ folders that src/ imports as modules; see server.watch below.
const WATCHED_PUBLIC_DIRS = ['translations/', 'data/editorial/']
const BACKGROUND_CANDIDATE_ROOT = path.resolve(
  process.env.SIDEM_BACKGROUND_CANDIDATE_ROOT || '.analysis/raw-migration/background',
)
const AUDIO_CANDIDATE_ROOT = path.resolve(
  process.env.SIDEM_AUDIO_CANDIDATE_ROOT || '.analysis/raw-migration/audio',
)
const CHARACTER_IMAGE_CANDIDATE_ROOT = path.resolve(
  process.env.SIDEM_CHARACTER_IMAGE_CANDIDATE_ROOT ||
    '.analysis/raw-migration/character-image-candidate',
)
const CHARACTER_IMAGE_CANDIDATE_KINDS = new Set([
  'birthday_visual',
  'event_story_visual',
  'mobile_bustup',
  'name_plate',
  'sign',
  'story_visual',
])

function externalPublicationPolicyPlugin() {
  const install = server => {
    server.middlewares.use((req, res, next) => {
      let key
      try { key = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).slice(1) } catch { return next() }
      if (!['GET', 'HEAD'].includes(req.method) || !isWithdrawnExternalStoryKey(key)) return next()
      res.writeHead(410, { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(req.method === 'HEAD' ? undefined : 'This resource is not currently published.')
    })
  }
  return { name: 'external-publication-policy', configureServer: install, configurePreviewServer: install }
}

function lipsyncStaticPlugin() {
  return {
    name: 'sidem-lipsync-static',
    configureServer(server) {
      server.middlewares.use('/assets/lipsync/adxlip', (req, res, next) => {
        const rawUrl = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        const filePath = assetResolver.lipsyncPath(rawUrl)
        if (!filePath) {
          res.statusCode = 403
          res.end('Forbidden')
          return
        }
        fs.readFile(filePath, (err, data) => {
          if (err) {
            next()
            return
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(data)
        })
      })
    },
  }
}

/**
 * Vite middleware to serve audio (SE/environmental/BGM/system) from GS_Res/Audio/.
 * The frontend requests /assets/audio/{type}/{cue}.ogg, and this middleware
 * delegates ordered resource lookup to the shared archive asset resolver.
 *
 * SE cues can be in sfx/, telephone/, or system/ — the middleware tries each.
 * Ambient cues with _t suffix try both with and without the suffix.
 */
function audioPlugin() {
  return {
    name: 'sidem-audio',
    configureServer(server) {
      server.middlewares.use('/assets/audio', (req, res, next) => {
        const rawUrl = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        for (const fp of assetResolver.audioCandidates(rawUrl)) {
          if (fs.existsSync(fp)) {
            res.setHeader('Content-Type', 'audio/ogg')
            const stream = fs.createReadStream(fp)
            stream.pipe(res)
            stream.on('error', () => { res.statusCode = 500; res.end() })
            return
          }
        }
        // Not found: let Vite handle (will 404)
        next()
      })
    },
  }
}

function cardArtPlugin() {
  return {
    name: 'sidem-card-art',
    configureServer(server) {
      server.middlewares.use('/assets/card-art', (req, res, next) => {
        const rawUrl = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        // Portal-only thumbnails: derived from the same external PNGs, encoded
        // once into this checkout's ignored cache and served as WebP.
        if (rawUrl.startsWith('thumb/')) {
          const thumbKey = `assets/card-art/${rawUrl}`
          const sourceKey = cardArtThumbSourceKey(thumbKey)
          const sourcePath = sourceKey ? assetResolver.cardArtPath(sourceKey.slice('assets/card-art/'.length)) : null
          if (!sourcePath || !fs.existsSync(sourcePath)) {
            next()
            return
          }
          ensureCardArtThumb({ root: import.meta.dirname, source: sourcePath, thumbKey })
            .then(file => {
              res.setHeader('Content-Type', 'image/webp')
              res.setHeader('Cache-Control', 'public, max-age=86400')
              const stream = fs.createReadStream(file)
              stream.on('error', () => { res.statusCode = 500; res.end() })
              stream.pipe(res)
            })
            .catch(() => next())
          return
        }
        const filePath = assetResolver.cardArtPath(rawUrl)
        if (!filePath || !fs.existsSync(filePath)) {
          next()
          return
        }
        res.setHeader('Content-Type', 'image/png')
        res.setHeader('Cache-Control', 'public, max-age=86400')
        fs.createReadStream(filePath).pipe(res)
      })
    },
  }
}

function domainImagePlugin() {
  return {
    name:'sidem-domain-images',
    configureServer(server) {
      // These dev-only media come from local roots, usually set by the ignored config/archive_sources.local.json.
      // A fresh worktree lacks that file, and the pages then quietly lose honors, card art and audio.
      const missing=Object.entries(assetResolver.roots).filter(([,dir])=>dir && !fs.existsSync(dir)).map(([name])=>name)
      if (missing.length) server.config.logger.warn(`  local media roots not found: ${missing.join(', ')}; copy config/archive_sources.local.json or set the SIDEM_*_ROOT variables`)
      server.middlewares.use('/assets/domain-images',(req,res,next)=>{
        let clean
        try { clean=decodeURIComponent((req.url || '').split('?')[0]) } catch { next(); return }
        const file=assetResolver.domainImagePath(clean)
        if (!file || !fs.existsSync(file)) { next(); return }
        res.setHeader('Content-Type','image/png')
        res.setHeader('Cache-Control','public, max-age=86400')
        const stream=fs.createReadStream(file)
        stream.on('error',()=>{res.statusCode=500;res.end()})
        stream.pipe(res)
      })
    },
  }
}

function rawStoryCandidatePlugin() {
  return {
    name: 'sidem-raw-story-candidate',
    configureServer(server) {
      server.middlewares.use('/data/compiled/candidate', (req, res, next) => {
        const fileName = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        if (!/^[a-z0-9_]+\.json$/i.test(fileName)) {
          next()
          return
        }
        const scenarioId = fileName.replace(/\.json$/i, '')
        const filePath = path.resolve(
          STORY_CANDIDATE_ROOT,
          scenarioId,
          'compiled',
          'authoritative',
          fileName,
        )
        if (
          !filePath.startsWith(STORY_CANDIDATE_ROOT + path.sep) ||
          !fs.existsSync(filePath)
        ) {
          next()
          return
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(filePath).pipe(res)
      })
    },
  }
}

function rawCardCandidatePlugin() {
  return {
    name: 'sidem-raw-card-candidate',
    configureServer(server) {
      server.middlewares.use('/assets/card-candidate', (req, res, next) => {
        const rawUrl = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        const [resourceId, fileName, ...rest] = rawUrl.split('/')
        if (
          rest.length ||
          !/^[a-z0-9_]+$/i.test(resourceId || '') ||
          !/^image_card_[a-z0-9_]+\.png$/i.test(fileName || '')
        ) {
          next()
          return
        }
        const filePath = path.resolve(CARD_CANDIDATE_ROOT, resourceId, 'resolved', fileName)
        if (
          !filePath.startsWith(CARD_CANDIDATE_ROOT + path.sep) ||
          !fs.existsSync(filePath)
        ) {
          next()
          return
        }
        res.setHeader('Content-Type', 'image/png')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(filePath).pipe(res)
      })

      server.middlewares.use('/data/card-candidate', (req, res, next) => {
        const fileName = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        if (!/^[a-z0-9_]+\.json$/i.test(fileName)) {
          next()
          return
        }
        const resourceId = fileName.replace(/\.json$/i, '')
        const filePath = path.resolve(CARD_CANDIDATE_ROOT, resourceId, 'candidate.json')
        if (
          !filePath.startsWith(CARD_CANDIDATE_ROOT + path.sep) ||
          !fs.existsSync(filePath)
        ) {
          next()
          return
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(filePath).pipe(res)
      })
    },
  }
}

function rawBackgroundCandidatePlugin() {
  return {
    name: 'sidem-raw-background-candidate',
    configureServer(server) {
      server.middlewares.use('/assets/bg-candidate', (req, res, next) => {
        const fileName = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        if (!/^[a-z0-9_]+\.png$/i.test(fileName)) {
          next()
          return
        }
        const backgroundId = fileName.replace(/\.png$/i, '')
        const filePath = path.resolve(
          BACKGROUND_CANDIDATE_ROOT,
          backgroundId,
          'resolved',
          fileName,
        )
        if (
          !filePath.startsWith(BACKGROUND_CANDIDATE_ROOT + path.sep) ||
          !fs.existsSync(filePath)
        ) {
          next()
          return
        }
        res.setHeader('Content-Type', 'image/png')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(filePath).pipe(res)
      })

      server.middlewares.use('/data/background-candidate', (req, res, next) => {
        const fileName = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        if (!/^[a-z0-9_]+\.json$/i.test(fileName)) {
          next()
          return
        }
        const backgroundId = fileName.replace(/\.json$/i, '')
        const filePath = path.resolve(
          BACKGROUND_CANDIDATE_ROOT,
          backgroundId,
          'candidate.json',
        )
        if (
          !filePath.startsWith(BACKGROUND_CANDIDATE_ROOT + path.sep) ||
          !fs.existsSync(filePath)
        ) {
          next()
          return
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(filePath).pipe(res)
      })
    },
  }
}

function rawCharacterImageCandidatePlugin() {
  return {
    name: 'sidem-raw-character-image-candidate',
    configureServer(server) {
      server.middlewares.use('/assets/character-candidate', (req, res, next) => {
        const rawUrl = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        const [kind, fileName, ...rest] = rawUrl.split('/')
        if (
          rest.length ||
          !CHARACTER_IMAGE_CANDIDATE_KINDS.has(kind) ||
          !/^\d{3}[a-z0-9]{3}\.png$/i.test(fileName || '')
        ) {
          next()
          return
        }
        const idolCode = fileName.replace(/\.png$/i, '')
        const filePath = path.resolve(
          CHARACTER_IMAGE_CANDIDATE_ROOT,
          kind,
          idolCode,
          'resolved',
          fileName,
        )
        if (
          !filePath.startsWith(CHARACTER_IMAGE_CANDIDATE_ROOT + path.sep) ||
          !fs.existsSync(filePath)
        ) {
          next()
          return
        }
        res.setHeader('Content-Type', 'image/png')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(filePath).pipe(res)
      })

      server.middlewares.use('/data/character-candidate', (req, res, next) => {
        const rawUrl = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        const [kind, fileName, ...rest] = rawUrl.split('/')
        if (
          rest.length ||
          !CHARACTER_IMAGE_CANDIDATE_KINDS.has(kind) ||
          !/^\d{3}[a-z0-9]{3}\.json$/i.test(fileName || '')
        ) {
          next()
          return
        }
        const idolCode = fileName.replace(/\.json$/i, '')
        const filePath = path.resolve(
          CHARACTER_IMAGE_CANDIDATE_ROOT,
          kind,
          idolCode,
          'candidate.json',
        )
        if (
          !filePath.startsWith(CHARACTER_IMAGE_CANDIDATE_ROOT + path.sep) ||
          !fs.existsSync(filePath)
        ) {
          next()
          return
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(filePath).pipe(res)
      })
    },
  }
}

function rawAudioCandidatePlugin() {
  return {
    name: 'sidem-raw-audio-candidate',
    configureServer(server) {
      server.middlewares.use('/assets/audio-candidate', (req, res, next) => {
        const rawUrl = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        const parts = rawUrl.split('/')
        const [kind, cueOrFile, segmentDir, segmentFile, ...rest] = parts
        const isComposite =
          parts.length === 2 && /^[a-z0-9_]+\.m4a$/i.test(cueOrFile || '')
        const isSegment =
          parts.length === 4 &&
          /^[a-z0-9_]+$/i.test(cueOrFile || '') &&
          segmentDir === 'segments' &&
          /^\d{2}_selection_\d+\.m4a$/i.test(segmentFile || '')
        if (
          rest.length ||
          !['song', 'bgm', 'ambient', 'se'].includes(kind) ||
          (!isComposite && !isSegment)
        ) {
          next()
          return
        }
        const cue = isComposite ? cueOrFile.replace(/\.m4a$/i, '') : cueOrFile
        const filePath = isComposite
          ? path.resolve(AUDIO_CANDIDATE_ROOT, kind, cue, cueOrFile)
          : path.resolve(AUDIO_CANDIDATE_ROOT, kind, cue, segmentDir, segmentFile)
        if (
          !filePath.startsWith(AUDIO_CANDIDATE_ROOT + path.sep) ||
          !fs.existsSync(filePath)
        ) {
          next()
          return
        }
        res.setHeader('Content-Type', 'audio/mp4')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(filePath).pipe(res)
      })

      server.middlewares.use('/data/audio-candidate', (req, res, next) => {
        const rawUrl = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        const [kind, fileName, ...rest] = rawUrl.split('/')
        if (
          rest.length ||
          !['song', 'bgm', 'ambient', 'se'].includes(kind) ||
          !/^[a-z0-9_]+\.json$/i.test(fileName || '')
        ) {
          next()
          return
        }
        const cue = fileName.replace(/\.json$/i, '')
        const filePath = path.resolve(AUDIO_CANDIDATE_ROOT, kind, cue, 'candidate.json')
        if (
          !filePath.startsWith(AUDIO_CANDIDATE_ROOT + path.sep) ||
          !fs.existsSync(filePath)
        ) {
          next()
          return
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        fs.createReadStream(filePath).pipe(res)
      })
    },
  }
}

export default defineConfig({
  plugins: [
    vue(),
    archiveBootstrapPlugin(),
    externalPublicationPolicyPlugin(),
    lipsyncStaticPlugin(),
    audioPlugin(),
    {
      name: 'sidem-catalog-thumbnails',
      configureServer(server) {
        server.middlewares.use('/assets/catalog-thumbs', async (req, res, next) => {
          const key = 'assets/catalog-thumbs' + req.url.split('?')[0]
          const source = catalogSourceKey(key)
          if (!source) return next()
          const file = source.startsWith('assets/domain-images/')
            ? assetResolver.domainImagePath(source.slice('assets/domain-images/'.length))
            : path.join(loadArchiveSources().publishRoot, source)
          try {
            const target = await ensureCatalogThumb(import.meta.dirname, key, file)
            res.setHeader('Content-Type', 'image/webp')
            fs.createReadStream(target).on('error', next).pipe(res)
          } catch (error) { next(error) }
        })
      },
    },
    cardArtPlugin(),
    domainImagePlugin(),
    rawStoryCandidatePlugin(),
    rawCardCandidatePlugin(),
    rawBackgroundCandidatePlugin(),
    rawCharacterImageCandidatePlugin(),
    rawAudioCandidatePlugin(),
    // Last: the plugins above answer their own /assets and /data mounts first.
    publicCorpusPlugin({ corpusPublic: loadArchiveSources().publishRoot }),
  ],
  optimizeDeps: {
    noDiscovery: true,
    include: ['@pixi/utils'],
  },
  server: {
    port: 5173,
    // Keep the file watcher off the archive corpus and build output. Windows
    // creates one native fs.watch handle per entry; ~74K public files plus the
    // 285K-file .deploy tree made dev requests take 10-40s. Files fetched from
    // public/ are read from disk on every request, but the translation and
    // editorial JSON that src/ imports as modules is transformed and cached,
    // so those two small folders stay watched.
    watch: {
      ignored: file => {
        const path = file.replace(/\\/g, '/')
        if (/\/(\.deploy|\.analysis|dist)(\/|$)/.test(path)) return true
        const inPublic = path.split('/public/')[1]
        if (inPublic === undefined) return false
        // Watched folders and their parents (so the watcher can reach them) stay in.
        return !WATCHED_PUBLIC_DIRS.some(dir => `${inPublic}/`.startsWith(dir) || dir.startsWith(`${inPublic}/`))
      },
    },
  },
})
