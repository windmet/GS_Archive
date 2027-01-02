<template>
  <section class="story-catalog story-page" data-archive-scroll-container>
    <div class="story-mode"><GsSegmented :model-value="mode" aria-label="故事浏览方式"
      :options="[{ value: 'portal', label: '分类入口' }, { value: 'search', label: '全部检索' }]"
      @update:model-value="emit('update:mode', $event)" /></div>
    <div v-if="mode === 'portal' && domain === 'main'" class="main-domain-landing">
      <header class="story-head">
        <h2 class="shell-named">主线剧情</h2>
        <ul class="story-footprint" aria-label="主线剧情收录">
          <li><b>{{ count(mainDomain?.meta?.collectionCount) }}</b>章</li>
          <li><b>{{ count(mainDomain?.meta?.chapterCount) }}</b>话</li>
          <li><b>{{ count(mainDomain?.meta?.logicalEntryCount) }}</b>段剧情</li>
        </ul>
      </header>

      <section class="story-section" aria-label="章节">
        <div class="story-tiles">
          <button
            v-for="(collection, index) in mainDomain?.collections || []"
            :key="collection.id"
            class="story-tile"
            :class="{ placeholder: collection.isPlaceholder }"
            :disabled="collection.isPlaceholder"
            @click="browse('main', collection.masterId)"
          >
            <span class="story-tile-media">
              <img
                v-if="!collection.isPlaceholder && index < 2"
                :src="mainVisual(index)"
                :alt="collection.title"
                class="main-art" :style="mainArtStyle(index)"
                loading="eager" :fetchpriority="index === 0 ? 'high' : 'auto'"
                width="1456" height="553"
              />
              <span v-else aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
            </span>
            <span class="story-tile-copy">
              <strong>{{ presentProducerAddressingText(collection.title) }}</strong>
              <small v-if="collection.chapterCount">{{ collection.chapterCount }} 话 · {{ collection.logicalEntryCount }} 段剧情</small>
              <small v-else>未公开 · 尚无已发布话目</small>
            </span>
          </button>
        </div>
      </section>
    </div>

    <div v-else-if="mode === 'portal' && domain === 'extra'" class="extra-domain-landing">
      <header class="story-head">
        <h2 class="shell-named">额外剧情</h2>
        <ul class="story-footprint" aria-label="额外剧情收录">
          <li><b>{{ count(extraDomain?.meta?.officialCollectionCount) }}</b>部官方企划</li>
          <li><b>{{ count(supplementaryExtraCards.length) }}</b>部补充特别篇</li>
          <li><b>{{ count(extraDomain?.meta?.logicalEntryCount) }}</b>章</li>
        </ul>
        <p class="story-lede">集中收录主线与通常活动之外的官方特别篇章：包括 GROWING FES 卡池联动、1 周年纪念企划、元旦新年贺词、愚人节企划与 ProMi 线下活动后夜谈。</p>
      </header>

      <section class="story-section" aria-labelledby="extra-domain-heading">
        <div class="story-section-head">
          <h3 id="extra-domain-heading">官方 Extra Story</h3>
          <small>{{ officialExtraCards.length }} 部作品</small>
        </div>
        <div v-for="group in groupedOfficialExtraCards" :key="group.id" class="extra-group">
          <h4 class="extra-group-title">{{ group.label }} <small>{{ group.cards.length }} 部</small></h4>
          <div class="story-rows">
            <button
              v-for="card in group.cards"
              :key="card.id"
              class="story-row extra-row"
              @click="browse('extra', card.masterId)"
            >
              <span class="story-row-thumb">
                <img v-if="card.bannerUrl" :src="card.bannerUrl" alt=""
                  :loading="group.id === 'fes' ? 'eager' : 'lazy'"
                  :decoding="group.id === 'fes' ? 'auto' : 'async'" />
                <BookOpen v-else :size="20" aria-hidden="true" />
              </span>
              <span class="story-row-copy">
                <strong>{{ card.title }}</strong>
                <p v-if="extraSummary(card)">{{ extraSummary(card) }}</p>
                <small>{{ extraMeta(card) }}</small>
              </span>
              <ChevronRight :size="18" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <section v-if="supplementaryExtraCards.length" class="story-section" aria-labelledby="extra-supplementary-heading">
        <div class="story-section-head">
          <h3 id="extra-supplementary-heading">其他特别剧情记录</h3>
          <small>{{ supplementaryExtraCards.length }} 部作品</small>
        </div>
        <p class="story-note">以下特别剧情来自客户端游戏主数据（愚人节限定企划、线下活动联动），未列入站外百科的「Extra Story」总表，作为补充档案一并收录。</p>
        <div class="story-rows">
          <button
            v-for="card in supplementaryExtraCards"
            :key="card.id"
            class="story-row extra-row"
            @click="browse('extra', card.masterId)"
          >
            <span class="story-row-thumb">
              <img v-if="card.bannerUrl" :src="card.bannerUrl" alt="" loading="lazy" decoding="async" />
              <BookOpen v-else :size="20" aria-hidden="true" />
            </span>
            <span class="story-row-copy">
              <strong>{{ card.title }}</strong>
              <p v-if="extraSummary(card)">{{ extraSummary(card) }}</p>
              <small>{{ extraCategoryLabel(card) }} · {{ extraMeta(card) }}</small>
            </span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>

    <div v-else-if="mode === 'portal' && domain === 'birthday'" class="birthday-domain-landing">
      <header class="story-head">
        <h2 class="shell-named">生日档案</h2>
        <ul class="story-footprint" aria-label="生日档案收录">
          <li><b>{{ count(birthdayDomain?.meta?.collectionCount) }}</b>组档案</li>
          <li><b>{{ count(birthdayDomain?.meta?.logicalEntryCount) }}</b>篇剧情</li>
          <li>其中<b class="inline-count">{{ count(birthdayDomain?.meta?.crossDomainSharedFileCount) }}</b>篇与个人剧情共享开场</li>
        </ul>
      </header>

      <section class="story-section" aria-label="生日档案分类">
        <GsTabs v-model="birthdayTab" aria-label="生日档案视角"
          :options="[{value:'idol',label:'偶像生日 ' + count(idolBirthdayCards.length || null)}, {value:'producer',label:'制作人生日 ' + count((producerCommonCards.length + producerCharacterCards.length) || null)}]" />

        <div v-if="birthdayTab === 'idol'" class="story-rows">
          <button
            v-for="card in idolBirthdayCards"
            :key="card.id"
            class="story-row birthday-row"
            @click="browse('birthday', card.subject.code)"
          >
            <ArchiveIdolAvatar v-if="card.subject.kind === 'idol'" :idol-code="card.subject.code" ring="identity" :size="40" decorative />
            <span v-else class="birthday-mark" aria-hidden="true"><Cake :size="18" /></span>
            <span class="story-row-copy">
              <strong>{{ birthdayName(card) }}</strong>
              <small>{{ idolBirthdayCardMeta(card) }}</small>
            </span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
        </div>

        <template v-else>
          <!-- Top staff opening: 山村贤 common producer-birthday rows -->
          <div v-if="producerCommonCards.length" class="producer-section producer-opening">
            <div class="story-section-head">
              <h3>事务员开场</h3>
              <small>山村贤引导 · {{ producerCommonCards[0].subject.kind === 'shared' ? '公共篇' : '事务所' }}</small>
            </div>
            <div v-for="card in producerCommonCards" :key="card.id" class="producer-opening-body">
              <div v-if="producerDetailState(card.subject.code).loading" class="producer-loading" role="status">正在读取开场…</div>
              <div v-else-if="producerDetailState(card.subject.code).error" class="producer-loading" role="status">
                开场暂时无法读取。<button type="button" class="story-more" @click="ensureProducerDetail(card.subject.code, true)">重试</button>
              </div>
              <ul v-else-if="producerDetailRows(card.subject.code).length" class="producer-entry-list">
                <li v-for="row in producerDetailRows(card.subject.code)" :key="row.chapter.id" class="producer-entry-row">
                  <button
                    type="button"
                    class="producer-entry-main"
                    :aria-label="`阅读 ${row.heading}`"
                    @click="readProducerRow(card.subject.code, row)"
                  >
                    <ArchiveIdolAvatar
                      v-if="row.hasKen"
                      idol-code="101ken"
                      ring="none"
                      :size="30"
                      decorative
                    />
                    <span v-else class="birthday-mark producer-mark-sm" aria-hidden="true"><Cake :size="16" /></span>
                    <span class="producer-entry-copy">
                      <strong>{{ row.heading }}</strong>
                      <p class="producer-entry-quote" :lang="row.opening.locale" :class="{ 'is-pending': row.opening.pending }">{{ row.opening.text }}</p>
                      <small>{{ row.meta }}</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    class="story-icon-action"
                    :disabled="!row.episode?.exists"
                    :aria-label="`播放 ${row.heading}`"
                    title="播放演出"
                    @click="playProducerRow(card.subject.code, row)"
                  >
                    <Play :size="16" fill="currentColor" />
                  </button>
                </li>
              </ul>
              <button
                v-else
                type="button"
                class="story-row birthday-row"
                @click="emit('browse', { domain: 'birthday', section: card.subject.code, startFile: card.producerFile })"
              >
                <span class="birthday-mark" aria-hidden="true"><Cake :size="18" /></span>
                <span class="story-row-copy">
                  <strong>{{ birthdayName(card) }}</strong>
                  <small>{{ card.subject.kind === 'shared' ? '公共篇' : '事务所' }} · {{ card.producerEntryCount }} 篇问候</small>
                </span>
                <ChevronRight :size="18" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div class="producer-toolbar">
            <label class="producer-search">
              <Search :size="16" aria-hidden="true" />
              <input
                v-model="producerQuery"
                type="search"
                placeholder="搜索偶像或组合…"
                aria-label="搜索制作人生日问候"
              />
            </label>
            <small class="producer-count">{{ filteredProducerCount }} 位</small>
          </div>

          <p v-if="!groupedProducerCards.length" class="producer-empty">没有找到匹配的偶像或组合。</p>

          <div v-for="group in groupedProducerCards" :key="group.key" class="producer-unit-group">
            <div class="producer-unit-head">
              <img
                v-if="group.unitCode"
                :src="getUnitLogoUrl(group.unitCode)"
                :alt="group.unitName"
                class="producer-unit-logo"
                loading="lazy"
                decoding="async"
              />
              <span v-else class="producer-unit-title">{{ group.unitName }}</span>
              <small>{{ group.cards.length }} 位</small>
            </div>

            <div class="producer-grid">
              <div
                v-for="card in group.cards"
                :key="card.id"
                class="producer-card"
                :class="{ 'is-open': expandedProducerCodes.has(card.subject.code) }"
              >
                <button
                  type="button"
                  class="producer-card-toggle"
                  :aria-expanded="expandedProducerCodes.has(card.subject.code)"
                  @click="toggleProducerCard(card.subject.code)"
                >
                  <ArchiveIdolAvatar
                    v-if="card.subject.kind === 'idol'"
                    :idol-code="card.subject.code"
                    ring="identity"
                    :size="32"
                    decorative
                  />
                  <span v-else class="birthday-mark producer-mark-sm" aria-hidden="true"><Cake :size="16" /></span>
                  <strong class="producer-card-name">{{ birthdayName(card) }}</strong>
                  <span class="producer-card-meta">
                    <small>{{ card.producerEntryCount }} 篇</small>
                    <ChevronUp v-if="expandedProducerCodes.has(card.subject.code)" :size="16" aria-hidden="true" />
                    <ChevronDown v-else :size="16" aria-hidden="true" />
                  </span>
                </button>

                <div v-if="expandedProducerCodes.has(card.subject.code)" class="producer-card-panel">
                  <div v-if="producerDetailState(card.subject.code).loading" class="producer-loading" role="status">正在读取…</div>
                  <div v-else-if="producerDetailState(card.subject.code).error" class="producer-loading" role="status">
                    暂时无法读取。<button type="button" class="story-more" @click="ensureProducerDetail(card.subject.code, true)">重试</button>
                  </div>
                  <ul v-else class="producer-entry-list is-compact">
                    <li v-for="row in producerDetailRows(card.subject.code)" :key="row.chapter.id" class="producer-entry-row">
                      <button
                        type="button"
                        class="producer-entry-main"
                        :aria-label="`阅读 ${birthdayName(card)} ${row.heading}`"
                        @click="readProducerRow(card.subject.code, row)"
                      >
                        <span class="producer-entry-copy">
                          <strong>{{ row.heading }}</strong>
                          <p class="producer-entry-quote" :lang="row.opening.locale" :class="{ 'is-pending': row.opening.pending }">{{ row.opening.text }}</p>
                          <small>{{ row.meta }}</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        class="story-icon-action"
                        :disabled="!row.episode?.exists"
                        :aria-label="`播放 ${birthdayName(card)} ${row.heading}`"
                        title="播放演出"
                        @click="playProducerRow(card.subject.code, row)"
                      >
                        <Play :size="15" fill="currentColor" />
                      </button>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </template>
      </section>
    </div>

    <div v-else-if="mode === 'portal' && domain === 'unit_story'" class="unit-domain-landing">
      <header class="story-head">
        <h2 class="shell-named">组合前传</h2>
        <ul class="story-footprint" aria-label="组合前传收录">
          <li><b>{{ count(unitGateways.length) }}</b>组</li>
          <li><b>{{ count(domainCount('unit_story')) }}</b>篇</li>
          <li>又称「{{ STORY_KINDS.unit_story.alias }}」</li>
        </ul>
      </header>
      <section class="story-section" aria-label="组合">
        <div class="unit-grid unit-grid-full">
          <button v-for="unit in unitGateways" :key="unit.id" @click="browse('unit_story', unit.id)">
            <img :src="unitVisual(unit.id)" alt="" loading="lazy" decoding="async" width="446" height="150" />
            <span><strong>{{ unit.label }}</strong><small>{{ unit.entries.length }} 篇</small></span>
          </button>
        </div>
      </section>
    </div>

    <div v-else-if="mode === 'portal' && domain === 'event'" class="event-domain-landing">
      <header class="story-head">
        <h2 class="shell-named">活动剧情</h2>
        <ul class="story-footprint" aria-label="活动剧情收录">
          <li><b>{{ count(props.allEntries.length ? eventEntries.length : null) }}</b>部活动</li>
          <li><b>{{ count(eventEpisodeCount) }}</b>话</li>
        </ul>
      </header>
      <section class="story-section" aria-label="活动剧情">
        <GsTabs aria-label="活动类型" :model-value="eventScope"
          :options="[{value:'all', label:'全部', count:eventEntries.length}, ...eventScopeOptions.map(item => ({value:item.id, label:item.label, count:item.count}))]"
          @update:model-value="emit('update:event-scope', $event)" />
        <section v-for="year in eventYears" :key="year.id" class="event-year" :aria-labelledby="`event-year-${year.id}`">
          <div class="story-section-head">
            <h3 :id="`event-year-${year.id}`">{{ year.label }}</h3>
            <small>{{ year.entries.length }} 部</small>
          </div>
          <div class="story-rows">
            <EventStoryRow v-for="entry in year.entries" :key="entry.id" :entry="entry" :idol-name="idolName" @open="emit('select', $event)" />
          </div>
        </section>
      </section>
    </div>

    <div v-else-if="mode === 'portal'" class="story-portal">
      <section class="story-section main-story-section" aria-labelledby="main-story-title">
        <div class="story-section-head">
          <h2 id="main-story-title">主线剧情 <small>{{ domainCount('main') }} 篇</small></h2>
          <div class="story-head-actions">
            <button v-if="mainStart" type="button" class="story-head-start" @click="emit('browse', { domain: 'main', section: mainSections[0].id, startFile: mainStart.file })">
              <Play :size="13" fill="currentColor" aria-hidden="true" />
              <span>从头读起</span>
            </button>
            <button class="story-more" @click="openDomain('main')">查看全部 <ChevronRight :size="15" aria-hidden="true" /></button>
          </div>
        </div>
        <!-- A chapter band: two symmetric panoramic covers. -->
        <div class="main-band">
          <button
            v-for="(chapter, index) in mainSections"
            :key="chapter.id"
            class="story-tile main-cover"
            @click="browse('main', chapter.id)"
          >
            <span class="story-tile-media">
              <img v-if="index < 2" :src="mainVisual(index)" :alt="chapter.label" class="main-art" :style="mainBandArtStyle(index)"
                loading="eager" :fetchpriority="index === 0 ? 'high' : 'auto'" width="1456" height="553" />
              <span v-else aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
            </span>
            <span class="story-tile-copy">
              <strong>{{ chapterLabel(chapter.label) }}</strong>
              <small>{{ chapter.entries.length }} 篇</small>
            </span>
          </button>
        </div>
      </section>

      <section class="story-section event-section" aria-labelledby="event-story-title">
        <div class="story-section-head">
          <h2 id="event-story-title">活动剧情 <small>{{ eventCount }} 部</small></h2>
          <button class="story-more" @click="openDomain('event')">查看全部 <ChevronRight :size="15" aria-hidden="true" /></button>
        </div>
        <GsTabs v-model="eventYear" class="event-year-chips" aria-label="年份"
          :options="[{value:'',label:'全部'}, ...recentEventYears.map(year => ({value:year,label:year}))]" />
        <!-- The newest four, the same size: they read as "latest", not as one recommended event. -->
        <div v-if="featuredEvents.length" class="event-four">
          <button v-for="entry in featuredEvents" :key="entry.id" type="button" class="event-four-item"
            :data-archive-focus-id="`event:${entry.id}`" @click="emit('select', entry)">
            <EventResourceImage :binding="eventPlate(entry)" :name="storyEventTitle(entry)" />
            <strong>{{ storyEventTitle(entry) }}</strong>
            <small>{{ eventDate(entry) }}</small>
          </button>
        </div>
      </section>

      <section class="story-section unit-section" aria-labelledby="unit-story-title">
        <div class="story-section-head">
          <h2 id="unit-story-title">组合前传 <small>{{ unitGateways.length }} 组</small></h2>
          <button class="story-more" @click="openDomain('unit_story')">查看全部 <ChevronRight :size="15" aria-hidden="true" /></button>
        </div>
        <!-- Logos only, in hairline cells; the member banners wait on each unit's own page. -->
        <div class="unit-logos" aria-label="组合前传">
          <button v-for="unit in unitGateways" :key="unit.id" type="button" :aria-label="`${unit.label} · ${unit.entries.length} 篇`" @click="browse('unit_story', unit.id)">
            <img :src="unitLogo(unit.id)" alt="" loading="lazy" decoding="async" />
          </button>
        </div>
      </section>

      <section class="story-section" aria-labelledby="idol-archives-title">
        <div class="story-section-head">
          <h2 id="idol-archives-title">偶像专属剧情</h2>
          <small>个人、工作与生日</small>
        </div>
        <div class="story-rows gateway-rows gateway-rows-3">
          <button v-for="gateway in idolGateways" :key="gateway.id" class="story-row no-thumb gateway-row" @click="openGateway(gateway)">
            <span class="story-row-copy">
              <strong>{{ gateway.label }}</strong>
              <p v-if="gateway.summary">{{ gateway.summary }}</p>
              <small>{{ gatewayCount(gateway) }} {{ gateway.unit || '篇' }}<template v-if="storyGatewayNote(gateway, props)"> · {{ storyGatewayNote(gateway, props) }}</template></small>
            </span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
        </div>
      </section>

      <section class="story-section" aria-labelledby="special-archives-title">
        <div class="story-section-head">
          <h2 id="special-archives-title">节日与特别企划</h2>
          <small>季节与限定篇章</small>
        </div>
        <div class="story-rows gateway-rows" :class="{ 'gateway-rows-2': specialGateways.length === 2 }">
          <button v-for="gateway in specialGateways" :key="gateway.id" class="story-row no-thumb gateway-row" @click="openGateway(gateway)">
            <span class="story-row-copy">
              <strong>{{ gateway.label }}</strong>
              <p v-if="gateway.summary">{{ gateway.summary }}</p>
              <small>{{ gatewayCount(gateway) }} {{ gateway.unit || '篇' }}<template v-if="storyGatewayNote(gateway, props)"> · {{ storyGatewayNote(gateway, props) }}</template></small>
            </span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
        </div>
      </section>

    </div>

    <div v-else-if="mode!=='portal'" class="search-view">
      <StoryDiscovery
        :scope-idol="scopeIdol"
        :extra-banner-by-file="extraBannerByFile"
        :external-filters-active="Boolean(domain || section || (domain === 'event' && eventScope !== 'all'))"
        :active-chips="activeExternalChips"
        :entries="searchBaseEntries"
        :query="searchQuery"
        :idol-directory="idolDirectory"
        :idol-name="idolName"
        :idol-search="idolSearch"
        :loading="catalogLoading || (!catalogLoaded && !catalogError && !searchBaseEntries.length)"
        :error="!catalogLoaded && !searchBaseEntries.length ? catalogError : ''"
        @retry="emit('retry-catalog')"
        @clear-idol="emit('clear-idol')"
        @reset-filters="emit('clear-idol');emit('update:domain','');emit('update:event-scope','all');emit('clear-section');emit('update:availability','all')"
        @update:query="emit('update:search-query',$event)"
        @series-change="emit('update:domain','');emit('clear-section')"
        @select="emit('select',$event)"
      >
        <template #toolbar-filters>
          <GsFilterMenu
            label="分类"
            neutral=""
            :model-value="domain"
            :options="domainMenuOptions"
            @update:model-value="selectDomain"
          />
          <GsFilterMenu
            v-if="domain === 'event' && effectiveEventScopeOptions.length"
            label="活动类型"
            neutral="all"
            :model-value="eventScope"
            :options="eventScopeMenuOptions"
            @update:model-value="emit('update:event-scope', $event)"
          />
        </template>
        <template #toolbar-sort>
          <GsFilterMenu
            label="排序"
            neutral="domain"
            :model-value="sort"
            :options="SORT_OPTIONS"
            @update:model-value="emit('update:sort', $event)"
          />
        </template>
        <template #sheet-sort>
          <GsChoice
            :model-value="sort"
            :options="SORT_OPTIONS"
            aria-label="排序方式"
            @update:model-value="emit('update:sort', $event)"
          />
        </template>
        <template #sheet-category>
          <GsFilterMenu
            variant="row"
            label="分类"
            neutral=""
            :model-value="domain"
            :options="domainMenuOptions"
            @update:model-value="selectDomain"
          />
          <GsFilterMenu
            v-if="domain === 'event' && effectiveEventScopeOptions.length"
            variant="row"
            label="活动类型"
            neutral="all"
            :model-value="eventScope"
            :options="eventScopeMenuOptions"
            @update:model-value="emit('update:event-scope', $event)"
          />
        </template>
      </StoryDiscovery>
    </div>
  </section>
