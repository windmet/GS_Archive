<template>
  <section ref="detailRoot" class="screen list-screen" data-archive-scroll-container>
    <ArchivePageChrome v-if="!embedded" class="list-header" back-class="back-btn" @back="emit('back')">
      <template #title><h2>{{ displayCardTitle || '卡片详情' }}</h2></template>
    </ArchivePageChrome>
    <div v-if="card" class="card-detail">
      <section class="card-hero" :class="`is-${stage.layout}`">
        <figure class="card-stage" :aria-busy="frameSwitching ? 'true' : undefined">
          <div v-if="activeHeroFrame === 'video' && skillMovie" class="stage-film">
            <ArchiveVideoPlayer class="skill-movie-player" :src="skillMovie.url" :poster="skillMovie.poster" :width="skillMovie.width" :height="skillMovie.height" label="技能演出" :size-label="`约 ${skillMovieMegabytes} MB`" />
            <small>技能演出 · {{ (skillMovie.durationMs / 1000).toFixed(1) }} 秒 · {{ skillMovie.width }} × {{ skillMovie.height }} · 无声 · 约 {{ skillMovieMegabytes }} MB</small>
          </div>
          <Transition v-else name="card-stage-swap" mode="out-in">
            <div v-if="stage.items.length" :key="stage.layout" class="card-stage-rail" :style="{ '--stage-count': stage.items.length }">
              <button v-for="(item, index) in stage.items" :key="`${stage.layout}:${index}`" class="card-stage-art" :class="{ current: index === portraitIndex, 'is-landscape': item.landscape }" type="button"
                :disabled="item.thumbnail" :title="item.thumbnail ? '只有缩略图资源' : `查看${item.label}原图`" @click="openLightbox(item.src)">
                <span class="card-stage-frame">
                  <ArchiveSmoothImage :src="item.src" :alt="`${displayCardTitle} ${item.label}`" :eager-ready="frameReady" />
                  <Expand v-if="!item.thumbnail" :size="17" aria-hidden="true" />
                </span>
                <span v-if="item.caption || card.single_state" class="card-stage-caption">{{ item.caption || '单卡面' }}</span>
              </button>
            </div>
            <span v-else key="missing" class="card-stage-missing"><ImageOff :size="24" aria-hidden="true" /><span>暂无卡面图像</span></span>
          </Transition>
          <div v-if="frameSwitching" class="card-stage-pending">
            <GsLoadingIndicator variant="inline" message="正在切换卡面…" />
          </div>
          <figcaption v-if="heroFrames.length > 1 || landscapeStates.length > 1 || stage.layout !== 'landscape' || hasAnimatedCard" class="card-stage-controls">
            <GsSegmented :options="heroFrames" v-if="heroFrames.length > 1" compact aria-label="画幅"
              :model-value="requestedHeroFrame" @update:model-value="switchHeroFrame" />
            <GsSegmented :options="landscapeStates" v-if="stage.layout === 'landscape' && landscapeStates.length > 1" compact aria-label="卡面状态"
              :model-value="activeLandscapeState" @update:model-value="heroState = $event" />
            <GsSegmented v-if="activeHeroFrame !== 'video' && stage.layout === 'pair'" class="portrait-switch" compact aria-label="竖图状态"
              :options="portraitOptions" v-model="portraitIndex" />
            <GsSegmented v-if="activeHeroFrame !== 'video' && stage.layout !== 'landscape' && !stage.items[0]?.thumbnail" compact aria-label="卡面边框模式" :model-value="artMode"
              :options="[{value:'clean',label:'无框'}, {value:'framed',label:'带框'}]" @update:model-value="emit('update:art-mode', $event)" />
            <a v-if="hasAnimatedCard" class="card-stage-external" :href="`https://ssr.gs-archive.com/?card=${encodeURIComponent(card.resource_id)}`">动态卡面</a>
          </figcaption>
        </figure>
        <div class="card-identity">
          <div class="card-heading">
            <div class="card-marks">
              <span class="card-rarity">{{ card.rarity || 'CARD' }}</span>
              <span v-if="card.gameplay?.attribute?.name" class="card-attribute" :data-attribute="attributeKey">{{ attributeLabel(card.gameplay.attribute.name) }}</span>
              <span v-if="rawCandidateActive" class="card-raw-candidate">待核对卡面</span>
            </div>
            <h3 :title="card.title">{{ displayCardTitle }}</h3>
            <p v-if="card.title && card.title !== displayCardTitle" class="card-original-title" lang="ja">{{ card.title }}</p>
          </div>
          <div class="card-facts">
            <ArchiveIdolReference v-if="ownerReference" class="card-owner" :reference="ownerReference" :data-archive-focus-id="`card-owner:${card.resource_id}:head`" density="identity" @open="emit('open-idol', $event)" />
          </div>
        </div>
        <div v-if="relationItems.length" class="provenance">
          <component v-for="item in relationItems" :key="item.id" :is="item.actionable === false ? 'div' : 'button'"
            :type="item.actionable === false ? undefined : 'button'" class="source-index"
            :data-archive-focus-id="item.actionable === false ? undefined : 'relation:' + item.id"
            @click="openRelation(item)">
            <span>{{ item.label }}</span><strong>{{ item.title }}</strong><span>{{ item.meta }}</span>
            <small>{{ item.statusLabel }}</small><span v-if="item.actionable !== false" aria-hidden="true">↗</span>
          </component>
        </div>
      </section>

      <section v-if="voiceOptions[0].count" class="card-detail-section">
        <h4>台词与语音 <small>VOICE ARCHIVE · {{ voiceOptions[0].count }}</small></h4>
        <div class="voice-archive">
          <GsTabs v-model="voiceTab" size="panel" aria-label="语音分类" :options="voiceOptions" />
          <section v-if="voiceTab === 'all' || voiceTab === 'card'" class="voice-group">
            <h4 class="voice-heading">卡面文本</h4>
            <div class="voice-list">
              <div v-if="card.texts?.normal?.trim() && !card.single_state" class="voice-row card-text-row">
                <div class="voice-copy">
                  <div class="voice-row-head">
                    <strong>普通</strong>
                    <button v-if="card.card_text_voices?.normal && cardVoicePreviewStep(card, card.card_text_voices.normal)" type="button" class="voice-preview-inline" @click="requestPreview(card.card_text_voices.normal)"><MonitorPlay :size="14" aria-hidden="true" /><span>动态演出</span></button>
                  </div>
                  <p class="card-line-quote" v-bind="cardLine('card-line', 'normal', card.texts.normal).attrs"><span class="authored-text">{{ cardLine('card-line', 'normal', card.texts.normal).text }}</span><span class="reflowed-text">{{ reflowArchiveText(cardLine('card-line', 'normal', card.texts.normal).text) }}</span></p>
                </div>
                <ArchiveVoiceRow v-if="card.card_text_voices?.normal" compact :src="voiceUrl(card.card_text_voices.normal)" />
              </div>
              <div v-if="card.texts?.awakened" class="voice-row card-text-row">
                <div class="voice-copy">
                  <div class="voice-row-head">
                    <strong>{{ card.single_state ? '卡面台词' : '特训后' }}</strong>
                    <button v-if="card.card_text_voices?.awakened && cardVoicePreviewStep(card, card.card_text_voices.awakened)" type="button" class="voice-preview-inline" @click="requestPreview(card.card_text_voices.awakened)"><MonitorPlay :size="14" aria-hidden="true" /><span>动态演出</span></button>
                  </div>
                  <p class="card-line-quote" v-bind="cardLine('card-line', 'awakened', card.texts.awakened).attrs"><span class="authored-text">{{ cardLine('card-line', 'awakened', card.texts.awakened).text }}</span><span class="reflowed-text">{{ reflowArchiveText(cardLine('card-line', 'awakened', card.texts.awakened).text) }}</span></p>
                </div>
                <ArchiveVoiceRow v-if="card.card_text_voices?.awakened" compact :src="voiceUrl(card.card_text_voices.awakened)" />
              </div>
              <div v-if="hasExtraText" class="voice-row card-text-row">
                <div class="voice-copy">
                  <div class="voice-row-head">
                    <strong>{{ extraVoiceCue ? '招募 / 特训' : '短台词' }}</strong>
                    <button v-if="extraVoiceCue && cardVoicePreviewStep(card, extraVoiceCue)" type="button" class="voice-preview-inline" @click="requestPreview(extraVoiceCue)"><MonitorPlay :size="14" aria-hidden="true" /><span>动态演出</span></button>
                  </div>
                  <p class="card-line-quote" v-bind="cardLine('card-line', 'extra', card.texts.extra).attrs"><span class="authored-text">{{ cardLine('card-line', 'extra', card.texts.extra).text }}</span><span class="reflowed-text">{{ reflowArchiveText(cardLine('card-line', 'extra', card.texts.extra).text) }}</span></p>
                </div>
                <ArchiveVoiceRow v-if="extraVoiceCue" compact :src="voiceUrl(extraVoiceCue.cue)" />
              </div>
            </div>
          </section>
          <section v-if="(voiceTab === 'all' || voiceTab === 'home') && card.home_voice_cues?.length" class="voice-group">
            <h4 class="voice-heading">首页触摸语音</h4>
            <div class="voice-list">
              <div v-for="(cue, index) in card.home_voice_cues" :key="cue.cue" class="voice-row" :data-voice-cue="cue.cue" :class="{ 'is-focused': cue.cue === arrivedVoice }">
                <div class="voice-copy">
                  <div class="voice-row-head">
                    <strong>触摸语音 {{ index + 1 }}</strong>
                    <button v-if="cardVoicePreviewStep(card, cue)" type="button" class="voice-preview-inline" @click="requestPreview(cue)"><MonitorPlay :size="14" aria-hidden="true" /><span>动态演出</span></button>
                  </div>
                  <p v-if="cue.preview?.text" v-bind="cardLine('card-touch', 'text', cue.preview.text).attrs"><span class="authored-text">{{ cardLine('card-touch', 'text', cue.preview.text).text }}</span><span class="reflowed-text">{{ reflowArchiveText(cardLine('card-touch', 'text', cue.preview.text).text) }}</span></p>
                </div>
                <ArchiveVoiceRow compact :src="voiceUrl(cue.cue)" />
              </div>
            </div>
          </section>
          <section v-if="(voiceTab === 'all' || voiceTab === 'live') && displayOperationalVoiceCues.length" class="voice-group">
            <h4 class="voice-heading">演出语音</h4>
            <div v-if="textOperationalVoiceCues.length" class="voice-list">
              <div v-for="cue in textOperationalVoiceCues" :key="cue.cue" class="voice-row">
                <div class="voice-copy">
                  <div class="voice-row-head">
                    <strong>{{ cue.displayLabel }}</strong>
                    <button v-if="cardVoicePreviewStep(card, cue)" type="button" class="voice-preview-inline" @click="requestPreview(cue)"><MonitorPlay :size="14" aria-hidden="true" /><span>动态演出</span></button>
                  </div>
                  <p v-bind="operationalLine(cue.text).attrs"><span class="authored-text">{{ operationalLine(cue.text).text }}</span><span class="reflowed-text">{{ reflowArchiveText(operationalLine(cue.text).text) }}</span></p>
                </div>
                <ArchiveVoiceRow compact :src="voiceUrl(cue.cue)" />
              </div>
            </div>
            <div v-if="audioOnlyOperationalVoiceCues.length" class="voice-chip-grid">
              <div v-for="cue in audioOnlyOperationalVoiceCues" :key="cue.cue" class="voice-chip">
                <span class="voice-chip-label">{{ cue.displayLabel }}</span>
                <ArchiveVoiceRow compact :src="voiceUrl(cue.cue)" :label="cue.displayLabel" />
              </div>
            </div>
          </section>
        </div>
      </section>

      <section v-if="visibleCostumes.length" class="card-detail-section">
        <h4>关联衣装 <small>COSTUME</small></h4>
        <div class="costume-list">
          <div v-for="group in visibleCostumes" :key="group.key" class="costume-group archive-note">
            <div class="costume-group-header">
              <Shirt :size="20" aria-hidden="true" />
              <h5 class="costume-group-title" :title="group.name">{{ archiveText('costume', group.name) || '衣装名称待确认' }}</h5>
            </div>
            <blockquote v-if="group.description" class="costume-flavor">
              <small v-if="group.flavor.heading" class="costume-setting-heading">{{ group.flavor.heading }}</small>
              <span class="authored-text">{{ group.flavor.authoredBody }}</span><span class="reflowed-text">{{ group.flavor.reflowedBody }}</span>
            </blockquote>
            <div class="costume-variants" aria-label="款式用途与状态">
              <component :is="costume.entityKey ? 'button' : 'div'" v-for="costume in group.costumes" :key="costume.key" class="costume-row"
                :type="costume.entityKey ? 'button' : undefined" :role="costume.entityKey ? undefined : 'group'"
                :data-archive-focus-id="costume.entityKey ? `card-costume:${card.resource_id}:${costume.model_resource_id}` : undefined"
                :title="costume.name" :aria-label="archiveText('costume', costume.name) || '衣装名称待确认'" :aria-description="`Live ${costumeUsageCells(costume).live}，剧情 ${costumeUsageCells(costume).story}`"
                @click="costume.entityKey && emit('open-entity', costume.entityKey)">
                <span class="costume-thumb" aria-hidden="true"><img v-if="costume.iconUrl && !failedCostumeIcons.has(costume.iconUrl)" :src="costume.iconUrl" alt="" loading="lazy" decoding="async" @error="failedCostumeIcons = new Set([...failedCostumeIcons, costume.iconUrl])" /><Shirt v-else :size="22" /></span>
                <span class="costume-row-copy">
                  <strong class="costume-variant-name">{{ group.costumes.length > 1 ? (costume.model_resource_id.endsWith('_01') ? '突破版（+）' : '通常版') : '用途' }}</strong>
                </span>
                <span class="costume-conditions costume-source-labels"><span v-for="label in costume.labels" :key="label" class="costume-condition">{{ label }}</span></span>
                <span class="costume-use" data-use="live">Live · {{ costumeUsageCells(costume).live }}</span>
                <span class="costume-use" data-use="story">剧情 · {{ costumeUsageCells(costume).story }}</span>
                <ChevronRight v-if="costume.entityKey" class="costume-row-go" :size="18" aria-hidden="true" />
              </component>
            </div>
          </div>
        </div>
      </section>

      <section v-if="communicationRows.length" class="card-detail-section">
        <h4>关联通信 <small>COMMUNICATION</small></h4>
        <div class="scenario-link-list">
          <button
            v-for="row in communicationRows"
            :key="row.id"
            class="scenario-link-btn" :class="{ 'archive-ticket': row.compiled_file }"
            :disabled="!row.compiled_file"
            @click="emit('open-scenario', row)"
          >
            <span class="scenario-icon" aria-hidden="true">
              <MessageCircle v-if="row.kind === 'talk'" :size="17" />
              <Phone v-else :size="17" />
            </span>
            <span class="scenario-copy">
              <span class="scenario-title" v-bind="row.titleView.attrs">{{ row.titleView.text }}</span>
              <small>{{ row.compiled_file ? row.label : `${row.label} · 暂未收录` }}</small>
            </span>
            <span v-if="row.compiled_file" class="scenario-go" aria-hidden="true">
              <span>{{ row.kind === 'talk' ? 'CHAT' : 'CALL' }}</span>
              <ChevronRight :size="16" />
            </span>
          </button>
        </div>
      </section>

      <section v-if="card.release_series" class="card-detail-section">
        <h4>同系列偶像 <small>SERIES</small></h4>
        <div class="release-series">
          <div class="series-heading">
            <strong>共通系列 · {{ card.release_series.title }}</strong>
            <button v-if="seriesCards.length > 1" type="button" :aria-expanded="seriesExpanded" @click="seriesExpanded = !seriesExpanded">
              {{ seriesExpanded ? '收起' : '展开 ' + seriesCards.length + ' 张' }} <span aria-hidden="true">{{ seriesExpanded ? '▴' : '▾' }}</span>
            </button>
          </div>
          <div class="release-series-cards" :class="{ expanded: seriesExpanded }" :aria-label="`${card.release_series.title} 系列卡片`">
            <button
              v-for="seriesCard in seriesCards"
              :key="seriesCard.resource_id"
              :class="{ current: seriesCard.resource_id === card.resource_id }"
              :disabled="seriesCard.resource_id === card.resource_id"
              :title="seriesCard.character_name || '姓名待确认'"
              @click="emit('navigate-related-card', seriesCard)"
            >
              <img :src="getCardIconUrl(seriesCard.resource_id, true)" :alt="seriesCard.character_name || '姓名待确认'" loading="lazy" />
              <span>{{ seriesCard.character_name || '姓名待确认' }}</span>
            </button>
          </div>
        </div>
      </section>

      <details v-if="card.gameplay" :key="card.resource_id" class="game-archive" data-restore-disclosure>
        <summary>
          <span><strong>游戏规格留档</strong> <small>GAME DATA</small>
            <span class="game-digest">
              <span v-if="card.gameplay.appeal?.max_limitbreak">满凸 Appeal <b>{{ formatNumber(card.gameplay.appeal.max_limitbreak) }}</b></span>
              <span v-if="Number.isFinite(card.gameplay.life)">Life <b>{{ card.gameplay.life }}</b></span>
              <span v-if="skillName">技能 <b>{{ skillName }}</b></span>
              <span v-if="materialName">{{ materialName }}</span>
            </span>
          </span>
          <span class="drawer-action"><span>展开明细</span><span>收起明细</span> <ChevronRight :size="15" aria-hidden="true" /></span>
        </summary>
        <div class="gameplay-layout">
          <div class="parameter-panel">
            <div class="stat-heading">基础属性 <span v-if="Number.isFinite(card.gameplay.life)">Life {{ card.gameplay.life }}</span></div>
            <table class="parameter-table">
              <thead>
                <tr><th>能力</th><th>初期</th><th>无凸最大</th><th>满凸最大</th></tr>
              </thead>
              <tbody>
                <tr v-for="row in parameterRows" :key="row.label" :class="{ total: row.total }">
                  <th>{{ row.label }}</th>
                  <td>{{ formatNumber(row.initial) }}</td>
                  <td>{{ formatNumber(row.max_unlimit) }}</td>
                  <td>{{ formatNumber(row.max_limitbreak) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="skill-panel">
            <div v-if="card.gameplay.center_skill?.name" class="skill-row">
              <div class="skill-heading">
                <div class="skill-title">
                  <small class="skill-kind">中心效果</small>
                  <strong>{{ centerSkillName }}</strong>
                  <span v-if="centerSkillCategory" class="skill-category">{{ centerSkillCategory }}</span>
                </div>
              </div>
              <p>{{ formatCardSkillDescription(archiveText('center-skill', card.gameplay.center_skill.description, 'description')) }}</p>
            </div>
            <div v-if="card.gameplay.skill?.name" class="skill-row">
              <div class="skill-heading">
                <div class="skill-title">
                  <small class="skill-kind">技能</small>
                  <img v-if="skillIconUrl" class="skill-icon" :src="skillIconUrl" alt="" width="18" height="18" aria-hidden="true" />
                  <strong>{{ skillName }}</strong>
                  <span
                    v-if="skillCategory"
                    class="skill-category"
                    :class="{ 'has-icon': Boolean(skillIconUrl) }"
                    :style="{ '--skill-category-color': card.gameplay.skill.category.color || 'var(--gs-mint-ink)' }"
                  >
                    {{ skillCategory }}
                  </span>
                </div>
                <div v-if="card.gameplay.skill.levels?.length" class="skill-level-stepper" role="group" aria-label="技能等级">
                  <button type="button" aria-label="上一级" :disabled="skillLevelIndex <= 0" @click="stepSkillLevel(-1)"><ChevronLeft :size="18" aria-hidden="true" /></button>
                  <output aria-live="polite">Lv {{ selectedSkillLevel }}</output>
                  <button type="button" aria-label="下一级" :disabled="skillLevelIndex >= card.gameplay.skill.levels.length - 1" @click="stepSkillLevel(1)"><ChevronRight :size="18" aria-hidden="true" /></button>
                </div>
              </div>
              <p>{{ presentCardSkillDescription(selectedSkill?.description) }}</p>
            </div>
          </div>
          <div v-if="resolvedLimitbreakMaterial || card.limitbreak_item?.name" class="limitbreak-item-row" :class="{ 'limitbreak-item-resolved': resolvedLimitbreakMaterial }">
            <template v-if="resolvedLimitbreakMaterial">
              <button
                class="limitbreak-item-open archive-ticket"
                type="button"
                :data-archive-focus-id="`card-material:${card.resource_id}:${resolvedLimitbreakMaterial.key}`"
                @click="emit('open-entity', resolvedLimitbreakMaterial.key)"
              >
                <span class="limitbreak-item-image" aria-hidden="true">
                  <img v-if="resolvedLimitbreakMaterial.image?.url && !limitbreakImageFailed" :key="`${card.resource_id}:${resolvedLimitbreakMaterial.image.url}`" :src="resolvedLimitbreakMaterial.image.url" alt="" loading="lazy" @error="onLimitbreakImageError" />
                  <PackageOpen v-else :size="22" />
                </span>
                <span class="limitbreak-item-copy">
                  <small>突破素材</small>
                  <strong :title="resolvedLimitbreakMaterial.nameJa">{{ archiveText('item', resolvedLimitbreakMaterial.nameJa) }}</strong>
                  <span v-if="resolvedLimitbreakMaterial.description" class="limitbreak-item-desc">{{ archiveText('item', resolvedLimitbreakMaterial.description, 'description') }}</span>
                </span>
                <ChevronRight :size="17" aria-hidden="true" />
              </button>
            </template>
            <template v-else>
              <PackageOpen :size="19" />
              <div>
                <small>突破素材</small>
                <strong :title="card.limitbreak_item.name">{{ archiveText('item', card.limitbreak_item.name) }}</strong>
                <p>{{ archiveText('item', card.limitbreak_item.description, 'description') }}</p>
              </div>
            </template>
            <p v-if="card.rarity === 'N' && !card.gameplay.center_skill?.name && !card.gameplay.skill?.name" class="no-skill">这张 N 卡没有中心效果和主动技能。</p>
          </div>
        </div>
      </details>

      <footer class="card-colophon">
        <span>档案编号 · {{ archiveNumber }}</span>
        <p v-if="acquisitionSources.length" class="relation-sources">获得方式核对：<ArchiveSourceLink v-for="source in acquisitionSources" :key="source.url" :url="source.url" :label="source.title" /></p>
      </footer>

      <ArchiveTechnicalDetails
        v-if="maintainer"
        :key="card.resource_id"
        label="资源与内部编号"
      >
        <dl v-if="maintainer" class="card-dev-meta">
          <div v-for="item in relationItems" :key="item.id"><dt>{{ item.label }}</dt><dd>{{ item.evidence }}</dd></div>
          <div><dt>卡片 ID</dt><dd>{{ card.id }}</dd></div>
          <div><dt>资源 ID</dt><dd>{{ card.resource_id }}</dd></div>
        </dl>
        <dl v-if="maintainer" class="asset-status-grid">
          <div v-for="item in assetRows" :key="item.label" :class="{ missing: !item.available }">
            <component :is="item.available ? CheckCircle2 : CircleSlash" :size="15" />
            <dt>{{ item.label }}</dt>
            <dd>{{ item.available ? '已收录' : '未收录' }}</dd>
          </div>
        </dl>
        <section v-if="card.voice_candidates?.unmapped_card_only?.length" class="archive-detail-section card-detail-section">
          <h4>未归类卡面语音候选</h4>
          <div class="voice-list">
            <div v-for="cue in card.voice_candidates.unmapped_card_only" :key="cue" class="voice-row">
              <span>{{ cue }}</span>
              <ArchiveVoiceRow compact :src="voiceUrl(cue)" />
            </div>
          </div>
        </section>
      </ArchiveTechnicalDetails>
    </div>

    <dialog ref="previewDialog" class="preview-confirm" aria-label="动态演出确认" @close="pendingPreview = null">
      <strong>前往查看动态演出？</strong>
      <p>将离开卡片详情，打开这段语音对应的演出。</p>
      <form method="dialog"><button autofocus>取消</button><button @click.prevent="confirmPreview">查看演出</button></form>
    </dialog>

    <ArchiveImageLightbox
      :open="lightboxOpen"
      :items="lightboxItems"
      :initial-index="lightboxIndex"
      @close="lightboxOpen = false"
    />
  </section>
</template>

<script setup>
import { eventText } from './useArchiveEventText.js'
import animatedCardResources from '../../content/animated-card-resources.json'
import { reflowArchiveText } from '../../presentation/ArchiveText.js'
import { ANY_CARD_LINE, archiveLineText } from './useArchiveNamedText.js'
import ArchiveVoiceRow from './ArchiveVoiceRow.vue'
import GsLoadingIndicator from '../GsLoadingIndicator.vue'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

// Card lines, touch voices and operational voices: the shared spoken-line path (archiveLineText).
const animatedCards = new Set(animatedCardResources)
const hasAnimatedCard = computed(() => Boolean(props.card?.resource_id && animatedCards.has(props.card.resource_id)))
const maintainer = useDeveloperMode()
const lineView = ({ text, lang, pending }) => ({ text, attrs: { lang, ...(pending ? { class: 'is-pending' } : {}) } })
const cardLine = (kind, field, source) => lineView(archiveLineText('card-lines', [[kind, field]], source))
const operationalLine = source => lineView(archiveLineText('card-lines', ANY_CARD_LINE, source))
import { CheckCircle2, ChevronLeft, ChevronRight, CircleSlash, Expand, ImageOff, MessageCircle, MonitorPlay, PackageOpen, Phone, Shirt } from '@lucide/vue'
import { useDeveloperMode } from '../../core/maintainerMode.js'
import { skillCategoryIconUrl } from '../../presentation/skillCategoryIcons.js'
import ArchiveImageLightbox from './ArchiveImageLightbox.vue'
import ArchiveSmoothImage from './ArchiveSmoothImage.vue'
import ArchiveVideoPlayer from './ArchiveVideoPlayer.vue'
import { preloadImage, scheduleImagePrefetch } from '../../composables/useSmoothImage.js'
import ArchivePageChrome from './ArchivePageChrome.vue'
import GsSegmented from '../gs/GsSegmented.vue'
import ArchiveIdolReference from './ArchiveIdolReference.vue'
import { presentCardSkillDescription as formatCardSkillDescription } from '../../presentation/CardSkillDescriptionPresenter.js'
import {archiveText} from './useArchiveCardText.js'
import {gashaText} from './useArchiveGashaText.js'
import ArchiveSourceLink from './ArchiveSourceLink.vue'
const presentCardSkillDescription = source => formatCardSkillDescription(archiveText('skill', source, 'description'))
import ArchiveTechnicalDetails from './ArchiveTechnicalDetails.vue'
import { cardCommunicationLabel, cardScenarioTitle } from '../../presentation/CardPresentation.js'
import GsTabs from '../gs/GsTabs.vue'
import { cardVoicePreviewStep } from '../../data/cardVoicePreview.js'
import { getVoiceUrl } from '../../utils/AssetResolver.js'
import {
  getCardIconUrl,
  getCardLandscapeUrl,
  getCardPortraitUrl,
  isRawCardCandidate,
} from '../../utils/CardAssetResolver.js'
import { costumeUsageCells, presentCardAssetRows, presentCardCostumeGroups, presentCardCostumeFlavor } from '../../presentation/CardDetailSemantics.js'
import { attributeLabel, attributeKey as attributeKeyOf } from '../../presentation/AttributeLabel.js'

const props = defineProps({
  card: { type: Object, default: null },
  ownerReference: { type: Object, default: null },
  embedded: { type: Boolean, default: false },
  assetStatus: { type: Object, default: null },
  artMode: { type: String, default: 'clean' },
  seriesCards: { type: Array, default: () => [] },
  eventRelation: { type: Object, default: null },
  gashaRelation: { type: Object, default: null },
  // Confirmed acquisition: event reward tables, wiki-listed missions and exchanges, campaign missions.
  acquisition: { type: Object, default: null },
  limitbreakMaterial: { type: Object, default: null },
  skillMovie: { type: Object, default: null },
  // A touch voice the reader came for (from the home dialogue): scrolled to and marked.
  focusVoice: { type: String, default: '' },
})
function communicationTitle(entry) {
  const raw = cardScenarioTitle(entry)
  if (entry?.communication_type === 'scout_talk' || raw === 'スカウト後トーク') {
    return { text: '招募后聊天', attrs: { lang: 'zh-CN' } }
  }
  return lineView(archiveLineText('card-lines', [['call-title', 'title']], raw))
}
// What the card opens in 通信: calls after limit break, training or acquisition, and the chat
// after scouting it. None of these is an ADV story.
const communicationRows = computed(() => (props.card?.scenario_entries || []).map(entry => ({
  id: entry.resource_id,
  kind: entry.communication_type === 'scout_talk' ? 'talk' : 'phone',
  title: cardScenarioTitle(entry),
  titleView: communicationTitle(entry),
  compiled_file: entry.compiled_file,
  label: cardCommunicationLabel(entry),
})))

const hasExtraText = computed(() => Boolean(props.card?.texts?.extra?.trim() && props.card.texts.extra.trim() !== '0'))
const extraVoiceCue = computed(() => {
  if (!hasExtraText.value) return null
  const extra = props.card.texts.extra.trim()
  return (props.card?.operational_voice_cues || []).find(cue =>
    cue.category === 'gasha_change' && (!cue.text?.trim() || cue.text.trim() === extra)
  ) || null
})
const displayOperationalVoiceCues = computed(() => (props.card?.operational_voice_cues || [])
  .filter(cue => !extraVoiceCue.value || cue.cue !== extraVoiceCue.value.cue)
  .map(cue => ({ ...cue, displayLabel: operationalVoiceLabel(cue) })))
const hasOperationalText = cue => Boolean(cue?.text?.trim() && cue.text.trim() !== '0')
const textOperationalVoiceCues = computed(() => displayOperationalVoiceCues.value.filter(hasOperationalText))
const audioOnlyOperationalVoiceCues = computed(() => displayOperationalVoiceCues.value.filter(cue => !hasOperationalText(cue)))

const OPERATIONAL_CATEGORY_LABELS = Object.freeze({
  gasha_change: '招募 / 特训',
  live_start: 'LIVE 开始',
  special_appeal_normal: '特别演出（通常）',
  special_appeal_unit: '特别演出（组合）',
  skill_activation: '技能发动',
})
function operationalVoiceLabel(cue) {
  if (cue?.category === 'unit_formation') {
    const suffix = String(cue.label || '').match(/(\d+)\s*$/)?.[1]
    return suffix ? `编队 ${suffix}` : '编队'
  }
  return OPERATIONAL_CATEGORY_LABELS[cue?.category] || cue?.label || ''
}
const emit = defineEmits([
  'back',
  'preview-voice',
  'open-scenario',
  'navigate-related-card',
  'open-event',
  'open-gasha',
  'open-idol',
  'open-entity',
  'update:art-mode',
])

const lightboxOpen = ref(false)
const archiveNumber = computed(() => {
  const card = props.card
  const number = card?.ordinal ?? card?.resource_id?.match(/(\d+)$/)?.[1]
  return [props.ownerReference?.displayName, card?.rarity, number && String(number).padStart(2, '0')].filter(Boolean).join(' · ')
})
const displayCardTitle = computed(()=>archiveText('card',props.card?.title,'title') || '卡名待确认')
const lightboxIndex = ref(0)
const selectedSkillLevel = ref(1)
// Skill levels 1–5 step with ‹ Lv N › instead of an inline native select (线框减法册 E).
const skillLevelIndex = computed(() => (props.card?.gameplay?.skill?.levels || []).findIndex(level => level.level === selectedSkillLevel.value))
function stepSkillLevel(delta) {
  const levels = props.card?.gameplay?.skill?.levels || []
  const next = levels[skillLevelIndex.value + delta]
  if (next) selectedSkillLevel.value = next.level
}
const framedPortrait = computed(() => props.artMode === 'framed')
const rawCandidateActive = computed(() => isRawCardCandidate(props.card?.resource_id))
const normalPortraitUrl = computed(() => getCardPortraitUrl(props.card?.resource_id, false, framedPortrait.value))
const awakenedPortraitUrl = computed(() => getCardPortraitUrl(props.card?.resource_id, true, framedPortrait.value))
const normalLandscapeUrl = computed(() => getCardLandscapeUrl(props.card?.resource_id, false))
const awakenedLandscapeUrl = computed(() => getCardLandscapeUrl(props.card?.resource_id, true))

// The stage shows the card's artwork at once: both portraits side by side (普通 / 特训后), a
// single-state portrait beside the title, or — for SSR — the landscape of the chosen state.
const heroState = ref('normal'), heroFrame = ref('landscape'), requestedFrame = ref('landscape'), frameReady = ref(false), frameSwitching = ref(false)
let frameSwitchSeq = 0
const landscapeStates = computed(() => [
  props.assetStatus?.normal_landscape && { value: 'normal', label: '普通' },
  props.assetStatus?.awakened_landscape && { value: 'awakened', label: '特训后' },
].filter(Boolean))
const activeLandscapeState = computed(() => landscapeStates.value.find(state => state.value === heroState.value)?.value || landscapeStates.value[0]?.value || '')
const heroFrames = computed(() => [
  (props.assetStatus?.normal_landscape || props.assetStatus?.awakened_landscape) && { value: 'landscape', label: '横图' },
  (props.assetStatus?.normal_portrait || props.assetStatus?.awakened_portrait) && { value: 'portrait', label: props.card?.single_state ? '卡面' : '双卡面' },
  props.skillMovie?.url && { value: 'video', label: '技能演出' },
].filter(Boolean))
const activeHeroFrame = computed(() => heroFrames.value.some(frame => frame.value === heroFrame.value) ? heroFrame.value : heroFrames.value[0]?.value || 'portrait')
const requestedHeroFrame = computed(() => heroFrames.value.some(frame => frame.value === requestedFrame.value) ? requestedFrame.value : activeHeroFrame.value)
async function switchHeroFrame(frameId) {
  if (frameId === requestedHeroFrame.value && frameId === activeHeroFrame.value) return
  const token = ++frameSwitchSeq
  requestedFrame.value = frameId
  const status = props.assetStatus || {}, single = Boolean(props.card?.single_state)
  const urls = frameId === 'video' ? [] : frameId === 'landscape'
    ? [activeLandscapeState.value === 'awakened' ? awakenedLandscapeUrl.value : normalLandscapeUrl.value].filter(Boolean)
    : [!single && status.normal_portrait && normalPortraitUrl.value, status.awakened_portrait && awakenedPortraitUrl.value].filter(Boolean)
  if (urls.length) {
    frameSwitching.value = true
    try { await Promise.all(urls.map(preloadImage)) }
    finally { if (token === frameSwitchSeq) frameSwitching.value = false }
  }
  if (token !== frameSwitchSeq) return
  frameReady.value = true
  heroFrame.value = frameId
}
const stage = computed(() => {
  const status = props.assetStatus || {}, single = Boolean(props.card?.single_state)
  if (activeHeroFrame.value === 'video') return { layout: 'video', items: [] }
  if (activeHeroFrame.value === 'landscape' && activeLandscapeState.value) {
    const awakened = activeLandscapeState.value === 'awakened'
    return { layout: 'landscape', items: [{ src: awakened ? awakenedLandscapeUrl.value : normalLandscapeUrl.value, label: awakened ? '特训后横图' : '普通横图', landscape: true }] }
  }
  const portraits = [
    !single && status.normal_portrait && { src: normalPortraitUrl.value, label: '普通卡面', caption: '普通' },
    status.awakened_portrait && { src: awakenedPortraitUrl.value, label: single ? '卡面' : '特训后卡面', caption: single ? '' : '特训后' },
  ].filter(Boolean)
  if (portraits.length) return { layout: portraits.length > 1 ? 'pair' : 'single', items: portraits }
  const icons = props.card ? [
    !single && status.normal_icon && { src: getCardIconUrl(props.card.resource_id, false), label: '普通缩略图', caption: '普通', thumbnail: true },
    status.awakened_icon && { src: getCardIconUrl(props.card.resource_id, true), label: '缩略图', caption: single ? '' : '特训后', thumbnail: true },
  ].filter(Boolean) : []
  return { layout: icons.length > 1 ? 'pair' : 'single', items: icons }
})
const attributeKey = computed(() => attributeKeyOf(props.card?.gameplay?.attribute?.name))

const portraitIndex = ref(0)
const portraitOptions = [{ value: 0, label: '普通' }, { value: 1, label: '特训后' }]
const seriesExpanded = ref(false)
const voiceTab = ref('all')
const voiceOptions = computed(() => {
  const card = props.card
  const groups = [
    { value: 'card', label: '卡面台词', count: [!card?.single_state && card?.texts?.normal?.trim(), card?.texts?.awakened, hasExtraText.value].filter(Boolean).length },
    { value: 'home', label: '首页触摸', count: card?.home_voice_cues?.length || 0 },
    { value: 'live', label: '演出语音', count: displayOperationalVoiceCues.value.length },
  ].filter(group => group.count)
  return [{ value: 'all', label: '全部', count: groups.reduce((n, group) => n + group.count, 0) }, ...groups]
})
const previewDialog = ref(null)
const pendingPreview = ref(null)
function requestPreview(cue) {
  pendingPreview.value = cue
  previewDialog.value.showModal()
}
function confirmPreview() {
  const cue = pendingPreview.value
  previewDialog.value.close()
  if (cue) emit('preview-voice', cue)
}

const detailRoot = ref(null)
// Arriving from a home touch voice marks its row, then lets go: the mark says "this one", it is not a selection, so it fades
// back to an ordinary row after a moment instead of staying lit for the rest of the visit.
const FOCUS_HOLD_MS = 2400
const arrivedVoice = ref('')
let arrivedTimer = 0
let stopCardPrefetch = () => {}
onBeforeUnmount(() => { frameSwitchSeq += 1; frameSwitching.value = false; clearTimeout(arrivedTimer); stopCardPrefetch() })
watch(() => [props.card?.resource_id, props.assetStatus, framedPortrait.value, activeHeroFrame.value, activeLandscapeState.value], () => {
  stopCardPrefetch()
  const id = props.card?.resource_id
  const status = props.assetStatus || {}
  if (!id) return
  // Warm both alternate states AND the opposite frame (landscape <-> portrait) during idle time
  // so toggling between 16:9 landscape and 4:5 portrait cards resolves from cache without grey flash.
  const alternateUrls = []
  if (status.normal_landscape) alternateUrls.push(getCardLandscapeUrl(id, false))
  if (status.awakened_landscape) alternateUrls.push(getCardLandscapeUrl(id, true))
  if (!props.card?.single_state && status.normal_portrait) {
    alternateUrls.push(getCardPortraitUrl(id, false, framedPortrait.value))
    alternateUrls.push(getCardPortraitUrl(id, false, !framedPortrait.value))
  }
  if (status.awakened_portrait) {
    alternateUrls.push(getCardPortraitUrl(id, true, framedPortrait.value))
    alternateUrls.push(getCardPortraitUrl(id, true, !framedPortrait.value))
  }
  stopCardPrefetch = scheduleImagePrefetch(alternateUrls)
}, { immediate: true })
watch(() => [props.card?.resource_id, props.focusVoice], async ([, voice]) => {
  clearTimeout(arrivedTimer)
  arrivedVoice.value = voice || ''
  if (!voice) return
  voiceTab.value = 'all'
  arrivedTimer = setTimeout(() => { arrivedVoice.value = '' }, FOCUS_HOLD_MS)
  await nextTick()
  // Center it inside this page's own scroller only: scrollIntoView would also scroll the overflow-hidden document,
  // pushing the whole shell up where the reader cannot scroll it back.
  const box = detailRoot.value, row = box?.querySelector(`[data-voice-cue="${CSS.escape(voice)}"]`)
  if (!row) return
  const offset = row.getBoundingClientRect().top - box.getBoundingClientRect().top
  box.scrollTop += offset - (box.clientHeight - row.offsetHeight) / 2
}, { immediate: true, flush: 'post' })

const skillMovieMegabytes = computed(() => ((props.skillMovie?.bytes || 0) / 1e6).toFixed(1))
watch(() => props.card?.resource_id, () => {
  frameSwitchSeq += 1
  frameSwitching.value = false
  frameReady.value = false
  voiceTab.value = 'all'
  portraitIndex.value = 0
  seriesExpanded.value = false
  if (previewDialog.value?.open) previewDialog.value.close()
  selectedSkillLevel.value = props.card?.gameplay?.skill?.levels?.[0]?.level || 1
  heroState.value = props.card?.single_state ? 'awakened' : 'normal'
  heroFrame.value = 'landscape'
  requestedFrame.value = 'landscape'
}, { immediate: true })

const selectedSkill = computed(() => props.card?.gameplay?.skill?.levels
  ?.find(level => level.level === selectedSkillLevel.value) || null)

const parameterRows = computed(() => {
  const gameplay = props.card?.gameplay
  if (!gameplay) return []
  return [
    { label: 'Appeal', ...gameplay.appeal, total: true },
    { label: 'Vo', ...(gameplay.parameters?.vocal || {}) },
    { label: 'Da', ...(gameplay.parameters?.dance || {}) },
    { label: 'Vi', ...(gameplay.parameters?.visual || {}) },
  ]
})

// Costume icons are client files for 660 of 690 models; a missing one falls back to the shirt glyph.
const failedCostumeIcons = ref(new Set())
const visibleCostumes = computed(() => presentCardCostumeGroups(props.card?.costume_relations,
  costume => archiveText('costume', costume.description, 'description')).map(group => ({
    ...group, flavor: presentCardCostumeFlavor(group.description, group.sourceDescription),
  })))

// Many skills are named after their own category; the tag only speaks when it adds something.
const distinctLabel = (name, label) => label && label.replace(/\s+/gu, '') !== String(name || '').replace(/\s+/gu, '') ? label : ''
const centerSkillName = computed(() => archiveText('center-skill', props.card?.gameplay?.center_skill?.name))
const centerSkillCategory = computed(() => distinctLabel(centerSkillName.value,
  archiveText('center-skill', props.card?.gameplay?.center_skill?.category?.name)))
const skillName = computed(() => archiveText('skill', props.card?.gameplay?.skill?.name))
const skillIconUrl = computed(() => skillCategoryIconUrl(props.card?.gameplay?.skill?.category?.icon))
const skillCategory = computed(() => distinctLabel(skillName.value,
  archiveText('skill-category', props.card?.gameplay?.skill?.category?.name)))

const resolvedLimitbreakMaterial = computed(() => {
  const item = props.limitbreakMaterial, id = props.card?.limitbreak_item_id
  // A delayed or unmapped context must never navigate to another card's item.
  return Number.isInteger(id) && id > 0 && item?.referenceStatus === 'resolved-entity' &&
    item.kind === 'item' && item.id === id && item.key === `item:${id}` &&
    typeof item.nameJa === 'string' && item.nameJa.trim()
    ? item : null
})
const materialName = computed(() => {
  const name = resolvedLimitbreakMaterial.value?.nameJa || props.card?.limitbreak_item?.name
  return name ? archiveText('item', name) : ''
})
const limitbreakImageFailed = ref(false)
watch(() => [props.card?.resource_id, resolvedLimitbreakMaterial.value?.key, resolvedLimitbreakMaterial.value?.image?.url],
  () => { limitbreakImageFailed.value = false })

function onLimitbreakImageError(event) {
  if (event.target?.getAttribute('src') === resolvedLimitbreakMaterial.value?.image?.url) limitbreakImageFailed.value = true
}

function formatDate(timestamp) {
  if (!Number.isFinite(timestamp)) return 'unknown'
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tokyo' })
    .format(new Date(timestamp * 1000))
}

function formatNumber(value) {
  return Number.isFinite(value) ? new Intl.NumberFormat('zh-CN').format(value) : '—'
}

const lightboxItems = computed(() => {
  if (!props.card) return []
  const title = displayCardTitle.value
  const items = []
  if (!props.card.single_state && props.assetStatus?.normal_portrait) {
    items.push({ label: `${title} · 普通${framedPortrait.value ? '带框' : '无框'}`, src: normalPortraitUrl.value })
  }
  if (props.assetStatus?.awakened_portrait) {
    items.push({
      label: `${title} · ${props.card.single_state ? '单卡面' : '特训后'}${framedPortrait.value ? '带框' : '无框'}`,
      src: awakenedPortraitUrl.value,
    })
  }
  if (props.assetStatus?.normal_landscape) {
    items.push({ label: `${title} · 普通横图`, src: normalLandscapeUrl.value })
  }
  if (props.assetStatus?.awakened_landscape) {
    items.push({ label: `${title} · 特训后横图`, src: awakenedLandscapeUrl.value })
  }
  return items
})

const assetRows = computed(() => presentCardAssetRows(props.card, props.assetStatus))

function voiceUrl(cue) {
  return cue ? getVoiceUrl(`${cue}.m4a`) : ''
}

function openLightbox(src) {
  const index = lightboxItems.value.findIndex(item => item.src === src)
  if (index < 0) return
  lightboxIndex.value = index
  lightboxOpen.value = true
}

function eventScopeLabel(event) {
  if (event.event_scope === 'fixed_unit_event') return '固定组合团活关联卡'
  if (event.event_scope === 'attribute_event') return `${event.attribute} 属性团曲关联卡`
  return '跨组合团活关联卡'
}

const ACQUISITION_LABELS = { mission: '活动任务报酬', exchange: '活动兑换报酬' }
const acquisitionEvidence = entry => entry.basis === 'wiki'
  ? 'Wikiwiki 活动限定報酬'
  : entry.source ? '活动报酬表，已与 Wikiwiki 限定報酬核对' : '活动报酬表'
const acquisitionSources = computed(() => {
  const sources = [...(props.acquisition?.events || []).map(entry => entry.source), props.acquisition?.mission?.source,
    props.gashaRelation?.evidence_level === 'curated' ? props.gashaRelation.source : null]
  return [...new Map(sources.filter(source => source?.url).map(source => [source.url,
    { url: source.url, title: source.title.includes('Wikiwiki') ? source.title : `Wikiwiki · ${source.title}` }])).values()]
})

const relationItems = computed(() => {
  const items = []
  const acquired = props.acquisition?.events || []
  for (const entry of acquired) {
    items.push({
      id: `event-${entry.event_id}`,
      kind: 'event',
      label: ACQUISITION_LABELS[entry.methods[0]?.kind] || '活动报酬',
      title: eventText(entry.title),
      meta: entry.methods.map(method => method.label).join(' · '),
      evidence: acquisitionEvidence(entry),
      statusLabel: '已建档',
      payload: { event_id: entry.event_id, event_code: entry.event_code, title: entry.title },
    })
  }
  if (props.acquisition?.mission) {
    const mission = props.acquisition.mission
    items.push({
      id: `mission-${mission.startAt}`,
      kind: 'mission',
      label: '限时任务报酬',
      title: mission.title,
      meta: `${formatDate(mission.startAt)} 起 · ${mission.label}`,
      evidence: 'Wikiwiki 过往公告',
      statusLabel: '参考关系',
      actionable: false,
    })
  }
  // The release-time relation stays only when no reward record names the same event.
  if (props.eventRelation && !acquired.some(entry => String(entry.event_code) === String(props.eventRelation.event_code))) {
    items.push({
      id: `event-${props.eventRelation.event_id}`,
      kind: 'event',
      label: eventScopeLabel(props.eventRelation),
      title: eventText(props.eventRelation.title),
      meta: '同期发布且角色参演；获得方式待确认',
      evidence: props.eventRelation.relation_type,
      statusLabel: props.eventRelation.exists ? '可播放' : '缺少剧情',
      resource: props.eventRelation.file,
      payload: props.eventRelation,
    })
  }
  if (props.gashaRelation) {
    items.push({
      id: `gasha-${props.gashaRelation.announcement_id}`,
      kind: 'gasha',
      label: '卡池 Pickup',
      title: gashaText(props.gashaRelation.title) || '卡池名称待确认',
      meta: `${formatDate(props.gashaRelation.start_at)} · ${props.gashaRelation.evidence_level === 'curated' ? '卡池公告列出的新卡' : '推定关联，获得方式待确认'}`,
      evidence: props.gashaRelation.evidence_level === 'curated' ? 'Wikiwiki 卡池公告' : props.gashaRelation.relation_type,
      statusLabel: '已建档',
      payload: props.gashaRelation,
    })
  }

  return items
})

function openRelation(item) {
  if (item.kind === 'event') emit('open-event', item.payload)
  else if (item.kind === 'gasha') emit('open-gasha', item.payload)
}

</script>

<style scoped>
.is-pending { position: relative; color: transparent; user-select: none; }
.voice-copy p.is-pending::before { content: "正在载入文本…"; position: absolute; top: 0; left: 0; color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-regular); white-space: nowrap; }
/* A single reading column for artwork, voices, related stories and the game archive. */
.list-screen { height: 100%; padding: 0; overflow-x: hidden; overflow-y: auto; background: var(--gs-paper); }
.card-detail { container: card-detail / inline-size; display: grid; gap: var(--gs-space-7); min-width: 0; box-sizing: border-box; grid-template-columns: minmax(0, 1fr); max-width: 960px; margin: 0 auto; padding: var(--gs-space-8) var(--gs-space-8) var(--gs-space-9); color: var(--gs-ink); font-family: var(--gs-font-body); font-size: var(--gs-text-body); }
.card-detail button, .card-detail select { font-family: inherit; }
.card-detail button:focus-visible, .card-detail select:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }

