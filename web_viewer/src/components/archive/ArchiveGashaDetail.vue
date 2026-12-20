<template>
  <section v-if="gasha" class="gasha-detail dossier" data-archive-scroll-container>
    <div class="dossier-stage">
    <div class="gasha-identity" :class="{'ticket-only':gasha.source_type==='item-masterdata'&&!poolArt}">
      <figure class="gasha-hero">
        <div class="gasha-banner">
          <img v-if="gasha.banner_url" :src="gasha.banner_url" :alt="gashaText(gasha.display_name)" />
          <ArchiveGashaArt v-else-if="poolArt" :art="poolArt" :alt="gashaText(gasha.display_name)" loading="eager" />
          <p v-else class="ticket-banner-label">名称来自抽取道具记录</p>
        </div>
        <figcaption v-if="!gasha.banner_url && artRecord?.primary">游戏内卡池素材 · {{ artRecord.primary.basis_text }}</figcaption>
      </figure>
      <div class="gasha-summary">
        <p class="gasha-category">{{ categoryLabel(gasha.category) }}<template v-if="gasha.is_reprint"> · 复刻</template></p>
        <h2>{{ gashaText(gasha.display_name) }}</h2>
        <p v-if="gashaText(gasha.display_name)!==gasha.display_name" lang="ja" class="gasha-original">{{ gasha.display_name }}</p>
        <GsSegmented v-if="editions.length" :model-value="String(gasha.id)" :options="[editions[0],editions[1]]"
          aria-label="招募公告" @update:model-value="id=>emit('open-gasha',{id})" />
        <dl v-if="Number.isFinite(gasha.start_at)">
          <div><dt>开放</dt><dd>{{ formatDateTime(gasha.start_at) }}</dd></div>
          <div v-if="Number.isFinite(gasha.end_at)"><dt>{{ gasha.phaseIds ? '阶段截止' : '结束' }}</dt><dd>{{ formatDateTime(gasha.end_at - (gasha.phaseIds ? 60 : 0)) }}</dd></div>
          <div v-if="gasha.wholeEnd && gasha.phase!=='final_day'"><dt>整期截止</dt><dd>{{ formatDateTime(gasha.wholeEnd - 60) }} 止</dd></div>
        </dl>
        <small v-if="Number.isFinite(gasha.start_at)" class="gasha-zone">日本时间</small>
        <ArchiveSourceLink :url="gasha.name_source?.source_url" :label="gasha.name_source?.source_label || '名称核对来源'" />
      </div>
    </div>

    <section v-if="steps.length" class="steps">
      <h3>阶梯档位 · {{ steps.every(step=>step.paid_only) ? '仅限付费星钻' : '星钻' }}</h3>
      <ol><li v-for="step in steps" :key="step.step">STEP {{ step.step }}
        <strong>{{ step.jewels.toLocaleString() }}</strong>{{ step.draws }} 次</li></ol>
    </section>
    <nav class="dossier-jumps" aria-label="卡池章节">
      <button v-if="pickupCards.length" @click="jump('pool-cards')">卡片 {{ pickupCards.length }}</button>
      <button v-if="gasha.tickets?.length" @click="jump('pool-tickets')">道具 {{ gasha.tickets.length }}</button>
      <button v-if="detail?.pages.length" @click="jump('pool-rules')">卡池规则</button>
    </nav>
    </div>
    <section v-if="wikiRuns.length" class="archive-detail-section detail-section">
      <div class="section-heading"><h3>开放记录</h3><span>{{ wikiRuns.length }} 次</span></div>
      <ul class="run-list">
        <li v-for="run in wikiRuns" :key="run.start_at">
          <strong lang="ja">{{ run.title }}</strong>
          <span>{{ formatDateTime(run.start_at) }} – {{ formatDateTime(run.end_at) }}<template v-if="run.series"> · {{ run.series.rerun ? '再次开放' : `收录 ${run.series.count} 种 SR 以上卡片` }}</template><template v-else-if="run.cards.length"> · 新卡 {{ run.cards.length }} 张</template></span>
          <ArchiveSourceLink :url="run.source.url" :label="`Wikiwiki · ${run.source.title}`" />
        </li>
      </ul>
    </section>

    <section id="pool-cards" v-if="gasha.source_type!=='item-masterdata' || pickupCards.length" class="archive-detail-section detail-section">
      <div class="section-heading">
        <div>
          <h3>关联卡片</h3>
          <p>{{ relationDescription }}</p>
        </div>
        <span class="relation-count">{{ pickupCards.length }} 张 · {{ relationBadge }}</span>
      </div>
      <ArchivePoolCards v-if="pickupCards.length > 12" :key="gasha.id" :items="pickupRelationItems"
        :directory="bootstrap.idols" :idol-name="idolName" @open="emit('open-card',$event)" />
      <ArchiveRelationList v-else
        layout="grid"
        :items="pickupRelationItems"
        @select="emit('open-card', $event.payload)"
      />
      <p v-if="gasha.wiki_confirmation" class="gasha-source"><ArchiveSourceLink :url="gasha.wiki_confirmation.source.url" :label="`Wikiwiki · ${gasha.wiki_confirmation.source.title}`" /></p>
    </section>

    <section id="pool-tickets" v-if="gasha.tickets?.length" class="archive-detail-section detail-section">
      <div class="section-heading"><h3>对应抽取道具</h3><span>{{ gasha.tickets.length }} 条记录</span></div>
      <p v-if="gasha.ticket_link_ambiguous" class="gasha-note">这些券对应同名卡池，现有道具记录无法区分两次 STAGE 公告。</p>
      <p v-if="gasha.source_type==='item-masterdata'" class="gasha-note">{{ wikiRuns.length ? '道具名称证明了此招募记录；开放时间与新卡据 Wikiwiki 过往公告补录。' : '道具名称证明了此招募记录；开放时间和卡片范围尚未收录。' }}</p>
      <component v-for="[label,tickets] in ticketGroups" :key="label" :is="label ? 'details' : 'div'" class="ticket-group">
      <summary v-if="label">{{ label }} · {{ tickets.length }} 条记录</summary>
      <ul class="ticket-list">
        <li v-for="ticket in tickets" :key="ticket.id">
          <button type="button" class="ticket-open archive-entry" :data-archive-focus-id="`gasha-ticket:${ticket.key}`" @click="openTicket(ticket.key)">
            <span class="ticket-art" aria-hidden="true">
              <img v-if="ticket.image?.url && !failedTickets.has(ticket.id)" :src="ticket.image.url" :width="ticket.image.width" :height="ticket.image.height" alt="" loading="lazy" decoding="async" @error="failedTickets=new Set([...failedTickets,ticket.id])" />
              <Ticket v-else :size="24" />
            </span>
            <span class="ticket-copy">
              <strong>{{ archiveText('item',ticket.source_name) }}</strong>
              <small>{{ archiveText('item',ticket.source_description,'description') }}</small>
            </span>
            <ChevronRight class="ticket-chevron" :size="16" aria-hidden="true" />
          </button>
        </li>
      </ul>
      </component>
    </section>

    <ArchiveGashaRules id="pool-rules" v-if="detail?.pages.length" :pages="detail.pages" :idol-name="idolName" :pickup-ids="pickupCards.map(card => card.card_resource_id)" @open-card="emit('open-card',$event)" />

    <section v-if="artRecord && (artRecord.variants.length || artRecord.unresolved)" class="archive-detail-section detail-section">
      <div class="section-heading">
        <div>
          <h3>游戏内横幅</h3>
          <p v-if="artRecord.unresolved">{{ artRecord.unresolved.reason_zh }}</p>
          <p v-else>同名卡池的其他横幅，与本卡池共用名称，开放时间与卡片可能不同。</p>
        </div>
        <span class="relation-count">{{ artRecord.unresolved ? '无法区分' : `${artRecord.variants.length} 张` }}</span>
      </div>
      <ul class="art-strip">
        <li v-for="item in artStrip" :key="item.gasha_id">
          <span class="art-frame"><ArchiveGashaArt :art="item" alt="" /></span>
          <strong v-if="item.label">{{ item.label }}</strong>
          <strong v-else-if="item.banner_text" lang="ja">{{ item.banner_text }}</strong>
        </li>
      </ul>
    </section>

    <CollectionQuickView v-if="quickEntity && client && bootstrap" :client="client" :bootstrap="bootstrap" :entity-key="quickEntity" :display-idol-name="idolName" @close="quickEntity = ''" @open-entity="emit('open-entity', $event)" @open-card="emit('open-card', $event)" />

    <ArchiveTechnicalDetails v-if="maintainer" :key="gasha.code">
      <dl class="evidence-grid">
        <div v-if="gasha.phase!=='ticket_record'"><dt>公告阶段</dt><dd>{{ phaseLabel(gasha.phase) }}</dd></div>
        <div><dt>卡池编码</dt><dd>{{ gasha.code }}（{{ gasha.source_type === 'item-masterdata' ? '道具主数据' : '游戏内主数据' }}）</dd></div>
        <div v-if="artRecord?.primary"><dt>横幅编号</dt><dd>{{ artRecord.primary.gasha_id }}（{{ artRecord.primary.banner_text }}）</dd></div>
        <div v-if="gasha.announce_movie"><dt>告知视频</dt><dd>{{ gasha.announce_movie.raw_file }}</dd></div>
      </dl>
    </ArchiveTechnicalDetails>
  </section>
