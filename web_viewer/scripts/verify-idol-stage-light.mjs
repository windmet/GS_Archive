import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { contrastRatio, idolStageLight, idolStageLightProperties, idolThemeProperties, IDOL_THEME_TOKENS, STAGE_LIGHT_TOKENS } from '../src/presentation/idolStageLight.js'
import { normalizeArchiveUserPreferences } from '../src/data/archiveUserPreferences.js'

// The 担当 stage light: every official idol colour must yield readable roles, and the
// app must apply them where the role tokens resolve (the root element).
const root = new URL('..', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')
const INK = '#13213a', PAPER = '#f5f6f8'

assert.equal(idolStageLight(''), null)
assert.equal(idolStageLight('red'), null, 'only six-digit hex reaches a style token')
assert.deepEqual(idolStageLightProperties(''), {})
assert.equal(idolStageLight('#00081a').silver, true, 'near-black has no hue: silver light')
assert.equal(idolStageLight('#ffe200').silver, false)

const dictionary = JSON.parse(read('public/data/masterdata/idol_unit_dictionary.json'))
const colours = [...new Set(dictionary.idols.map(idol => idol.color).filter(Boolean))]
assert.ok(colours.length >= 40, `expected the full idol roster, got ${colours.length} colours`)
for (const colour of colours) {
  const { light, ink, wash } = idolStageLight(colour)
  assert.ok(contrastRatio(ink, wash) >= 4.5, `${colour}: selected text on its wash ${contrastRatio(ink, wash).toFixed(2)}`)
  assert.ok(contrastRatio(ink, PAPER) >= 4.5, `${colour}: link text on paper ${contrastRatio(ink, PAPER).toFixed(2)}`)
  assert.ok(contrastRatio(light, INK) >= 4.5, `${colour}: play glyph on the light ${contrastRatio(light, INK).toFixed(2)}`)
  assert.deepEqual(Object.keys(idolStageLightProperties(colour)), STAGE_LIGHT_TOKENS)
  const theme = idolThemeProperties(colour)
  assert.deepEqual(Object.keys(theme), IDOL_THEME_TOKENS)
  assert.equal(theme['--gs-idol'].toLowerCase(), colour.toLowerCase(), 'the identity colour is the idol colour itself, never re-derived')
  assert.equal(theme['--gs-idol-ink'], idolStageLight(colour).ink)
}
assert.deepEqual(idolThemeProperties(''), {})

// Defaults to following the chosen 担当 colour (stays mint until a 担当 is chosen); users may opt back to mint.
assert.equal(normalizeArchiveUserPreferences({ version: 3 }).stageLight, 'idol')
assert.equal(normalizeArchiveUserPreferences({ version: 3, stageLight: 'mint' }).stageLight, 'mint')
assert.equal(normalizeArchiveUserPreferences({ version: 3, stageLight: '#fff' }).stageLight, 'idol')

// Role tokens are declared on :root from the mint tokens, so the override must be on the root element.
const tokens = read('src/styles/GS_UI_TOKENS.css')
for (const role of ['--gs-selected-bg: var(--gs-paper-2)', '--gs-selected-ink: var(--gs-ink)', '--gs-selected-line: var(--gs-rule)', '--gs-play-bg: var(--gs-mint)']) assert.ok(tokens.includes(role), role)
const app = read('src/App.vue')
assert.match(app, /stageLight === 'idol' \? preferredArchiveIdol\.value : null/)
assert.match(app, /document\.documentElement[\s\S]{0,200}for \(const token of STAGE_LIGHT_TOKENS\)[\s\S]{0,200}removeProperty\(token\)/)
// The 担当 in the sidebar is its own switch (colour on/off, change 担当) and shows as the avatar
// ring only; the sidebar carries no coloured strip (too bright on navy).
assert.match(app, /<template #sidebar-identity>[\s\S]{0,200}<ArchiveStageIdolSwitch[\s\S]{0,400}:stage-light="Boolean\(stageLightIdol\)"[\s\S]{0,300}@save-preferred="savePreferredIdol"[\s\S]{0,100}@save-startup="storeUserPreferences"/)
const shell = read('src/components/archive/ArchiveShell.vue')
assert.match(shell, /<slot name="sidebar-identity" \/>/)
assert.doesNotMatch(shell, /\.archive-sidebar[^{]*\{[^}]*(box-shadow|border-top|background)[^}]*var\(--gs-mint/)
const stageSwitch = read('src/components/archive/ArchiveStageIdolSwitch.vue')
const idolAvatar = read('src/components/archive/ArchiveIdolAvatar.vue')
// The identity ring is always the idol's own colour (layer 1), delegated to ArchiveIdolAvatar;
// only the stage-light switch inside the popover follows the preference (layer 3).
assert.match(stageSwitch, /<ArchiveIdolAvatar[^>]*:accent-color="idol\.color \|\| ''"[^>]*ring="identity"/)
assert.match(idolAvatar, /normalizeIdolAccentColor\(props\.accentColor\)/)
assert.match(idolAvatar, /\.idol-avatar-shell[^}]*border:\s*var\(--idol-avatar-ring\)\s+solid\s+var\(--idol-avatar-color\)/)
assert.match(stageSwitch, /<GsSwitch :model-value="stageLight"[^>]*@update:model-value="emit\('save-startup', \{ stageLight: \$event \? 'idol' : 'mint' \}\)"/)
assert.match(stageSwitch, /<ArchiveIdolPickerPanel[\s\S]{0,200}@update:model-value="emit\('save-preferred', \$event\)/)
// P1.6: the settings row is a GsSwitch too, off without an idol to follow.
assert.match(read('src/components/archive/ArchiveProducerSettings.vue'), /<GsSwitch aria-label="跟随担当配色" :model-value="preferences\.stageLight === 'idol'" :disabled="!favorite" @update:model-value="emit\('save-startup',\{stageLight:\$event \? 'idol' : 'mint'\}\)"/)

// Errors never rely on the critical colour alone.
for (const [file, cls] of [['src/components/ChibiStageViewer.vue', 'audio-error'], ['src/components/SpineViewer.vue', 'audio-error'],
  ['src/components/archive/ArchiveSongAuditionConsole.vue', 'audition-error'],
  ['src/components/archive/ArchiveSongLyrics.vue', 'song-lyrics-error'], ['src/components/archive/ArchiveSongSinglePlayer.vue', 'single-song-error']]) {
  assert.match(read(file), new RegExp(`<ArchiveErrorNote [^>]*class="${cls}"`), `${file}: ${cls} uses ArchiveErrorNote`)
}
assert.match(read('src/components/archive/ArchiveErrorNote.vue'), /<CircleAlert[^>]*aria-hidden="true"/)

console.log(`Idol stage light: ${colours.length} idol colours readable; root override, sidebar, settings and error icons wired`)