</template>

<script setup>
import GsSegmented from '../gs/GsSegmented.vue'
import GsTabs from '../gs/GsTabs.vue'
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { useReaderDocumentOpenings, useStoryTitles } from './useReaderTitles.js'
import { isProducerBirthdayChapter } from '../../data/birthdayTimeline.js'
import { resolveStoryText } from '../../localization/story/StoryTextResolver.js'
import { flowForLocale } from '../../../shared/reading/ReadingTypography.js'
import { producerName, uiLocale } from '../../utils/LanguageStore.js'
import {storyGateways,storyGatewayCount,storyGatewayNote} from '../../presentation/StoryGateways.js'
import { EXTRA_STORY_GROUPS, extraStoryGuideFor } from '../../presentation/extraStoryGuide.js'
import { EXTERNAL_STORY_RESOURCES_ENABLED } from '../../../shared/deploy/ExternalStoryResourcePolicy.js'
import { computed, reactive, ref, watch } from 'vue'
import GsChoice from '../gs/GsChoice.vue'
import GsFilterMenu from '../gs/GsFilterMenu.vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import { BookOpen, Cake, ChevronDown, ChevronRight, ChevronUp, Play, Search } from '@lucide/vue'
import { presentProducerAddressingText } from '../../presentation/ProducerAddressingText.js'
import EventStoryRow from './EventStoryRow.vue'
import EventResourceImage from './EventResourceImage.vue'
import { storyEventResources, storyEventTitle } from '../../data/eventResourceGraph.js'
import { getUnitLogoUrl } from '../../utils/AssetResolver.js'
import { STORY_KINDS } from '../../core/archiveSections.js'
import { storyDiscoveryState } from '../../data/storyDiscoveryState.js'
import StoryDiscovery from './StoryDiscovery.vue'
import '../../styles/archive-story.css'

