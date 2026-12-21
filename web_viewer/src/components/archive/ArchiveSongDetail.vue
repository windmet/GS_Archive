<template>
  <section ref="scrollRoot" class="song-detail" :class="{ 'title-in-view': titleVisible }" data-archive-scroll-container>
    <div class="song-detail-layout">
      <section class="sound-stage">
        <header class="stage-hero" :class="{ 'has-jacket': song.jacketUrl }">
          <img v-if="song.jacketUrl" class="song-detail-jacket" :src="song.jacketUrl" :alt="`${song.title} 封面`" />
          <div class="song-detail-title">
            <div class="song-detail-meta">
              <div class="song-detail-badges">
                <span class="badge badge-attribute" :data-song-attribute="song.attributeLabel">{{ song.attributeLabel }}</span>
                <span v-if="song.special" class="badge badge-special">特殊版本</span>
                <span class="badge badge-form">{{ song.formLabel }}</span>
              </div>
            </div>
            <div class="song-detail-heading">
              <h1 ref="songTitle">{{ song.title }}</h1>
              <p v-if="song.kana" class="song-detail-kana" lang="ja">{{ song.kana }}</p>
            </div>
            <ul class="song-detail-credits" aria-label="歌曲制作信息">
              <li v-for="line in song.credits" :key="line" class="credit-original">{{ line }}</li>
              <li v-if="song.credits.length" class="credit-compact"><span v-for="(line, index) in compactCredits" :key="index">{{ line }}</span></li>
              <li class="song-detail-date">{{ implementationDateLabel }}</li>
            </ul>
          </div>
          <button v-if="song.parentId" class="song-parent-link" :data-archive-focus-id="`song-parent:${song.parentId}`" @click="emit('open-song', song.parentId)">返回歌曲作品</button>
        </header>
        <ArchiveSongVersionPanel
          v-if="song.playback.experiment"
          class="stage-console"
          :audition="audition"
          :idol-directory="idolDirectory"
          :idol-name="idolName"
          :idol-search="idolSearch"
        />
        <ArchiveSongAuditionConsole v-if="song.playback.experiment" :song="song" :audition="audition" />
        <ArchiveSongSinglePlayer
          v-else-if="song.playback.track"
          ref="songPlayer" :key="song.id" :idol-directory="idolDirectory" :idol-name="idolName" :idol-search="idolSearch"
          :song="song"
          :track="song.playback.track"
        />
        <div v-else class="song-playback-unavailable-card">
          <div class="song-block-heading"><h3>歌曲播放</h3></div>
          <p class="song-block-note song-playback-unavailable" role="status">{{ song.playbackLabel || '暂未提供试听' }}</p>
        </div>
        <div v-if="song.stageCandidate || lineupStageTarget || (song.gameplay && !song.gameplay.difficulties.length)" class="stage-action-row">
          <button
            v-if="song.stageCandidate || lineupStageTarget"
            class="stage-action-cell"
            type="button"
            @click="openStage(lineupStageTarget || { songCode: song.id, choreographyId: song.stageCandidate.id })"
          ><Clapperboard :size="20" aria-hidden="true" />
            <strong>{{ stageLabel }}</strong></button>
          <button v-if="song.gameplay" class="stage-action-cell" type="button" :data-archive-focus-id="`song-chart:${song.id}`" @click="openChart()"><Music :size="20" aria-hidden="true" />
            <strong>谱面预览</strong></button>
        </div>
        <ArchiveSongLyrics v-if="song.playback.experiment || songPlayer" :key="song.id" :song-code="song.id"
          :player="song.playback.experiment ? audition : songPlayer" :idol-directory="idolDirectory" />
      </section>
      <div class="song-record-column">
        <section v-if="song.unit || song.performers.length" class="song-block song-performers">
          <div class="song-block-heading"><h3>演唱阵容</h3><small class="sec-code">{{ song.unit?.displayName || 'SPECIAL UNIT' }}</small></div>
          <div v-if="song.unit" class="song-subsection">
            <ul class="unit-links"><li><button :disabled="!song.unit.actionable" :data-archive-focus-id="`song-unit:${song.unit.id}`" @click="emit('open-unit', song.unit.id)">{{ song.unit.displayName }} <ChevronRight v-if="song.unit.actionable" :size="16" aria-hidden="true" /></button></li></ul>
          </div>
          <p v-else-if="song.scopeDescription" class="song-block-note">{{ song.scopeDescription }}</p>
          <details v-if="song.performers.length > 5" class="song-subsection" :open="performersOpen" @toggle="performersOpen = $event.target.open"><summary>演唱成员（{{ song.performers.length }}）</summary><ul v-if="performersOpen" class="performer-list"><li v-for="entry in song.performers" :key="entry.id"><ArchiveIdolReference :reference="performerReference(entry.reference)" class="member-link" :data-archive-focus-id="performerFocusId(entry)" @open="emit('open-idol', $event)" /></li></ul></details>
          <div v-else-if="song.performers.length" class="song-subsection">
            <p v-if="song.performerNote && song.performerNote !== '按已确认的演唱组合列出成员。'" class="song-block-note">{{ song.performerNote }}</p>
            <ul class="performer-list"><li v-for="entry in song.performers" :key="entry.id"><ArchiveIdolReference :reference="performerReference(entry.reference)" class="member-link" :data-archive-focus-id="performerFocusId(entry)" @open="emit('open-idol', $event)" /></li></ul>
          </div>
        </section>
        <section v-if="experiment || centerGroup" class="song-block song-sources">
          <div class="song-block-heading"><h3>音源收录</h3></div>
          <dl class="source-summary">
            <div v-if="recordings.length"><dt>{{ centerGroup ? '歌曲' : '成品音轨' }}</dt><dd>{{ recordings.join(' · ') }}</dd></div>
            <div v-for="track in experiment?.special_tracks" :key="track.song_code"><dt>特别版</dt><dd>{{ track.label }}</dd></div>
            <div v-if="experimentUnitCount"><dt>组合录音</dt><dd>{{ experimentUnitCount }} 组</dd></div>
            <div v-if="experimentSoloCount">
              <dt>个人声部</dt>
              <dd>{{ experimentSoloCount }} 人
                <small>{{ soloAvailable ? '用于 Solo 试听和五人自由编成。' : '用于五人自由编成，按舞台位置分配声部。' }}</small>
              </dd>
            </div>
            <div v-if="centerGroup">
              <dt>Center 台词</dt>
              <dd>{{ centerGroup.entries.length }} 人可选
                <small>{{ songPlayer?.centerLineTimes ? '在 ' + songPlayer.centerLineTimes : '在歌曲留白处' }} 插入所选偶像的台词，演唱阵容不变。</small>
              </dd>
            </div>
          </dl>
          <details v-if="centerGroup || experimentSoloCount" class="source-units" :open="audioArchiveOpen" @toggle="audioArchiveOpen = $event.target.open">
            <summary>{{ centerGroup ? '查看台词名单' : experimentUnitCount ? '查看组合录音与成员' : '查看可编成成员' }}</summary>
            <div v-if="audioArchiveOpen" class="unit-matrix">
              <section v-for="unit in sourceUnits" :key="unit.key" class="source-unit">
                <h4>
                  <button v-if="unit.entry?.actionable" type="button" class="source-unit-link"
                    :aria-label="'查看组合档案 · ' + unit.name" :data-archive-focus-id="audioFocusId(unitAudioGroup, unit.entry)"
                    @click="emit('open-unit', unit.entry.id)">{{ unit.name }}</button>
                  <template v-else>{{ unit.name }}</template>
                </h4>
                <ul class="source-idols">
                  <li v-for="entry in unit.idols" :key="entry.id">
                    <ArchiveIdolReference :reference="performerReference(entry.reference)" :show-image="false"
                      :data-archive-focus-id="audioFocusId(centerGroup || vocalAudioGroup, entry)" @open="emit('open-idol', $event)" />
                  </li>
                </ul>
              </section>
            </div>
          </details>
        </section>
        <section v-else-if="song.audioGroups.length" class="song-block song-sources">
          <div class="song-block-heading"><h3>音源收录</h3><small class="sec-code">RECORDINGS</small></div>
          <details class="song-subsection" :open="audioArchiveOpen" @toggle="audioArchiveOpen = $event.target.open">
            <summary>{{ song.audioGroups.map(group => `${group.title}（${group.entries.length}）`).join(' · ') }}</summary>
            <div v-if="audioArchiveOpen">
            <div v-for="group in song.audioGroups" :key="group.title" class="song-subsection">
              <h4 v-if="song.audioGroups.length > 1">{{ group.title }}（{{ group.entries.length }}）</h4><p v-if="group.note" class="song-block-note">{{ group.note }}</p>
              <ul v-if="group.kind === 'unit'" class="unit-links"><li v-for="entry in group.entries" :key="entry.id"><button :disabled="!entry.actionable" :data-archive-focus-id="audioFocusId(group, entry)" @click="emit('open-unit', entry.id)">查看组合 · {{ entry.displayName }} <ChevronRight :size="14" aria-hidden="true" /></button></li></ul>
              <ul v-else class="audio-idol-list"><li v-for="entry in group.entries" :key="entry.id"><ArchiveIdolReference :reference="performerReference(entry.reference)" :show-image="false" :data-archive-focus-id="audioFocusId(group, entry)" @open="emit('open-idol', $event)" /></li></ul>
            </div>
            </div>
          </details>
        </section>
        <section v-if="song.gameplay" class="song-block song-gameplay">
          <div class="song-block-heading"><h3>难度与谱面</h3><small class="sec-code">CHARTS</small></div>
          <!-- One column per difficulty; the whole column opens that difficulty's chart. -->
          <ul class="song-difficulty-grid" role="list" aria-label="谱面难度与最大 Combo">
            <li v-for="d in song.gameplay.difficulties" :key="d.id" class="difficulty-card" :data-difficulty="d.label.toLowerCase()">
              <button type="button" :data-archive-focus-id="`song-chart:${song.id}:${d.type}`" :aria-label="`打开 ${d.label} 谱面，Lv ${d.levelLabel}，${d.maxCombo} Combo`" @click="openChart(d.type)">
                <span class="difficulty-name"><span class="difficulty-label">{{ d.label }}</span></span>
                <strong class="difficulty-level">{{ d.levelLabel }}</strong>
                <span class="difficulty-combo">{{ d.maxCombo }} Combo</span>
              </button>
            </li>
          </ul>
          <p class="song-block-note">解锁条件：<button v-if="song.unlockStory" type="button" class="song-unlock-link" :data-archive-focus-id="`song-unlock:${song.id}`" @click="openUnlockStory">{{ song.unlockStory.label }}</button><template v-else>{{ releaseConditionLabel }}</template></p>
        </section>
        <section v-if="eventRelationItems.length || song.variants.length || albums.length" class="song-block">
          <div class="song-block-heading"><h3>关联脉络与收录专辑</h3><small class="sec-code">DISCOGRAPHY & LINKS</small></div>
          <div class="ticket-grid">
            <button v-for="item in eventRelationItems" :key="item.id" class="archive-ticket gs-ticket-card"
              :data-archive-focus-id="'relation:' + item.id" @click="emit('open-event', item.payload)">
              <img v-if="item.imageUrl" :src="item.imageUrl" alt="" loading="lazy" />
              <span><small>{{ item.label }} · {{ item.meta }}</small><strong>{{ item.title }}</strong></span><b>EVENT</b>
            </button>
            <button class="archive-ticket gs-ticket-card" v-for="variant in song.variants" :key="variant.id" :data-archive-focus-id="`song-variant:${variant.id}`" @click="emit('open-song', variant.id)"><strong>{{ variant.title }}</strong><b>VER</b></button>
            <a v-for="album in albums" :key="album.url" class="archive-ticket gs-ticket-card" :href="album.url" target="_blank" rel="noopener noreferrer external">
              <span><strong>{{ album.displayTitle }}</strong><small>{{ album.catalogNumber ? album.catalogNumber + ' · ' : '' }}专辑页面 ↗</small></span><b>LANTIS</b>
            </a>
          </div>
        </section>
        <section v-if="song.related.length" class="song-block">
          <div class="song-block-heading"><h3>关联档案</h3><small class="sec-code">RELATED</small></div>
          <div class="variant-list"><button v-for="(entry, index) in song.related" :key="index" :data-archive-focus-id="`song-related:${song.id}:${index}`" @click="emit('open-related-story', entry.payload)"><strong>{{ entry.title }}</strong><ChevronRight :size="16" /></button></div>
        </section>
        <section v-if="officialVideos.length || song.movies.length" class="song-block song-videos">
          <div class="song-block-heading"><h3>影像资料</h3><small class="sec-code">VIDEOS</small></div>
          <figure v-for="video in officialVideos" :key="video.youtubeId" class="official-video">
            <div class="video-frame">
              <iframe v-if="playingVideo === video.youtubeId" :src="`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0`" :title="video.title" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
              <button v-else type="button" class="video-poster" :style="song.jacketUrl ? { backgroundImage: `url(${song.jacketUrl})` } : null" :aria-label="`播放 ${video.label}（YouTube）`" @click="playingVideo = video.youtubeId">
                <img :src="`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`" alt="" loading="lazy" referrerpolicy="no-referrer" @error="$event.target.hidden = true" />
                <span class="video-play" aria-hidden="true"><Play :size="22" /></span>
              </button>
            </div>
            <figcaption>
              <strong>{{ video.label }}</strong>
              <span>{{ video.note }}</span>
              <a :href="`https://www.youtube.com/watch?v=${video.youtubeId}`" target="_blank" rel="noopener noreferrer external">在 YouTube 打开 <ExternalLink :size="14" /></a>
            </figcaption>
          </figure>
          <ul v-if="unlistedMovies.length" class="movie-list"><li v-for="movie in unlistedMovies" :key="movie.id"><strong>{{ movie.title }}</strong><span>游戏内收录，暂无官方公开视频</span></li></ul>
        </section>
        <section v-if="song.gameplay" class="song-block song-history">
          <details class="archive-drawer"><summary>实装与解锁历史</summary>
          <p v-if="premiereEvent" class="song-block-note">首发：活动「{{ premiereEvent.title }}」先行<template v-if="song.gameplay.history?.permanentOn">，{{ song.gameplay.history.permanentOn }} 加入普通歌曲</template>。</p>
            <p class="song-block-note">首次实装：{{ song.gameplay.history.firstImplementedOn }} · <a :href="song.gameplay.history.sourceUrl" target="_blank" rel="noopener noreferrer">历史来源</a></p>
            <p class="song-block-note">{{ song.gameplay.history.historicalUnlock }}</p>
            <p v-if="song.gameplay.history.permanentOn" class="song-block-note">加入普通歌曲：{{ song.gameplay.history.permanentOn }}</p>
            <p v-else-if="song.gameplay.history.permanentDateStatus === 'pending'" class="song-block-note">加入普通歌曲日期待核实。</p>
            <p v-if="song.gameplay.wikiLevelStatus === 'resolved_song_page'" class="song-block-note">难度按本地主数据与单曲页核对。</p>
            <p v-else-if="song.gameplay.wikiLevelStatus === 'conflict_pending'" class="song-block-note">Wiki 与主数据难度不一致，暂按主数据展示；差异待核实。</p>
          </details>
        </section>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ChevronRight, Clapperboard, ExternalLink, Music, Play } from '@lucide/vue'
