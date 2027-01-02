import assert from 'node:assert/strict'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { readFileSync } from 'node:fs'
import { projectReadingFrontMatter } from '../src/presentation/ReadingFrontMatter.js'
import { readingSynopsisRow } from '../src/presentation/StorySynopsis.js'
import { resolveStoryText } from '../src/localization/story/StoryTextResolver.js'
import { validateStoryTranslationOverlay } from '../src/localization/story/TranslationRepository.js'
import { projectReadingChoiceRows } from '../src/presentation/ReadingChoiceMetadata.js'
import { renderProducerAddressing } from '../src/localization/story/ProducerAddressing.js'

// Work template headings remain addressable, but never render as story content.
for (const placeholder of ['【あらすじ】', 'ああああ']) {
  const rows = [['title', 'お仕事中'], ['synopsis', placeholder], ['title', 'お仕事'], ['dialogue', '本文']]
    .map(([kind, source_text], row_id) => ({ kind, source_text, anchor: { row_id } }))
  assert.deepEqual([...projectReadingFrontMatter(rows, '作品', '1_5_001tom_1_5_001_01.json').mergedTitleIds], [0, 1, 2])
  assert.equal(projectReadingFrontMatter(rows, '作品', 'other.json').mergedTitleIds.size, 0)
  rows[1].source_text = '本当のあらすじ'
  assert.equal(projectReadingFrontMatter(rows, '作品', '1_5_001tom_1_5_001_01.json').mergedTitleIds.size, 0)
}