const props = defineProps({
  scopeIdol: { type: Object, default: null },
  idolName:{type:Function,default:()=>''},
  idolSearch:{type:Function,default:()=>''},
  entries: { type: Array, default: () => [] }, allEntries: { type: Array, default: () => [] },
  unscopedEntries: { type: Array, default: () => [] },
  searchEntries: { type: Array, default: () => [] },
  idolDirectory: { type: Array, default: () => [] },
  searchQuery: {type:String,default:''},
  domainOptions: { type: Array, default: () => [] }, domain: { type: String, default: '' },
  section: { type: String, default: '' }, mode: { type: String, default: 'portal' },
  eventScopeOptions: { type: Array, default: () => [] }, eventScope: { type: String, default: 'all' },
  availability: { type: String, default: 'all' }, sort: { type: String, default: 'domain' },
  catalogTotal: { type: Number, default: 0 }, filteredTotal: { type: Number, default: 0 },
  seasonalCount: { type: Number, default: 0 },
  workCount: { type: Number, default: 0 },
  birthdayCount: { type: Number, default: 0 },
  birthdaySharedCount: { type: Number, default: 0 },
  idolStoryCount: { type: Number, default: 0 },
  externalResourceCount: { type: Number, default: 0 },
  mainDomain: { type: Object, default: null },
  extraDomain: { type: Object, default: null },
  birthdayDomain: { type: Object, default: null },
  initialBirthdayTab: { type: String, default: 'idol' },
  loadCollectionDetail: { type: Function, default: null },
  catalogLoading: Boolean,
  catalogLoaded: { type: Boolean, default: true },
  catalogError: { type: String, default: '' },
})
const emit = defineEmits([
  'clear-idol','select', 'read-event', 'open-event', 'browse', 'open-seasonal', 'open-work', 'open-idol-story', 'open-external-resources', 'read-producer-entry', 'play-producer-entry', 'load-more', 'clear-section', 'retry-catalog', 'update:mode', 'update:domain', 'update:event-scope', 'update:availability', 'update:sort','update:search-query'])