/* Hero: a stage that shows the artwork at once, then the identity beneath it.
   Use the native 4:5 portrait and 15:8 landscape proportions without cropping. */
.card-hero { display: grid; gap: var(--gs-space-5); min-width: 0; }
.card-stage { position: relative; display: grid; gap: 12px; min-width: 0; margin: 0; }
.card-stage-pending { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; animation: gs-fade-in var(--gs-motion-exit) var(--gs-ease-out) var(--gs-pending-delay) both; }
@media (prefers-reduced-motion: reduce) { .card-stage-pending { animation: none; } }
.card-stage-rail { display: grid; grid-template-columns: repeat(var(--stage-count, 1), minmax(0, 1fr)); gap: 12px; min-width: 0; }
/* Fit the mount to one portrait. Keep the controls outside the artwork. */
.is-single .card-stage { width: min(100%, clamp(360px, 52svh, 512px)); justify-self: center; }
.is-single .card-stage-controls { justify-content: center; }
.card-stage-art { position: relative; display: grid; gap: var(--gs-space-3); justify-items: center; min-width: 0; padding: 0; border: 0; background: none; color: var(--gs-ink-3); font: inherit; cursor: zoom-in; }
.card-stage-art:disabled { cursor: default; }
.card-stage-frame { position: relative; display: block; width: 100%; aspect-ratio: 4 / 5; border-radius: var(--gs-radius-media); background: var(--gs-line); overflow: hidden; box-shadow: var(--gs-shadow-1); }
.card-stage-frame :deep(img) { display: block; width: 100%; height: 100%; object-fit: contain; }
.card-stage-art.is-landscape .card-stage-frame { aspect-ratio: 15 / 8; }
.card-stage-frame > svg { position: absolute; right: var(--gs-space-3); bottom: var(--gs-space-3); padding: 6px; width: 30px; height: 30px; border-radius: var(--gs-radius-control); background: rgb(19 33 58 / 64%); color: var(--gs-chrome-ink-active); opacity: 0; transition: opacity var(--gs-motion-feedback) var(--gs-motion-ease); }
.card-stage-art:hover .card-stage-frame > svg, .card-stage-art:focus-visible .card-stage-frame > svg { opacity: 1; }
.card-stage-caption { position: absolute; top: 10px; left: 10px; background: rgb(19 33 58 / 76%); padding: 4px 8px; color: var(--gs-chrome-ink-active); border-radius: var(--gs-radius-control); font-size: var(--gs-text-meta); }
.card-stage-swap-enter-active { transition: opacity var(--gs-motion-feedback) var(--gs-ease-out); }
.card-stage-swap-leave-active { transition: opacity var(--gs-motion-page) var(--gs-ease-in); }
.card-stage-swap-enter-from, .card-stage-swap-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .card-stage-swap-enter-active, .card-stage-swap-leave-active { transition: none; } }
.card-stage-missing { display: grid; place-items: center; gap: var(--gs-space-3); aspect-ratio: 16 / 9; border-radius: var(--gs-radius-media); background: var(--gs-line); color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.card-stage-controls :deep(.gs-segmented) { flex: none; }
.card-stage-controls { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.portrait-switch { display: none; }
.stage-film { min-width: 0; }
.stage-film small { display: block; margin-top: 8px; color: var(--gs-ink-2); font-size: var(--gs-text-meta); }
.card-stage-external { margin-left: auto; display: inline-flex; align-items: center; gap: var(--gs-space-1); min-height: var(--gs-control-normal); padding: 0 var(--gs-space-3); border: 0; border-radius: var(--gs-radius-control); background: var(--gs-surface); box-shadow: var(--gs-shadow-1); color: var(--gs-ink-2); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); text-decoration: none; }
.card-stage-external::after { content: "↗"; font-size: var(--gs-text-meta); }
.card-stage-external:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
@media (hover: hover) and (pointer: fine) {
  .card-stage-external:hover { background: var(--gs-hover); color: var(--gs-ink); }
}

/* Keep numeric game data out of the title and provenance area. */
.card-identity { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 36%); gap: 16px; align-items: center; min-width: 0; }
.card-heading, .card-facts { display: grid; gap: var(--gs-space-4); align-content: start; min-width: 0; }
.card-facts { gap: var(--gs-space-5); }
.card-marks { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--gs-space-3) var(--gs-space-5); }
.card-rarity { font-family: var(--gs-font-stage); font-size: var(--gs-text-title); font-style: italic; font-weight: var(--gs-weight-bold); line-height: 1; letter-spacing: .02em; }
.card-attribute { display: inline-flex; align-items: center; gap: var(--gs-space-2); color: var(--gs-ink-2); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); }
.card-attribute::before { content: none; flex: none; width: 18px; height: 18px; background: var(--attr-icon) center / contain no-repeat; }
.card-attribute[data-attribute="physical"] { --attr-icon: var(--gs-attr-icon-physical); color: var(--gs-attr-physical); }
.card-attribute[data-attribute="intelli"] { --attr-icon: var(--gs-attr-icon-intelli); color: var(--gs-attr-intelli); }
.card-attribute[data-attribute="mental"] { --attr-icon: var(--gs-attr-icon-mental); color: var(--gs-attr-mental); }
.card-attribute:is([data-attribute="physical"], [data-attribute="intelli"], [data-attribute="mental"])::before { content: ""; }
.card-raw-candidate { color: var(--gs-critical); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-semibold); }
.card-identity h3 { margin: 0; font-size: var(--gs-text-title); font-weight: var(--gs-weight-bold); line-height: 1.3; overflow-wrap: anywhere; text-wrap: balance; }
.card-original-title { margin: calc(-1 * var(--gs-space-2)) 0 0; color: var(--gs-ink-3); font-size: var(--gs-text-body); }
.card-identity :deep(.card-owner) { padding: var(--gs-space-3); border: 0; border-radius: var(--gs-radius-panel); background: var(--gs-current-bg); box-shadow: var(--gs-current-shadow); }
.card-facts { justify-self: end; width: min(100%, 260px); }
.provenance { min-width: 0; border-top: 1px solid var(--gs-line); }
.source-index { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; width: 100%; min-height: var(--gs-control-normal); padding: 9px 0; border: 0; background: transparent; color: var(--gs-ink-3); text-align: left; font-size: var(--gs-text-meta); overflow-wrap: anywhere; }
.source-index strong { color: var(--gs-ink-2); font-weight: var(--gs-weight-semibold); }
.source-index small { font-size: inherit; }
button.source-index { cursor: pointer; }
@media (hover: hover) { button.source-index:hover strong { text-decoration: underline; } }
.relation-sources { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-2) var(--gs-space-5); margin: var(--gs-space-4) 0 0; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }


/* Sections */
.card-detail-section { display: grid; gap: var(--gs-space-5); min-width: 0; }

.card-detail-section > h4 { display: flex; align-items: baseline; flex-wrap: wrap; gap: var(--gs-space-3); margin: 0; font-size: var(--gs-text-section); }
.card-detail-section h4 small, .game-archive summary small { font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); color: var(--gs-ink-3); letter-spacing: .09em; }
.release-series, .voice-archive, .game-archive { min-width: 0; border-radius: var(--gs-radius-panel); background: var(--gs-surface); box-shadow: var(--gs-current-shadow); }
.release-series { padding: var(--gs-space-4); }
.series-heading { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-2); margin-bottom: var(--gs-space-3); font-size: var(--gs-text-ui); }
.series-heading strong { overflow-wrap: anywhere; }
.series-heading button { flex: none; padding: 0 8px; min-height: var(--gs-control-normal); border: 0; border-radius: var(--gs-radius-control); background: var(--gs-paper-2); color: var(--gs-ink-2); cursor: pointer; }
.release-series-cards { display: flex; min-width: 0; gap: var(--gs-space-2); padding: var(--gs-space-1); overflow-x: auto; overscroll-behavior-inline: contain; scrollbar-width: thin; }
.release-series-cards.expanded { flex-wrap: wrap; }
.release-series-cards button { flex: 0 0 74px; min-width: 0; padding: var(--gs-space-2); border: 0; border-radius: var(--gs-radius-control); background: none; color: var(--gs-ink-2); cursor: pointer; }
.release-series-cards button.current { background: var(--gs-current-bg); box-shadow: var(--gs-current-shadow); color: var(--gs-ink); }
.release-series-cards button:disabled { cursor: default; }
/* Preserve the archived series-icon crop and its established 74px entry width. */
.release-series-cards img { display: block; width: 62px; height: 62px; margin-inline: auto; border-radius: var(--gs-radius-media); background: var(--gs-line); object-fit: cover; }
.release-series-cards span { display: block; margin-top: var(--gs-space-2); font-size: var(--gs-text-meta); text-align: center; overflow-wrap: anywhere; }
@media (hover: hover) { .release-series-cards button:hover:not(:disabled):not(.current) { background: var(--gs-hover); } }