// Exercise the actual Vue template's uncommon states without publishing fake stories.
const server = await createServer({ configFile: false, plugins: [vue()], optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { default: Reader } = await server.ssrLoadModule('/src/components/archive/ArchiveStoryReader.vue')
  const { default: Synopsis } = await server.ssrLoadModule('/src/components/archive/StorySynopsisCard.vue')
  const { default: CollectionSynopsis } = await server.ssrLoadModule('/src/components/archive/CollectionStorySynopsis.vue')
  const { default: ChapterSegment } = await server.ssrLoadModule('/src/components/archive/ChapterReadingSegment.vue')
  const { default: ChapterReader } = await server.ssrLoadModule('/src/components/archive/ChapterStoryReader.vue')
  const { default: StoryNavigation } = await server.ssrLoadModule('/src/components/archive/ReaderStoryNavigation.vue')
  const { default: ControlBar } = await server.ssrLoadModule('/src/components/archive/ReaderControlBar.vue')
  const { default: InlineText } = await server.ssrLoadModule('/src/components/archive/ReadingInlineText.vue')
  const inlineHtml = await renderToString(createSSRApp(InlineText, { text: '加油\n吧<emoji>image_talk_emoji_16</emoji>', locale: 'zh-CN' }))
  assert(inlineHtml.includes('加油吧') && inlineHtml.includes('/assets/emojis/image_talk_emoji_16.png'))
  assert(!inlineHtml.includes('&lt;emoji&gt;'), 'Reader preserves the source marker but renders its actual local emoji')
  const escapedHtml = await renderToString(createSSRApp(InlineText, { text: '<script>alert(1)</script>', locale: 'zh-CN' }))
  assert(escapedHtml.includes('&lt;script&gt;') && !escapedHtml.includes('<script>'), 'Other text is escaped, not executed')
  const producerOnlyHtml = await renderToString(createSSRApp(ControlBar,{producerOnly:true,mode:'bilingual'}))
  assert.ok(producerOnlyHtml.includes('P 名字') && !producerOnlyHtml.includes('正文语言') && !producerOnlyHtml.includes('阅读主题') && !producerOnlyHtml.includes('篇内查找'),'desktop Producer panel does not duplicate inline reading controls')
  const renderSegment = async (documentId, props = {}) => {
    const document = JSON.parse(readFileSync(new URL('../public/data/reading/' + documentId + '.json',import.meta.url)))
    return renderToString(createSSRApp(ChapterSegment, {
      segment:{documentId,document,status:'ready'},mode:'original',...props,
    }))
  }
  const call = await renderSegment('001tom_307_2_3_001_07_09_a',{headingContext:{call:true}})
  assert.doesNotMatch(call,/reader-medium-block/)
  assert.match(call,/接下来的剧情相同/)
  assert.match(await renderSegment('022nat_305_2_3_022_05_09_a',{headingContext:{call:true}}),/本段在此结束/)
  assert.match(await renderSegment('036rui_402_2_4_036_02_09_a',{headingContext:{call:true}}),/reader-single-reply/)
  const birthdayCall = await renderSegment('1_x_021jun_1_8_021_01',{birthdayYear:'第1年'})
  assert.match(birthdayCall,/第1年 · 电话通信/)
  assert.doesNotMatch(birthdayCall,/reader-medium-block/)
  const sms = await renderSegment('1_3_10003_01_e')
  assert.equal(sms.match(/is-talk reader-medium-block/g)?.length,1)
  assert.match(sms,/is-talk reader-medium-block[\s\S]+reader-branch/)
  const quiz = await renderSegment('1_4_001_04_g',{anchor:'1_4_001_04_g:step-17:option-1'})
  assert.match(quiz,/retry-cta/)
  assert.match(quiz,/branch-continuation[^>]*display:none/)
  const branchDoc = JSON.parse(readFileSync(new URL('../public/data/reading/1_4_001_03_d.json',import.meta.url)))
  const fork = branchDoc.controls.find(control => control.fork).fork
  const compact = value => value.replace(/\s+/g, '')
  for (const option of fork.branches) {
    const anchor = `${branchDoc.document_id}:step-${fork.choice_step_id}:option-${option.option_index}`
    const html = compact(await renderToString(createSSRApp(Reader, {state:{status:'ready',entries:[],document:branchDoc},documentId:branchDoc.document_id,mode:'original',anchor})))
    assert.equal((html.match(/role="tab"/g)||[]).length, 3)
    assert.equal((html.match(/role="tabpanel"/g)||[]).length, 1)
    assert.ok(html.includes('image_chara_icon_012yus.png'), 'actual Call reader renders the named source speaker icon')
    for (const branch of fork.branches) for (const row of branchDoc.rows.filter(row => branch.step_indices.includes(row.anchor.step_index))) {
      // Producer slots render without dots when no name is set (●●●●●●●●●●監督 reads 監督).
      assert.equal(html.includes(compact(renderProducerAddressing(row.source_text, '', { locale: 'ja' }))), branch.option_index === option.option_index, 'actual Vue renders only the selected reply path')
    }
    const shared = branchDoc.rows.find(row => row.anchor.step_index === fork.join_index)
    assert.equal(html.split(compact(shared.source_text)).length - 1, 1, 'shared continuation appears once outside the tab panel')
  }
  const navProps = {documentId:'first',segments:[{documentId:'first',label:'エピソード1',status:'ready'},{documentId:'second',label:'エピソード2',status:'ready'}],
    chapterNavigation:{chapterId:'one',chapters:[{id:'one',label:'第1話',title:'One',documentId:'first',storyFile:'one.json'},{id:'two',label:'第2話',title:'Two',documentId:'second',storyFile:'two.json'},{id:'missing',label:'第3話',title:'Missing',documentId:'',storyFile:'three.json'}]}}
  const { default: ChapterEnd } = await server.ssrLoadModule('/src/components/archive/ReaderChapterEnd.vue')
  const endHtml = (chapterId,domain) => renderToString(createSSRApp(ChapterEnd, {
    chapterNavigation:chapterId ? {...navProps.chapterNavigation,chapterId} : null,
    readerContext:{domain,returnLabel:'返回活动档案'},
  }))
  assert.match(await endHtml('one','main'), /下一话 · 第2话 Two/)
  assert.match(await endHtml('one','seasonal_campaign'), /下一篇 · 第2话 Two/)
  const gap = await endHtml('two','main')
  assert.ok(gap.includes('下一话暂无正文') && !gap.includes('end-primary'))
  const standalone = await endHtml(null,'work')
  assert.ok(standalone.includes('本篇 完') && standalone.includes('返回活动档案') && !standalone.includes('end-event'))
  const navHtml = await renderToString(createSSRApp(StoryNavigation,navProps))
  // Source label 第2話 is shown with the Chinese chapter word in the Chinese UI.
  assert.ok(navHtml.includes('切换话目') && navHtml.includes('第2话 · Two'))
  assert.ok(navHtml.includes('data-chapter-id="missing"') && /data-chapter-id="missing"[^>]*disabled/.test(navHtml), 'unavailable chapter cannot be selected')
  assert.ok(navHtml.includes('EP 01') && navHtml.includes('EP 02') && navHtml.includes('aria-current="location"'))
  const coldReaderHtml = await renderToString(createSSRApp(Reader,{state:{status:'loading',entries:[{document_id:'first',logical_id:'one',episode_label:'EPISODE 01'}],document:null},documentId:'first',mode:'original',chapterNavigation:navProps.chapterNavigation}))
  assert.ok(coldReaderHtml.replace(/<[^>]+>/g, '').includes('第1话 · One'), 'cold reader retains the formally declared chapter title, its label in the interface language')
  assert.ok(!coldReaderHtml.includes('gs-loading-indicator'), 'cold reader uses its own inline loading state')
  const { setReaderTheme } = await server.ssrLoadModule('/src/presentation/ReaderTheme.js')
  const synopsisDoc=JSON.parse(readFileSync(new URL('../public/data/reading/1_4_001_01_a.json',import.meta.url)))
  const synopsis=readingSynopsisRow(synopsisDoc)
  for (const theme of ['light','warm','dark','mint']) {
    setReaderTheme(theme)
    const single = await renderToString(createSSRApp(Reader, {state:{status:'ready',entries:[],document:synopsisDoc},documentId:synopsisDoc.document_id,mode:'original',anchor:''}))
    const whole = await renderToString(createSSRApp(ChapterReader, {chapter:{title:'Theme test',label:'第1話',segments:[]},documentId:'',mode:'original',anchor:''}))
    for (const html of [single,whole]) {
      assert.ok(!html.includes('选择其他分段'),'old segment dropdown is removed from both scopes')
      assert.ok(html.includes(`data-theme="${theme}"`), 'both reading scopes inherit the shared preference')
      assert.ok(html.includes('aria-label="阅读主题"'))
      for (const label of ['极简白','护眼暖阳','深夜暗色','冰青冷调（事务所）']) assert.ok(html.includes(`aria-label="${label}"`))
    }
  }
  setReaderTheme('light')
  const sourceBefore = JSON.stringify(synopsisDoc)
  const marker = synopsisDoc.rows.find(row => row.kind === 'choice_metadata' && row.source_text === 'appeal')
  assert.ok(marker)
  const projected = projectReadingChoiceRows(synopsisDoc)
  assert.ok(!projected.some(item => item.row === marker))
  assert.ok(projected.some(item => item.row.source_text === 'パーッション！！' && item.anchorAliases.includes(marker.anchor.row_id)))
  assert.equal(JSON.stringify(synopsisDoc), sourceBefore, 'source unit, hash and control evidence remain canonical')
  const proseDoc = structuredClone(synopsisDoc)
  const prose = proseDoc.rows.find(row => row.kind === 'choice_metadata')
  prose.kind = 'choice_detail'; prose.source_text = '長い返信本文です。'
  assert.ok(projectReadingChoiceRows(proseDoc).some(item => item.row.source_text === '長い返信本文です。'), 'real long reply stays readable')
  const dialogue = { ...marker, kind: 'dialogue', anchor: { ...marker.anchor, row_id: 'dialogue-appeal' } }
  const option = { ...marker, kind: 'choice', anchor: { ...marker.anchor, row_id: 'option-appeal' } }
  assert.equal(projectReadingChoiceRows({rows:[dialogue,option]}).length, 2, 'same word in dialogue or actual option is not filtered')
  assert.equal(projectReadingChoiceRows({rows:[marker]}).length, 1, 'unpaired evidence is never silently discarded')
  const proseHtml = await renderToString(createSSRApp(Reader, {
    state:{status:'ready',entries:[],document:proseDoc}, documentId:proseDoc.document_id, mode:'original', anchor:'',
  }))
  assert.ok(proseHtml.includes('选项附文') && proseHtml.includes('長い返信本文です。'), 'actual Vue still renders genuine long replies')
  for (const mode of ['original', 'translation', 'bilingual']) {
    const props = { state: { status:'ready', entries:[], document:synopsisDoc }, documentId:synopsisDoc.document_id, mode, anchor:marker.anchor.row_id }
    const readerHtml = await renderToString(createSSRApp(Reader, props))
    const segmentHtml = await renderToString(createSSRApp(ChapterSegment, { segment:{status:'ready',document:synopsisDoc,documentId:synopsisDoc.document_id,label:'EPISODE 01',entry:{sha256:'test'}}, mode, anchor:marker.anchor.row_id, query:'appeal' }))
    if (mode !== 'original') {
      // The translation is still on its way (SSR never resolves it): no Japanese that the
      // translation would replace a moment later, only the loading state.
      assert.ok(readerHtml.includes('正在载入译文…') && segmentHtml.includes('正在载入本段译文…'), `${mode}: loading state while the translation arrives`)
      for (const html of [readerHtml, segmentHtml]) assert.ok(!html.includes('パーッション！！'), `${mode}: no source text flashes before the translation`)
      continue
    }
    for (const html of [readerHtml, segmentHtml]) {
      for (const code of ['101ken','102sha']) assert.ok(html.includes(`image_chara_icon_${code}.png`), 'both reading scopes render the actual NPC speaker icon')
      assert.ok(!html.includes('appeal') && !html.includes('选项附文'), `${mode}: no metadata prose in either reading scope`)
      assert.ok(html.includes('パーッション！！'))
      assert.ok(html.includes(`id="reading-${marker.anchor.row_id}"`), 'old metadata anchor resolves at its actual choice')
    }
  }
  assert.equal(synopsis.text_ref.unit_id,'story-text:v1:1_4_001_01:1_4_001_01_a:cmd-000000:synopsis:000')
  assert.equal(readingSynopsisRow({rows:[synopsisDoc.rows.find(row=>row.kind==='dialogue'),synopsis]}),null,'never treat later content as leading synopsis')
  assert.equal(readingSynopsisRow({rows:[{...synopsis,text_ref:null}]}),null,'plain text cannot unlock translation controls')
  const overlay=JSON.parse(readFileSync(new URL('../public/translations/zh-CN/scenarios/1_4_001_01.json',import.meta.url)))
  assert.equal(validateStoryTranslationOverlay(overlay,{scenarioId:synopsisDoc.text_catalog_id,locale:'zh-CN'}).valid,true)
  const exactEntry=overlay.entries[synopsis.text_ref.unit_id]
  assert.equal(exactEntry.status,'reviewed')
  for(const mode of ['original','translation','bilingual']) {
    const view=resolveStoryText({source:synopsis.source_text,textRef:synopsis.text_ref,overlayEntry:exactEntry,preferences:{story_content_mode:mode}})
    const synopsisHtml=await renderToString(createSSRApp(Synopsis,{view,mode,switchable:true}))
    assert.ok(synopsisHtml.includes('aria-label="简介语言"'))
    assert.ok(synopsisHtml.includes(mode==='original' ? 'ついに始動した315プロダクション！' : '315 Production终于启动！'))
    assert.equal(Boolean(view.secondary),mode==='bilingual')
  }
  const stale=resolveStoryText({source:synopsis.source_text,textRef:synopsis.text_ref,overlayEntry:{...exactEntry,source_hash:'sha256:'+'0'.repeat(64)},preferences:{story_content_mode:'translation'}})
  assert.equal(stale.primary.text,synopsis.source_text,'stale synopsis overlay retains source')
  // A bound synopsis whose document is still loading keeps the catalogue text's space but hides it.
  const pendingHtml=await renderToString(createSSRApp(CollectionSynopsis,{entry:{document_id:synopsisDoc.document_id,sha256:'test'},loadDocument:()=>new Promise(()=>{}),fallback:{text:synopsis.source_text},title:'Pending'}))
  assert.ok(pendingHtml.includes('is-pending') && pendingHtml.includes('正在载入简介…'),'pending synopsis hides the source text while loading')
  const fallbackHtml=await renderToString(createSSRApp(CollectionSynopsis,{fallback:{text:synopsis.source_text},title:'Fallback'}))
  assert.ok(fallbackHtml.includes('ついに始動した315プロダクション！'))
  assert.ok(!fallbackHtml.includes('aria-label="简介语言"'),'unbound directory synopsis has no translation controls')
  const { default: Event } = await server.ssrLoadModule('/src/components/archive/ArchiveEventDetail.vue')
  const eventHtml = await renderToString(createSSRApp(Event, {
    view: {identity:{id:'test',eventCode:'test',title:'Event',kind:'theater'},period:{},media:{},provenance:{detailTable:113},rewards:{cards:[],general:[]},cast:[],cards:[],story:{entry:{event_id:'test',event_code:'test',title:'Event',exists:true}},
    episodes: [{ id: 'a', file: 'episodes/a.json', label: 'Ready' }, { id: 'b', file: 'episodes/b.json', label: 'Branch' }],
    readingEntries: [{ document_id: 'a', source_file: 'episodes/a.json', status: 'ready' },
      { document_id: 'b', source_file: 'episodes/b.json', status: 'unsupported' }],
    },
  }))
  assert.ok(eventHtml.includes('aria-label="阅读 Ready"'))
  assert.ok(!eventHtml.includes('class="event-logo"'), 'promotional banner must not gain a duplicate late-loading logo')
  assert.ok(!eventHtml.includes('aria-label="阅读 Branch"'), 'unsupported episodes retain only their playback entry')
  const { default: Work } = await server.ssrLoadModule('/src/components/archive/ArchiveWorkStory.vue')
  for (const initialFile of ['', 'line.json']) {
    const workHtml = await renderToString(createSSRApp(Work, {
      idol: { idol_code: '001tom', short_stories: [{ id: 'short', title: 'Short', dialogue_preview: '短剧情\n预览', compiled_file: 'short.json' }],
        scene_lines: [{ id: 'line', background_name: 'Office', dialogue_preview: '场景\n台词', compiled_file: 'line.json' }] }, initialFile,
      readingEntries: ['short', 'line'].map(id => ({ document_id: id, source_file: `${id}.json`, status: 'ready' })),
    }))
    assert.ok(workHtml.includes(initialFile ? '场景台词' : '短剧情预览'), 'work previews join textbox wraps in both tabs')
    assert.ok(workHtml.includes(`aria-label="阅读 ${initialFile ? 'Office' : 'Short'}"`), 'work return opens the matching content tab')
  }
  const workLinesHtml = await renderToString(createSSRApp(Work, {
    idol: { idol_code: '001tom', short_stories: [{ id: 'short', title: 'Short', compiled_file: 'short.json' }],
      scene_lines: [{ id: 'line', background_name: 'Office', compiled_file: 'line.json' }] },
    initialFile: '', mode: 'lines',
    readingEntries: [{ document_id: 'line', source_file: 'line.json', status: 'ready' }],
  }))
  assert.match(workLinesHtml, /role="radio"[^>]*aria-checked="true"[^>]*><span[^>]*>(?:<!--.*?-->)*场景台词/, 'explicit Work tab survives a URL-only return without a selected file')
  assert.ok(workLinesHtml.includes('aria-label="阅读 Office"') && !workLinesHtml.includes('aria-label="阅读 Short"'), 'the lines tab shows lines, not stories')
  for (const [status, expected] of [
    ['loading', '正在载入正文'], ['empty', '没有可显示的正文'],
    ['not-generated', '尚未生成阅读正文'], ['error', '正文暂时无法载入'],
    ['unsupported', '暂不支持完整阅读'],
  ]) {
    const state = { status, entries: [], error: 'controlled failure',
      document: status === 'unsupported' ? { rows: [], controls: [] } : null }
    const html = await renderToString(createSSRApp(Reader, { state, documentId: 'test', mode: 'original', anchor: '' }))
    assert.ok(html.includes(expected), status)
    assert.ok(!html.includes('aria-label="剧情正文"'), `${status} must not expose a continuous transcript`)
    if (status === 'error') assert.ok(html.includes('重试'))
  }
  const document = JSON.parse(readFileSync(new URL('../public/data/reading/1_4_001_01_d.json', import.meta.url)))
  const html = await renderToString(createSSRApp(Reader, {
    state: { status: 'ready', entries: [], document }, documentId: document.document_id, mode: 'original', anchor: '',
  }))
  assert.equal(html.split('播放完整剧情').length - 1, 1)
  assert.ok(!html.includes('从这里演出') && !html.includes('记住此处'))
  assert.ok(!html.includes('role="search"'), 'search starts collapsed')
  for (const row of document.rows) assert.ok(html.includes(`id="reading-${row.anchor.row_id}"`), 'all source row anchors survive')
  // Same-speaker runs read as one block: later lines keep their anchors but drop the face and name.
  const continued = [...html.matchAll(/<section[^>]*class="reader-row kind-dialogue[^"]*\bcontinued\b[^"]*"[^>]*>([\s\S]*?)<\/section>/g)].map(match => match[1])
  assert.ok(continued.length > 0 && continued.length <= 12, `same-speaker lines are grouped (${continued.length} of at most 12 adjacent pairs)`)
  assert.ok(continued.every(body => !body.includes('reader-speaker') && !body.includes('reader-avatar')), 'a continued line repeats neither name nor face')
  const chapter = JSON.parse(readFileSync(new URL('../public/data/reading/1_1_001_01_a.json', import.meta.url)))
  const firstTitle = chapter.rows[0]
  const frontMatter = projectReadingFrontMatter(chapter.rows, chapter.presentation.title)
  assert.ok(frontMatter.mergedTitleIds.has(firstTitle.anchor.row_id))
  assert.equal(frontMatter.mergedTitleIds.size, 2, 'both leading copies of the heading are projected once')
  assert.ok(frontMatter.frontMatterIds.has(chapter.rows[1].anchor.row_id))
  assert.ok(frontMatter.frontMatterIds.has(chapter.rows[2].anchor.row_id))
  assert.ok(!frontMatter.frontMatterIds.has(chapter.rows.find(row => row.kind === 'dialogue').anchor.row_id))
  assert.equal(projectReadingFrontMatter(chapter.rows, '另一标题').mergedTitleIds.size, 0, 'distinct source title must remain visible')
  const chapterHtml = await renderToString(createSSRApp(Reader, {
    state: { status: 'ready', entries: [], document: chapter }, documentId: chapter.document_id, mode: 'original', anchor: '',
  }))
  assert.ok(chapterHtml.includes(`id="reading-${firstTitle.anchor.row_id}"`), 'merged title anchor stays addressable')
  assert.equal(chapterHtml.split(chapter.presentation.title).length - 1, 1, 'one heading for every width (the phone dock carries the EP, not the title); leading source heading stays merged')
  // Wide readers keep the chapter directory on the left; the phone dock only moves through the chapter
  // (the text language is in the settings sheet, by the user's 10-30 decision).
  const railHtml = await renderToString(createSSRApp(Reader, {
    state: { status: 'ready', entries: [{ document_id: chapter.document_id, logical_id: 'rail', episode_label: 'EPISODE 01' }, { document_id: 'rail-2', logical_id: 'rail', episode_label: 'EPISODE 02' }], document: chapter },
    documentId: chapter.document_id, mode: 'translation', anchor: '',
  }))
  const rail = railHtml.match(/<aside class="reader-toc-rail[^"]*" aria-label="本话目录"[^>]*>([\s\S]*?)<\/aside>/)?.[1] || ''
  assert.ok(rail.includes('EP 01') && rail.includes('EP 02'), 'the resident directory lists every EP of the chapter')
  assert.equal(rail.split('aria-current="location"').length - 1, 1, 'exactly one current EP in the directory')
  const dock = railHtml.match(/aria-label="阅读浮动导航"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || ''
  assert.ok(dock && !dock.includes('正文语言') && !/aria-label="(原文|译文)"/.test(dock), 'the phone dock carries no text-language switch')
  assert.match(dock, /aria-label="EP 01 1 \/ 2 目录" aria-haspopup="dialog"/, 'the directory announces the current EP and exact position')
  assert.ok(dock.includes('class="dock-track"') && dock.includes('width:50%'), 'the visible progress track follows the current EP')
  assert.ok(chapterHtml.includes('第1話'), 'distinct structural episode title stays visible')
  assert.ok(chapterHtml.includes('kind-synopsis front-matter'), 'synopsis is projected as front matter')
  const prologue = JSON.parse(readFileSync(new URL('../public/data/reading/1_4_001_00_a.json', import.meta.url)))
  for (const mode of ['original', 'translation', 'bilingual']) {
    const rendered = await renderToString(createSSRApp(Reader, {
      state: { status: 'ready', entries: [], document: prologue }, documentId: prologue.document_id, mode, anchor: '',
    }))
    // SSR never resolves the translation, so translated modes show the loading state instead of rows.
    if (mode !== 'original') { assert.ok(rendered.includes('正在载入译文…') && !rendered.includes('id="reading-1_4_001_00_a:step-12:text"'), mode); continue }
    const shu = rendered.split('id="reading-1_4_001_00_a:step-12:text"')[1].split('</section>')[0]
    assert.ok(shu.includes('image_chara_icon_047shu.png'), mode)
    assert.ok(shu.includes('？？？') && !shu.includes('天峰'), mode)
    assert.ok(shu.includes('alt=""') && !shu.includes('aria-label=') && !shu.includes('title='), 'no auxiliary name disclosure')
    if (mode === 'original') {
      const producer = rendered.split('id="reading-1_4_001_00_a:step-13:text"')[1].split('</section>')[0]
      assert.ok(producer.includes('から、今日まで'), 'actual Reader template removes textbox-only line break')
      assert.ok(!producer.includes('から、\n今日まで'))
    }
  }
  console.log('Reader Vue rendering verified: status branches, episode action, collapsed search and retained row anchors')
} finally {
  await server.close()
}