const storyTitle = useStoryTitles()
const documentOpening = useReaderDocumentOpenings()

const baseEntries = computed(() => (props.unscopedEntries.length ? props.unscopedEntries : props.allEntries))
const groupEntries = domain => {
  const groups = new Map()
  for (const entry of baseEntries.value.filter(item => item.domain === domain)) {
    const id = entry.sectionId || 'unclassified'
    const group = groups.get(id) || { id, label: entry.sectionLabel || entry.unitName || '未分类', entries: [] }
    group.entries.push(entry)
    groups.set(id, group)
  }
  return [...groups.values()].sort((a, b) => Number(a.id) - Number(b.id) || a.label.localeCompare(b.label, 'ja'))
}
const mainSections = computed(() => groupEntries('main'))
const unitGateways = computed(() => groupEntries('unit_story'))
// The chapter band starts at chapter 1's first published entry (there is no reading history to resume from).
const mainStart = computed(() => mainSections.value[0]?.entries.find(entry => entry.exists !== false) || null)
// The newest four events, equal width, narrowed by one of the three latest years.
const eventEntries = computed(() => baseEntries.value.filter(entry => entry.domain === 'event'))
const eventCount = computed(() => eventEntries.value.length)
const eventYear = ref('')
const yearOf = entry => entry.releaseAt ? new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Tokyo' }).format(new Date(entry.releaseAt * 1000)) : ''
const recentEventYears = computed(() => [...new Set(eventEntries.value.map(yearOf).filter(Boolean))].sort().reverse().slice(0, 3))
const featuredEvents = computed(() => [...eventEntries.value]
  .filter(entry => !eventYear.value || yearOf(entry) === eventYear.value)
  .sort((a, b) => b.releaseAt - a.releaseAt).slice(0, 4))
const eventEpisodeCount = computed(() => baseEntries.value.length
  ? eventEntries.value.reduce((sum, entry) => sum + (storyEventResources(entry)?.episodeCount || 0), 0) : null)
// The event landing: newest year first, each year's events newest first, under the chosen event type.
const eventYears = computed(() => {
  const years = new Map()
  const entries = eventEntries.value.filter(entry => props.eventScope === 'all' || entry.eventScope === props.eventScope)
  for (const entry of [...entries].sort((a, b) => b.releaseAt - a.releaseAt)) {
    const year = yearOf(entry)
    const group = years.get(year) || { id: year || 'undated', label: year ? `${year} 年` : '开放日期未记录', entries: [] }
    group.entries.push(entry)
    years.set(year, group)
  }
  return [...years.values()]
})
const extraCards = computed(() => [...(props.extraDomain?.collections || [])]
  .sort((left, right) => left.releaseAt - right.releaseAt || left.masterId.localeCompare(right.masterId)))