</template>

<script setup>
import { computed, defineAsyncComponent, ref, shallowRef, watch } from 'vue'
import { ChevronRight, Ticket } from '@lucide/vue'
import ArchiveTechnicalDetails from './ArchiveTechnicalDetails.vue'
import ArchiveSourceLink from './ArchiveSourceLink.vue'
import ArchiveRelationList from './ArchiveRelationList.vue'
import ArchiveGashaArt from './ArchiveGashaArt.vue'
import ArchivePoolCards from './ArchivePoolCards.vue'
import GsSegmented from '../gs/GsSegmented.vue'
import '../../styles/archive-dossier.css'
import ArchiveGashaRules from './ArchiveGashaRules.vue'
import { gashaPoolArt, loadGashaPoolDetail } from '../../data/gashaPoolDetails.js'
import { collectionKindForEntity } from '../../core/CollectionRouteState.js'
import { getCardIconUrl } from '../../utils/CardAssetResolver.js'
import { gashaText } from './useArchiveGashaText.js'
import { archiveText } from './useArchiveCollectionText.js'
import { archiveText as cardText } from './useArchiveCardTitle.js'
import { useDeveloperMode } from '../../core/maintainerMode.js'

const CollectionQuickView = defineAsyncComponent(() => import('./CollectionQuickView.vue'))
const maintainer = useDeveloperMode()