import { computed, ref, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import ArchiveIdolReference from './ArchiveIdolReference.vue'
import ArchiveSongLyrics from './ArchiveSongLyrics.vue'
import { eventKindLabels, historicalDate } from '../../presentation/DomainPresentation.mjs'
import ArchiveSongVersionPanel from './ArchiveSongVersionPanel.vue'
import ArchiveSongAuditionConsole from './ArchiveSongAuditionConsole.vue'
import { useSongAudition } from '../../composables/useSongAudition.js'
import ArchiveSongSinglePlayer from './ArchiveSongSinglePlayer.vue'
const props = defineProps({ song: { type: Object, required: true }, idolDirectory: { type: Array, default: () => [] },
  idolName: { type: Function, default: () => '' }, idolSearch: { type: Function, default: () => '' } })
const emit = defineEmits(['open-song', 'open-unit', 'open-idol', 'open-related-story', 'open-event', 'open-stage', 'open-chart', 'ready'])
// Keep all credited names and affiliations when compacting the mobile metadata.
const compactCredits = computed(() => props.song.credits.map(line => line.trim()
  .replace(/^作詞・作曲：/, '词曲 ').replace(/^作曲・編曲：/, '作编曲 ')
  .replace(/^作詞：/, '作词 ').replace(/^作曲：/, '作曲 ').replace(/^編曲：/, '编曲 ')))
const implementationDateLabel = computed(() => {
  const implementedOn = props.song.gameplay?.history?.firstImplementedOn
  if (implementedOn) return `${implementedOn} 实装`
  const fallback = props.song.openDate
  if (fallback === '初始收录') return fallback
  return !fallback || ['未收录', '特殊版本'].includes(fallback) ? '实装日期未收录' : `${fallback} 实装`
})
// The catalogue writes "当前主数据：已开放" for songs with no unlock step; readers just need to know that.
const releaseConditionLabel = computed(() => {
  const condition = props.song.gameplay?.releaseCondition
  return condition?.storySectionId ? condition.label : '无需解锁'
})
// The main-story chapter whose reading unlocks this song opens as that chapter's story collection.
function openUnlockStory() {
  const unlock = props.song.unlockStory
  if (unlock) emit('open-related-story', { entity_type: 'story_collection', story_type: unlock.domain, story_section: unlock.section })
}
const premiereEvent = computed(() => (props.song.relatedEvents || []).find(event => !event.isReprint) || null)
// Events whose BGM is this song: the premiere first, then reprints.
const eventRelationItems = computed(() => (props.song.relatedEvents || []).map(event => ({
  id: `event:${event.event_id}`, kind: 'event', label: event.isReprint ? '复刻活动' : '首发活动', title: event.title,
  meta: `${eventKindLabels[event.kind] || '活动'} · ${historicalDate(event.startAt)} 开始`,
  imageUrl: event.banner?.url || '', imageAlt: event.title, payload: { event_id: event.event_id },
})))
const songPlayer = ref(null)
// A stem song's audition: one state, read by the version panel and the console.
const audition = useSongAudition(() => props.song.playback.experiment, { idolName: (code, name) => props.idolName(code, name) })
const performersOpen = ref(false), audioArchiveOpen = ref(false)
let disposed = false, prepareRevision = 0
// 音源收录 for stem songs: the collected vocals grouped by unit; playing them is the version panel's job.
const experiment = computed(() => props.song.playback.experiment)
const centerGroup = computed(() => !experiment.value && props.song.audioGroups.length === 1 &&
  props.song.audioGroups.find(group => group.title === 'Center 台词'))
const soloAvailable = computed(() => audition.modes.some(mode => mode.id === 'solo'))
const recordings = computed(() => {
  const source = experiment.value
  if (!source) return props.song.fullMixCollected ? ['完整混音'] : []
  const tracks = []
  if (source.single_tracks?.full_mix) {
    tracks.push(audition.modes.some(mode => mode.id === 'all_stars') ? '全员合唱' : source.single_tracks.full_mix.label || '原版')
  }
  if (source.backing) tracks.push('伴奏')
  return tracks
})
const experimentSoloCount = computed(() => Object.keys(props.song.playback.experiment?.solo_tracks || {}).length)
const experimentUnitCount = computed(() => (props.song.playback.experiment?.unit_tracks || []).length)
const unitAudioGroup = computed(() => props.song.audioGroups.find(group => group.kind === 'unit') || { title: '', kind: 'unit', entries: [] })
const vocalAudioGroup = computed(() => props.song.audioGroups.find(group => group.title === '个人声部') || { title: '', kind: 'idol', entries: [] })
const sourceUnits = computed(() => {
  const tracks = experiment.value?.solo_tracks || {}
  const directory = new Map(props.idolDirectory.map(idol => [idol.id, idol]))
  const unitEntries = new Map(unitAudioGroup.value.entries.map(entry => [entry.id, entry]))
  const vocalEntries = new Map((centerGroup.value || vocalAudioGroup.value).entries.map(entry => [entry.id, entry]))
  const groups = new Map()
  for (const code of centerGroup.value ? vocalEntries.keys() : Object.keys(tracks)) {
    const idol = directory.get(code)
    const key = idol?.unitCode || 'other'
    if (!groups.has(key)) groups.set(key, {
      key, code: idol?.unitCode || '', name: idol?.unitName || unitEntries.get(key)?.displayName || '其他',
      entry: unitEntries.get(key) || null, idols: [],
    })
    const entry = vocalEntries.get(code)
    groups.get(key).idols.push(entry || { id: code, displayName: tracks[code].displayName || code, reference: { displayName: tracks[code].displayName || code, actionable: false } })
  }
  return [...groups.values()]
})
// Official 3D live uploads load only on request; the poster is YouTube's own thumbnail.
const playingVideo = ref('')
const officialVideos = computed(() => (props.song.officialVideos || []).map(video => ({
  ...video,
  label: video.source === 'growing_stars' ? '3D 演出 · GROWING STARS' : '3D 演出 · 原作《偶像大师 SideM》',
  note: video.source === 'growing_stars' ? 'アイドルマスターチャンネル 官方上传，画质高于游戏内 3DMV。' : '原作 SideM（非 GROWING STARS）的 3D 演出，アイドルマスターチャンネル 官方上传。',
})))
// MV LIVE and any 3DMV without a public upload still show as collected in the client.
const unlistedMovies = computed(() => officialVideos.value.length ? [] : props.song.movies)
const albums = computed(() => (props.song.albums || props.song.links.map(url => ({ url, title: '', catalogNumber: '' })))
  .map(album => ({ ...album, displayTitle: album.title.replace(/^THE IDOLM@STER SideM\s+/, '') || '专辑页面' })))
function performerFocusId(entry) {
  return entry.reference?.actionable ? `song-performer:${props.song.id}:${entry.id}` : undefined
}
function audioFocusId(group, entry) {
  const actionable = group.kind === 'unit' ? entry.actionable : entry.reference?.actionable
  return actionable ? `song-audio:${props.song.id}:${encodeURIComponent(group.title)}:${group.kind}:${entry.id}` : undefined
}
// Expand only the disclosure that owns this saved target, before shared DOM restoration.
async function prepareRestoreFocus({ focusId, songId, isCurrent = () => true }) {
  if (disposed || songId !== props.song.id || !isCurrent()) return false
  const revision = ++prepareRevision
  const performer = focusId && props.song.performers.some(entry => performerFocusId(entry) === focusId)
  const audio = focusId && props.song.audioGroups.some(group => group.entries.some(entry => audioFocusId(group, entry) === focusId))
  if (!performer && !audio) return false
  if (performer && props.song.performers.length > 5) performersOpen.value = true
  if (audio) audioArchiveOpen.value = true
  await nextTick()
  return !disposed && revision === prepareRevision && songId === props.song.id && isCurrent()
}
function announceReady() {
  const songId = props.song.id
  nextTick(() => { if (!disposed && props.song.id === songId) emit('ready', { songId }) })
}
const scrollRoot = ref(null)
const songTitle = ref(null)
const titleVisible = ref(true)
let titleObserver
onMounted(() => {
  announceReady()
  if (typeof IntersectionObserver === 'undefined') {
    titleVisible.value = false
    return
  }
  titleObserver = new IntersectionObserver(([entry]) => {
    titleVisible.value = entry.isIntersecting
  }, { root: scrollRoot.value })
  titleObserver.observe(songTitle.value)
})
onBeforeUnmount(() => titleObserver?.disconnect())
watch(() => props.song.id, () => {
  prepareRevision += 1
  performersOpen.value = false
  audioArchiveOpen.value = false
  playingVideo.value = ''
  announceReady()
})
onBeforeUnmount(() => {
  disposed = true
  prepareRevision += 1
})
defineExpose({ prepareRestoreFocus })
function performerReference(reference) {
  return reference?.actionable && reference.idolCode
    ? { ...reference, displayName: props.idolName(reference.idolCode, reference.displayName) || reference.displayName }
    : reference
}
// The page's one stage entry: a loaded five-slot lineup goes along; otherwise the default choreography opens.
const lineupStageTarget = computed(() => audition.stageTarget)
const stageLabel = computed(() => {
  if (lineupStageTarget.value) return '2D 舞台 · 编成'
  return props.song.stageCandidate?.stageKind === 'special_single' ? '社长特别演出' : '2D 舞台'
})
function openStage(target) { songPlayer.value?.pause(); audition.pause(); emit('open-stage', target) }
// difficulty: a difficulty column's type; the console's 谱面 button opens on the first one.
function openChart(difficulty = null) { songPlayer.value?.pause(); audition.pause(); emit('open-chart', difficulty) }
</script>

<style scoped>
.song-detail { height: 100%; padding: 0 clamp(12px, 3vw, 36px); overflow-y: auto; container: song-detail / inline-size; background: var(--gs-paper); color: var(--gs-ink); font-family: var(--gs-font-body); font-size: var(--gs-text-body); }

.song-detail-layout { display: grid; gap: var(--gs-space-section); grid-template-columns: minmax(0, 1fr); max-width: 960px; margin: auto; padding-block: clamp(12px, 3vw, 36px); overflow-wrap: anywhere; }
.sound-stage { background: var(--gs-surface); border-radius: var(--gs-radius-surface); box-shadow: var(--gs-current-shadow); --inset: clamp(12px, 3cqi, 28px); }
.stage-hero { display: grid; gap: var(--gs-space-6); align-items: center; padding: var(--inset); }
.stage-hero.has-jacket { grid-template-columns: 156px minmax(0, 1fr); }
.stage-console, .sound-stage :deep(.center-line-slot) { padding: var(--gs-space-5) var(--inset); border-top: 1px solid var(--gs-line); background: transparent; }
.sound-stage :deep(.player-bar), .song-playback-unavailable-card { border-top: 1px solid var(--gs-line); padding: var(--gs-space-5) var(--inset); }
.stage-action-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 0 var(--inset) var(--gs-space-4); gap: var(--gs-space-3); }
.stage-action-cell { display: flex; justify-content: center; align-items: center; min-width: 0; min-height: var(--gs-control-touch); gap: 6px; padding: 8px 4px; border: 0; border-radius: var(--gs-radius-control); background: var(--gs-paper); color: inherit; font: inherit; font-size: var(--gs-text-ui); white-space: nowrap; cursor: pointer; }
.stage-action-cell:only-child { grid-column: 1 / -1; }
.sec-code { margin-left: auto; font-family: var(--gs-font-stage); letter-spacing: .06em; text-transform: uppercase; }
@media (hover: hover) {
  .stage-action-cell:hover, .unit-links button:enabled:hover { background: var(--gs-hover); }
}
.stage-action-row button:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: 2px; }
.song-detail-jacket { display: block; width: 100%; height: auto; aspect-ratio: 1; border-radius: var(--gs-radius-media); object-fit: cover; }
.song-detail-title { display: flex; flex-direction: column; gap: var(--gs-space-4); min-width: 0; }
.song-detail-title h1 { margin: 0; font-size: var(--gs-text-title); font-weight: var(--gs-weight-bold); line-height: 1.25; overflow-wrap: anywhere; text-wrap: balance; }
.song-detail-kana { margin: var(--gs-space-2) 0 0; color: var(--gs-ink-3); font-size: var(--gs-text-ui); overflow-wrap: anywhere; }
.credit-compact { display: none; }
.song-detail-credits { display: flex; flex-wrap: wrap; gap: var(--gs-space-1) var(--gs-space-6); margin: 0; padding: 0; list-style: none; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }

.song-detail-meta, .song-detail-badges { display: flex; align-items: center; flex-wrap: wrap; gap: var(--gs-space-2); }
.badge { background: var(--gs-paper); padding: 3px 8px; border-radius: var(--gs-radius-control); font-size: var(--gs-text-meta); }

.badge-attribute { display: inline-flex; align-items: center; gap: var(--gs-space-2); font-weight: var(--gs-weight-semibold); }
.badge-attribute::before { content: none; flex: none; width: 18px; height: 18px; background: var(--attr-icon) center / contain no-repeat; }
.badge-attribute[data-song-attribute="Physical"] { --attr-icon: var(--gs-attr-icon-physical); color: var(--gs-attr-physical); }
.badge-attribute[data-song-attribute="Intelli"] { --attr-icon: var(--gs-attr-icon-intelli); color: var(--gs-attr-intelli); }
.badge-attribute[data-song-attribute="Mental"] { --attr-icon: var(--gs-attr-icon-mental); color: var(--gs-attr-mental); }
.badge-attribute[data-song-attribute="ALL"] { --attr-icon: var(--gs-attr-icon-all); }
.badge-attribute[data-song-attribute="Physical"]::before, .badge-attribute[data-song-attribute="Intelli"]::before, .badge-attribute[data-song-attribute="Mental"]::before, .badge-attribute[data-song-attribute="ALL"]::before { content: ""; }
.song-detail-date { white-space: nowrap; font-variant-numeric: tabular-nums; }
.song-parent-link { grid-column: 1 / -1; justify-self: start; display: inline-flex; align-items: center; min-height: var(--gs-control-compact); padding: 0; border: 0; background: none; color: var(--gs-mint-ink); font: inherit; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); cursor: pointer; }
.song-parent-link:hover { text-decoration: underline; }
.song-record-column { display: grid; gap: var(--gs-space-section); min-width: 0; }
.song-block { min-width: 0; }
/* :deep so the player components' own block headings take the same role as the record blocks. */
.song-block :deep(.song-block-heading) { display: flex; align-items: center; gap: var(--gs-space-3); padding-bottom: var(--gs-space-3); border-bottom: 1px solid var(--gs-rule); }
.song-block :deep(.song-block-heading h3) { margin: 0; font-size: var(--gs-text-section); font-weight: var(--gs-weight-bold); }
.song-block :deep(.song-block-note) { margin: var(--gs-space-4) 0 0; color: var(--gs-ink-3); font-size: var(--gs-text-body); line-height: 1.7; }
.song-subsection { margin-top: var(--gs-space-6); }
.song-subsection h4, .song-subsection > summary { margin: 0 0 var(--gs-space-3); color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-semibold); }
summary { display: flex; align-items: center; min-height: var(--gs-control-touch); color: var(--gs-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); cursor: pointer; }
summary::after { content: '⌄'; margin-left: auto; color: var(--gs-ink-3); } details[open] > summary::after { content: '⌃'; }