const officialExtraCards = computed(() => extraCards.value.filter(card => card.official))
const supplementaryExtraCards = computed(() => extraCards.value.filter(card => !card.official))
const groupedOfficialExtraCards = computed(() => {
  const byGroup = new Map(EXTRA_STORY_GROUPS.map(group => [group.id, { ...group, cards: [] }]))
  const fallback = []
  for (const card of officialExtraCards.value) {
    const bucket = byGroup.get(extraStoryGuideFor(card.masterId).group)
    if (bucket) bucket.cards.push(card)
    else fallback.push(card)
  }
  const groups = [...byGroup.values()].filter(group => group.cards.length)
  if (fallback.length) groups.push({ id: 'other', label: '其他官方企划', cards: fallback })
  return groups
})
function extraSummary(card) { return extraStoryGuideFor(card?.masterId).summary }
function extraCategoryLabel(card) { return extraStoryGuideFor(card?.masterId).categoryLabel }
function formatBirthdayMonthDay(timestamp) {
  const ts = Number(timestamp || 0)
  if (ts < 1577836800) return ''
  const jst = new Date((ts + 9 * 3600) * 1000)
  return `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日`
}
const birthdayTab = ref(props.initialBirthdayTab === 'producer' ? 'producer' : 'idol')
watch(() => props.initialBirthdayTab, next => {
  if (next === 'producer' || next === 'idol') birthdayTab.value = next
})
const birthdayCards = computed(() => {
  const entries = new Map((props.birthdayDomain?.logicalEntries || []).map(entry => [entry.id, entry]))
  return (props.birthdayDomain?.collections || []).map(collection => {
    const resolvedEntries = collection.logicalEntryIds.map(id => entries.get(id)).filter(Boolean)
    const datedAnnouncement = resolvedEntries.flatMap(entry => entry.announcements || []).find(item => item?.month && item?.day)
    const scheduledIdol = resolvedEntries.find(entry => entry.series?.target === 'idol' && Number(entry.releaseAt) >= 1577836800)
    return {
      ...collection,
      idolEntryCount: resolvedEntries.filter(entry => entry.series?.target === 'idol').length,
      producerFile: resolvedEntries.find(entry => entry.series?.target === 'producer')?.compiledFile,
      producerEntryCount: resolvedEntries.filter(entry => entry.series?.target === 'producer').length,
      sharedCount: resolvedEntries.filter(entry => entry.domainMemberships?.length > 1).length,
      birthdayDateLabel: datedAnnouncement
        ? `${datedAnnouncement.month}月${datedAnnouncement.day}日`
        : formatBirthdayMonthDay(scheduledIdol?.releaseAt),
    }
  })
})
const idolBirthdayCards = computed(() => birthdayCards.value.filter(card => card.idolEntryCount > 0))
const producerCommonCards = computed(() => birthdayCards.value.filter(card => card.subject.kind === 'shared'))
const producerCharacterCards = computed(() => birthdayCards.value.filter(card => card.subject.kind !== 'shared' && card.producerEntryCount > 0))
function idolBirthdayCardMeta(card) {
  return [
    card.birthdayDateLabel && `${card.birthdayDateLabel} 生日`,
    card.subject.kind !== 'idol' && '事务所',
    `收录 ${card.idolEntryCount} 年`,
  ].filter(Boolean).join(' · ')
}

const producerQuery = ref('')
const expandedProducerCodes = reactive(new Set())
const producerDetailCache = reactive(new Map())

function producerDetailState(code) {
  return producerDetailCache.get(code) || { loading: false, error: false, detail: null }
}

async function ensureProducerDetail(code, force = false) {
  if (!code || !props.loadCollectionDetail) return
  const current = producerDetailCache.get(code)
  if (!force && current && (current.loading || current.detail)) return
  producerDetailCache.set(code, { loading: true, error: false, detail: null })
  try {
    const detail = await props.loadCollectionDetail('birthday', code)
    producerDetailCache.set(code, { loading: false, error: false, detail })
  } catch {
    producerDetailCache.set(code, { loading: false, error: true, detail: null })
  }
}

watch([birthdayTab, () => props.domain, () => props.mode], ([tab, domain, mode]) => {
  if (mode === 'portal' && domain === 'birthday' && tab === 'producer') {
    for (const card of producerCommonCards.value) ensureProducerDetail(card.subject.code)
  }
}, { immediate: true })

function toggleProducerCard(code) {
  if (expandedProducerCodes.has(code)) {
    expandedProducerCodes.delete(code)
  } else {
    expandedProducerCodes.add(code)
    ensureProducerDetail(code)
  }
}

function producerOpeningText(chapter, readingByFile) {
  const episode = chapter?.episodes?.[0]
  const entry = episode?.file ? readingByFile.get(episode.file) : null
  if (uiLocale.value === 'zh-CN' && entry) {
    const binding = documentOpening(entry)
    if (binding) {
      const view = resolveStoryText({
        source: binding.source,
        textRef: binding,
        overlayEntry: binding,
        preferences: {
          story_content_mode: 'translation',
          story_translation_locale: 'zh-CN',
          producer_name: producerName.value,
        },
      })
      if (view?.translation.available && view.primary.text) {
        return {
          text: flowForLocale(presentProducerAddressingText(view.primary.text, 'zh-CN'), 'zh-CN'),
          locale: 'zh-CN',
          pending: false,
        }
      }
    }
    if (documentOpening.pending(entry)) {
      return { text: presentProducerAddressingText(chapter.title, 'ja'), locale: 'ja-JP', pending: true }
    }
  }
  return { text: presentProducerAddressingText(chapter.title, 'ja'), locale: 'ja-JP', pending: false }
}

function producerDetailRows(code) {
  const state = producerDetailState(code)
  const view = state.detail?.view
  if (!view?.collection) return []
  const readingByFile = new Map()
  for (const entry of view.readingEntries || []) {
    if (entry.source_file) readingByFile.set(entry.source_file, entry)
  }
  const chapters = (view.collection.chapters || []).filter(chapter => isProducerBirthdayChapter(chapter))
  return chapters.map(chapter => {
    const episode = chapter.episodes?.[0] || null
    const label = String(chapter.label || '')
    const year = label.includes('第2年') ? 2 : label.includes('第1年') ? 1 : 0
    const heading = code === 'producer_birthday_common'
      ? (year ? `第 ${year} 年开场` : '制作人生日开场')
      : (year ? `第 ${year} 年问候` : '制作人生日问候')
    const metaParts = []
    if (episode?.dialogueCount) metaParts.push(`${episode.dialogueCount} 段对白`)
    if (episode?.voiceCount) metaParts.push(`${episode.voiceCount} 段语音`)
    else metaParts.push('手机消息')
    return {
      chapter,
      episode,
      entry: episode?.file ? readingByFile.get(episode.file) : null,
      heading,
      opening: producerOpeningText(chapter, readingByFile),
      meta: metaParts.join(' · '),
      hasKen: false,
    }
  })
}

function readProducerRow(code, row) {
  const file = row.episode?.file || row.chapter?.file || ''
  if (row.entry?.document_id) {
    emit('read-producer-entry', { code, file, documentId: row.entry.document_id })
  } else {
    emit('browse', { domain: 'birthday', section: code, startFile: file })
  }
}