const props = defineProps({
  gasha: { type: Object, default: null },
  idolName: { type: Function, required: true },
  client: { type: Object, default: null },
  bootstrap: { type: Object, default: null },
})
const emit = defineEmits(['open-gasha','open-card', 'open-item', 'open-entity'])
const quickEntity = ref('')
function openTicket(key) {
  if (props.client && props.bootstrap && collectionKindForEntity(key)) { quickEntity.value = key; return }
  emit('open-item', key)
}

const CATEGORY_LABELS = {
  standard_pickup: '通常招募',
  growing_fes: 'GROWING FES',
  stage_step_up: 'STAGE 招募',
  full_roster_series: '全员系列',
  ticket_named: '道具补录',
}

const failedTickets = shallowRef(new Set())
watch(() => props.gasha?.id, () => { failedTickets.value = new Set(); quickEntity.value = '' })

// Rules and art load with the gasha; a reply for a gasha that is no longer open is dropped.
const detail = shallowRef(null)
watch(() => props.gasha?.id, id => {
  detail.value = null
  if (id == null) return
  loadGashaPoolDetail(id).then(value => { if (props.gasha?.id === id) detail.value = value }).catch(error => console.warn(error))
}, { immediate: true })
const artRecord = computed(() => detail.value?.art || null)
// The index carries the hero art, so it shows before the detail file arrives.
const poolArt = computed(() => props.gasha?.banner_url ? null : (props.gasha?.pool_art || gashaPoolArt(props.gasha?.id)))
const artStrip = computed(() => artRecord.value?.unresolved?.candidates || artRecord.value?.variants || [])