.song-block :deep(.song-block-heading small) { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.song-difficulty-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: var(--gs-space-4) 0 var(--gs-space-2); padding: 0; background: var(--gs-surface); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); overflow: clip; list-style: none; }

.difficulty-card { border-top: 3px solid var(--diff-color); min-width: 0; }
.difficulty-card + .difficulty-card { border-left: 1px solid var(--gs-line); }
.difficulty-card button { display: flex; flex-direction: column; align-items: center; gap: var(--gs-space-1); width: 100%; padding: var(--gs-space-4); border: 0; background: none; color: var(--gs-ink); font: inherit; text-align: left; cursor: pointer; }
@media (hover: hover) { .difficulty-card button:hover { background: var(--gs-hover); } }
.difficulty-name { display: flex; align-items: center; gap: 6px; }
.difficulty-label { font-family: var(--gs-font-stage); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); letter-spacing: .04em; color: var(--gs-ink-2); }
.difficulty-level { font-family: var(--gs-font-stage); font-size: var(--gs-text-figure); font-weight: var(--gs-weight-semibold); line-height: 1; font-variant-numeric: tabular-nums; }
.difficulty-combo { font-family: var(--gs-font-stage); font-size: var(--gs-text-meta); color: var(--gs-ink-3); }
.difficulty-card[data-difficulty="easy"] { --diff-color: var(--gs-diff-easy); }
.difficulty-card[data-difficulty="normal"] { --diff-color: var(--gs-diff-normal); }
.difficulty-card[data-difficulty="hard"] { --diff-color: var(--gs-diff-hard); }
.difficulty-card[data-difficulty="expert"] { --diff-color: var(--gs-diff-expert); }