function playProducerRow(code, row) {
  const file = row.episode?.file || row.chapter?.file || ''
  if (file) emit('play-producer-entry', { code, file })
}

const idolById = computed(() => new Map(props.idolDirectory.map(row => [row.id, row])))
const groupedProducerCards = computed(() => {
  const query = producerQuery.value.trim().toLowerCase()
  const groups = new Map()
  for (const card of producerCharacterCards.value) {
    const dir = card.subject.kind === 'idol' ? idolById.value.get(card.subject.code) : null
    const unitCode = dir?.unitCode || ''
    const unitName = card.subject.kind === 'idol' ? (dir?.unitName || '315 Production') : '事务员'
    if (query) {
      const name = birthdayName(card).toLowerCase()
      const haystack = `${name} ${unitName.toLowerCase()} ${card.subject.kind === 'idol' ? String(props.idolSearch(card.subject.code) || '').toLowerCase() : ''}`
      if (!haystack.includes(query)) continue
    }
    const key = card.subject.kind === 'idol' ? (unitCode || 'other') : 'staff'
    if (!groups.has(key)) groups.set(key, { key, unitCode, unitName, cards: [] })
    groups.get(key).cards.push(card)
  }
  const order = code => {
    if (code === 'staff') return 999
    const idx = UNIT_CODES.indexOf(code)
    return idx >= 0 ? idx : 500
  }
  return [...groups.values()].sort((a, b) => order(a.key) - order(b.key))
})
const filteredProducerCount = computed(() => groupedProducerCards.value.reduce((sum, group) => sum + group.cards.length, 0))
const portalGateways = storyGateways.filter(gateway =>
  !['event', 'unit_story'].includes(gateway.id) &&
  (EXTERNAL_STORY_RESOURCES_ENABLED || gateway.action !== 'external-resources'),
)
const idolGateways = portalGateways.filter(gateway => ['idol_story', 'work', 'birthday'].includes(gateway.id))
const specialGateways = portalGateways.filter(gateway => !['idol_story', 'work', 'birthday'].includes(gateway.id))
const searchAvailabilityEntries = computed(() => baseEntries.value.filter(entry =>
  props.availability === 'all' || (props.availability === 'playable' ? entry.exists : !entry.exists)))
const searchBaseEntries = computed(() => {
  const entries = searchAvailabilityEntries.value.filter(entry =>
    (!props.domain || entry.domain === props.domain) &&
    (!props.section || entry.sectionId === props.section) &&
    (props.domain !== 'event' || props.eventScope === 'all' || entry.eventScope === props.eventScope),
  )
  const sorted = [...entries]
  if (props.sort === 'latest') sorted.sort((a, b) => b.releaseAt - a.releaseAt)
  else if (props.sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title, 'ja'))
  else if (props.sort === 'resource') sorted.sort((a, b) => a.resourceId.localeCompare(b.resourceId))
  else if (props.sort === 'steps_desc') sorted.sort((a, b) => (b.summary?.step_count || 0) - (a.summary?.step_count || 0))
  else sorted.sort((a, b) => a.domainOrder - b.domainOrder || a.resourceId.localeCompare(b.resourceId))
  return sorted
})
const entryCastCodes = entry => {
  const resourceCast = storyEventResources(entry)?.storyCast
  return resourceCast ? [...new Set([...resourceCast, ...(entry.characters || [])])] : (entry.characters || [])
}
const idolScopedBaseEntries = computed(() => {
  const selectedIdols = storyDiscoveryState.idols
  if (!selectedIdols.length) return searchAvailabilityEntries.value
  return searchAvailabilityEntries.value.filter(entry => {
    const codes = entryCastCodes(entry)
    return selectedIdols.some(code => codes.includes(code))
  })
})
const effectiveCatalogTotal = computed(() => idolScopedBaseEntries.value.length)
const effectiveDomainOptions = computed(() => {
  const counts = new Map()
  const labels = new Map()
  for (const entry of idolScopedBaseEntries.value) {
    counts.set(entry.domain, (counts.get(entry.domain) || 0) + 1)
    labels.set(entry.domain, entry.domainLabel)
  }
  return [...counts.entries()].map(([id, count]) => ({ id, count, label: labels.get(id) || id }))
})
const effectiveEventScopeOptions = computed(() => {
  const labels = {
    fixed_unit_event: '固定组合团活',
    attribute_event: '属性团曲',
    mixed_unit_event: '跨组合团活',
  }
  return Object.entries(labels).map(([id, label]) => ({
    id,
    label,
    count: idolScopedBaseEntries.value.filter(entry => entry.domain === 'event' && entry.eventScope === id).length,
  }))
})
const domainMenuOptions = computed(() => {
  const options = effectiveDomainOptions.value.map(option => ({ value: option.id, label: option.label, count: option.count }))
  if (props.domain && !options.some(option => option.value === props.domain)) {
    options.push({ value: props.domain, label: STORY_KINDS[props.domain]?.label || props.domain, count: 0 })
  }
  return [{ value: '', label: '全部', count: effectiveCatalogTotal.value }, ...options]
})
const eventScopeMenuOptions = computed(() => {
  const eventCount = effectiveDomainOptions.value.find(option => option.id === 'event')?.count || 0
  return [
    { value: 'all', label: '全部活动', count: eventCount },
    ...effectiveEventScopeOptions.value.map(option => ({ value: option.id, label: option.label, count: option.count })),
  ]
})
const SORT_OPTIONS = [
  { value: 'domain', label: '故事分类' },
  { value: 'latest', label: '最新优先' },
  { value: 'title', label: '标题' },
]
function selectDomain(value) {
  emit('update:domain', value)
  if (value !== 'event') emit('update:event-scope', 'all')
}
const extraBannerByFile = computed(() => {
  const bySeries = new Map((props.extraDomain?.collections || []).map(collection => [String(collection.masterId), collection.bannerUrl || '']))
  const map = {}
  for (const entry of props.extraDomain?.logicalEntries || []) {
    const url = bySeries.get(String(entry.seriesId))
    if (entry.compiledFile && url) map[entry.compiledFile] = url
  }
  return map
})

const sectionLabel = computed(() => baseEntries.value.find(entry => entry.domain === props.domain && entry.sectionId === props.section)?.sectionLabel || props.section)
const activeExternalChips = computed(() => {
  const chips = []
  if (props.domain) {
    const label = effectiveDomainOptions.value.find(option => option.id === props.domain)?.label || STORY_KINDS[props.domain]?.label || props.domain
    chips.push({ key: `domain:${props.domain}`, prefix: '分类', label, clear: () => { emit('update:domain', ''); emit('update:event-scope', 'all') } })
  }
  if (props.domain === 'event' && props.eventScope && props.eventScope !== 'all') {
    const label = effectiveEventScopeOptions.value.find(option => option.id === props.eventScope)?.label || props.eventScope
    chips.push({ key: `eventScope:${props.eventScope}`, prefix: '活动', label, clear: () => emit('update:event-scope', 'all') })
  }
  if (props.section) {
    chips.push({ key: `section:${props.section}`, prefix: '章节', label: chapterLabel(sectionLabel.value), clear: () => emit('clear-section') })
  }
  return chips
})

