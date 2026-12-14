// The reader falls back to a single document when no chapter or directory exists.
// Media routes retain their explicit proof regardless of screen size.
export function readerScopeForViewport(route, browserViewport = globalThis.matchMedia?.('(max-width: 760px)')?.matches) {
  return route.view === 'reader' && browserViewport !== undefined ? 'chapter' : route.readingScope || ''
}