.song-gameplay a, .archive-drawer a { color: var(--gs-mint-ink); }
.song-unlock-link { display: inline; padding: 0; border: 0; background: none; color: var(--gs-mint-ink); font: inherit; font-weight: var(--gs-weight-semibold); text-align: left; cursor: pointer; }
@media (hover: hover) { .song-unlock-link:hover { text-decoration: underline; } }
.archive-drawer a { display: inline-flex; align-items: center; min-height: var(--gs-control-compact); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); }
.unit-links { display: flex; flex-wrap: wrap; gap: var(--gs-space-2); margin: 0; padding: 0; list-style: none; }
.unit-links li { display: inline-flex; min-width: 0; }
.unit-links button { display: inline-flex; align-items: center; gap: var(--gs-space-3); min-height: var(--gs-control-normal); padding: 0; border: 0; background: none; color: var(--gs-ink); font: inherit; font-weight: var(--gs-weight-semibold); cursor: pointer; }
.unit-links button:disabled { color: var(--gs-ink-3); cursor: default; }
.performer-list, .audio-idol-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: var(--gs-space-2) var(--gs-space-5); margin: var(--gs-space-3) 0 0; padding: 0; list-style: none; }
.song-record-column :deep(.archive-idol-reference) { border-color: transparent; background: none; }
.song-record-column :deep(.idol-reference-copy strong) { font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); white-space: normal; overflow-wrap: anywhere; }
.song-record-column :deep(.idol-reference-copy small) { font-size: var(--gs-text-meta); font-weight: var(--gs-weight-regular); }
.variant-list { display: grid; margin-top: var(--gs-space-2); }
.variant-list button { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-4); width: 100%; min-width: 0; min-height: var(--gs-control-touch); padding: var(--gs-space-3) 0; border: 0; border-bottom: 1px solid var(--gs-line); background: none; color: var(--gs-ink); font: inherit; text-align: left; cursor: pointer; }
.variant-list strong { min-width: 0; font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); line-height: 1.6; overflow-wrap: anywhere; }
.variant-list svg, .unit-links svg, .link-list svg { flex: none; color: var(--gs-ink-3); }
.source-summary { margin: 0; font-size: var(--gs-text-ui); }
.source-summary div { display: grid; grid-template-columns: 6em minmax(0, 1fr); padding-block: var(--gs-space-4); border-bottom: 1px solid var(--gs-line); }
.source-summary dt, .source-summary small { color: var(--gs-ink-3); }
.source-summary dd { margin: 0; font-weight: var(--gs-weight-semibold); overflow-wrap: anywhere; }
.source-summary small { display: block; margin-top: var(--gs-space-1); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-regular); line-height: 1.65; }
.source-unit { min-width: 0; border-top: 1px solid var(--gs-line); padding-top: var(--gs-space-3); }
.source-unit h4 { margin: 0; color: var(--gs-ink-2); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); overflow-wrap: anywhere; }
.source-unit-link { color: inherit; padding: 0; min-height: var(--gs-control-compact); border: 0; background: none; font: inherit; cursor: pointer; }
.source-idols :deep(.idol-reference-copy small), .source-idols :deep(.idol-reference-arrow) { display: none; }
.song-record-column .source-idols :deep(.idol-reference-copy strong) { color: var(--gs-ink-2); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-regular); }
@media (hover: hover) {
  .source-unit-link:hover, .source-idols :deep(button:hover strong) { text-decoration: underline; text-underline-offset: 3px; }
}
.official-video { margin: var(--gs-space-4) 0 0; }
.video-frame { position: relative; aspect-ratio: 16 / 9; overflow: hidden; border-radius: var(--gs-radius-panel); background: var(--gs-media-bg); }
.video-frame iframe, .video-poster { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
.video-poster { display: block; padding: 0; background: var(--gs-media-bg) center / contain no-repeat; cursor: pointer; }
/* Without YouTube reachable the thumbnail fails; the song jacket stays as the poster. */
.video-poster img { width: 100%; height: 100%; object-fit: cover; }
.video-play { position: absolute; top: 50%; left: 50%; display: grid; place-items: center; width: 56px; height: 56px; margin: -28px 0 0 -28px; border-radius: 50%; background: var(--gs-media-scrim); color: var(--gs-media-ink); }
.video-play svg { margin-left: 3px; fill: currentColor; }
.official-video figcaption { display: grid; gap: var(--gs-space-1); margin-top: var(--gs-space-3); }
.official-video figcaption strong { font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); }
.official-video figcaption span { color: var(--gs-ink-3); font-size: var(--gs-text-meta); line-height: 1.6; }
.official-video figcaption a { display: inline-flex; align-items: center; gap: var(--gs-space-2); justify-self: start; min-height: var(--gs-control-compact); color: var(--gs-mint-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); text-decoration: none; }
.movie-list, .link-list { display: grid; gap: var(--gs-space-3); margin: var(--gs-space-4) 0 0; padding: 0; list-style: none; }
.movie-list li { display: flex; align-items: baseline; gap: var(--gs-space-4); font-size: var(--gs-text-body); }
.movie-list strong { font-weight: var(--gs-weight-semibold); }
.movie-list span { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }

.unit-matrix, .ticket-grid, .audio-idol-list, .performer-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--gs-space-4); margin-top: var(--gs-space-4); }
.source-idols { margin: 0; display: flex; flex-wrap: wrap; padding: 0; list-style: none; gap: var(--gs-space-2); }
.source-idols :deep(.without-image) { max-width: 100%; padding: 0; min-height: var(--gs-control-compact); }
.member-link { width: 100%; border-radius: var(--gs-radius-control); }
.member-link :deep(.idol-reference-arrow) { margin-left: auto; }
.ticket-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.song-record-column .ticket-grid .gs-ticket-card { --stub: 58px; display: flex; align-items: center; gap: var(--gs-space-3); padding: 10px 70px 10px 12px; filter: none; box-shadow: none; border-radius: var(--gs-radius-panel); color: inherit; font: inherit; text-align: left; cursor: pointer; text-decoration: none; }
.gs-ticket-card::before { border: 1px solid var(--gs-line); }
.gs-ticket-card img { width: 25%; border-radius: var(--gs-radius-control); }
.gs-ticket-card small, .gs-ticket-card b { display: block; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.gs-ticket-card b { position: absolute; right: 0; width: var(--stub); font-family: var(--gs-font-stage); text-align: center; }
.archive-drawer { border-top: 1px solid var(--gs-line); }
.song-detail :is(button, a, summary):focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
@container song-detail (max-width: 679px) {
  .stage-hero.has-jacket { grid-template-columns: 88px minmax(0, 1fr); align-items: start; gap: var(--gs-space-3); }
  .sound-stage .stage-console, .sound-stage :deep(.player-bar) { padding-block: var(--gs-space-3); }
  .song-detail-layout { gap: var(--gs-space-7); }
  .stage-hero .song-detail-credits { row-gap: 0; }
  .has-jacket .song-detail-title { display: contents; }
  .has-jacket .song-detail-jacket { grid-row: span 2; }
  .song-detail-credits { grid-column: 1 / -1; }
  .song-detail-title h1 { font-size: var(--gs-text-section); }
  .song-block :deep(.song-block-heading) { flex-wrap: wrap; }
  .ticket-grid { grid-template-columns: minmax(0, 1fr); }
  .difficulty-card button { padding: var(--gs-space-4) 0; }
  .difficulty-label { font-size: var(--gs-text-meta); letter-spacing: 0; }
  .difficulty-combo { letter-spacing: -.025em; }
  .unit-matrix, .audio-idol-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .performer-list { grid-template-columns: minmax(0, 1fr); gap: var(--gs-space-1); }
}
@media (width < 768px) {
  .song-detail { padding-inline: 0; scrollbar-gutter: auto; scrollbar-width: none; }
  .song-detail-layout { padding-top: 0; gap: var(--gs-space-5); }
  .song-record-column { margin-inline: 14px; }
  .sound-stage { --inset: 14px; border-radius: 0; box-shadow: none; border-bottom: 1px solid var(--gs-line); }
  .stage-hero { padding-block: 14px 10px; }
  .stage-hero.has-jacket { grid-template-columns: 78px minmax(0, 1fr); gap: 6px 12px; align-items: center; }
  .has-jacket .song-detail-title { display: contents; }
  .has-jacket .song-detail-jacket { grid-row: span 2; }
  .song-detail-title h1 { font-size: var(--gs-text-section); }
  .stage-hero .song-detail-credits { grid-column: 1 / -1; margin-top: 4px; padding-top: 8px; border-top: 1px solid var(--gs-paper-2); }
  .credit-original, .song-detail-date { display: none; }
  .credit-compact { display: flex; flex-wrap: wrap; column-gap: var(--gs-space-4); width: 100%; color: var(--gs-ink-2); }
  .credit-compact span { min-width: 0; overflow-wrap: anywhere; }
  .song-record-column .sec-code { display: none; }
  .sound-stage .stage-console { padding-block: 4px 10px; }
  .sound-stage :deep(.player-bar) { padding-block: 10px; }
  .sound-stage :deep(.media-transport-music) { padding: 0; }
  .song-detail-layout :deep(.song-lyrics header) { padding-block: var(--gs-space-3); }
  .song-detail-layout :deep(.song-lyrics ol) { padding-top: var(--gs-space-2); }
  .stage-action-cell strong { font-size: var(--gs-text-meta); }
  .stage-action-cell svg { width: 16px; }
}
@container song-detail (min-width: 860px) {
  .stage-hero.has-jacket { grid-template-columns: 180px minmax(0, 1fr); padding-block: 22px; }
  .stage-console, .sound-stage :deep(.player-bar) { padding-block: 14px; }
  .song-detail-layout { padding-block: var(--gs-space-7); }
}
.ticket-grid > :only-child { grid-column: 1 / -1; }
</style>

<style>
/* Idol picker: a side drawer on wide screens, an 85dvh bottom sheet on phones. */
.song-idol-drawer {
  --drawer-safe-top: var(--gs-safe-top);
  --drawer-header-safe-top: var(--drawer-safe-top);
  --drawer-inline-left: max(var(--gs-space-5), var(--gs-safe-left));
  --drawer-inline-right: max(var(--gs-space-5), var(--gs-safe-right));
  position: fixed; inset: 0 0 0 auto; margin: 0; box-sizing: border-box;
  width: min(560px, 100vw); max-width: 100vw; height: 100dvh; max-height: 100dvh;
  padding: 0; border: 0; border-radius: 0;
  background: var(--gs-surface); color: var(--gs-ink); font-family: var(--gs-font-body); font-size: var(--gs-text-body);
}
.song-idol-drawer .terminal-dialog-header { min-width: 0; padding: calc(var(--gs-space-4) + var(--drawer-header-safe-top)) var(--drawer-inline-right) var(--gs-space-4) var(--drawer-inline-left); }
.song-idol-drawer .terminal-dialog-header h2 { min-width: 0; font-size: var(--gs-text-section); overflow-wrap: anywhere; }
.song-idol-drawer .terminal-dialog-body { min-width: 0; padding: var(--gs-space-4) var(--drawer-inline-right) calc(var(--gs-space-5) + var(--gs-safe-bottom)) var(--drawer-inline-left); }
.song-idol-drawer .idol-hint { margin: 0 0 var(--gs-space-4); color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
@media (max-width: 760px) {
  /* Only protect the top inset left uncovered by this 85dvh sheet's 15dvh gap. */
  .song-idol-drawer { --drawer-header-safe-top: max(0px, calc(var(--drawer-safe-top) - 15dvh)); inset: auto 0 0; width: 100vw; height: 85dvh; border-top-left-radius: var(--gs-radius-panel); border-top-right-radius: var(--gs-radius-panel); }
}
</style>