const pickupCards = computed(() => {
  const direct = props.gasha?.derived_pickup_cards || []
  return direct.length ? direct : (props.gasha?.related_pickup_cards || [])
})
const usesRelatedCards = computed(() =>
  !(props.gasha?.derived_pickup_cards?.length) && Boolean(props.gasha?.related_pickup_cards?.length),
)
const isReprintRelation = computed(() =>
  usesRelatedCards.value && props.gasha?.related_pickup_source === 'reprint',
)
// Wikiwiki's notice for the pool lists the same cards the master data implied, or the pool is a ticket-only
// record whose cards come from that notice alone.
const wikiRuns = computed(() => props.gasha?.wiki_pools || [])
const wikiConfirmed = computed(() => Boolean(props.gasha?.wiki_confirmation) || wikiRuns.value.some(run => run.cards.length))
const relationBadge = computed(() => {
  if (wikiConfirmed.value && !usesRelatedCards.value) return '已核对'
  if (isReprintRelation.value) return '复刻卡片'
  return usesRelatedCards.value ? '同期卡片' : '推定关联'
})
const relationDescription = computed(() => {
  const confirmation = props.gasha?.wiki_confirmation
  if (confirmation?.kind === 'series') return `Wikiwiki 卡池公告记载收录 ${confirmation.cardCount} 种 SR 以上卡片，与同系列卡片数一致。`
  if (confirmation && !usesRelatedCards.value) return 'Wikiwiki 卡池公告列出的新卡，与突破素材和开放时间的推定一致。'
  if (wikiRuns.value.length) return 'Wikiwiki 卡池公告列出的新卡。'
  if (isReprintRelation.value) return '已确认对应原卡池的复刻内容'
  return usesRelatedCards.value
    ? '同一卡池其他公告中收录的关联卡片'
    : '根据突破素材与开放时间推定的关联，尚未确认实际招募内容。'
})
const relationEvidence = computed(() => {
  if (wikiConfirmed.value && !usesRelatedCards.value) return 'Wikiwiki 卡池公告'
  if (isReprintRelation.value) return `外部公告确认复刻自 ${props.gasha?.reprint_of || ''}`
  return usesRelatedCards.value
    ? `同一卡池主公告 ${props.gasha?.primary_code || ''} 收录`
    : '按开放时间与突破道具推定'
})
const pickupRelationItems = computed(() => pickupCards.value.map(card => ({
  id: `card-${card.card_resource_id}`,
  kind: 'card',
  label: usesRelatedCards.value ? relationBadge.value : '',
  title: cardText('card',card.card_title,'title') || '卡名待确认',
  meta: `${props.idolName(card.character_id)} · ${card.rarity}`,
  evidenceLabel: isReprintRelation.value || (wikiConfirmed.value && !usesRelatedCards.value) ? 'Confirmed' : (usesRelatedCards.value ? 'Grouped' : 'Derived'),
  evidenceTone: isReprintRelation.value || (wikiConfirmed.value && !usesRelatedCards.value) ? 'confirmed' : (usesRelatedCards.value ? 'grouped' : 'derived'),
  evidence: relationEvidence.value,
  resource: card.card_resource_id,
  imageUrl: getCardIconUrl(card.card_resource_id, true),
  imageAlt: card.card_title || '卡名待确认',
  payload: card,
})))

const steps=computed(()=>detail.value?.pages.find(page=>page.steps?.length)?.steps || [])
const editions=computed(()=>{
  const pool=props.gasha
  if(pool?.phaseIds)return pool.phaseIds.map((value,index)=>({value,label:index?'最终日':'主阶段'}))
  if(['1300034','1300036'].includes(String(pool?.id)))return [{value:'1300034',label:'第一期'},{value:'1300036',label:'第二期'}]
  return []
})
const ticketGroups=computed(()=>{
  const map=new Map()
  for(const ticket of props.gasha?.tickets || []){
    const label=props.gasha.ticket_link_ambiguous ? ticket.source_name.split('\n').at(-1).replace('回チケット',' 次招募券') : ''
    if(!map.has(label))map.set(label,[])
    map.get(label).push(ticket)
  }
  return [...map]
})
function jump(id){ document.getElementById(id)?.scrollIntoView({block:'start'}) }

