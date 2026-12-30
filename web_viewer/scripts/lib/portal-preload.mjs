// The Portal, a first visit's landing page, reads its index and then the all-idols scope before it can
// request a single unit logo. Both are release-pinned read-model files, so the page preloads them and
// they download alongside the entry script. The index preload comes from the bootstrap
// (archive-bootstrap-plugin); the scope's URL is only in the candidate's Portal index, so the preview
// package adds that one. Pages that never open on the Portal drop both (generate-entity-head-shells),
// and entity shells add their own pinned read-model fetch preloads instead.
export const portalPreloadLink = url => `<link rel="preload" href="${url}" as="fetch" crossorigin>`
export const PORTAL_PRELOAD = /[ \t]*<link rel="preload" href="\/_catalog\/v\/[a-f0-9]{64}\/portal\/[a-z0-9/_-]+\.json" as="fetch" crossorigin>\r?\n?/g
export const ENTITY_PRELOAD_URL_RE = /^\/_catalog\/v\/([a-f0-9]{64})\/([a-z0-9/_-]+\.json)$/

export function readModelPreloadLink(url, release = '') {
  const match = ENTITY_PRELOAD_URL_RE.exec(String(url || ''))
  if (!match || match[2].startsWith('portal/') || match[2].includes('..') || (release && match[1] !== release)) {
    throw new Error(`Invalid entity read-model preload URL: ${url}`)
  }
  return portalPreloadLink(url)
}

export function withPortalScopePreload(html, boot, portalIndex) {
  const index = boot?.domains?.portal?.url, scope = portalIndex?.data?.scopes?.all
  if (portalIndex?.release !== boot?.release || scope?.kind !== 'portal.scope'
    || !new RegExp(`^/_catalog/v/${boot.release}/portal/[a-z0-9/_-]+\\.json$`).test(scope?.url || ''))
    throw new Error('Candidate Portal index lacks the pinned all-idols scope')
  const anchor = portalPreloadLink(index)
  if ((html.match(PORTAL_PRELOAD) || []).length !== 1 || !html.includes(anchor)) throw new Error('index.html must preload exactly the Portal index')
  return html.replace(anchor, `${anchor}\n${portalPreloadLink(scope.url)}`)
}

// Pages builds the root and entity documents from one template. Only the root
// starts in the portal. Follow static imports, never its optional dynamic views.
export function withPortalAssets(html, manifest) {
  const portals = Object.values(manifest).filter(item => item.isDynamicEntry && item.name === 'ArchivePortalLauncher')
  if (portals.length !== 1) throw new Error('Expected one dynamic Portal launcher')
  const modules = new Set(), styles = new Set()
  function visit(chunk) {
    if (!chunk) throw new Error('Missing Portal import')
    if (chunk.isEntry || modules.has(chunk.file)) return
    modules.add(chunk.file)
    for (const key of chunk.imports || []) visit(manifest[key])
    for (const file of chunk.css || []) styles.add(file)
  }
  visit(portals[0])
  const link = (file, rel) => {
    if (!/^_app\/[\w.-]+\.(js|css)$/.test(file)) throw new Error('Invalid Portal asset')
    return `<link data-portal-asset rel="${rel}" crossorigin href="/${file}">`
  }
  const tags = [...modules].map(file => link(file, 'modulepreload'))
  for (const file of styles) tags.push(link(file, 'stylesheet'))
  return html.replace('</head>', tags.join('\n') + '\n</head>')
}
