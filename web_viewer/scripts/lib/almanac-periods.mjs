import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

// The released Portal read model contains opening dates. Ship only the matching closing
// timestamps to the browser, keyed by opening as ticket pools can have multiple runs.
export function almanacPeriods() {
  const data = file => JSON.parse(fs.readFileSync(new URL('../../public/data/' + file, import.meta.url)))
  const periods = {}
  function add(kind, id, start, end) {
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      periods[`${kind}:${id}@${start}`] = end
    }
  }
  for (const row of data('masterdata/event_index.json').events) {
    add('event', row.story_chapter_id || `event:${row.event_code}`, row.start_at, row.end_at)
  }
  for (const row of data('masterdata/gasha_index.json').gashas) {
    add('gasha', row.id, row.start_at, row.end_at)
  }
  for (const row of data('editorial/gasha-ticket-evidence.json').rows) {
    if (!row.matched_ids.length) {
      for (const run of row.wiki_pools || []) add('gasha', row.id, run.start_at, run.end_at)
    }
  }
  return periods
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  fs.writeFileSync(new URL('../../src/presentation/almanacPeriods.json', import.meta.url), JSON.stringify(almanacPeriods(), null, 2) + '\n')
}