/* Abilities and skills */
.gameplay-layout { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, .95fr); gap: var(--gs-space-8); }
.parameter-panel, .skill-panel { min-width: 0; }
.parameter-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-variant-numeric: tabular-nums; }
.parameter-table th, .parameter-table td { padding: var(--gs-space-3) 0; border-bottom: 1px solid var(--gs-line); text-align: right; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-regular); }
.parameter-table td { font-family: var(--gs-font-stage); font-size: var(--gs-text-subtitle); }
.parameter-table thead th { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.parameter-table th:first-child { text-align: left; }
.parameter-table tbody th { color: var(--gs-ink-2); }
.parameter-table tr.total th, .parameter-table tr.total td { color: var(--gs-ink); font-weight: var(--gs-weight-bold); }
.skill-panel { display: grid; align-content: start; }
.skill-row { display: grid; gap: var(--gs-space-2); padding: var(--gs-space-4) 0; border-bottom: 1px solid var(--gs-line); }
.skill-row:first-child { padding-top: 0; }
.skill-row strong { font-size: var(--gs-text-subtitle); font-weight: var(--gs-weight-semibold); line-height: 1.4; overflow-wrap: anywhere; }
.skill-row p { margin: 0; color: var(--gs-ink-2); line-height: 1.7; overflow-wrap: anywhere; }
.skill-heading { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: var(--gs-space-4); min-width: 0; }
.skill-title { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-1) var(--gs-space-3); min-width: 0; }
.skill-icon { display: block; flex: none; width: 18px; height: 18px; object-fit: contain; }
/* The kind sits above its name as a small eyebrow, so the name itself is never prefixed. */
.skill-kind { flex-basis: 100%; color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); line-height: 1.5; }
/* The game's own skill-category colour, kept as a small semantic mark when no sprite icon is shown. */
.skill-category { display: inline-flex; align-items: center; gap: var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); }
.skill-category::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: var(--skill-category-color, var(--gs-mint)); }
.skill-category.has-icon::before { display: none; }
.skill-level-stepper { display: inline-flex; flex: none; align-items: center; }
.skill-level-stepper button { display: grid; place-items: center; width: var(--gs-control-touch); height: var(--gs-control-touch); padding: 0; border: 0; border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink-2); cursor: pointer; }
.skill-level-stepper button:disabled { color: var(--gs-ink-3); opacity: .4; cursor: default; }
.skill-level-stepper output { min-width: 3.5em; color: var(--gs-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); font-variant-numeric: tabular-nums; text-align: center; }
.limitbreak-item-row { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: var(--gs-space-4); padding: var(--gs-space-4) 0; border-bottom: 1px solid var(--gs-line); color: var(--gs-ink-3); }
.limitbreak-item-row small { display: block; margin-bottom: var(--gs-space-1); color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.limitbreak-item-row strong { color: var(--gs-ink); font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); overflow-wrap: anywhere; }
.limitbreak-item-row p { margin: var(--gs-space-2) 0 0; white-space: pre-wrap; color: var(--gs-ink-3); font-size: var(--gs-text-ui); line-height: 1.7; }
.limitbreak-item-resolved { grid-template-columns: minmax(0, 1fr); padding-bottom: 0; border-bottom: 0; }
/* Unified floating white item reference card on paper (matches event/gasha item cards). */
.limitbreak-item-open { display: grid; grid-template-columns: 56px minmax(0, 1fr) 16px; align-items: center; gap: var(--gs-space-4); width: 100%; min-height: var(--gs-control-touch); margin: 0; padding: var(--gs-space-3) var(--gs-space-4); border: 0; border-radius: var(--gs-radius-control); column-gap: 24px; --stub: 43px; color: var(--gs-ink-3); text-align: left; cursor: pointer; }
.limitbreak-item-image { display: grid; place-items: center; width: 56px; height: 56px; overflow: hidden; border-radius: var(--gs-radius-media); background: var(--gs-paper); color: var(--gs-mint-ink); }
.limitbreak-item-image img { display: block; width: 44px; height: 44px; object-fit: contain; }
.limitbreak-item-copy { display: grid; gap: 2px; min-width: 0; }
.limitbreak-item-copy strong { display: block; line-height: 1.45; }
.limitbreak-item-desc { color: var(--gs-ink-3); font-size: var(--gs-text-meta); line-height: 1.5; overflow-wrap: anywhere; }

