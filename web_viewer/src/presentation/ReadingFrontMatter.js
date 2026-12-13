// Presentation-only grouping; the ReadingDocument rows, text refs and anchors stay intact.
const textIdentity = text => String(text || '').normalize('NFKC').replace(/\s+/g, '').trim()
const FRONT_MATTER_KINDS = new Set(['title', 'synopsis'])

// The work scripts carry a template synopsis and workflow labels before the actual dialogue.
export function isWorkPlaceholder(file, text) {
  return /^1_5_/u.test(file) && ['【あらすじ】', 'ああああ'].includes(text)
}

export function projectReadingFrontMatter(rows, heading, file = '') {
  const workTemplate = rows?.[0]?.kind === 'title' && ['お仕事開始', 'お仕事中'].includes(rows[0].source_text)
    && rows[1]?.kind === 'synopsis' && isWorkPlaceholder(file, rows[1].source_text)
  const frontMatterIds = new Set()
  const mergedTitleIds = new Set()
  for (const row of rows || []) {
    if (!FRONT_MATTER_KINDS.has(row.kind)) break
    frontMatterIds.add(row.anchor.row_id)
    const placeholder = workTemplate && (row === rows[0] || row === rows[1] || (row.kind === 'title' && row.source_text === 'お仕事'))
    if (placeholder || (row.kind === 'title' && textIdentity(row.source_text) === textIdentity(heading))) {
      mergedTitleIds.add(row.anchor.row_id)
    }
  }
  return { frontMatterIds, mergedTitleIds }
}