function browse(domain, section = '') { emit('browse', { domain, section }) }
function openDomain(domain) { emit('browse', { domain, section: '', mode: 'portal' }) }
function domainCount(domain) { return baseEntries.value.filter(entry => entry.domain === domain).length }
function gatewayCount(gateway) {return storyGatewayCount(gateway,baseEntries.value,props)}
function openGateway(gateway) {
  if (gateway.action === 'external-resources') emit('open-external-resources')
  else if (gateway.action === 'seasonal') emit('open-seasonal')
  else if (gateway.action === 'work') emit('open-work')
  else if (gateway.action === 'idol-story') emit('open-idol-story')
  else browse(gateway.id)
}
// A landing that has not loaded shows "—", never a real-looking zero.
function count(value) { return Number.isFinite(value) ? value.toLocaleString('zh-CN') : '—' }
function birthdayName(card) { return (card.subject.kind === 'idol' && props.idolName(card.subject.code)) || card.subject.displayName }
function extraMeta(card) { return `${formatExtraDate(card.releaseAt)} · ${card.logicalEntryCount} 章` }
function mainVisual(index) { return `/assets/stories/main/image_story_main_button_${String(index + 1).padStart(2, '0')}.png` }
// The 1456×553 main buttons have transparent flanks; [left, width] of each opaque art area.
// The tile is 1138:553, so object-fit: cover shows a 1138px-wide window; it is centred on the art
// area and scaled up when the art is narrower. Plain cover/position keeps iOS Safari painting it
// (the earlier absolutely positioned, over-wide image stayed blank there).
const MAIN_ART = [[178, 1138], [226, 1005]]
function mainArtStyle(index) {
  const [left, width] = MAIN_ART[index] || [0, 1456]
  const windowLeft = Math.min(1456 - 1138, Math.max(0, left + width / 2 - 1138 / 2))
  return { objectPosition: `${(windowLeft / (1456 - 1138) * 100).toFixed(2)}% 50%`, scale: String(Math.max(1, 1138 / width).toFixed(4)) }
}
// The band's 250:95 tile shows the whole 1456-wide button, flanks included; scale the art area up to fill it
// and shift so the art area, not the button, is centred.
function mainBandArtStyle(index) {
  const [left, width] = MAIN_ART[index] || [0, 1456]
  const scale = 1456 / width
  const shift = (728 - (left + width / 2)) / 1456 * scale * 100
  return { scale: scale.toFixed(4), translate: `${shift.toFixed(2)}% 0` }
}
function eventPlate(entry) { const resource = storyEventResources(entry); return resource?.storyCover || resource?.hero || null }
function eventDate(entry) {
  return entry.releaseAt ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date(entry.releaseAt * 1000)) : '开放日期未记录'
}
const UNIT_CODES = ['01jup', '02dra', '03alt', '04bei', '05w00', '06fra', '07sai', '08hig', '09shi', '10caf', '11mof', '12sem', '13the', '14fla', '15leg', '16cfi']
function unitLogo(id) { return getUnitLogoUrl(UNIT_CODES[Number(id) - 1] || UNIT_CODES[0]) }
function unitVisual(id) {
  return `/assets/stories/units/image_unit_story_button_${UNIT_CODES[Number(id) - 1] || UNIT_CODES[0]}.png`
}
function formatExtraDate(timestamp) {
  if (!Number(timestamp)) return '开放日期未记录'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Tokyo',
  }).format(new Date(Number(timestamp) * 1000))
}
</script>

<style scoped>
.story-mode { position: sticky; top: 0; z-index: 6; padding: var(--gs-space-3) var(--gs-space-5); background: var(--gs-paper); }

.story-footprint .inline-count { margin-inline: var(--gs-space-2); }
.story-tile.placeholder .story-tile-copy strong { color: var(--gs-ink-3); }
.story-row.extra-row { --thumb: 152px; }
.story-row.extra-row .story-row-thumb { aspect-ratio: 2 / 1; background: transparent; }
.extra-group + .extra-group { margin-top: var(--gs-space-7); }
.extra-group-title { display: flex; align-items: baseline; justify-content: space-between; gap: var(--gs-space-3); margin: var(--gs-space-4) 0 var(--gs-space-2); color: var(--gs-ink-2); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); }
.extra-group-title small { color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-regular); }
.birthday-row .story-row-copy small { white-space: normal; line-height: 1.55; }
.story-row.birthday-row, .story-row.gateway-row { --thumb: 40px; }
.birthday-group + .birthday-group { margin-top: var(--gs-space-7); }
.birthday-mark, .gateway-icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--gs-line); color: var(--gs-ink-2); }
.producer-mark-sm { width: 32px; height: 32px; flex: none; }
.gateway-icon { background: none; color: var(--gs-ink-2); }