/* Costumes */
.costume-list { display: grid; gap: var(--gs-space-4); min-width: 0; }
.costume-group { min-width: 0; color: var(--gs-ink-3); }
.costume-group-header { display: flex; align-items: center; gap: var(--gs-space-3); min-width: 0; }
.costume-group-header > svg { flex: 0 0 20px; }
.costume-group-title { min-width: 0; margin: 0; color: var(--gs-ink); font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); overflow-wrap: anywhere; }
.costume-flavor { margin: var(--gs-space-4) 0; white-space: pre-wrap; color: var(--gs-ink-2); font-size: var(--gs-text-body); line-height: 1.8; overflow-wrap: anywhere; }
.costume-setting-heading { display: block; margin-bottom: var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.costume-variants { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: var(--gs-space-3); margin-top: var(--gs-space-3); border-top: 1px dashed var(--gs-rule); padding-top: var(--gs-space-2); }
.costume-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) 16px; align-items: center; gap: 2px 10px; min-width: 0; padding: 8px 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; }
.costume-row .costume-thumb { grid-row: 1 / 4; width: 44px; height: 44px; }
.costume-row-go { grid-column: 3; grid-row: 1 / 4; }
.costume-use { grid-column: 2; }
button.costume-row { cursor: pointer; }
.costume-thumb { display: grid; place-items: center; width: 48px; height: 48px; overflow: hidden; border-radius: var(--gs-radius-field); background: var(--gs-surface); color: var(--gs-mint-ink); }
.costume-thumb img { display: block; width: 100%; height: 100%; object-fit: contain; }
.costume-variant-name { color: var(--gs-ink); font-size: var(--gs-text-ui); }
.costume-row-copy { display: grid; gap: var(--gs-space-1); min-width: 0; }
.costume-row-go { color: var(--gs-ink-3); }