function categoryLabel(category) {
  return CATEGORY_LABELS[category] || '未分类'
}

function phaseLabel(phase) {
  return phase === 'final_day' ? '最终日公告' : '主公告'
}

function formatDateTime(timestamp) {
  if (!Number.isFinite(timestamp)) return '未记录'
  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Tokyo',
  }).format(new Date(timestamp * 1000))
}
</script>

<style scoped>
.gasha-detail { height: 100%; overflow-y: auto; background: var(--gs-paper); container-type: inline-size; font-family: var(--gs-font-directory); font-size: var(--gs-text-body); font-weight: var(--gs-weight-regular); }
.gasha-identity { display: grid; grid-template-columns: minmax(420px, 1.45fr) minmax(280px, 0.55fr); gap: var(--gs-space-7); padding: var(--gs-space-8) max(var(--gs-space-7), calc((100% - var(--gs-content-width)) / 2)) var(--gs-space-7); border-bottom: 1px solid var(--gs-line); background: transparent; }
/* 幕: one picture on the paper, no frame. */
.gasha-banner { align-self: start; overflow: hidden; aspect-ratio: 940 / 510; border-radius: var(--gs-radius-media); }
.gasha-banner img { display: block; width: 100%; height: 100%; object-fit: contain; }
.gasha-summary { min-width: 0; padding-top: var(--gs-space-2); }
.gasha-summary h2 { margin: 0 0 var(--gs-space-4); font-size: var(--gs-text-title); font-weight: var(--gs-weight-bold); line-height: 1.45; text-wrap: balance; overflow-wrap: anywhere; }
.gasha-original { margin: 0 0 var(--gs-space-3); color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-regular); line-height: 1.7; overflow-wrap: anywhere; }
.gasha-meta-line { margin: 0 0 var(--gs-space-5); color: var(--gs-ink-2); font-size: var(--gs-text-ui); line-height: 1.6; overflow-wrap: anywhere; }
.gasha-note { color: var(--gs-color-muted); font-size: var(--gs-text-body); font-weight: var(--gs-weight-regular); line-height: 1.7; overflow-wrap: anywhere; }
.gasha-source { margin: var(--gs-space-4) 0 0; }
.run-list { list-style: none; margin: 0; padding: 0; }
.run-list li { display: grid; gap: var(--gs-space-1); padding: var(--gs-space-4) 0; border-bottom: 1px solid var(--gs-line); }
.run-list li:first-child { padding-top: 0; }
.run-list li:last-child { padding-bottom: 0; border-bottom: 0; }
.run-list strong { font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); overflow-wrap: anywhere; }
.run-list span { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.run-list .archive-source-link { justify-self: start; }
.gasha-hero { display: grid; gap: var(--gs-space-3); margin: 0; align-self: start; min-width: 0; }
.gasha-hero figcaption { color: var(--gs-ink-3); font-size: var(--gs-text-caption); line-height: 1.6; overflow-wrap: anywhere; }
.art-strip { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); gap: var(--gs-space-6); }
.art-strip li { display: grid; gap: var(--gs-space-2); min-width: 0; }
.art-frame { display: block; aspect-ratio: 940 / 510; overflow: hidden; border-radius: var(--gs-radius-media); }
.art-strip strong { font-size: var(--gs-text-meta); font-weight: var(--gs-weight-semibold); }
.art-strip small { color: var(--gs-ink-3); font-size: var(--gs-text-caption); line-height: 1.6; overflow-wrap: anywhere; }
.ticket-banner-label { display: grid; min-height: 120px; place-items: center; color: var(--gs-ink-3); }
.gasha-identity.ticket-only { grid-template-columns: 1fr; gap: var(--gs-space-4); }
.ticket-only .gasha-banner { aspect-ratio: auto; }
.ticket-only .ticket-banner-label { min-height: 42px; margin: 0; font-size: var(--gs-text-ui); }
/* Tickets sit as clean hairline rows on paper, without nested card/well frames. */
.ticket-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 0 var(--gs-space-7); }
.ticket-list li { min-width: 0; }
.ticket-open { display: grid; grid-template-columns: 48px minmax(0, 1fr) 18px; align-items: center; gap: var(--gs-space-4); width: calc(100% + 2 * var(--gs-space-3)); min-height: 72px; margin-inline: calc(-1 * var(--gs-space-3)); padding: var(--gs-space-3); border: 0; border-bottom: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: none; color: var(--gs-ink-2); text-align: left; cursor: pointer; font: inherit; transition: background-color var(--gs-motion-feedback) var(--gs-ease-out); }
.ticket-art { display: grid; place-items: center; width: 48px; height: 48px; color: var(--gs-mint-ink); }
.ticket-art img { display: block; width: 44px; height: 44px; object-fit: contain; transition: transform var(--gs-motion-feedback) var(--gs-ease-out); }
.ticket-copy { display: grid; gap: var(--gs-space-1); min-width: 0; }
.ticket-copy strong { color: var(--gs-ink); font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); line-height: 1.45; overflow-wrap: anywhere; }
.ticket-copy small { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; color: var(--gs-ink-3); font-size: var(--gs-text-meta); line-height: 1.5; overflow-wrap: anywhere; }
.ticket-chevron { color: var(--gs-ink-3); }
@media (hover: hover) and (pointer: fine) {
  .ticket-open:hover { background: var(--gs-hover); }
  .ticket-open:hover .ticket-art img { transform: scale(1.04); }
  .ticket-open:hover .ticket-chevron { color: var(--gs-ink); }
}
@media (prefers-reduced-motion: reduce) { .ticket-open, .ticket-art img { transition: none; } }
.gasha-summary dl { margin: 0; }
.gasha-summary dl div { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: var(--gs-space-4); padding: var(--gs-space-3) 0; border-bottom: 1px solid var(--gs-line); font-size: var(--gs-text-meta); }
.gasha-summary dt { color: var(--gs-ink-3); font-weight: var(--gs-weight-medium); }
.gasha-summary dd { margin: 0; color: var(--gs-ink-2); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
/* Keep the source icon beside the first text line when a long label wraps. */
.gasha-summary :deep(.archive-source-link) { display: block; max-width: 100%; min-height: var(--gs-control-normal); margin-top: var(--gs-space-5); color: var(--gs-mint-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); line-height: 1.6; text-decoration: none; overflow-wrap: anywhere; }
.gasha-summary :deep(.archive-source-link svg) { display: inline; margin-right: var(--gs-space-2); vertical-align: middle; }
.gasha-summary :deep(.archive-source-link small) { display: block; margin-top: var(--gs-space-2); font-size: var(--gs-text-caption); font-weight: var(--gs-weight-regular); }
.detail-section { padding: var(--gs-space-7) max(var(--gs-space-7), calc((100% - var(--gs-content-width)) / 2)); border-bottom: 1px solid var(--gs-line); background: transparent; }
.section-heading { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: var(--gs-space-4); margin-bottom: var(--gs-space-5); }
.section-heading > div { flex: 1 1 240px; min-width: 0; }
.section-heading > span { font-size: var(--gs-text-meta); }
.gasha-category { margin: 0 0 var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.gasha-zone { display: block; margin-top: var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-caption); }
.relation-count { flex: 0 0 auto; color: var(--gs-ink-3); font-size: var(--gs-text-meta); white-space: nowrap; }
.section-heading h3 { margin: 0; color: var(--gs-ink); font-size: var(--gs-text-section); font-weight: var(--gs-weight-bold); }
.section-heading p { margin: var(--gs-space-2) 0 0; color: var(--gs-color-muted); font-size: var(--gs-text-body); font-weight: var(--gs-weight-regular); line-height: 1.6; }
.evidence-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 var(--gs-space-7); margin: 0; }
.evidence-grid div { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: var(--gs-space-4); padding: var(--gs-space-3) 0; border-bottom: 1px solid var(--gs-line); }
.evidence-grid dt { color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); }
.evidence-grid dd { margin: 0; color: var(--gs-ink-2); font-size: var(--gs-text-meta); overflow-wrap: anywhere; }
.gasha-detail :deep(.relation-row > img) { transition: transform var(--gs-motion-feedback) var(--gs-ease-out); }
@media (hover: hover) and (pointer: fine) {
  .gasha-detail :deep(.relation-row:not(.static):hover > img) { transform: scale(1.04); }
}
@media (prefers-reduced-motion: reduce) {
  .gasha-detail :deep(.relation-row > img) { transition: none; }
}
.gasha-detail :deep(.relation-labels strong) { font-size: var(--gs-text-caption); font-weight: var(--gs-weight-semibold); }
.gasha-detail :deep(.relation-labels small) { font-size: var(--gs-text-caption); font-weight: var(--gs-weight-medium); }
.gasha-detail :deep(.relation-copy b) { font-size: var(--gs-text-body); font-weight: var(--gs-weight-bold); }
.gasha-detail :deep(.relation-meta), .gasha-detail :deep(.relation-proof) { font-size: var(--gs-text-meta); font-weight: var(--gs-weight-regular); }
.gasha-detail :deep(.relation-copy code) { font-size: var(--gs-text-caption); }
.gasha-detail > :deep(.archive-technical) { margin: var(--gs-space-7) max(var(--gs-space-7), calc((100% - var(--gs-content-width)) / 2)) var(--gs-space-9); }
.gasha-detail :deep(.archive-technical summary) { min-height: var(--gs-control-touch); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); }
.gasha-detail :deep(.archive-technical-body) { font-size: var(--gs-text-meta); font-weight: var(--gs-weight-regular); }
.gasha-detail :deep(.archive-technical pre) { font-size: var(--gs-text-caption); }
.gasha-detail :deep(button:focus-visible), .gasha-detail :deep(a:focus-visible), .gasha-detail :deep(summary:focus-visible) { outline: var(--gs-focus-ring) solid var(--gs-color-accent); outline-offset: var(--gs-focus-offset); }
@container (max-width: 800px) {
  .gasha-identity { grid-template-columns: 1fr; gap: var(--gs-space-5); padding: var(--gs-space-5); }
}
@media (max-width: 800px) {
  .detail-section { padding: var(--gs-space-6) var(--gs-space-5); }
}
@media (max-width: 760px), (pointer: coarse) {
  .gasha-summary :deep(.archive-source-link) { min-height: var(--gs-control-touch); }
}
@media (max-width: 520px) {
  .evidence-grid { grid-template-columns: 1fr; }
  .ticket-open { grid-template-columns: 72px minmax(0, 1fr) 16px; gap: var(--gs-space-3); }
  .ticket-art { width: 72px; height: 54px; }
  .ticket-art img { width: 64px; height: 44px; }
}
.steps { border-top:1px solid var(--gs-line); padding-block:var(--gs-space-4) }
.steps h3,.ticket-group summary { font-size:var(--gs-text-ui); margin:0; font-weight:var(--gs-weight-semibold) }
.steps ol { display:grid;grid-template-columns:repeat(4,minmax(0,1fr));list-style:none;padding:0;margin:var(--gs-space-3) 0 0 }
.steps li { color:var(--gs-ink-3);text-align:center;font-size:var(--gs-text-meta) }
.steps li+li { border-left:1px solid var(--gs-line) }
.steps strong { display:block; color:var(--gs-ink);font-size:var(--gs-text-subtitle) }
.ticket-group summary { padding:var(--gs-space-4) 0;cursor:pointer;border-bottom:1px solid var(--gs-line) }
.dossier .gasha-summary dl div { padding-block:var(--gs-space-2);border:0 }
.dossier .gasha-summary :deep(.archive-source-link) { margin-top:var(--gs-space-2) }
</style>