/* Producer birthday greeting book: staff opening, quiet search, unit-grouped collapsible hairline grid. */
.producer-section { margin-top: var(--gs-space-5); }
.producer-opening-body { margin-bottom: var(--gs-space-3); }
.producer-toolbar { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-4); margin: var(--gs-space-6) 0 var(--gs-space-6); }
.producer-search { display: flex; flex: 1; align-items: center; gap: var(--gs-space-2); max-width: 360px; min-height: var(--gs-control-normal); padding: 0 var(--gs-space-3); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-field); background: var(--gs-surface); color: var(--gs-ink-3); }
.producer-search input { flex: 1; min-width: 0; border: 0; background: none; color: var(--gs-ink); font: inherit; font-size: var(--gs-text-ui); outline: none; }
.producer-search:focus-within { outline: var(--gs-focus-ring) solid var(--gs-mint); outline-offset: var(--gs-focus-offset); }
.producer-count { color: var(--gs-ink-3); font-size: var(--gs-text-meta); white-space: nowrap; }
.producer-empty { margin: var(--gs-space-6) 0; color: var(--gs-ink-3); font-size: var(--gs-text-ui); }
.producer-unit-group + .producer-unit-group { margin-top: var(--gs-space-7); }
.producer-unit-head { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-3); padding-bottom: var(--gs-space-2); border-bottom: 1px solid var(--gs-rule); }
.producer-unit-logo { display: block; height: 26px; width: auto; max-width: 140px; object-fit: contain; object-position: left center; }
.producer-unit-title { color: var(--gs-ink-2); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); }
.producer-unit-head small { color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.producer-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; column-gap: var(--gs-space-7); }
.producer-card { min-width: 0; border-bottom: 1px solid var(--gs-line); }
.producer-card-toggle { display: flex; align-items: center; gap: var(--gs-space-3); width: 100%; min-height: 54px; padding: var(--gs-space-2) var(--gs-space-2); margin-inline: calc(-1 * var(--gs-space-2)); border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease); }
.producer-card-name { flex: 1; min-width: 0; font-size: var(--gs-text-body); font-weight: var(--gs-weight-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.producer-card-meta { display: inline-flex; flex: none; align-items: center; gap: var(--gs-space-1); color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.producer-card-panel { padding: 0 0 var(--gs-space-3) 0; }
.producer-loading { padding: var(--gs-space-2) 0; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.producer-entry-list { margin: 0; padding: 0; list-style: none; }
.producer-entry-row { display: flex; align-items: flex-start; gap: var(--gs-space-3); padding: var(--gs-space-3) var(--gs-space-2); margin-inline: calc(-1 * var(--gs-space-2)); border-bottom: 1px solid var(--gs-line); transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease); }
.producer-entry-list.is-compact .producer-entry-row { padding: var(--gs-space-2) var(--gs-space-2) var(--gs-space-2) 44px; border-bottom: 0; border-top: 1px solid var(--gs-line); }
.producer-entry-main { display: flex; flex: 1; align-items: flex-start; gap: var(--gs-space-3); min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.producer-entry-copy { display: flex; flex: 1; flex-direction: column; gap: 3px; min-width: 0; }
.producer-entry-copy strong { font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); }
.producer-entry-quote { margin: 0; color: var(--gs-ink-2); font-size: var(--gs-text-meta); line-height: 1.55; overflow-wrap: anywhere; text-wrap: pretty; }
.producer-entry-quote.is-pending { visibility: hidden; }
.producer-entry-copy small { color: var(--gs-ink-3); font-size: var(--gs-text-caption); }
@media (hover: hover) {
  .producer-card-toggle:hover { background: var(--gs-hover); }
  .producer-entry-row:hover { background: var(--gs-hover); }
}
@container story-page (max-width: 680px) {
  .producer-grid { grid-template-columns: 1fr; }
  .producer-entry-list.is-compact .producer-entry-row { padding-left: var(--gs-space-2); }
}

/* Main-story art fills the tile by its own opaque area (see MAIN_ART). */
.story-section-head h2 small { margin-left: var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-regular); }

/* Unit prequels: all sixteen banners on the page, four to a row. */
.unit-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--gs-space-6) var(--gs-space-5); }
.unit-grid button { display: flex; flex-direction: column; gap: var(--gs-space-2); min-width: 0; padding: 0; border: 0; background: none; color: var(--gs-ink); cursor: pointer; font: inherit; text-align: left; }
.unit-grid img { display: block; width: 100%; height: auto; aspect-ratio: 446 / 150; border-radius: var(--gs-radius-media); }
.unit-grid button > span { display: flex; justify-content: space-between; gap: var(--gs-space-3); min-width: 0; font-size: var(--gs-text-ui); }
.unit-grid strong { overflow: hidden; font-weight: var(--gs-weight-semibold); text-overflow: ellipsis; white-space: nowrap; }
.unit-grid small { flex: none; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
@media (hover: hover) { .unit-grid button:hover strong { color: var(--gs-ink-2); } }

/* Main: symmetric 2-column panoramic covers; quick-start sits in the section header. */
.story-head-actions { display: inline-flex; flex-shrink: 0; align-items: center; gap: var(--gs-space-4); }
.story-head-start { display: inline-flex; align-items: center; gap: var(--gs-space-2); min-height: var(--gs-control-compact); padding: 0 var(--gs-space-3); border: 1px solid var(--gs-rule); border-radius: var(--gs-radius-control); background: var(--gs-surface); color: var(--gs-ink); font: inherit; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); cursor: pointer; white-space: nowrap; transition: background-color var(--gs-motion-feedback) var(--gs-motion-ease); }
@media (hover: hover) { .story-head-start:hover { background: var(--gs-hover); } }
.main-band { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: var(--gs-space-5); }
.main-cover .story-tile-media { aspect-ratio: 250 / 95; }
.main-cover .story-tile-copy { flex-direction: row; align-items: baseline; gap: var(--gs-space-3); }

/* Events: neutral year chips under the heading; the newest four share one row at the same size. */
.event-section .story-section-head { justify-content: flex-start; }
.event-section .story-more { margin-left: auto; }
.story-section-head.has-tabs { margin-bottom: 0; border-bottom: 0; }
.event-year-chips.gs-tabs { align-items: center; gap: var(--gs-space-2); height: auto; min-height: 0; border-bottom: 0; }
.event-year-chips :deep(.gs-tab) { min-height: var(--gs-control-compact); margin-bottom: 0; padding: 0 var(--gs-space-3); border-bottom: 0; border-radius: var(--gs-radius-segment); color: var(--gs-ink-2); }
.event-year-chips :deep(.gs-tab[aria-pressed='true']) { background: var(--gs-selected-bg); color: var(--gs-selected-ink); font-weight: var(--gs-weight-semibold); }
@media (hover: hover) { .event-year-chips :deep(.gs-tab:not([aria-pressed='true']):hover) { background: var(--gs-hover); color: var(--gs-ink); } }
.event-year-chips + .event-four { margin-top: var(--gs-space-4); }
.event-four { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--gs-space-5); }
.event-four-item { display: flex; flex-direction: column; min-width: 0; padding: 0; border: 0; background: none; color: var(--gs-ink); cursor: pointer; font: inherit; text-align: left; }
.event-four-item :deep(.resource-image) { aspect-ratio: 940 / 510 !important; }
.event-four-item :deep(img) { object-fit: cover; }
.event-four-item strong { display: -webkit-box; overflow: hidden; margin-top: var(--gs-space-3); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); line-height: 1.35; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.event-four-item small { color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-size: var(--gs-text-meta); font-variant-numeric: tabular-nums; }

/* Unit prequels: sixteen logos, eight to a row, in hairline cells. */
.unit-logos { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); border-top: 1px solid var(--gs-line); }
.unit-logos button { display: grid; place-items: center; height: 60px; padding: 0; border: 0; border-right: 1px solid var(--gs-line); border-bottom: 1px solid var(--gs-line); background: none; cursor: pointer; }
.unit-logos button:nth-child(8n) { border-right: 0; }
.unit-logos img { width: 76%; height: 36px; object-fit: contain; }

/* Portal gateways: 3-column row for idol stories, 2-column row for special campaigns. */
.story-rows.gateway-rows-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.story-rows.gateway-rows-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (hover: hover) {
  .event-four-item:hover strong { color: var(--gs-ink-2); }
  .unit-logos button:hover { background: var(--gs-paper-2); }
}

.search-view { isolation: isolate; }

/* Bottom navigation occupies its own shell grid row on phones. */
@media (max-width: 760px) { .story-catalog { padding-bottom: var(--gs-space-7); } }
@container story-page (max-width: 900px) {
  /* Events and logos go 2 × 2 and 4 to a row. */
  .main-band { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .unit-grid { gap: var(--gs-space-5) var(--gs-space-4); }
  .event-four { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gs-space-5) var(--gs-space-4); }
  .story-rows.gateway-rows, .story-rows.gateway-rows-3, .story-rows.gateway-rows-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container story-page (max-width: 560px) {
  /* Phones: chapters stay half-width each; the year chips leave the heading; the logos become one sideways row. */
  .story-head-actions { gap: var(--gs-space-3); }
  .main-band { gap: var(--gs-space-3); }
  .event-year-chips { display: none; }
  .story-section-head { flex-wrap: wrap; row-gap: var(--gs-space-1); }
  .story-section-head > small { white-space: normal; }
  .story-section-head.has-tabs { margin-bottom: var(--gs-space-3); border-bottom: 1px solid var(--gs-rule); }
  .unit-logos { grid-auto-columns: 96px; grid-auto-flow: column; grid-template-columns: none; overflow-x: auto; margin-right: calc(-1 * var(--gs-space-5)); overscroll-behavior-x: contain; scrollbar-width: none; }
  .unit-logos button, .unit-logos button:nth-child(8n) { height: 54px; border-right: 1px solid var(--gs-line); }
  .unit-logos img { width: 72px; height: 32px; }
  .story-rows.gateway-rows, .story-rows.gateway-rows-3, .story-rows.gateway-rows-2 { grid-template-columns: 1fr; }
  .story-row.extra-row { --thumb: 120px; }
  /* The unit landing lists every unit, two to a row. */
  .unit-grid-full { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