.costume-use { color: var(--gs-ink-2); font-size: var(--gs-text-ui); white-space: nowrap; }
button.costume-row:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
@media (hover: hover) and (pointer: fine) { button.costume-row:hover { background: var(--gs-hover); } }
.costume-variant-name { color: var(--gs-ink-2); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); }
.costume-conditions { display: flex; flex-wrap: wrap; gap: var(--gs-space-1) var(--gs-space-3); min-width: 0; }
.costume-condition { color: var(--gs-ink-3); font-size: var(--gs-text-meta); overflow-wrap: anywhere; }

/* Card lines, voices and stories */
.reflowed-text { display: none; }
.voice-list, .scenario-link-list { display: grid; }
.voice-list { gap: 0; }
/* Unified voice rail across card text, home touch lines and voiced operational lines: copy left, single play button right. */
.voice-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--gs-space-4); padding: var(--gs-space-4) 0; border-bottom: 1px solid var(--gs-line); transition: background-color var(--gs-motion-sheet) var(--gs-ease-out), box-shadow var(--gs-motion-sheet) var(--gs-ease-out), padding-left var(--gs-motion-sheet) var(--gs-ease-out); }
.voice-row:first-child { padding-top: 0; }
.voice-row > .archive-voice { justify-self: end; }
.voice-row.is-focused { padding-left: var(--gs-space-4); background: var(--gs-selected-bg); box-shadow: inset 3px 0 0 var(--gs-selected-line); }
.voice-row > span { color: var(--gs-ink-3); font-size: var(--gs-text-meta); overflow-wrap: anywhere; }
.voice-copy { min-width: 0; }
.voice-row-head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-2) var(--gs-space-3); }
.voice-row-head strong { font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); }
.card-text-row .voice-row-head strong { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.voice-copy p { max-width: 44em; letter-spacing: .02em; text-wrap: pretty; line-break: strict; margin: var(--gs-space-2) 0 0; white-space: pre-wrap; color: var(--gs-ink-2); line-height: 1.8; }
.voice-copy p.card-line-quote { color: var(--gs-ink); line-height: 1.85; }
.voice-preview-inline, .scenario-link-btn { cursor: pointer; }
/* Inline Spine preview trigger beside the line title keeps the right-hand play column straight down the page. */
.voice-preview-inline { display: inline-flex; align-items: center; gap: var(--gs-space-1); min-height: var(--gs-control-compact); padding: 0 var(--gs-space-3); border: 0; border-radius: var(--gs-radius-control); background: var(--gs-btn-surface-bg); color: var(--gs-ink-2); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-medium); }
.voice-chip-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: var(--gs-space-3); }
.voice-chip { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-3); min-width: 0; min-height: var(--gs-control-touch); padding: var(--gs-space-2) var(--gs-space-3) var(--gs-space-2) var(--gs-space-4); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: var(--gs-surface); }
.voice-chip-label { min-width: 0; color: var(--gs-ink-2); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-medium); overflow-wrap: anywhere; }
.scenario-link-list { grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); gap: var(--gs-space-3); }
.scenario-link-btn { --stub: 60px; display: grid; grid-template-columns: 30px minmax(0, 1fr) 42px; align-items: center; gap: 14px; padding: 14px 10px; border: 0; border-radius: var(--gs-radius-panel); color: var(--gs-ink); text-align: left; font-size: var(--gs-text-body); }
.scenario-link-btn:disabled { color: var(--gs-ink-3); cursor: default; }
.scenario-icon { display: grid; flex: none; place-items: center; width: 32px; height: 32px; border-radius: var(--gs-radius-control); background: var(--gs-surface); color: var(--gs-ink-2); }
.scenario-copy { display: grid; gap: var(--gs-space-1); min-width: 0; }
.scenario-title { color: var(--gs-ink); font-weight: var(--gs-weight-semibold); overflow-wrap: anywhere; }
.scenario-copy small { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.scenario-go { display: grid; justify-items: center; gap: 4px; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
@media (hover: hover) and (pointer: fine) {
  .limitbreak-item-open:hover > svg { color: var(--gs-ink); }
  .voice-preview-inline:hover { background: var(--gs-hover); color: var(--gs-ink); }

  .scenario-link-btn:hover:not(:disabled) .scenario-go { color: var(--gs-ink); }
}

/* Maintainer asset checklist inside the sources disclosure */
.card-dev-meta { display: flex; flex-wrap: wrap; gap: var(--gs-space-2) var(--gs-space-6); margin: 0 0 var(--gs-space-3); }
.card-dev-meta div { display: inline-flex; align-items: baseline; gap: var(--gs-space-2); font-size: var(--gs-text-meta); }
.card-dev-meta dt { color: var(--gs-ink-3); }
.card-dev-meta dd { margin: 0; color: var(--gs-ink); font-family: monospace; }
.asset-status-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gs-space-2) var(--gs-space-6); margin: 0; }
.asset-status-grid div { display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; align-items: center; gap: var(--gs-space-3); min-width: 0; color: var(--gs-mint-ink); }
.asset-status-grid div.missing { color: var(--gs-ink-3); }
.asset-status-grid dt { overflow-wrap: anywhere; color: var(--gs-ink-2); font-size: var(--gs-text-meta); }
.asset-status-grid dd { margin: 0; font-size: var(--gs-text-meta); }

.voice-archive { padding: 0 var(--gs-space-4); }
.voice-archive :deep(.gs-tabs) { min-height: var(--gs-control-touch); }
.costume-source-labels, .voice-heading { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.voice-archive .voice-row { padding-block: var(--gs-space-4); }
.voice-archive .voice-chip { border: 0; background: var(--gs-paper); }
.voice-archive :deep(:is(.voice-row, .voice-chip):has(.media-toggle[aria-label="暂停"])) { background: color-mix(in srgb, var(--gs-mint) 7%, transparent); }
.voice-archive :deep(.media-toggle[aria-label="暂停"]) { color: var(--gs-ink); background: var(--gs-mint); }
.voice-chip-grid { padding-block: var(--gs-space-4); }
.voice-archive .voice-row-head strong { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.game-archive summary { display: flex; justify-content: space-between; align-items: center; gap: var(--gs-space-3); padding: var(--gs-space-5); cursor: pointer; list-style: none; }
.game-archive summary::-webkit-details-marker { display: none; }
.game-archive summary:focus-visible { outline: var(--gs-focus-ring) solid var(--gs-mint); }
.game-digest { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 8px; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.game-digest b { color: var(--gs-ink-2); }
.drawer-action { display: flex; align-items: center; gap: 4px; flex: none; color: var(--gs-ink-2); font-size: var(--gs-text-ui); }
.game-archive:not([open]) .drawer-action span:last-of-type, .game-archive[open] .drawer-action span:first-child { display: none; }
.game-archive[open] .drawer-action svg { transform: rotate(90deg); }
.gameplay-layout { padding: var(--gs-space-5); border-top: 1px solid var(--gs-line); }
.stat-heading { display: flex; justify-content: space-between; color: var(--gs-ink-2); font-size: var(--gs-text-ui); }
.skill-panel:has(.skill-row) { grid-column: 2; grid-row: 1 / 3; padding-left: 20px; border-left: 1px solid var(--gs-line); }
.skill-panel:not(:has(.skill-row)) { display: none; }
.limitbreak-item-row .no-skill { grid-column: 1 / -1; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.limitbreak-item-open { --ticket-paper: var(--gs-paper); }
.card-colophon { display: flex; flex-wrap: wrap; gap: 12px; align-items: baseline; justify-content: space-between; border-top: 1px solid var(--gs-line); padding-top: 14px; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.preview-confirm { width: min(400px, 90vw); padding: var(--gs-space-6); border: 0; border-radius: var(--gs-radius-panel); color: var(--gs-ink); background: var(--gs-surface); }
.preview-confirm::backdrop { background: rgb(19 33 58 / 40%); }
.preview-confirm form { display: flex; justify-content: end; gap: 10px; }
.preview-confirm button { min-height: var(--gs-control-touch); border: 0; border-radius: var(--gs-radius-control); padding: 0 14px; background: var(--gs-paper-2); color: var(--gs-ink); cursor: pointer; }
.preview-confirm button:last-child { background: var(--gs-action-bg); color: var(--gs-action-ink); }
@container card-detail (max-width: 760px) {
  .gameplay-layout { grid-template-columns: minmax(0, 1fr); gap: var(--gs-space-4); }
  .skill-panel:has(.skill-row) { grid-column: auto; grid-row: auto; padding: 0; border: 0; }
  .card-stage-controls :deep(.gs-segmented-option) { padding-inline: var(--gs-space-2); }
  .voice-row { grid-template-columns: minmax(0, 1fr) auto; gap: var(--gs-space-3); }
  .voice-chip-grid { grid-template-columns: minmax(0, 1fr); }
}
@container card-detail (max-width: 520px) {
  .card-identity, .is-pair .card-stage-rail { grid-template-columns: minmax(0, 1fr); }
  .card-facts { width: 100%; }
  .is-pair .card-stage-art:not(.current) { display: none; }
  .card-stage-controls .portrait-switch { display: inline-grid; }
  .card-stage-controls .card-stage-external { margin-left: 0; }
  .game-archive summary { align-items: start; padding: 14px; }
  .game-archive summary small { display: block; }
  .gameplay-layout, .release-series { padding: 12px; }
  .voice-archive { padding: 0 12px; }
  .voice-archive :deep(.gs-tabs) { gap: 12px; }
  .card-stage-controls :deep(.gs-segmented-option) { padding-inline: 7px; }
  .is-single .card-stage { width: 100%; }
}
@media (max-width: 760px) {
  .card-detail { gap: var(--gs-space-8); padding: var(--gs-space-5) var(--gs-space-5) var(--gs-space-9); }

  .card-identity h3 { font-size: var(--gs-text-section); }
  .authored-text { display: none; }
  .reflowed-text { display: inline; }
  .card-stage-external { position: relative; }
  .card-stage-external::before { content: ""; position: absolute; inset: -4px 0; }
  .asset-status-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) { .card-stage-frame > svg { transition: none; } }
</style>
