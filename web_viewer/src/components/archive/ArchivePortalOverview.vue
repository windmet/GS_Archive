<template>
  <div class="portal-overview-scroll" data-archive-scroll-container>
      <header class="overview-toolbar">
        <div class="overview-brand">
          <h1 id="portal-title" ref="heading" tabindex="-1">资料馆</h1>
          <!-- The view switch: the whole archive, or one idol's workbench (the saved 担当, or whoever was opened). -->
          <div class="overview-lens-group">
            <GsTabs class="overview-lens" :model-value="lensValue" :options="lensOptions" aria-label="资料馆视角" @update:model-value="chooseLens">
              <template #default="{ option }"><ArchiveIdolAvatar v-if="option.code" :idol-code="option.code" :size="20" :ring-width="0" :gap="0" decorative /><span class="overview-lens-name">{{ option.label }}</span></template>
            </GsTabs>
            <button
              v-if="lensIdolCode"
              type="button"
              class="overview-lens-switch"
              aria-haspopup="dialog"
              :aria-expanded="scopeOpen"
              data-archive-focus-id="portal-scope-switch"
              @click="scopeOpen = true"
            >
              <ChevronsUpDown :size="14" aria-hidden="true" />
              <span>切换偶像</span>
            </button>
          </div>
        </div>



      <section ref="searchPanel" class="overview-search" @keydown.esc.prevent="collapseSearch" aria-labelledby="portal-search-title">
        <h2 id="portal-search-title" class="overview-visually-hidden">搜索全站档案</h2>
        <GsSearchField
          ref="searchInput"
          class="overview-search-form"
          as="form"
          input-id="portal-global-search"
          focus-id="portal-search"
          :model-value="query"
          aria-label="搜索偶像、卡片、歌曲、故事、活动或图鉴"
          placeholder="搜索全站档案…"
          clear-label="清空搜索"
          aria-controls="portal-search-results"
          :aria-expanded="searchOpen"
          @focus="searchOpen = true; setSearchCollapsed(false)"
          @update:model-value="onPortalSearchInput"
          @clear="onPortalSearchClear"
          @submit="submitPortalSearch"
        />

        <div v-if="searchOpen" id="portal-search-results" class="overview-search-results gs-enter-popover" role="region" aria-label="搜索结果" :aria-busy="Boolean(globalSearch.loading)">
          <div class="overview-search-head">
            <div v-if="quickSearchTerms.length" class="overview-search-shortcuts" aria-label="担当相关搜索"><span>相关搜索</span><button v-for="term in quickSearchTerms" :key="term" type="button" :aria-label="`搜索 ${term}`" @click="setSearchCollapsed(false); searchOpen = true; emit('search',term)">{{ term }}</button></div>
            <span v-else class="overview-search-head-label">全站快捷搜索</span>
            <button class="overview-search-collapse" type="button" aria-label="收起搜索结果" @click="collapseSearch"><X :size="16" aria-hidden="true" />收起</button>
          </div>
          <GsLoadingIndicator v-if="globalSearch.loading" class="overview-status" variant="text" message="正在搜索档案…" />
          <ArchiveErrorNote v-if="globalSearch.error" class="overview-error">{{ globalSearch.error }}</ArchiveErrorNote>
          <template v-if="searchGroups.length">
            <div class="overview-search-summary-bar">
              <p class="overview-search-total">核心域匹配 {{ formatCount(searchResults.length) }} 条 · 每类展示最多 6 条</p>
              <button type="button" class="overview-search-full-link" @click="openFullSearch()">全站搜索页（含活动·卡池·图鉴）<ChevronRight :size="15" aria-hidden="true" /></button>
            </div>
            <section v-for="group in searchGroups" :key="group.domain" class="overview-result-group" :aria-labelledby="`portal-search-${group.domain}`">
              <header><h3 :id="`portal-search-${group.domain}`">{{ domainLabel(group.domain) }} <span>{{ formatCount(group.total) }} 条</span></h3><button type="button" :data-archive-focus-id="`portal-search-directory:${group.domain}`" @click="openFullSearch(group.domain)">查看全部<ChevronRight :size="15" aria-hidden="true" /></button></header>
              <ul>
            <li v-for="result in group.rows" :key="result.key">
              <span v-if="result.avatar?.idolCode" class="overview-result-avatar" aria-hidden="true">
                <ArchiveIdolAvatar :idol-code="result.avatar.idolCode" :accent-color="result.avatar.accentColor" :ring="result.avatar.accentColor ? 'identity' : 'group'" :size="40" decorative />
              </span>
              <DomainMediaPreview v-else-if="result.image?.url" class="overview-result-image" :binding="result.image" :name="result.label" compact />
              <span v-else class="overview-result-kind" aria-hidden="true"><component :is="archiveNavigationIcons[result.domain] || Search" :size="21" /></span>
              <button type="button" :disabled="!result.target" :data-archive-focus-id="`portal-search:${result.key}`" @click="setSearchCollapsed(false); emit('open-result', result)"><span class="overview-result-copy"><small>{{ domainLabel(result.domain) }}</small><strong>{{ result.domain === 'stories' ? portalStoryTitle(result.storyFile || result.target?.file, result.label, result.storyDomain) : result.label }}</strong><span v-if="result.subtitle">{{ result.domain === 'stories' ? searchStorySubtitle(result) : result.subtitle }}</span></span><ChevronRight :size="18" aria-hidden="true" /></button>
            </li>
              </ul>
              <ArchiveContinuation :remaining="group.total - group.rows.length" unit="条" @click="openFullSearch(group.domain)" />
            </section>
          </template>
          <div v-else-if="!globalSearch.loading && !globalSearch.error" class="overview-search-empty-box">
            <p class="overview-status" role="status">{{ query.trim() ? '核心 4 域没有找到相关内容，可前往全站搜索检索活动、卡池、组合与图鉴。' : '搜索全站的偶像、组合、卡片、歌曲、故事、活动、卡池与图鉴。' }}</p>
            <button type="button" class="overview-search-full-link" @click="openFullSearch()">{{ query.trim() ? `在全站搜索「${query.trim()}」` : '打开全站搜索页' }}<ChevronRight :size="15" aria-hidden="true" /></button>
          </div>
        </div>
      </section>
      <div class="overview-toolbar-actions"><slot name="toolbar" /></div>
      </header>
    <div class="portal-overview">
      <slot name="notices" />
      <!-- Visually hidden scale slots: kept in DOM for assistive tech and the SSR loading-layout contract. -->
      <p class="overview-footprint" :class="{'is-preferred-footprint': preferredReference?.actionable}" aria-label="当前视角资料数量" :aria-busy="!footprints.length">
        <button v-for="count in footprintSlots" :key="count.id" type="button" :disabled="count.value === null" :title="count.id === 'stories' ? '当前视角出场条目 / 全站可读故事条目' : '当前视角关联条目 / 全站收录条目'" @click="openDirectory(count.id)">
          <b>{{ formatCount(count.value) }}<small v-if="preferredReference?.actionable"> / {{ formatCount(count.total) }}</small></b> <span>{{ count.label }}</span>
        </button>
      </p>

      <!-- Announced only: the placeholders below already hold the layout, so this line must not move it. -->
      <p v-if="desktopOverview.loading" class="overview-status overview-visually-hidden" role="status">正在读取门户资料…</p>
      <ArchiveErrorNote v-if="desktopOverview.error" class="overview-error">{{ desktopOverview.error }}<button type="button" data-archive-focus-id="portal-overview-retry" @click="emit('retry-overview')">重试门户资料</button></ArchiveErrorNote>

      <section class="overview-panel overview-featured" :class="{'is-all-view': !preferredReference?.actionable}" :style="preferredReference?.actionable ? heroStyle : undefined" :aria-labelledby="preferredReference?.actionable ? 'portal-workbench-title' : 'portal-almanac-title'">
        <template v-if="preferredReference?.actionable">
          <div class="overview-personal" :class="{'has-portrait': activePortrait && !portraitFailed}" :style="heroStyle">
            <header class="overview-identity">
              <div class="overview-identity-stage">
                <span v-if="portalBirthdayWatermark" class="overview-birthday-watermark" aria-hidden="true">{{ portalBirthdayWatermark }}</span>
                <div class="overview-portrait-slot">
                  <img v-if="activePortrait && !portraitFailed" class="overview-idol-art" :src="activePortrait.url" alt="" decoding="async" @error="portraitFailed = true" />
                  <ArchiveIdolAvatar v-else :idol-code="preferredReference.idolCode" :size="88" :accent-color="preferredReference.accentColor" decorative />
                </div>
                <div class="overview-identity-copy">
                  <p class="overview-eyebrow" :class="{'is-favorite': preferredReference?.idolCode === savedIdolCode}">
                    <Star v-if="preferredReference?.idolCode === savedIdolCode" :size="12" fill="currentColor" aria-hidden="true" />
                    <span>{{ preferredReference?.idolCode === savedIdolCode ? '我的担当' : '偶像档案' }}</span>
                  </p>
                  <p v-if="desktopOverview.preferredUnitName" class="overview-unit-name"><img v-if="unitLogoUrl && !unitLogoFailed" :src="unitLogoUrl" :alt="desktopOverview.preferredUnitName" decoding="async" @error="unitLogoFailed = true" /><span v-else>{{ desktopOverview.preferredUnitName }}</span></p>
                  <h2 id="portal-workbench-title">{{ preferredName }}</h2>
                  <p v-if="desktopOverview.kana" class="overview-kana">{{ desktopOverview.kana }}</p>
                </div>
              </div>
              <div class="overview-identity-dock">
                <button class="overview-home-action" type="button" data-archive-focus-id="portal-open-home" @click="emit('open-home', preferredReference.idolCode)">
                  <span>去{{ sectionLabel('home') }}</span>
                  <small v-if="compactVoiceSummary" class="overview-home-voices">{{ compactVoiceSummary }}</small>
                  <ChevronRight :size="15" aria-hidden="true" />
                </button>
                <span class="overview-dock-sep" aria-hidden="true"></span>
                <button type="button" class="overview-dock-link" aria-label="个人资料" data-archive-focus-id="portal-preferred:profile" @click="emit('open-preferred', { action: 'profile', idolCode: preferredReference.idolCode })">
                  <span class="dock-label-full">个人资料</span>
                  <span class="dock-label-short" aria-hidden="true">资料</span>
                </button>
                <button type="button" class="overview-dock-link" aria-label="工作剧情" data-archive-focus-id="portal-preferred:work" @click="emit('open-preferred', { action: 'work', idolCode: preferredReference.idolCode })">
                  <span class="dock-label-full">工作剧情</span>
                  <span class="dock-label-short" aria-hidden="true">工作</span>
                </button>
                <button type="button" class="overview-dock-link" aria-label="生日档案" data-archive-focus-id="portal-preferred:birthday" @click="emit('open-preferred', { action: 'birthday', idolCode: preferredReference.idolCode })">
                  <span class="dock-label-full">生日档案</span>
                  <span class="dock-label-short" aria-hidden="true">生日</span>
                </button>
                <span class="overview-dock-spacer" aria-hidden="true"></span>
                <button v-if="preferredReference.idolCode !== savedIdolCode" type="button" class="overview-hero-fav" @click="emit('save-preferred', preferredReference.idolCode)">
                  <Star :size="13" aria-hidden="true" />
                  <span>设为担当</span>
                </button>
              </div>
            </header>
          </div>
          <PortalBauhausMosaic
            class="overview-personal-stats"
            mode="idol"
            :active-panel="idolPanel"
            :selected-story-group="storyTab"
            :idol-name="preferredName"
            :idol-code="preferredReference.idolCode"
            :saved-idol-code="savedIdolCode"
            :producer-display-name="producerDisplayName"
            :stat-tiles="statTiles"
            :card-fan="idolCardFan"
            :story-snippets="portalStorySnippets"
            @select-panel="selectIdolPanel"
            @select-story-group="selectIdolStoryGroup"
            @open-directory="openDirectory($event)"
            @open-preferred="emit('open-preferred', $event)"
            @open-result="emit('open-result', $event)"
            @save-preferred="emit('save-preferred', $event)"
            @edit-personal="emit('edit-personal')"
          />
        </template>
        <template v-else>
          <PortalAlmanacHero
            :almanac-month="almanacMonth"
            :almanac="desktopOverview.almanac"
            :almanac-gashas="desktopOverview.almanacGashas"
            :month-number="almanacMonthNumber"
            :idols="idols"
            :idol-name="idolName"
            :loading="desktopOverview.loading"
            @step-month="stepAlmanacMonth"
            @select-month="almanacMonthNumber = $event"
            @open-result="emit('open-result', $event)"
          />
          <PortalBauhausMosaic
            mode="global"
            :active-panel="globalPanel"
            :global-summary="globalSummary"
            :preview-stories="collections.stories"
            :load-story-preview="loadStoryPreview"
            :present-story="presentStory"
            @select-panel="selectGlobalPanel"
            @open-directory="openDirectory($event)"
            @open-result="emit('open-result', $event)"
            @navigate="emit('navigate', $event)"
          />
        </template>
      </section>

      <!-- Global View Act 2: Unified Showcase (Linked to Top Bauhaus Bento) -->
      <section v-if="!preferredReference?.actionable" id="portal-global-showcase" ref="globalShowcaseRef" class="overview-panel overview-workspace" aria-label="全站展厅">
        <div class="workspace-sticky-bar">
          <div class="workspace-tabs" role="tablist" aria-label="全站展厅分类">
            <button
              v-for="tab in globalShowcaseTabs"
              :key="tab.id"
              type="button"
              role="tab"
              class="workspace-tab"
              :class="{ 'is-active': globalPanel === tab.id }"
              :aria-selected="globalPanel === tab.id"
              @click="globalPanel = tab.id"
            >
              <span>{{ tab.label }}</span>
            </button>
          </div>
        </div>

        <div class="workspace-body" role="tabpanel">
          <!-- Global Story Showcase -->
          <template v-if="globalPanel === 'story'">
            <div v-if="readableMainCollections.length" class="showcase-section">
              <h3 class="showcase-catalog-title">主线剧情</h3>
              <div class="showcase-chapters-grid">
                <button
                  v-for="(chapter, index) in readableMainCollections.slice(0, 2)"
                  :key="chapter.id"
                  type="button"
                  class="showcase-chapter-card"
                  @click="emit('open-result', chapter)"
                >
                  <div class="showcase-chapter-cover">
                    <img v-if="mainChapterArt(chapter, index)" :src="mainChapterArt(chapter, index)" alt="" :style="index < 2 ? mainArtStyle(index) : undefined" width="1456" height="553" loading="lazy" decoding="async" />
                    <div v-else class="showcase-chapter-fallback">MAIN STORY</div>
                  </div>
                  <div class="showcase-chapter-info">
                    <strong>{{ chapter.title }}</strong>
                    <div class="showcase-chapter-foot">
                      <span>{{ chapter.chapterCount }} 节 · {{ chapter.episodeCount }} 话</span>
                      <span class="showcase-chapter-cta">开始阅读 <ChevronRight :size="14" aria-hidden="true" /></span>
                    </div>
                  </div>
                </button>
              </div>
            </div>
            <div class="showcase-section">
              <h3 class="showcase-catalog-title">分类剧情</h3>
              <div class="showcase-cat-grid">
                <button
                  v-for="cat in globalStoryCategories"
                  :key="cat.id"
                  type="button"
                  class="showcase-cat-btn"
                  @click="emit('open-result', { target: { view: 'story_gateway', gateway: cat.id } })"
                >
                  <span class="showcase-cat-name">{{ cat.label }}</span>
                  <span class="showcase-cat-meta">{{ cat.count !== null ? `${formatCount(cat.count)} ${cat.unit}` : '进入' }} <ChevronRight :size="14" aria-hidden="true" /></span>
                </button>
              </div>
            </div>
            <div v-if="globalInteractionsGroup?.entries?.length" class="showcase-section">
              <h3 class="showcase-catalog-title">{{ globalInteractionsGroup.label }}</h3>
              <div class="showcase-cat-grid">
                <button
                  v-for="entry in globalInteractionsGroup.entries"
                  :key="entry.id"
                  type="button"
                  class="showcase-cat-btn"
                  @click="emit('navigate', entry.target)"
                >
                  <span class="showcase-cat-name">{{ entry.label }}</span>
                  <span class="showcase-cat-meta">{{ entry.count !== null ? formatCount(entry.count) : '进入' }} <ChevronRight :size="14" aria-hidden="true" /></span>
                </button>
              </div>
            </div>
            <div class="workspace-progressive-foot">
              <div class="workspace-foot-actions">
                <button type="button" class="workspace-dir-btn" @click="openDirectory('stories')">
                  <span>浏览全部剧情目录</span>
                  <ChevronRight :size="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>

          <!-- Global Songs Showcase -->
          <template v-else-if="globalPanel === 'songs'">
            <GsTabs
              v-if="globalSongLineupTabs.length"
              v-model="globalSongTab"
              class="workspace-sub-tabs"
              size="panel"
              aria-label="歌曲编制筛选"
              :options="globalSongLineupTabs.map(t => ({ value: t.id, label: t.label, count: formatCount(t.count) }))"
            />
            <div class="showcase-songs-grid">
              <article v-for="song in globalFilteredSongs" :key="song.id" class="showcase-song-card">
                <div class="overview-song-cover"><DomainMediaPreview class="overview-song-image" :binding="song.image" :name="song.title" deferred /></div>
                <div class="overview-song-copy">
                  <button class="overview-song-detail" type="button" :disabled="!song.target" :data-archive-focus-id="`portal-song:${song.id}`" @click="emit('open-result', song)">
                    <strong>{{ song.title }}</strong>
                    <small v-if="song.performerLabel">{{ song.performerLabel }}</small>
                    <small v-else-if="song.performers?.length">{{ song.performers.map(person => person.name).join('、') }}</small>
                    <small v-else-if="song.unitName">{{ song.unitName }}</small>
                  </button>
                </div>
                <button v-if="song.stageTarget" class="overview-stage-button" type="button" :aria-label="`在舞台中打开 ${song.title}`" :title="`在舞台中打开 ${song.title}`" :data-archive-focus-id="`portal-song-stage:${song.id}`" @click="emit('open-stage', song.stageTarget)">
                  <Play :size="15" aria-hidden="true" />
                </button>
              </article>
              <button type="button" class="showcase-songs-all-card" @click="openDirectory('songs')">
                <span class="showcase-songs-all-copy">
                  <strong>进入完整曲库</strong>
                  <small>查看全部 {{ formatCount(globalSummary.songCount) }} 首歌曲与舞台</small>
                </span>
                <ChevronRight :size="16" aria-hidden="true" />
              </button>
            </div>
          </template>

          <!-- Global Events Showcase (Backed by Almanac Readmodels) -->
          <template v-else-if="globalPanel === 'events'">
            <div v-if="visibleGlobalAlmanacEvents.length" class="almanac-showcase-list">
              <button
                v-for="item in visibleGlobalAlmanacEvents"
                :key="`event:${item.id}:${item.sortAt}`"
                type="button"
                class="almanac-showcase-row"
                :data-archive-focus-id="`portal-almanac-event:${item.id}`"
                @click="openGlobalAlmanacItem(item)"
              >
                <div class="almanac-showcase-banner">
                  <img v-if="item.image?.url" :src="item.image.url" alt="" loading="lazy" decoding="async" />
                  <div v-else class="almanac-showcase-fallback">活动</div>
                </div>
                <div class="almanac-showcase-copy">
                  <div class="almanac-showcase-meta">
                    <span>{{ almanacEventDate(item.sortAt) }}</span>
                    <span v-if="item.isReprint" class="almanac-showcase-flag">复刻</span>
                  </div>
                  <strong>{{ item.title }}</strong>
                </div>
                <ChevronRight :size="16" class="almanac-showcase-chevron" aria-hidden="true" />
              </button>
            </div>
            <GsLoadingIndicator v-else-if="desktopOverview.loading" class="overview-empty" variant="text" message="正在读取活动档案…" />
            <p v-else class="overview-empty">暂无可展示的记录，可前往目录查阅。</p>
            <div v-if="globalAlmanacEvents.length > SHORT_LIST_THRESHOLD" class="workspace-progressive-foot">
              <div class="workspace-progress-row">
                <span>已展示 <strong>{{ visibleGlobalAlmanacEvents.length }}</strong> / {{ formatCount(globalAlmanacEvents.length) }} 项</span>
              </div>
              <div class="workspace-foot-actions">
                <button v-if="visibleGlobalAlmanacEvents.length < globalAlmanacEvents.length" type="button" class="workspace-expand-btn" @click="globalEventsVisible += 6">
                  <span>展开更多（+{{ Math.min(6, globalAlmanacEvents.length - visibleGlobalAlmanacEvents.length) }}，剩余 {{ globalAlmanacEvents.length - visibleGlobalAlmanacEvents.length }} 项）</span>
                  <ChevronDown :size="14" aria-hidden="true" />
                </button>
                <button v-else type="button" class="workspace-collapse-btn" @click="globalEventsVisible = 6">
                  <span>收起列表</span>
                  <ChevronUp :size="14" aria-hidden="true" />
                </button>
                <button type="button" class="workspace-dir-btn" @click="openDirectory('events')">
                  <span>活动目录</span>
                  <ChevronRight :size="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>

          <!-- Global Gashas Showcase (Backed by Almanac Readmodels) -->
          <template v-else-if="globalPanel === 'gashas'">
            <div v-if="visibleGlobalAlmanacGashas.length" class="almanac-showcase-list">
              <button
                v-for="item in visibleGlobalAlmanacGashas"
                :key="`gasha:${item.id}:${item.sortAt}`"
                type="button"
                class="almanac-showcase-row"
                :data-archive-focus-id="`portal-almanac-gasha:${item.id}`"
                @click="openGlobalAlmanacItem(item)"
              >
                <div class="almanac-showcase-banner">
                  <img v-if="item.image?.url" :src="item.image.url" alt="" loading="lazy" decoding="async" />
                  <div v-else class="almanac-showcase-fallback">卡池</div>
                </div>
                <div class="almanac-showcase-copy">
                  <div class="almanac-showcase-meta">
                    <span>{{ almanacEventDate(item.sortAt) }}</span>
                    <span v-if="item.isReprint" class="almanac-showcase-flag">复刻</span>
                  </div>
                  <strong>{{ item.title }}</strong>
                </div>
                <ChevronRight :size="16" class="almanac-showcase-chevron" aria-hidden="true" />
              </button>
            </div>
            <GsLoadingIndicator v-else-if="desktopOverview.loading || globalGashaState === 'loading'" class="overview-empty" variant="text" message="正在读取卡池档案…" />
            <p v-else class="overview-empty">暂无可展示的记录，可前往目录查阅。</p>
            <div v-if="globalAlmanacGashas.length > SHORT_LIST_THRESHOLD" class="workspace-progressive-foot">
              <div class="workspace-progress-row">
                <span>已展示 <strong>{{ visibleGlobalAlmanacGashas.length }}</strong> / {{ formatCount(globalAlmanacGashas.length) }} 项</span>
              </div>
              <div class="workspace-foot-actions">
                <button v-if="visibleGlobalAlmanacGashas.length < globalAlmanacGashas.length" type="button" class="workspace-expand-btn" @click="globalGashasVisible += 6">
                  <span>展开更多（+{{ Math.min(6, globalAlmanacGashas.length - visibleGlobalAlmanacGashas.length) }}，剩余 {{ globalAlmanacGashas.length - visibleGlobalAlmanacGashas.length }} 项）</span>
                  <ChevronDown :size="14" aria-hidden="true" />
                </button>
                <button v-else type="button" class="workspace-collapse-btn" @click="globalGashasVisible = 6">
                  <span>收起列表</span>
                  <ChevronUp :size="14" aria-hidden="true" />
                </button>
                <button type="button" class="workspace-dir-btn" @click="emit('navigate', 'gashas')">
                  <span>卡池目录</span>
                  <ChevronRight :size="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>

          <!-- Global Catalog Showcase (Pure 6 Collection Entries) -->
          <template v-else-if="globalPanel === 'catalog'">
            <div v-if="globalCollectionGroup?.entries?.length" class="showcase-cat-grid">
              <button
                v-for="entry in globalCollectionGroup.entries"
                :key="entry.id"
                type="button"
                class="showcase-cat-btn"
                @click="emit('navigate', entry.target)"
              >
                <span class="showcase-cat-name">{{ entry.label }}</span>
                <span class="showcase-cat-meta">{{ entry.count !== null ? formatCount(entry.count) : '进入' }} <ChevronRight :size="14" aria-hidden="true" /></span>
              </button>
            </div>
          </template>
        </div>
      </section>

      <section v-if="!preferredReference?.actionable" class="overview-panel overview-unit-hub" aria-labelledby="portal-units-title">
        <header class="overview-section-heading"><h2 id="portal-units-title">找到你的组合 <small>{{ desktopOverview.units?.length || unitPlaceholderCount || '' }} 个组合</small></h2><button type="button" @click="emit('navigate', 'idols')">偶像目录<ChevronRight :size="16" /></button></header>
        <div class="overview-unit-matrix"><article v-for="(unit, index) in desktopOverview.units || []" ref="unitTiles" :key="unit.id" :data-near-key="unit.id" class="overview-unit-tile" :style="{'--unit-color':unit.color}">
          <button type="button" class="overview-unit-logo" :aria-label="`打开组合 ${unit.title}`" :data-archive-focus-id="`portal-unit:${unit.id}`" @click="emit('open-result', unit)"><span class="overview-unit-title" aria-hidden="true">{{ unit.title }}</span><img v-if="unitNear(unit.id, index) && !failedUnitLogos.has(unit.id)" :src="getUnitLogoUrl(unit.id)" :alt="unit.title" :fetchpriority="index < 4 ? 'high' : undefined" decoding="async" @error="failedUnitLogos.add(unit.id)" /></button>
          <div class="overview-unit-members" :aria-label="`${unit.title}成员`"><button v-for="idol in unit.members" :key="idol.id" type="button" :aria-label="`查看${idol.name}的档案`" @click="chooseScope(idol.id)"><ArchiveIdolAvatar :idol-code="unitNear(unit.id, index) ? idol.id : ''" ring="group" :size="28" :gap="0" fallback-text="" decorative /></button></div>
        </article><article v-for="n in unitPlaceholderCount" :key="`unit-placeholder-${n}`" class="overview-unit-tile is-placeholder" aria-hidden="true"></article></div>
      </section>

      <!-- Idol View Bottom: Unified Detail Workspace (Driven by Top 2x2 Bento) -->
      <section v-if="preferredReference?.actionable" id="portal-idol-workspace" ref="idolWorkspaceRef" class="overview-panel overview-workspace" aria-label="个人资料工作台">
        <div class="workspace-sticky-bar">
          <div class="workspace-tabs" role="tablist" aria-label="个人档案分类">
            <button
              v-for="tab in idolWorkspaceTabs"
              :key="tab.id"
              type="button"
              role="tab"
              class="workspace-tab"
              :class="{ 'is-active': idolPanel === tab.id }"
              :aria-selected="idolPanel === tab.id"
              @click="idolPanel = tab.id"
            >
              <span>{{ tab.label }}</span>
            </button>
          </div>
        </div>

        <div class="workspace-body" role="tabpanel">
          <!-- Idol Stories Panel -->
          <template v-if="idolPanel === 'story'">
            <div class="workspace-sub-toolbar">
              <GsTabs
                class="workspace-sub-tabs"
                size="panel"
                aria-label="故事分类"
                :model-value="storyTab"
                :options="storyTabs.map(t => ({ value: t.id, label: t.label, count: t.id === 'all' ? undefined : formatCount(t.count) }))"
                @update:model-value="selectIdolStoryGroup($event)"
              />

              <GsSearchField
                v-if="idolStoryCatTotal > SHORT_LIST_THRESHOLD"
                v-model="storyInlineQuery"
                class="workspace-inline-search"
                inset
                :placeholder="`筛选当前 ${formatCount(idolStoryCatTotal)} 篇…`"
                aria-label="快速筛选当前故事列表"
                @focus="ensureIdolStoriesExpanded"
                @update:model-value="ensureIdolStoriesExpanded"
              />
            </div>

            <div v-if="visibleIdolStoryRows.length" class="overview-story-list">
              <article v-for="{ story, visual } in visibleIdolStoryRows" :key="story.id" class="overview-story">
                <span class="overview-story-visual">
                  <span v-if="visual.kind === 'cover'" class="overview-story-image"><img :src="visual.src" alt="" width="64" height="36" loading="lazy" decoding="async" /></span>
                  <span v-else-if="visual.kind === 'unit'" class="overview-story-unit-logo"><img :src="visual.src" alt="" loading="lazy" decoding="async" /></span>
                  <ArchiveIdolAvatar v-else-if="visual.kind === 'idol'" :idol-code="visual.idol.id" :accent-color="visual.idol.color || ''" ring="identity" :size="38" decorative />
                  <span v-else class="overview-story-badge" aria-hidden="true"><component :is="storyVisualIcon(visual.icon)" :size="18" /></span>
                </span>
                <button type="button" :disabled="!story.target" :data-archive-focus-id="`portal-story:${story.id}`" @click="emit('open-result', story)">
                  <span class="overview-story-copy">
                    <small v-if="story.subtitle">{{ overviewStorySubtitle(story) }}</small>
                    <strong :class="{ 'is-title-pending': storyTitle.pending() }">{{ portalStoryTitle(story.id, story.title, story.domain) }}</strong>
                  </span>
                  <span v-if="story.cast?.length" class="overview-story-cast" role="img" :aria-label="`登场偶像：${story.cast.map(idol => idol.name).join('、')}`">
                    <ArchiveIdolAvatar v-for="idol in story.cast.slice(0, 3)" :key="idol.id" :idol-code="idol.id" ring="group" :size="24" :gap="0" decorative />
                    <small v-if="story.cast.length > 3">+{{ story.cast.length - 3 }}</small>
                  </span>
                  <ChevronRight :size="16" aria-hidden="true" />
                </button>
              </article>
            </div>
            <GsLoadingIndicator v-else-if="desktopOverview.loading || desktopOverview.expandingStories" class="overview-empty" variant="text" message="正在读取全部故事目录…" />
            <p v-else class="overview-empty">{{ storyInlineQuery.trim() ? `未找到包含「${storyInlineQuery.trim()}」的剧情` : '暂无可展示的故事预览，可前往目录查阅。' }}</p>

            <div v-if="idolStoryEffectiveTotal > SHORT_LIST_THRESHOLD" class="workspace-progressive-foot">
              <div class="workspace-progress-row">
                <span>已展示 <strong>{{ visibleIdolStoryRows.length }}</strong> / {{ formatCount(idolStoryEffectiveTotal) }} 篇</span>
              </div>
              <div class="workspace-foot-actions">
                <button v-if="visibleIdolStoryRows.length < idolStoryEffectiveTotal" type="button" class="workspace-expand-btn" :disabled="desktopOverview.expandingStories" @click="expandMoreIdolStories">
                  <span>{{ desktopOverview.expandingStories ? '正在载入全部剧情…' : `展开更多（+${Math.min(PAGE_STEP_LIST, idolStoryEffectiveTotal - visibleIdolStoryRows.length)}，剩余 ${idolStoryEffectiveTotal - visibleIdolStoryRows.length} 篇）` }}</span>
                  <ChevronDown :size="14" aria-hidden="true" />
                </button>
                <button v-else type="button" class="workspace-collapse-btn" @click="storyVisible = 5">
                  <span>已展示全部 {{ formatCount(idolStoryEffectiveTotal) }} 篇 · 收起列表</span>
                  <ChevronUp :size="14" aria-hidden="true" />
                </button>
                <button type="button" class="workspace-dir-btn" data-archive-focus-id="portal-stories-all" @click="openIdolPanelDirectory">
                  <span>完整目录</span>
                  <ChevronRight :size="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>

          <!-- Idol Songs Panel -->
          <template v-else-if="idolPanel === 'songs'">
            <div v-if="visibleIdolSongs.length" class="overview-song-list">
              <article v-for="song in visibleIdolSongs" :key="song.id" class="overview-song">
                <div class="overview-song-cover"><DomainMediaPreview class="overview-song-image" :binding="song.image" :name="song.title" deferred /></div>
                <div class="overview-song-copy"><button class="overview-song-detail" type="button" :disabled="!song.target" :data-archive-focus-id="`portal-song:${song.id}`" @click="emit('open-result', song)"><strong>{{ song.title }}</strong><small v-if="song.performerLabel">{{ song.performerLabel }}</small><small v-else-if="song.performers?.length">{{ song.performers.map(person => person.name).join('、') }}</small><small v-else-if="song.unitName">{{ song.unitName }}</small><small v-if="song.relationLabel" class="overview-relation">{{ song.relationLabel }}</small></button></div>
                <button v-if="song.stageTarget" class="overview-stage-button" type="button" :aria-label="`在舞台中打开 ${song.title}`" :title="`在舞台中打开 ${song.title}`" :data-archive-focus-id="`portal-song-stage:${song.id}`" @click="emit('open-stage', song.stageTarget)"><Play :size="15" aria-hidden="true" /><span class="overview-visually-hidden">打开舞台</span></button>
              </article>
            </div>
            <GsLoadingIndicator v-else-if="desktopOverview.loading" class="overview-empty" variant="text" message="正在读取歌曲预览…" />
            <p v-else class="overview-empty">暂无可展示的歌曲预览，可前往目录查阅。</p>
            <div v-if="allIdolSongs.length > SHORT_LIST_THRESHOLD" class="workspace-progressive-foot">
              <div class="workspace-foot-actions">
                <button v-if="visibleIdolSongs.length < allIdolSongs.length" type="button" class="workspace-expand-btn" @click="songsVisible += PAGE_STEP_LIST">
                  <span>展开更多（+{{ Math.min(PAGE_STEP_LIST, allIdolSongs.length - visibleIdolSongs.length) }}，剩余 {{ allIdolSongs.length - visibleIdolSongs.length }} 首）</span>
                  <ChevronDown :size="14" aria-hidden="true" />
                </button>
                <button v-else type="button" class="workspace-collapse-btn" @click="songsVisible = 6">
                  <span>收起列表</span>
                  <ChevronUp :size="14" aria-hidden="true" />
                </button>
                <button type="button" class="workspace-dir-btn" data-archive-focus-id="portal-songs-all" @click="openDirectory('songs')">
                  <span>完整目录</span>
                  <ChevronRight :size="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>

          <!-- Idol Events Panel -->
          <template v-else-if="idolPanel === 'events'">
            <div v-if="visibleIdolEvents.length" class="overview-event-grid">
              <article v-for="event in visibleIdolEvents" :key="event.id" class="overview-event">
                <DomainMediaPreview v-if="event.image?.url" class="overview-event-image" :binding="event.image" :name="eventText(event.title)" deferred />
                <button type="button" :disabled="!event.target" :data-archive-focus-id="`portal-event:${event.id}`" @click="emit('open-result', event)">
                  <span>
                    <strong>{{ portalEventTitle(event.title) }}</strong>
                    <small v-if="event.subtitle">{{ event.subtitle }}</small>
                    <small v-if="event.relationLabel" class="overview-relation">{{ event.relationLabel }}</small>
                  </span>
                  <ChevronRight :size="16" aria-hidden="true" />
                </button>
              </article>
            </div>
            <GsLoadingIndicator v-else-if="desktopOverview.loading" class="overview-empty" variant="text" message="正在读取活动预览…" />
            <p v-else class="overview-empty">暂无可展示的活动记录，可前往目录查阅。</p>
            <div v-if="events.length > SHORT_LIST_THRESHOLD" class="workspace-progressive-foot">
              <div class="workspace-foot-actions">
                <button v-if="visibleIdolEvents.length < events.length" type="button" class="workspace-expand-btn" @click="eventsVisible += PAGE_STEP_LIST">
                  <span>展开更多（+{{ Math.min(PAGE_STEP_LIST, events.length - visibleIdolEvents.length) }}，剩余 {{ events.length - visibleIdolEvents.length }} 场）</span>
                  <ChevronDown :size="14" aria-hidden="true" />
                </button>
                <button v-else type="button" class="workspace-collapse-btn" @click="eventsVisible = 6">
                  <span>收起列表</span>
                  <ChevronUp :size="14" aria-hidden="true" />
                </button>
                <button type="button" class="workspace-dir-btn" data-archive-focus-id="portal-events-all" @click="openDirectory('events')">
                  <span>完整目录</span>
                  <ChevronRight :size="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>

          <!-- Idol Cards Panel -->
          <template v-else-if="idolPanel === 'cards'">
            <GsTabs
              v-if="idolCardRarityTabs.length > 1"
              class="workspace-sub-tabs"
              size="panel"
              aria-label="卡片稀有度筛选"
              :model-value="cardRarityTab"
              :options="idolCardRarityTabs.map(t => ({ value: t.id, label: t.label, count: t.id === 'all' ? undefined : formatCount(t.count) }))"
              @update:model-value="cardRarityTab = $event; cardsVisible = defaultCardsVisible()"
            />
            <div v-if="desktopOverview.expandingCards" class="workspace-short-meta">
              <span>正在载入全部卡片…</span>
            </div>
            <div v-if="visibleIdolCards.length" class="workspace-cards-grid">
              <button
                v-for="card in visibleIdolCards"
                :key="card.id"
                type="button"
                class="workspace-card-tile"
                @click="emit('open-result', card)"
              >
                <div class="workspace-card-art" :class="{ 'is-icon': compact }">
                  <img
                    v-if="compact ? workspaceCardIconUrl(card) : card.image?.url"
                    :src="compact ? workspaceCardIconUrl(card) : card.image.url"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    @error="compact ? onWorkspaceCardIconError($event, card) : undefined"
                  />
                  <span v-if="compact && card.rarity" class="workspace-card-rarity is-corner" :data-rarity="card.rarity">{{ card.rarity }}</span>
                </div>
                <div class="workspace-card-meta">
                  <span v-if="!compact && card.rarity" class="workspace-card-rarity" :data-rarity="card.rarity">{{ card.rarity }}</span>
                  <span class="workspace-card-title">{{ card.title }}</span>
                </div>
              </button>
            </div>
            <GsLoadingIndicator v-else-if="desktopOverview.loading || desktopOverview.expandingCards" class="overview-empty" variant="text" message="正在读取卡片列表…" />
            <p v-else class="overview-empty">暂无可展示的卡片，可前往目录查阅。</p>
            <div v-if="idolCardEffectiveTotal > SHORT_LIST_THRESHOLD" class="workspace-progressive-foot">
              <div class="workspace-progress-row">
                <span>已展示 <strong>{{ visibleIdolCards.length }}</strong> / {{ formatCount(idolCardEffectiveTotal) }} 张</span>
              </div>
              <div class="workspace-foot-actions">
                <button v-if="visibleIdolCards.length < idolCardEffectiveTotal" type="button" class="workspace-expand-btn" :disabled="desktopOverview.expandingCards" @click="expandMoreIdolCards">
                  <span>{{ desktopOverview.expandingCards ? '正在载入全部卡片…' : `展开更多（+${Math.min(cardPageStep, idolCardEffectiveTotal - visibleIdolCards.length)}，剩余 ${idolCardEffectiveTotal - visibleIdolCards.length} 张）` }}</span>
                  <ChevronDown :size="14" aria-hidden="true" />
                </button>
                <button v-else type="button" class="workspace-collapse-btn" @click="cardsVisible = defaultCardsVisible()">
                  <span>已展示全部 {{ formatCount(idolCardEffectiveTotal) }} 张 · 收起列表</span>
                  <ChevronUp :size="14" aria-hidden="true" />
                </button>
                <button type="button" class="workspace-dir-btn" @click="openIdolPanelDirectory">
                  <span>完整目录</span>
                  <ChevronRight :size="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>

          <!-- Idol Communication Panel -->
          <template v-else-if="idolPanel === 'chat'">
            <GsSegmented
              class="workspace-sub-segmented"
              compact
              aria-label="通信分类"
              :model-value="chatTab"
              :options="idolCommOptions"
              @update:model-value="chatTab = $event; chatVisible = 6"
            />
            <div v-if="visibleIdolCommRows.length" class="overview-story-list">
              <article v-for="item in visibleIdolCommRows" :key="item.key" class="overview-story">
                <span class="overview-story-visual">
                  <span class="overview-story-badge" aria-hidden="true">
                    <Phone v-if="item.icon === 'phone'" :size="18" />
                    <MessageSquareText v-else :size="18" />
                  </span>
                </span>
                <button type="button" :disabled="item.disabled" @click="emit('open-result', item.result)">
                  <span class="overview-story-copy">
                    <small>{{ item.meta }}</small>
                    <strong :lang="item.lang" :class="{ 'is-title-pending': item.pending }"><template v-for="(part, index) in item.parts" :key="`${part.type}:${index}`"><span v-if="part.type === 'text'">{{ part.text }}</span><img v-else class="comm-inline-emoji" :src="getEmojiUrl(part.id)" :alt="part.alt" /></template></strong>
                  </span>
                  <ChevronRight :size="16" aria-hidden="true" />
                </button>
              </article>
            </div>
            <GsLoadingIndicator v-else-if="desktopOverview.loading || desktopOverview.loadingMobileComm" class="overview-empty" variant="text" message="正在读取通信记录…" />
            <p v-else class="overview-empty">暂无可展示的通信记录，可前往完整档案查阅。</p>
            <div class="workspace-progressive-foot">
              <div v-if="activeIdolCommBundles.length > SHORT_LIST_THRESHOLD" class="workspace-progress-row">
                <span>已展示 <strong>{{ visibleIdolCommRows.length }}</strong> / {{ formatCount(activeIdolCommBundles.length) }} 条</span>
              </div>
              <div class="workspace-foot-actions">
                <button v-if="activeIdolCommBundles.length > SHORT_LIST_THRESHOLD && visibleIdolCommRows.length < activeIdolCommBundles.length" type="button" class="workspace-expand-btn" @click="chatVisible += PAGE_STEP_LIST">
                  <span>展开更多（+{{ Math.min(PAGE_STEP_LIST, activeIdolCommBundles.length - visibleIdolCommRows.length) }}，剩余 {{ activeIdolCommBundles.length - visibleIdolCommRows.length }} 条）</span>
                  <ChevronDown :size="14" aria-hidden="true" />
                </button>
                <button v-else-if="activeIdolCommBundles.length > SHORT_LIST_THRESHOLD" type="button" class="workspace-collapse-btn" @click="chatVisible = 6">
                  <span>收起列表</span>
                  <ChevronUp :size="14" aria-hidden="true" />
                </button>
                <button type="button" class="workspace-dir-btn" @click="emit('open-preferred', { action: 'mobile', idolCode: preferredReference.idolCode, mobileMode: chatTab })">
                  <span>进入完整通信档案</span>
                  <ChevronRight :size="14" aria-hidden="true" />
                </button>
              </div>
            </div>
          </template>
        </div>
      </section>
      <ArchiveTerminalDialog class="portal-scope-dialog" :open="scopeOpen" title="切换资料馆视角" title-id="portal-scope-title" @close="scopeOpen = false">
        <p class="overview-dialog-note">切换浏览视角不会修改已保存的担当。</p>
        <div class="overview-scope-actions" :class="{ 'is-single': !savedIdolCode }"><button type="button" :aria-pressed="!preferredReference?.actionable" @click="chooseScope('')"><Users :size="18" />全站档案大厅</button><button v-if="savedIdolCode" type="button" :aria-pressed="preferredReference?.idolCode === savedIdolCode" @click="chooseScope(savedIdolCode)"><ArchiveIdolAvatar :idol-code="savedIdolCode" :accent-color="idols.find(row=>row.id===savedIdolCode)?.color || ''" ring="identity" :size="28" decorative />我的担当 · {{ idolName(savedIdolCode, idols.find(row=>row.id===savedIdolCode)?.name) }}</button></div>
        <ArchiveIdolPickerPanel compact :idols="idols" :idol-name="idolName" :idol-search="idolSearch" :model-value="preferredReference?.idolCode || ''" @update:model-value="chooseScope" />
      </ArchiveTerminalDialog>
      <footer class="overview-footer">{{ ARCHIVE_BRAND.english }} · 非官方资料存档 · <button type="button" class="overview-footer-link" @click="emit('navigate', 'about')">关于本站</button></footer>
    </div>
  </div>
</template>

<script setup>
import { eventText } from './useArchiveEventText.js'
import { chapterLabel } from '../../presentation/chapterLabel.js'
import { useLocalizedStoryText } from './useReaderTitles.js'
import { computed, defineAsyncComponent, nextTick, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { BookOpen, Cake, ChevronDown, ChevronRight, ChevronsUpDown, ChevronUp, MessageSquareText, Phone, Play, Sparkles, Star, Users, X } from '@lucide/vue'
import ArchiveContinuation from './ArchiveContinuation.vue'
import ArchiveErrorNote from './ArchiveErrorNote.vue'
import ArchiveIdolAvatar from './ArchiveIdolAvatar.vue'
import DomainMediaPreview from './DomainMediaPreview.vue'
import ArchiveTerminalDialog from './terminal/ArchiveTerminalDialog.vue'
import ArchiveIdolPickerPanel from './terminal/ArchiveIdolPickerPanel.vue'
import { archiveNavigationIcons } from './archiveNavigationIcons.js'
import { ARCHIVE_BRAND, sectionLabel } from '../../core/archiveSections.js'
import GsLoadingIndicator from '../GsLoadingIndicator.vue'
import GsSearchField from '../gs/GsSearchField.vue'
import GsSegmented from '../gs/GsSegmented.vue'
import GsTabs from '../gs/GsTabs.vue'
import { useNearViewportKeys } from './useNearViewport.js'
import { ALMANAC_MONTHS, almanacEventDate, almanacEventTarget, almanacGashaTarget, currentJapanMonth, portalAlmanacMonth } from '../../presentation/PortalAlmanac.js'
import { PORTAL_FOOTPRINT_IDS, portalFootprintLabel } from '../../presentation/ArchivePortalPresentation.js'
import { SONG_LINEUP_TAXONOMY, classifySongLineup } from '../../presentation/SongLineupTaxonomy.js'
import { portalCardFilters, portalHubGroups, portalPreferredStatTiles } from '../../presentation/PortalOverviewPanels.js'
import { getEmojiUrl, getUnitLogoUrl } from '../../utils/AssetResolver.js'
import { getCardIconUrl } from '../../utils/CardAssetResolver.js'
import { archiveLineText, loadArchiveNames } from './useArchiveNamedText.js'
import { storyGroup } from '../../presentation/PortalDraw.js'
import { gashaText } from './useArchiveGashaText.js'
import { projectCommunicationInlineContent } from '../../presentation/communicationInlineContent.js'
import { resolveStoryRowVisual } from '../../presentation/storyRowVisual.js'
import { idolStageLight } from '../../presentation/idolStageLight.js'
import idolVisualFocus from '../../presentation/idolVisualFocus.json'
import idolBirthdays from '../../presentation/idolBirthdays.json'

const PortalBauhausMosaic = defineAsyncComponent(() => import('./PortalBauhausMosaic.vue'))
const PortalAlmanacHero = defineAsyncComponent(() => import('./PortalAlmanacHero.vue'))

const props = defineProps({
  canGoBack: Boolean,
  savedIdolCode: { type: String, default: '' },
  idols: { type: Array, default: () => [] },
  idolSearch: { type: Function, default: () => '' },
  producerDisplayName: { type: String, default: '' },
  preferredReference: { type: Object, default: null },
  idolName: { type: Function, default: () => '' },
  preferredActions: { type: Array, default: () => [] },
  loadStoryPreview: Function,
  desktopOverview: { type: Object, default: () => ({}) },
  globalSearch: { type: Object, default: () => ({}) },
})
const readableMainCollections = computed(() => (props.desktopOverview.mainCollections || []).filter(row => row.target && row.episodeCount > 0))
// Story rows carry only their file: the title comes from the Reader title index when one is bound,
// and "主线剧情 · 第5話" shows its chapter word in the reader's language.
const storyTitle = useLocalizedStoryText()
const phoneQuery = typeof window !== 'undefined' ? window.matchMedia?.('(max-width: 760px)') : null
const compact = ref(Boolean(phoneQuery?.matches))
function syncCompact() { compact.value = phoneQuery.matches }
onMounted(() => phoneQuery?.addEventListener?.('change', syncCompact))
onBeforeUnmount(() => phoneQuery?.removeEventListener?.('change', syncCompact))
const portalEventTitle = source => eventText(source, compact.value)
function portalStoryTitle(file, source, domain) {
  const title = storyTitle.title(file, source, domain)
  return domain === 'event' ? portalEventTitle(title) : title
}
const searchStorySubtitle = item => storyTitle.subtitle({
  file: item.storyFile,
  domain: item.storyDomain,
  episodeLabel: item.episodeLabel,
  rawSubtitle: item.rawSubtitle || item.subtitle,
  protagonistName: item.protagonistName,
  domainLabel: item.domainLabel,
})
const overviewStorySubtitle = story => {
  const parts = String(story?.subtitle || '').split(' · ').filter(Boolean)
  if (story.domain === 'card_scenarios') return ['电话通信', story.cast?.[0]?.name].filter(Boolean).join(' · ')
  if (story.domain === 'work') return ['工作剧情', story.cast?.[0]?.name].filter(Boolean).join(' · ')
  if (story.domain === 'extra') return storyTitle.subtitle({ file: story.id, domain: 'extra', domainLabel: parts[0] || '额外剧情' })
  if (story.domain === 'event') return storyTitle.subtitle({ file: story.id, domain: 'event', episodeLabel: parts.slice(1).join(' · '), domainLabel: parts[0] })
  if (story.domain === 'main') {
    const file = String(story.id || story.target?.file || '')
    const sec = String(story.sectionId || story.target?.sectionId || '')
    const chapterNum = sec === '101' || /^1_4_001_/u.test(file) ? 1 : (sec === '102' || /^1_4_002_/u.test(file) ? 2 : 0)
    if (chapterNum) return [`主线 第${chapterNum}章`, ...parts.slice(1).map(chapterLabel)].join(' · ')
  }
  return parts.map(chapterLabel).join(' · ')
}
const emit = defineEmits(['back', 'open-home', 'navigate', 'edit-personal', 'open-preferred', 'search', 'open-search', 'open-result', 'open-directory', 'open-stage', 'retry-overview', 'select-scope', 'save-preferred', 'expand-cards', 'expand-stories', 'load-mobile-comm'])
const SEARCH_COLLAPSED_KEY = 'sidem:portal-search-collapsed'
function isSearchCollapsed() {
  try { return sessionStorage.getItem(SEARCH_COLLAPSED_KEY) === 'true' } catch { return false }
}
function setSearchCollapsed(collapsed) {
  try {
    if (collapsed) sessionStorage.setItem(SEARCH_COLLAPSED_KEY, 'true')
    else sessionStorage.removeItem(SEARCH_COLLAPSED_KEY)
  } catch {}
}

const searchPanel = ref(null), searchInput = ref(null)
const searchOpen = ref(Boolean(props.globalSearch?.query?.trim()) && !isSearchCollapsed())

function collapseSearch() {
  searchOpen.value = false
  setSearchCollapsed(true)
}
function onPortalSearchInput(next) {
  searchOpen.value = true
  setSearchCollapsed(false)
  emit('search', next)
}
function onPortalSearchClear() {
  emit('search', '')
  setSearchCollapsed(false)
  searchOpen.value = false
}
function openFullSearch(domain = 'all') {
  searchOpen.value = false
  setSearchCollapsed(false)
  emit('open-search', { query: query.value.trim(), domain })
}
function submitPortalSearch() {
  if (query.value.trim()) {
    openFullSearch('all')
    return
  }
  searchOpen.value = true
  setSearchCollapsed(false)
  emit('search', query.value)
}
function closeSearchOutside(event) { if (searchPanel.value && !searchPanel.value.contains(event.target)) collapseSearch() }
onMounted(() => document.addEventListener('pointerdown',closeSearchOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown',closeSearchOutside))
const heading = ref(null)
defineExpose({ focusHeading: () => heading.value?.focus({ preventScroll: true }), restoreSearchFocus: () => searchInput.value?.focus({ preventScroll: true }) })
const footprints = computed(() => props.desktopOverview.footprints || [])
// Until the overview arrives, keep the same four footprint slots and one empty tile per unit (the unit list is
// in the bootstrap), so the counts and logos fill in place instead of pushing the page down.
const footprintSlots = computed(() => footprints.value.length ? footprints.value
  : PORTAL_FOOTPRINT_IDS.map(id => ({ id, label: portalFootprintLabel(id, Boolean(props.preferredReference?.actionable)), value: null, total: null })))
const unitPlaceholderCount = computed(() => props.desktopOverview.units?.length || props.desktopOverview.error ? 0
  : new Set(props.idols.map(idol => idol.unitCode).filter(Boolean)).size)
// The home holds the idol's general voices and every card's touch voices; the two are counted apart.
const compactVoiceSummary = computed(() => {
  const counts = props.desktopOverview.homeVoiceCounts
  if (!counts) return ''
  const total = (Number(counts.idol) || 0) + (Number(counts.card) || 0)
  return total > 0 ? `${total} 语音` : ''
})
const scopeOpen = ref(false), storyTab = ref('all'), portraitFailed = ref(false)
const collections = computed(() => props.desktopOverview.collections || {})
const activePortrait=computed(()=>props.desktopOverview.portrait)
const statTiles=computed(()=>props.preferredReference?.actionable ? portalPreferredStatTiles(props.desktopOverview) : [])
// 315 岁时记 opens on this month in Japan time. It replaced the old event timeline (retired 10-30); a bound
// release must carry it (prepare-readmodel-preview runs verify-portal-almanac before any deploy).
const almanacMonthNumber=ref(currentJapanMonth())
const almanacMonth=computed(()=>props.preferredReference?.actionable ? null : portalAlmanacMonth(props.desktopOverview.almanac,almanacMonthNumber.value,props.desktopOverview.almanacGashas))
// The month is a stepper (‹ 10 月 ›): previous and next wrap around the year.
const stepAlmanacMonth=delta=>{ const at=ALMANAC_MONTHS.indexOf(almanacMonthNumber.value); almanacMonthNumber.value=ALMANAC_MONTHS[(at+delta+ALMANAC_MONTHS.length)%ALMANAC_MONTHS.length] }
function collectionCount(id) { return formatCount(footprints.value.find(row => row.id === id)?.value) }
function chooseScope(code) { scopeOpen.value = false; emit('select-scope', code) }
const lensIdolCode = computed(() => props.preferredReference?.actionable ? props.preferredReference.idolCode : props.savedIdolCode)
const lensValue = computed(() => props.preferredReference?.actionable ? 'idol' : 'all')
const lensOptions = computed(() => [
  { value: 'all', label: '全站' },
  { value: 'idol', code: lensIdolCode.value, label: lensIdolCode.value
    ? (props.preferredReference?.actionable ? preferredName.value : props.idolName(lensIdolCode.value, props.idols.find(row => row.id === lensIdolCode.value)?.name))
    : '选择担当' },
])
function chooseLens(value) {
  if (value === 'all') chooseScope('')
  else if (lensIdolCode.value) chooseScope(lensIdolCode.value)
  else scopeOpen.value = true
}
function openDirectory(domain, filters = {}) {
  emit('open-directory', { domain, idolCode: props.preferredReference?.actionable ? props.preferredReference.idolCode : '', ...filters })
}

const storyChipsRef = ref(null)
const storyChipsOverflow = ref(false)
function updateStoryChipsOverflow() {
  const el = storyChipsRef.value
  if (!el) {
    storyChipsOverflow.value = false
    return
  }
  storyChipsOverflow.value = el.scrollWidth > el.clientWidth && (el.scrollLeft + el.clientWidth < el.scrollWidth - 2)
}
let storyChipsObserver = null, storyChipsFrame = 0
function scheduleStoryChipsOverflow() {
  cancelAnimationFrame(storyChipsFrame)
  storyChipsFrame = requestAnimationFrame(() => { storyChipsFrame = 0; updateStoryChipsOverflow() })
}
onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    storyChipsObserver = new ResizeObserver(scheduleStoryChipsOverflow)
    if (storyChipsRef.value) storyChipsObserver.observe(storyChipsRef.value)
  }
  updateStoryChipsOverflow()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(storyChipsFrame)
  if (storyChipsObserver) {
    storyChipsObserver.disconnect()
    storyChipsObserver = null
  }
})
watch(storyChipsRef, (el, oldEl) => {
  if (storyChipsObserver) {
    if (oldEl) storyChipsObserver.unobserve(oldEl)
    if (el) storyChipsObserver.observe(el)
  }
  nextTick(updateStoryChipsOverflow)
})

const SHORT_LIST_THRESHOLD = 6
const PAGE_STEP_LIST = 8
const defaultCardsVisible = () => (compact.value ? 12 : 10)
const cardPageStep = computed(() => (compact.value ? 12 : 10))

const idolPanel = ref('story')
const globalPanel = ref('story')
const idolWorkspaceRef = ref(null)
const globalShowcaseRef = ref(null)

const storyVisible = ref(5)
const storyInlineQuery = ref('')
const songsVisible = ref(6)
const eventsVisible = ref(6)
const cardsVisible = ref(defaultCardsVisible())
const cardRarityTab = ref('all')
const chatTab = ref('personal')
const chatVisible = ref(6)
const globalSongTab = ref('configurable_formation')
const globalEventsVisible = ref(6)
const globalGashasVisible = ref(6)

const MAIN_ART = [[178, 1138], [226, 1005]]
function mainArtStyle(index) {
  const [left, width] = MAIN_ART[index] || [0, 1456]
  const windowLeft = Math.min(1456 - 1138, Math.max(0, left + width / 2 - 1138 / 2))
  return { objectPosition: `${(windowLeft / (1456 - 1138) * 100).toFixed(2)}% 50%`, scale: String(Math.max(1, 1138 / width).toFixed(4)) }
}
function workspaceCardIconUrl(card) {
  if (!card?.id) return card?.image?.url || ''
  return getCardIconUrl(card.id, card.image?.variant !== 'base')
}
function onWorkspaceCardIconError(event, card) {
  const img = event?.target
  if (!img || !card) return
  const step = Number(img.dataset.fallbackStep || '0')
  if (step === 0 && card.id) {
    img.dataset.fallbackStep = '1'
    img.src = getCardIconUrl(card.id, card.image?.variant === 'base')
    return
  }
  if (step <= 1 && card.image?.url && img.src !== card.image.url) {
    img.dataset.fallbackStep = '2'
    img.src = card.image.url
  }
}
function mainChapterArt(chapter, index) {
  return index < 2 ? `/assets/stories/main/image_story_main_button_${String(index + 1).padStart(2, '0')}.png` : (chapter.image?.url || '')
}

function scrollWorkspaceIntoView(el) {
  if (!el) return
  if (!compact.value && el.getBoundingClientRect().top <= window.innerHeight * 0.72) return
  const behavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  el.scrollIntoView({ behavior, block: 'start' })
}

function selectIdolPanel(panelId) {
  idolPanel.value = panelId
  nextTick(() => scrollWorkspaceIntoView(idolWorkspaceRef.value))
}

function selectGlobalPanel(panelId) {
  globalPanel.value = panelId
  nextTick(() => scrollWorkspaceIntoView(globalShowcaseRef.value))
}

function selectIdolStoryGroup(groupId) {
  storyTab.value = groupId
  storyVisible.value = 5
  storyInlineQuery.value = ''
  idolPanel.value = 'story'
}

const storyTabs = computed(() => [{id:'all',label:'全部',count:props.desktopOverview.storyCounts?.all ?? (collections.value.stories || []).length},
  ...[['main','主线'],['event','活动'],['personal','个人'],['other','其他']].map(([id,label]) => ({id,label,count:props.desktopOverview.storyCounts?.[id] ?? (collections.value.stories || []).filter(row => storyGroup(row) === id).length})).filter(row => row.count)])
watch(storyTabs, () => { nextTick(updateStoryChipsOverflow); });
watch(() => props.desktopOverview.scopeId, () => {
  storyTab.value = 'all'
  storyVisible.value = 5
  storyInlineQuery.value = ''
  songsVisible.value = 6
  eventsVisible.value = 6
  cardsVisible.value = defaultCardsVisible()
  cardRarityTab.value = 'all'
  chatTab.value = 'personal'
  chatVisible.value = 6
  idolPanel.value = 'story'
  globalPanel.value = 'story'
  globalSongTab.value = 'configurable_formation'
  globalEventsVisible.value = 6
  globalGashasVisible.value = 6
  portraitFailed.value = false
})
const idolCardFan = computed(() => {
  if (!props.preferredReference?.actionable) return []
  const pool = (collections.value.cards || []).filter(row => row.image?.url)
  const chosen = []
  const used = new Set()
  for (const rarity of ['R', 'SR', 'SSR']) {
    const hit = pool.find(row => row.rarity === rarity && !used.has(row.id))
    if (hit) { chosen.push(hit); used.add(hit.id) }
  }
  for (const row of pool) {
    if (chosen.length >= 3) break
    if (!used.has(row.id)) { chosen.push(row); used.add(row.id) }
  }
  return chosen.slice(0, 3)
})

const STORY_PART_DEFS = [['birthday', '生日'], ['unit_story', '前传'], ['idol_story', '个人'], ['work', '工作'], ['extra', '额外'], ['event', '活动']]
const GLOBAL_STORY_SPINE = [['main', '主线', '主线剧情'], ['event', '活动', '活动剧情'], ['personal', '个人', '个人与生日'], ['other', '其他', '前传与额外']]
const globalSummary = computed(() => {
  const fp = id => footprints.value.find(row => row.id === id)?.value ?? null
  const gw = props.desktopOverview.gatewayCountsByAction || {}
  const sc = props.desktopOverview.storyCounts
  const storyParts = sc
    ? GLOBAL_STORY_SPINE.map(([id, label, fullLabel]) => ({ id, label, fullLabel, count: Number.isInteger(sc[id]) ? sc[id] : 0 })).filter(row => row.count > 0)
    : STORY_PART_DEFS.map(([key, label]) => ({ id: key, label, fullLabel: label, count: Number.isInteger(gw[key]) ? gw[key] : 0 })).filter(row => row.count > 0)
  const mainCount = readableMainCollections.value.length
  const storySubline = [mainCount ? `主线 ${mainCount} 章` : '', Number.isInteger(gw.event) ? `活动 ${gw.event}` : '', Number.isInteger(gw.unit_story) ? `前传 ${gw.unit_story}` : ''].filter(Boolean).join(' · ')
  const storyMetaLine = [Number.isInteger(gw.birthday) ? `生日 ${gw.birthday}` : '', Number.isInteger(gw.idol_story) ? `个人 ${gw.idol_story}` : '', Number.isInteger(gw.work) ? `工作 ${gw.work}` : ''].filter(Boolean).join(' · ')
  const cc = props.desktopOverview.collectionCounts || {}
  const commSum = ['chats', 'groups', 'phones'].every(k => Number.isInteger(cc[k])) ? cc.chats + cc.groups + cc.phones : null
  const filters = portalCardFilters(props.desktopOverview.cardCounts, collections.value.cards || [])
  return {
    storyCount: fp('stories'),
    storyParts,
    storySubline,
    storyMetaLine,
    cardTotal: props.desktopOverview.cardCounts?.total ?? fp('cards'),
    cardAttributes: filters.attributeAvailable ? filters.attributes : [],
    eventCount: fp('events'),
    songCount: fp('songs'),
    hubChips: [
      { id: 'interactions', label: '通信', count: commSum, target: { section: 'interactions', mobileMode: 'personal' } },
      { id: 'honors', label: sectionLabel('honors'), count: Number.isInteger(cc.honors) ? cc.honors : null, target: { section: 'honors' } },
      { id: 'costumes', label: sectionLabel('costumes'), count: Number.isInteger(cc.costumes) ? cc.costumes : null, target: { section: 'costumes' } },
      { id: 'collections', label: sectionLabel('collections'), count: Number.isInteger(cc.items) ? cc.items : null, target: { section: 'collections' } },
      { id: 'live', label: sectionLabel('live'), count: null, target: { section: 'live' } },
      { id: 'studio', label: sectionLabel('studio'), count: null, target: { section: 'studio' } },
    ],
  }
})
const portalStorySnippets = computed(() => (collections.value.stories || []).map(presentStory))
const presentStory = story => ({
  id: story.id,
  group: storyGroup(story),
  title: portalStoryTitle(story.id, story.title, story.domain),
  titlePending: storyTitle.pending(),
  subtitle: overviewStorySubtitle(story),
  excerpt: story.summary ? storyTitle.synopsis(story.id, story.summary) : '',
  excerptPending: Boolean(story.summary) && storyTitle.synopsisPending(),
  castLabel: story.cast?.length ? story.cast.slice(0, 3).map(person => person.name).join('、') + (story.cast.length > 3 ? ` 等${story.cast.length}人` : '') : '',
  target: story.target,
})

const songs = computed(() => props.desktopOverview.songs || [])
const idolById = computed(() => new Map((props.idols || []).map(row => [row.id, row])))
const events = computed(() => collections.value.events || props.desktopOverview.events || [])

// Global Act 2 Showcase computed data
const globalAlmanacEvents = computed(() => {
  const months = props.desktopOverview.almanac?.months
  if (!months) return []
  const seen = new Set()
  const rows = []
  for (const month of Object.values(months)) {
    for (const item of month?.events || []) {
      const id = String(item.id)
      if (seen.has(id)) continue
      seen.add(id)
      rows.push({ ...item, title: portalEventTitle(item.title), kindType: 'event', sortAt: Number(item.releaseAt) || 0 })
    }
  }
  return rows.sort((a, b) => b.sortAt - a.sortAt || String(a.id).localeCompare(String(b.id)))
})

const globalGashaState = computed(() => {
  const gashas = props.desktopOverview.almanacGashas
  if (gashas === undefined) return 'loading'
  return gashas?.months ? 'ready' : 'unavailable'
})

const globalAlmanacGashas = computed(() => {
  const months = props.desktopOverview.almanacGashas?.months
  if (!months) return []
  const seen = new Set()
  const rows = []
  for (const month of Object.values(months)) {
    for (const item of month || []) {
      const key = `${item.id}:${item.startAt}`
      if (seen.has(key)) continue
      seen.add(key)
      rows.push({ ...item, title: gashaText(item.title), kindType: 'gasha', sortAt: Number(item.startAt) || 0 })
    }
  }
  return rows.sort((a, b) => b.sortAt - a.sortAt || String(a.id).localeCompare(String(b.id)))
})

const visibleGlobalAlmanacEvents = computed(() => globalAlmanacEvents.value.slice(0, globalEventsVisible.value))
const visibleGlobalAlmanacGashas = computed(() => globalAlmanacGashas.value.slice(0, globalGashasVisible.value))

watch(globalGashaState, state => {
  if (state === 'unavailable' && globalPanel.value === 'gashas') globalPanel.value = 'events'
})

function openGlobalAlmanacItem(item) {
  const target = item.kindType === 'gasha' ? almanacGashaTarget(item.id) : almanacEventTarget(item.id)
  emit('open-result', { target })
}

const globalShowcaseTabs = computed(() => {
  const tabs = [
    { id: 'story', label: '剧情' },
    { id: 'songs', label: '歌曲' },
    { id: 'events', label: '活动' },
  ]
  if (globalGashaState.value !== 'unavailable') tabs.push({ id: 'gashas', label: '卡池' })
  tabs.push({ id: 'catalog', label: '图鉴' })
  return tabs
})

const globalStoryCategories = computed(() => {
  const gw = props.desktopOverview.gatewayCountsByAction || {}
  return [
    { id: 'event', label: '活动剧情', unit: '篇', count: Number.isInteger(gw.event) ? gw.event : null },
    { id: 'unit_story', label: '组合前传', unit: '篇', count: Number.isInteger(gw.unit_story) ? gw.unit_story : null },
    { id: 'idol_story', label: '个人剧情', unit: '篇', count: Number.isInteger(gw.idol_story) ? gw.idol_story : null },
    { id: 'work', label: '工作剧情', unit: '人', count: Number.isInteger(gw.work) ? gw.work : null },
    { id: 'birthday', label: '生日档案', unit: '篇', count: Number.isInteger(gw.birthday) ? gw.birthday : null },
    { id: 'extra', label: '额外剧情', unit: '篇', count: Number.isInteger(gw.extra) ? gw.extra : null },
  ]
})

const globalSongLineupTabs = computed(() => {
  const sc = props.desktopOverview.songCounts || {}
  return SONG_LINEUP_TAXONOMY.filter(entry => entry.id !== 'all').map(entry => {
    const rawCount = sc[entry.id]
    const extraCount = entry.id === 'fixed_special_lineup' && Number.isInteger(sc.unspecified_special) ? sc.unspecified_special : 0
    return { id: entry.id, label: entry.label, count: Number.isInteger(rawCount) ? rawCount + extraCount : null }
  }).filter(item => item.count !== null && item.count > 0)
})

const globalFilteredSongs = computed(() => {
  const pool = collections.value.songs?.length ? collections.value.songs : songs.value
  const matched = pool.filter(song => classifySongLineup(song) === globalSongTab.value)
  return matched.length ? matched.slice(0, 5) : songs.value.slice(0, 5)
})

watch(globalSongLineupTabs, tabs => {
  if (tabs.length && !tabs.some(tab => tab.id === globalSongTab.value)) globalSongTab.value = tabs[0].id
}, { immediate: true })

const globalHubGroups = computed(() => portalHubGroups(props.desktopOverview.collectionCounts))
const globalInteractionsGroup = computed(() => globalHubGroups.value.find(g => g.id === 'interactions') || null)
const globalCollectionGroup = computed(() => globalHubGroups.value.find(g => g.id === 'collection') || null)

// Idol Unified Detail Workspace computed data
const idolWorkspaceTabs = computed(() => [
  { id: 'story', label: '剧情' },
  { id: 'songs', label: '歌曲' },
  { id: 'events', label: '活动' },
  { id: 'cards', label: '卡片' },
  { id: 'chat', label: '通信' },
])

const idolStoriesByCat = computed(() => (collections.value.stories || []).filter(row => storyTab.value === 'all' || storyGroup(row) === storyTab.value))
const idolStoryCatTotal = computed(() => props.desktopOverview.storyCounts?.[storyTab.value] ?? idolStoriesByCat.value.length)
const idolStoriesNeedExpand = computed(() => idolStoriesByCat.value.length < idolStoryCatTotal.value)

function ensureIdolStoriesExpanded() {
  if (props.preferredReference?.actionable && idolStoriesNeedExpand.value && !props.desktopOverview.expandingStories) {
    emit('expand-stories')
  }
}

function expandMoreIdolStories() {
  ensureIdolStoriesExpanded()
  storyVisible.value += PAGE_STEP_LIST
}

const filteredIdolStories = computed(() => {
  const q = storyInlineQuery.value.trim().toLowerCase()
  if (!q) return idolStoriesByCat.value
  return idolStoriesByCat.value.filter(row => {
    const localized = storyTitle.title(row.id, row.title, row.domain) || ''
    const subtitle = overviewStorySubtitle(row) || ''
    return localized.toLowerCase().includes(q) || String(row.title || '').toLowerCase().includes(q) || subtitle.toLowerCase().includes(q)
  })
})

const idolStoryEffectiveTotal = computed(() => storyInlineQuery.value.trim()
  ? filteredIdolStories.value.length
  : Math.max(filteredIdolStories.value.length, idolStoryCatTotal.value))

const visibleIdolStories = computed(() => {
  const list = filteredIdolStories.value
  if (idolStoryEffectiveTotal.value <= SHORT_LIST_THRESHOLD) return list
  return list.slice(0, Math.min(storyVisible.value, list.length))
})

const visibleIdolStoryRows = computed(() => visibleIdolStories.value.map(story => ({
  story,
  visual: resolveStoryRowVisual(story, { idolById: idolById.value }),
})))

const STORY_VISUAL_ICONS = { cake: Cake, phone: Phone, sparkles: Sparkles }
const storyVisualIcon = name => STORY_VISUAL_ICONS[name] || BookOpen

const allIdolSongs = computed(() => collections.value.songs || songs.value)
const visibleIdolSongs = computed(() => allIdolSongs.value.length <= SHORT_LIST_THRESHOLD
  ? allIdolSongs.value
  : allIdolSongs.value.slice(0, Math.min(songsVisible.value, allIdolSongs.value.length)))

const visibleIdolEvents = computed(() => events.value.length <= SHORT_LIST_THRESHOLD
  ? events.value
  : events.value.slice(0, Math.min(eventsVisible.value, events.value.length)))

const allIdolCards = computed(() => collections.value.cards || [])
const idolCardRarityTabs = computed(() => {
  const rc = props.desktopOverview.cardCounts?.rarity || {}
  const total = props.desktopOverview.cardCounts?.total ?? allIdolCards.value.length
  const tabs = [{ id: 'all', label: '全部', count: total }]
  for (const r of ['SSR', 'SR', 'R', 'N']) {
    const c = Number.isInteger(rc[r]) ? rc[r] : allIdolCards.value.filter(card => card.rarity === r).length
    if (c > 0) tabs.push({ id: r, label: r, count: c })
  }
  return tabs
})

const filteredIdolCards = computed(() => cardRarityTab.value === 'all'
  ? allIdolCards.value
  : allIdolCards.value.filter(card => card.rarity === cardRarityTab.value))

const idolCardEffectiveTotal = computed(() => {
  const tabCount = idolCardRarityTabs.value.find(tab => tab.id === cardRarityTab.value)?.count
  return Math.max(filteredIdolCards.value.length, Number.isInteger(tabCount) ? tabCount : 0)
})

const visibleIdolCards = computed(() => idolCardEffectiveTotal.value <= SHORT_LIST_THRESHOLD
  ? filteredIdolCards.value
  : filteredIdolCards.value.slice(0, Math.min(cardsVisible.value, filteredIdolCards.value.length)))

function expandMoreIdolCards() {
  const total = props.desktopOverview.cardCounts?.total ?? 0
  if (allIdolCards.value.length < total && !props.desktopOverview.expandingCards) emit('expand-cards')
  cardsVisible.value += cardPageStep.value
}

const idolCommParts = computed(() => statTiles.value.find(t => t.id === 'communication')?.parts || [])
const idolPhoneStories = computed(() => (collections.value.stories || []).filter(row => row.domain === 'card_scenarios'))
const idolPersonalBundles = computed(() => props.desktopOverview.mobileComm?.personalBundles || [])
const idolPhoneBundles = computed(() => props.desktopOverview.mobileComm?.phoneBundles || [])
const idolCommOptions = computed(() => [
  { value: 'personal', label: `个人聊天 ${formatCount(props.desktopOverview.mobileComm ? idolPersonalBundles.value.length : (idolCommParts.value.find(p => p.id === 'chats')?.count ?? 0))}`, short: '个人聊天' },
  { value: 'phone', label: `电话 ${formatCount(props.desktopOverview.mobileComm ? idolPhoneBundles.value.length : (idolCommParts.value.find(p => p.id === 'phones')?.count ?? idolPhoneStories.value.length))}`, short: '电话' },
])
const CHAT_KEYS = [['chat-line', 'text'], ['chat-choice', 'text'], ['chat-choice', 'detail']]
const joinPreviewLines = (text, lang) => /^(ja|zh)/i.test(lang || 'ja') ? text.replace(/\s*\n\s*/g, '') : text.replace(/\s*\n\s*/g, ' ')
function formatCommDate(timestamp) {
  const value = Number(timestamp)
  if (!Number.isFinite(value) || value < 946684800) return ''
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Tokyo' }).format(new Date(value * 1000))
}
function commPersonalText(source) {
  const result = archiveLineText('chats', CHAT_KEYS, source)
  return result && typeof result.text === 'string' ? { ...result, text: joinPreviewLines(result.text, result.lang) } : result
}
const commCallTitleText = bundle => archiveLineText('card-lines', [['call-title', 'title']], bundle.scenarios?.[0]?.title || '')
const activeIdolCommBundles = computed(() => {
  if (chatTab.value === 'personal') return idolPersonalBundles.value
  return props.desktopOverview.mobileComm ? idolPhoneBundles.value : idolPhoneStories.value
})
const visibleIdolCommRows = computed(() => {
  const list = activeIdolCommBundles.value
  const sliced = list.length <= SHORT_LIST_THRESHOLD ? list : list.slice(0, Math.min(chatVisible.value, list.length))
  return sliced.map(row => {
    if (row.kind === 'idol_talk' || row.kind === 'idol_phone') {
      const isPhone = row.kind === 'idol_phone'
      const localized = isPhone ? commCallTitleText(row) : commPersonalText(row.title)
      const text = localized?.text || row.scenarios?.[0]?.title || row.title || ''
      return {
        key: row.id || row.file,
        icon: isPhone ? 'phone' : 'chat',
        meta: formatCommDate(row.releaseAt) || (isPhone ? '电话通信' : '个人聊天'),
        parts: projectCommunicationInlineContent(text),
        lang: localized?.lang,
        pending: Boolean(localized?.pending),
        disabled: false,
        result: {
          target: {
            domain: 'mobile',
            view: 'mobile_archive',
            idolCode: props.preferredReference?.idolCode || '',
            mobileMode: chatTab.value,
            scenarioId: row.scenarios?.[0]?.id || '',
            file: row.file || '',
          },
        },
      }
    }
    return {
      key: row.id,
      icon: 'phone',
      meta: overviewStorySubtitle(row),
      parts: [{ type: 'text', text: portalStoryTitle(row.id, row.title, row.domain) }],
      lang: undefined,
      pending: storyTitle.pending(),
      disabled: !row.target,
      result: row,
    }
  })
})

watch([idolPanel, () => props.desktopOverview.scopeId, () => props.desktopOverview.cardCounts?.total], () => {
  if (!props.preferredReference?.actionable) return
  if (idolPanel.value === 'cards') {
    const total = props.desktopOverview.cardCounts?.total ?? 0
    if (total > allIdolCards.value.length && !props.desktopOverview.expandingCards) emit('expand-cards')
  } else if (idolPanel.value === 'chat') {
    void loadArchiveNames('chats').catch(() => {})
    void loadArchiveNames('card-lines').catch(() => {})
    if (!props.desktopOverview.mobileComm && !props.desktopOverview.loadingMobileComm) emit('load-mobile-comm')
  }
}, { immediate: true })

function openIdolPanelDirectory() {
  if (idolPanel.value === 'story') openDirectory('stories', { storyDomain: ['main', 'event'].includes(storyTab.value) ? storyTab.value : '' })
  else if (idolPanel.value === 'songs') openDirectory('songs')
  else if (idolPanel.value === 'events') openDirectory('events')
  else if (idolPanel.value === 'cards') openDirectory('cards', { rarity: cardRarityTab.value === 'all' ? '' : cardRarityTab.value })
  else if (idolPanel.value === 'chat') emit('open-preferred', { action: 'mobile', idolCode: props.preferredReference?.idolCode })
}
const query = computed(() => props.globalSearch.query || '')
const searchResults = computed(() => props.globalSearch.results || [])
const searchGroups = computed(() => ['idols', 'cards', 'songs', 'stories'].map(domain => {
  const rows = searchResults.value.filter(result => result.domain === domain)
  return { domain, total: rows.length, rows: rows.slice(0, 6) }
}).filter(group => group.total > 0))
const preferredName = computed(() => props.idolName(props.preferredReference?.idolCode, props.preferredReference?.displayName) || props.preferredReference?.displayName || '')
const quickSearchTerms = computed(() => props.preferredReference?.actionable
  ? [...new Set([props.desktopOverview.preferredUnitName, preferredName.value].filter(value => typeof value === 'string' && value.trim()))] : [])
const unitLogoUrl = computed(() => props.desktopOverview.preferredUnitCode ? getUnitLogoUrl(props.desktopOverview.preferredUnitCode) : '')
const WATERMARK_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const portalBirthdayWatermark = computed(() => {
  const match = String(props.desktopOverview.birthday || '').match(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/)
  if (match) {
    const month = Number(match[1])
    const day = Number(match[2])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${WATERMARK_MONTHS[month - 1]} ${String(day).padStart(2, '0')}`
    }
  }
  const code = props.preferredReference?.idolCode
  return (code && idolBirthdays[code]) || ''
})
// The 担当 hero on phones: the idol's light wash, ink and light (idolStageLight keeps every colour
// readable), the autograph behind the figure, and the figure placed by where the person stands in the
// picture (idolVisualFocus) rather than by the picture's edge.
const HERO_FIGURE_HEIGHT = 300
const heroStyle = computed(() => {
  if (!props.preferredReference?.actionable) return undefined
  const light = idolStageLight(props.preferredReference.accentColor)
  const portrait = activePortrait.value
  const focus = portrait ? idolVisualFocus.focusX[portrait.url] ?? 0.5 : 0.5
  const width = portrait?.width && portrait?.height ? HERO_FIGURE_HEIGHT * portrait.width / portrait.height : HERO_FIGURE_HEIGHT * 0.66
  return {
    '--hero-wash': light?.wash, '--hero-ink': light?.ink, '--hero-light': light?.light,
    '--hero-figure-left': `calc(76% - ${Math.round(focus * width)}px)`,
  }
})
const unitLogoFailed = ref(false)
// Unit tiles whose logo failed keep the name in its place instead of a broken-image mark.
const failedUnitLogos = reactive(new Set())
// A tile's logo and member avatars load when it nears the viewport: sixteen logos and 49 avatars at
// once took the first screen's bandwidth on phones (native lazy loading starts 1250–2500 px ahead).
// The first row's logos are the Portal's largest first-screen images.
const unitTiles = ref([])
const nearUnits = useNearViewportKeys(unitTiles)
// The first two rows are on the first screen at every width; they need not wait for the observer's
// first callback (after layout and paint), which delays their requests on a slow phone.
const FIRST_SCREEN_UNITS = 6
const unitNear = (id, index) => index < FIRST_SCREEN_UNITS || nearUnits.has(id)
watch(unitLogoUrl, () => { unitLogoFailed.value = false })
function formatCount(value) { return typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('zh-CN') : '—' }
function domainLabel(domain) { return { cards: '卡片', songs: '歌曲', idols: '偶像', stories: '故事' }[domain] || '档案' }
</script>

<style scoped>
/* A title still waiting for its translation keeps its place but stays hidden (no Japanese flash). */
.is-title-pending { visibility:hidden; }
/* The archive portal on the programme layout. One stylesheet, one order: base, toolbar and search,
   the footprint and the phone directory, the 担当 hero and featured cards, then the sections.
   Sections sit on the paper under a heading and a rule; only controls, the search popover and the
   art carry a surface. Component layout follows the page's own width (container portal); the
   viewport tiers decide only the shell-level rows (toolbar, phone directory). */
.portal-overview-scroll { position:relative;z-index:2;width:100%;height:100%;min-height:0;overflow:auto;scrollbar-width:thin; }
.portal-overview {
  --portal-accent:color-mix(in srgb,var(--portal-idol-color,var(--gs-mint)) 36%,var(--gs-ink));
  --portal-tint:color-mix(in srgb,var(--portal-idol-color,var(--gs-mint)) 7%,var(--gs-surface));
  --portal-line:color-mix(in srgb,var(--portal-idol-color,var(--gs-mint)) 15%,var(--gs-line));
  container:portal / inline-size;box-sizing:border-box;width:min(1264px,100%);min-width:0;margin:0 auto;padding:var(--gs-space-7) var(--gs-space-8) var(--gs-space-9);color:var(--gs-ink);font-family:var(--gs-font-directory);font-size:var(--gs-text-ui);line-height:1.6;
}
.portal-overview *, .portal-overview-scroll { box-sizing:border-box; }
.portal-overview button, .portal-overview input { font:inherit; }
.portal-overview button { cursor:pointer; }
.portal-overview button:disabled { cursor:default;color:var(--gs-ink-3); }
.portal-overview button:focus-visible, .portal-overview input:focus-visible, .portal-overview :deep(.domain-media-preview button:focus-visible) { outline:var(--gs-focus-ring) solid var(--gs-mint);outline-offset:var(--gs-focus-offset); }
.overview-visually-hidden { position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap; }

/* Toolbar: 资料馆 / scope · search · tools. */
/* The same 61px row as every page's title row (and the sidebar's brand row): pinned, full width, one hairline under it. */
.overview-toolbar { position:sticky;top:0;z-index:8;display:grid;grid-template-columns:auto minmax(140px,1fr) auto;align-items:center;gap:var(--gs-space-4);height:61px;padding:0 var(--gs-space-6) 0 var(--gs-gutter);border-bottom:1px solid var(--gs-line);background:var(--gs-paper); }
.overview-brand { display:flex;align-items:center;gap:var(--gs-space-5);min-width:0;align-self:stretch; }
.overview-brand h1 { margin:0;font-size:var(--gs-text-section);font-weight:var(--gs-weight-bold);line-height:1.3;white-space:nowrap; }
.overview-brand h1:focus { outline:none; }
.overview-lens-group { display:flex;align-items:center;gap:var(--gs-space-3);min-width:0;max-width:100%;align-self:stretch;height:100%; }
.overview-lens { min-width:0;max-width:100%;align-self:stretch;height:100%;border-bottom:0;gap:var(--gs-space-5); }
.overview-lens :deep(.gs-tab) { height:100%;min-height:0; }
.overview-lens-name { display:block; max-width:140px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.overview-lens-switch { display:inline-flex;flex:none;align-items:center;gap:var(--gs-space-1);min-height:var(--gs-control-compact);padding:0 var(--gs-space-3);border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-surface);color:var(--gs-ink-2);font:inherit;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold);white-space:nowrap;cursor:pointer;transition:background-color var(--gs-motion-feedback) var(--gs-ease-out), border-color var(--gs-motion-feedback) var(--gs-ease-out), color var(--gs-motion-feedback) var(--gs-ease-out), transform var(--gs-motion-feedback) var(--gs-ease-out); }
.overview-toolbar-actions { display:flex;align-items:center;justify-content:flex-end;gap:var(--gs-space-2);min-width:0; }
.overview-toolbar-actions :deep(.archive-language-switch) { border:0;padding:0;background:transparent; }

.overview-search { position:relative;justify-self:end;width:100%;max-width:288px;min-width:0; }
.overview-search-results { position:absolute;z-index:12;top:44px;right:0;width:min(620px,calc(100vw - 96px));max-height:min(560px,calc(100dvh - 160px));overflow:auto;overscroll-behavior:contain;padding:var(--gs-space-3) var(--gs-space-5);border-radius:var(--gs-radius-panel);background:var(--gs-surface);box-shadow:var(--gs-shadow-float); }
.overview-search-head { display:flex;align-items:flex-start;justify-content:space-between;gap:var(--gs-space-3);margin-bottom:var(--gs-space-2); }
.overview-search-head-label { align-self:center;color:var(--gs-ink-3);font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold); }
.overview-search-collapse { display:inline-flex;flex:none;align-items:center;gap:var(--gs-space-1);min-height:var(--gs-control-compact);padding:0 var(--gs-space-3);border:0;border-radius:var(--gs-radius-control);background:transparent;color:var(--gs-ink-3);white-space:nowrap; }
.overview-search-shortcuts { display:flex;flex:1;flex-wrap:wrap;align-items:center;gap:var(--gs-space-2);min-width:0;margin:0;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-search-shortcuts > button { min-height:var(--gs-control-compact);padding:0 var(--gs-space-4);border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-surface);color:var(--gs-ink-2);font-size:var(--gs-text-meta);overflow-wrap:anywhere; }
.overview-search-total { margin:var(--gs-space-3) 0;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-search-results ul { margin:0;padding:0;list-style:none; }
.overview-result-group + .overview-result-group { margin-top:var(--gs-space-3);padding-top:var(--gs-space-3);border-top:1px solid var(--gs-line); }
.overview-result-group > header { display:flex;align-items:center;justify-content:space-between;gap:var(--gs-space-4); }
.overview-result-group h3 { margin:0;font-size:var(--gs-text-subtitle);font-weight:var(--gs-weight-semibold); }
.overview-result-group h3 > span { margin-left:var(--gs-space-3);color:var(--gs-ink-3);font-size:var(--gs-text-meta);font-weight:var(--gs-weight-regular); }
.overview-result-group > header > button { display:flex;align-items:center;gap:var(--gs-space-2);min-height:var(--gs-control-touch);padding:0;border:0;background:transparent;color:var(--gs-ink-2);font-size:var(--gs-text-ui); }
.overview-search-results li { display:flex;align-items:center;gap:var(--gs-space-4);min-width:0;padding:var(--gs-space-3) 0; }
.overview-search-results li + li { border-top:1px solid var(--gs-line); }
.overview-search-results li > button { display:flex;flex:1;align-items:center;justify-content:space-between;gap:var(--gs-space-5);min-width:0;min-height:var(--gs-control-touch);padding:0;border:0;background:transparent;color:inherit;text-align:left; }
.overview-search-results li > button > svg { flex:none;color:var(--gs-ink-3); }
.overview-result-copy { display:grid;min-width:0; }
.overview-result-copy small, .overview-result-copy > span { color:var(--gs-ink-3);font-size:var(--gs-text-meta);overflow-wrap:anywhere; }
.overview-result-copy strong { font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);overflow-wrap:anywhere; }
.overview-result-kind { display:grid;place-items:center;flex:none;width:var(--gs-control-touch);height:var(--gs-control-touch);color:var(--gs-ink-3); }
.overview-result-avatar { display:grid;place-items:center;flex:none;width:44px;height:44px; }
.overview-result-image { margin:0; }
.overview-result-image :deep(img) { border-radius:var(--gs-radius-media); }

/* Footprint slots remain in DOM for SSR & assistive tech, hidden visually now that the Bauhaus mosaic owns this space. */
.overview-footprint { position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap; }

.overview-search-summary-bar { display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--gs-space-2) var(--gs-space-4);margin-bottom:var(--gs-space-3); }
.overview-search-summary-bar .overview-search-total { margin:0; }
.overview-search-full-link { display:inline-flex;align-items:center;gap:var(--gs-space-1);min-height:var(--gs-control-compact);padding:0 var(--gs-space-3);border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-paper);color:var(--gs-ink);font:inherit;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold);cursor:pointer; }
.overview-search-empty-box { display:grid;justify-items:start;gap:var(--gs-space-2);padding:var(--gs-space-2) 0; }
.overview-status, .overview-empty { margin:0;padding:var(--gs-space-4) 0;color:var(--gs-ink-3);font-size:var(--gs-text-ui); }
.overview-error { margin:0;padding:var(--gs-space-4) 0;font-size:var(--gs-text-ui); }
.overview-error button, .overview-error > button { min-height:var(--gs-control-touch);margin-left:var(--gs-space-4);padding:0 var(--gs-space-4);border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-surface);color:var(--gs-ink);font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);cursor:pointer; }

/* Sections: heading and count on one baseline over a rule, the directory link at the end. */
.overview-panel { min-width:0;margin-top:var(--gs-space-section); }
.overview-section-heading { display:flex;align-items:baseline;justify-content:space-between;gap:var(--gs-space-4);margin-bottom:var(--gs-space-4);padding-bottom:var(--gs-space-3);border-bottom:1px solid var(--gs-rule); }
.overview-section-heading h2, .overview-section-heading h3 { margin:0;font-size:var(--gs-text-section);font-weight:var(--gs-weight-bold);line-height:1.4; }
.overview-section-heading h2 > small, .overview-section-heading h3 > small { margin-left:var(--gs-space-3);color:var(--gs-ink-3);font-size:var(--gs-text-meta);font-weight:var(--gs-weight-regular); }
.overview-section-heading button, .overview-heading-actions { display:flex;flex:none;align-items:center;gap:var(--gs-space-2); }
.overview-section-heading button { flex-shrink:0;white-space:nowrap;min-height:var(--gs-control-compact);padding:0;border:0;background:transparent;color:var(--gs-ink-2);font-size:var(--gs-text-ui); }
.overview-heading-actions { gap:var(--gs-space-5); }
/* Chips inside a heading row: one quiet pill row between the title and its actions, scrolling when it
   runs out of room. Each chip opens the directory filtered by it. */
/* The chip row keeps a focus-ring margin inside its scroller but adds no height: a heading with chips is
   exactly as tall as one without, so the lists under two side-by-side headings start on one line. */
.overview-heading-chips { display:flex;flex:1;gap:var(--gs-space-2);min-width:0;overflow-x:auto;margin-block:calc(-1 * var(--gs-space-1));padding:var(--gs-space-1);scrollbar-width:none; }
.overview-heading-chips.has-overflow { -webkit-mask-image:linear-gradient(to right, black calc(100% - var(--gs-space-6)), transparent 100%);mask-image:linear-gradient(to right, black calc(100% - var(--gs-space-6)), transparent 100%); }
.overview-heading-chips::-webkit-scrollbar { display:none; }
.overview-section-heading .overview-heading-chips.overview-story-tabs { margin:calc(-1 * var(--gs-space-1)) 0; }
/* Chips are text, not pills (线框减法册 rule 2): no frame or fill on the heading rule; a chosen tab is ink
   with the mint underline, the card filters are plain links into the card directory. */
.overview-section-heading .overview-heading-chips button { flex:none;gap:0;padding:0 var(--gs-space-2);border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--gs-ink-2);font-size:var(--gs-text-meta);white-space:nowrap; }
.overview-heading-chips button small { margin-left:var(--gs-space-2);color:var(--gs-ink-3);font-weight:var(--gs-weight-regular);font-variant-numeric:tabular-nums; }
.overview-section-heading .overview-heading-chips button[aria-pressed=true] { border-bottom-color:var(--gs-mint);color:var(--gs-ink);font-weight:var(--gs-weight-semibold); }
.overview-section-heading .overview-heading-chips button[aria-pressed=true] small { color:var(--gs-ink-3); }
.overview-section-heading .overview-heading-chips .is-attribute { color:var(--attribute);font-weight:var(--gs-weight-semibold); }
.overview-heading-chips .is-attribute::before { content:"";flex:none;width:15px;height:15px;margin-right:4px;background:var(--attribute-icon) center / contain no-repeat; }
.overview-heading-chips button:disabled { opacity:.55;cursor:default; }
.overview-section-heading .overview-shuffle { color:var(--gs-ink-2); }

/* Featured: symmetric Hero + Bauhaus Mosaic pair across both Idol and Global views. */
.overview-featured { display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gs-space-6);margin-top:var(--gs-space-4);--idol-soft-bg:color-mix(in srgb,var(--hero-wash,var(--gs-mint-wash)) 75%,var(--gs-surface));--idol-ink:var(--hero-ink,var(--gs-mint-ink)); }
.overview-personal { min-width:0; }
.overview-song-list + :deep(.archive-continuation), .overview-story-list + :deep(.archive-continuation), .overview-event-grid + :deep(.archive-continuation) { border-top:0; }
@container portal (min-width:981px) {
  .overview-content-grid .overview-event-grid { grid-template-columns:repeat(2,minmax(0,1fr));column-gap:var(--gs-space-8); }
}
.overview-personal { position:relative;display:flex;flex-direction:column;gap:var(--gs-space-3); }
/* The hero pairs an unobstructed portrait stage with a frameless hairline booklet dock. */
.overview-identity { position:relative;display:flex;flex-direction:column;min-height:244px;padding:0;overflow:hidden;border-radius:var(--gs-radius-panel);background:var(--gs-surface);box-shadow:var(--gs-current-shadow); }
.overview-identity-stage { position:relative;flex:1;display:flex;flex-direction:column;justify-content:flex-start;min-height:196px;padding:var(--gs-space-5);overflow:hidden;background:radial-gradient(circle at 76% 62%,var(--gs-surface) 0,var(--hero-wash,var(--gs-paper)) 58%); }
.overview-birthday-watermark { position:absolute;left:-8px;bottom:-10px;z-index:1;pointer-events:none;user-select:none;color:color-mix(in srgb,var(--hero-ink,var(--gs-ink-2)) 15%,transparent);font-family:var(--gs-font-stage);font-size:clamp(64px,7.6cqi,92px);font-style:italic;font-weight:var(--gs-weight-bold);letter-spacing:-0.025em;line-height:0.88;white-space:nowrap;mix-blend-mode:multiply; }
.overview-portrait-slot { position:absolute;inset:0;pointer-events:none; }
.overview-idol-art { position:absolute;left:var(--hero-figure-left,42%);bottom:-36px;z-index:2;width:auto;max-width:none;height:276px;object-fit:contain;mask-image:linear-gradient(#000 85%,transparent);-webkit-mask-image:linear-gradient(#000 85%,transparent);filter:drop-shadow(6px 4px 0 color-mix(in oklab,var(--hero-ink,var(--gs-ink)) 24%,transparent)); }
.overview-identity-copy { position:relative;z-index:3;display:flex;flex-direction:column;align-items:flex-start;max-width:56%;padding:0; }
.overview-eyebrow { display:inline-flex;align-items:center;gap:var(--gs-space-1);margin:0 0 var(--gs-space-2);color:var(--hero-ink,var(--gs-ink-3));font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold);letter-spacing:.02em; }
.overview-unit-name { display:flex;align-items:center;margin:0 0 var(--gs-space-2);color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-unit-name > img { width:auto;max-width:120px;height:28px;object-fit:contain;object-position:left center; }
.overview-identity-copy h2 { margin:0 0 var(--gs-space-1);font-size:var(--gs-text-section);font-weight:var(--gs-weight-bold);line-height:1.22;overflow-wrap:anywhere; }
.overview-kana { margin:0;color:var(--gs-ink-3);font-size:var(--gs-text-meta);letter-spacing:.03em; }
.overview-identity-dock { position:relative;z-index:4;display:flex;flex-wrap:wrap;align-items:center;gap:var(--gs-space-1) var(--gs-space-2);min-height:var(--gs-control-touch);padding:var(--gs-space-1) var(--gs-space-4);border-top:1px solid var(--gs-line);background:var(--gs-surface); }
.overview-home-action { display:inline-flex;flex:none;align-items:center;gap:var(--gs-space-1);min-height:var(--gs-control-compact);padding:0 var(--gs-space-2) 0 var(--gs-space-1);border:0;border-radius:var(--gs-radius-control);background:transparent;color:var(--gs-ink);font:inherit;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-bold);white-space:nowrap;transition:background-color var(--gs-motion-feedback) var(--gs-ease-out), transform var(--gs-motion-feedback) var(--gs-ease-out); }
.overview-home-voices { margin-left:var(--gs-space-1);color:var(--gs-ink-3);font-weight:var(--gs-weight-regular);font-variant-numeric:tabular-nums; }
.overview-dock-sep { flex:none;width:1px;height:14px;background:var(--gs-line); }
.overview-dock-link { display:inline-flex;flex:none;align-items:center;min-height:var(--gs-control-compact);padding:0 var(--gs-space-2);border:0;border-radius:var(--gs-radius-control);background:transparent;color:var(--gs-ink-2);font:inherit;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-medium);white-space:nowrap;transition:background-color var(--gs-motion-feedback) var(--gs-ease-out), color var(--gs-motion-feedback) var(--gs-ease-out); }
.dock-label-short { display:none; }
.overview-dock-spacer { flex:1;min-width:var(--gs-space-1); }
.overview-hero-fav { display:inline-flex;flex:none;align-items:center;gap:var(--gs-space-1);min-height:var(--gs-control-compact);padding:0 var(--gs-space-3);border:1px solid color-mix(in srgb,var(--hero-ink,var(--gs-ink-2)) 35%,transparent);border-radius:var(--gs-radius-control);background:color-mix(in srgb,var(--hero-wash,var(--gs-paper-2)) 70%,var(--gs-surface));color:var(--hero-ink,var(--gs-ink));font:inherit;font-size:var(--gs-text-meta);font-weight:var(--gs-weight-semibold);white-space:nowrap;transition:background-color var(--gs-motion-feedback) var(--gs-ease-out), transform var(--gs-motion-feedback) var(--gs-ease-out); }

/* Global view: the unit matrix, wrapped in unified surface card. */
.overview-unit-hub { margin-top:var(--gs-space-section);padding:var(--gs-space-5);border-radius:var(--gs-radius-panel);background:var(--gs-surface);box-shadow:var(--gs-current-shadow); }
/* 16 units as an 8 x 2 hairline grid: logo and the members' group-ring faces, no per-unit background colour. */
.overview-unit-matrix { display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:0;border-top:1px solid var(--gs-line);border-left:1px solid var(--gs-line); }
@media (max-width:1100px) { .overview-unit-matrix { grid-template-columns:repeat(4,minmax(0,1fr)); } }
.overview-unit-tile { position:relative;container:unit-tile / inline-size;min-width:0;height:104px;overflow:hidden;border-right:1px solid var(--gs-line);border-bottom:1px solid var(--gs-line);background:transparent; }
.overview-unit-tile.is-placeholder { --unit-color:var(--gs-ink-3); }
.overview-unit-logo { display:grid;place-items:center;width:100%;height:100%;padding:10px 12px 40px;border:0;border-radius:inherit;background:transparent; }
.overview-unit-logo img { grid-area:1 / 1;width:100%;height:100%;max-width:118px;object-fit:contain; }
/* The unit name holds the logo's place until the logo arrives (imageReveal keeps it transparent
   till then), so a cold first screen reads as sixteen named units rather than empty frames. */
.overview-unit-title { grid-area:1 / 1;max-width:100%;overflow:hidden;color:var(--gs-ink-2);font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);text-overflow:ellipsis;white-space:nowrap;transition:opacity var(--gs-motion-enter) var(--gs-ease-out); }
.overview-unit-logo:has(img[data-gs-loaded]) .overview-unit-title { opacity:0; }
.overview-unit-members { position:absolute;right:0;bottom:8px;left:0;display:flex;justify-content:center;gap:3px; }
.overview-unit-members button { padding:0;border:0;border-radius:50%;background:transparent; }
/* Members sit side by side while they fit; a narrow tile with four or more overlaps them. */
@container unit-tile (max-width:150px) {
  .overview-unit-members { --idol-avatar-override-size:24px; }
  .overview-unit-members:has(> :nth-child(4)) { gap:0;--idol-avatar-override-size:22px; }
  .overview-unit-members:has(> :nth-child(4)) :deep(.idol-avatar-shell) { box-shadow:0 0 0 1.5px var(--gs-paper); }
  .overview-unit-members:has(> :nth-child(4)) button + button { margin-left:-6px; }
}

/* Unified Linked Workspace (Global Act 2 Showcase & Idol Detail Workspace) */
.overview-workspace {
  border-radius: var(--gs-radius-panel);
  background: var(--gs-surface);
  box-shadow: var(--gs-current-shadow);
}
.workspace-sticky-bar {
  position: sticky;
  top: 61px;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--gs-space-3);
  padding: 0 var(--gs-space-5);
  border-bottom: 1px solid var(--gs-line);
  border-top-left-radius: var(--gs-radius-panel);
  border-top-right-radius: var(--gs-radius-panel);
  background: color-mix(in srgb, var(--gs-surface) 95%, transparent);
  backdrop-filter: blur(8px);
}
.workspace-tabs {
  display: flex;
  flex: 1;
  width: 100%;
  align-items: stretch;
  gap: var(--gs-space-5);
  min-width: 0;
  overflow-x: auto;
  scroll-padding-inline: var(--gs-space-4);
  scrollbar-width: none;
}
.workspace-tabs::-webkit-scrollbar { display: none; }
.workspace-tab {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--gs-space-1);
  min-height: var(--gs-control-touch);
  padding: 0 var(--gs-space-1);
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  white-space: nowrap;
  cursor: pointer;
  transition: color var(--gs-motion-feedback) var(--gs-ease-out), transform var(--gs-motion-feedback) var(--gs-ease-out);
}
.workspace-tab small { color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-size: var(--gs-text-meta); font-variant-numeric: tabular-nums; font-weight: var(--gs-weight-regular); }
.workspace-tab.is-active { color: var(--gs-ink); font-weight: var(--gs-weight-bold); }
.workspace-tab.is-active::after {
  content: "";
  position: absolute;
  inset: auto 0 0;
  border-block-end: 2px solid var(--gs-mint);
}
.workspace-body { padding: var(--gs-space-5); }
.workspace-sub-tabs { margin-bottom: var(--gs-space-5); }
.workspace-sub-tabs.gs-tabs { align-items: center; gap: var(--gs-space-2); height: auto; min-height: 0; border-bottom: 0; }
.workspace-sub-tabs :deep(.gs-tab) { min-height: var(--gs-control-compact); margin-bottom: 0; padding: 0 var(--gs-space-3); border-bottom: 0; border-radius: var(--gs-radius-segment); color: var(--gs-ink-2); }
.workspace-sub-tabs :deep(.gs-tab[aria-pressed='true']) { background: var(--gs-selected-bg); color: var(--gs-selected-ink); font-weight: var(--gs-weight-semibold); }
.workspace-sub-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--gs-space-3); margin-bottom: var(--gs-space-3); padding-bottom: var(--gs-space-3); border-bottom: 1px solid var(--gs-line); }
.workspace-sub-toolbar .workspace-sub-tabs { flex: 1 1 auto; margin-bottom: 0; }
.workspace-sub-toolbar .workspace-inline-search { flex: 0 1 260px; max-width: 280px; }
.workspace-sub-segmented { margin-bottom: var(--gs-space-4); }
.showcase-section + .showcase-section { margin-top: var(--gs-space-6); }

.workspace-progressive-foot { margin-top: var(--gs-space-4); padding-top: var(--gs-space-3); border-top: 1px solid var(--gs-line); display: grid; gap: var(--gs-space-3); }
.workspace-progress-row { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-3); color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.workspace-progress-row strong { color: var(--gs-ink); }
.workspace-foot-actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-2); }
.workspace-expand-btn, .workspace-collapse-btn, .workspace-dir-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--gs-space-1);
  min-height: var(--gs-control-compact);
  padding: var(--gs-space-2) var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
  transition: background-color var(--gs-motion-feedback) var(--gs-ease-out), color var(--gs-motion-feedback) var(--gs-ease-out), transform var(--gs-motion-feedback) var(--gs-ease-out);
}
.workspace-expand-btn { flex: 1; }
.workspace-collapse-btn { flex: 1; }
.workspace-dir-btn { flex: none; }

/* Global Showcase Grids (de-boxed: media-first or quiet paper hairline rows) */
.showcase-chapters-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gs-space-5); }
.showcase-chapter-card { display: flex; flex-direction: column; padding: 0; border: 0; border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink); text-align: left; cursor: pointer; transition: transform var(--gs-motion-feedback) var(--gs-ease-out), color var(--gs-motion-feedback) var(--gs-ease-out); }
.showcase-chapter-cover { position: relative; width: 100%; aspect-ratio: 1138 / 553; overflow: hidden; border-radius: var(--gs-radius-media); background: var(--gs-paper-2); }
.showcase-chapter-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.showcase-chapter-fallback { display: grid; place-items: center; width: 100%; height: 100%; font-size: var(--gs-text-meta); font-weight: var(--gs-weight-bold); color: var(--gs-ink-3); }
.showcase-chapter-info { display: grid; gap: var(--gs-space-1); padding: var(--gs-space-3) 0 0; }
.showcase-chapter-info strong { font-size: var(--gs-text-ui); font-weight: var(--gs-weight-bold); line-height: 1.35; color: var(--gs-ink); }
.showcase-chapter-foot { display: flex; align-items: center; justify-content: space-between; color: var(--gs-ink-3); font-size: var(--gs-text-meta); }
.showcase-chapter-cta { display: inline-flex; align-items: center; gap: 2px; color: var(--gs-mint-ink); font-weight: var(--gs-weight-semibold); }

.almanac-showcase-list { display: grid; grid-template-columns: minmax(0, 1fr); }
.almanac-showcase-row { display: grid; grid-template-columns: 96px minmax(0, 1fr) auto; align-items: center; gap: var(--gs-space-3); padding: var(--gs-space-3) var(--gs-space-2); border: 0; border-bottom: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink); text-align: left; cursor: pointer; transition: background-color var(--gs-motion-feedback) var(--gs-ease-out), color var(--gs-motion-feedback) var(--gs-ease-out); }
.almanac-showcase-chevron { flex: none; color: var(--gs-ink-3); }
.almanac-showcase-banner { width: 96px; aspect-ratio: 940 / 510; overflow: hidden; border-radius: var(--gs-radius-media); background: var(--gs-paper-2); flex: 0 0 auto; }
.almanac-showcase-banner img { width: 100%; height: 100%; object-fit: cover; display: block; }
.almanac-showcase-fallback { display: grid; place-items: center; width: 100%; height: 100%; color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-semibold); }
.almanac-showcase-copy { display: grid; gap: 2px; min-width: 0; }
.almanac-showcase-meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--gs-space-2); color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-size: var(--gs-text-meta); font-variant-numeric: tabular-nums; }
.almanac-showcase-flag { font-family: var(--gs-font-body); color: var(--gs-ink-3); }
.almanac-showcase-copy strong { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); line-height: 1.35; }

.showcase-cat-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 var(--gs-space-5); }
.showcase-cat-btn { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-2); min-height: var(--gs-control-touch); padding: var(--gs-space-2) var(--gs-space-2); border: 0; border-bottom: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink); font: inherit; text-align: left; cursor: pointer; transition: background-color var(--gs-motion-feedback) var(--gs-ease-out), transform var(--gs-motion-feedback) var(--gs-ease-out); }
.showcase-cat-name { font-size: var(--gs-text-meta); font-weight: var(--gs-weight-semibold); }
.showcase-cat-meta { display: inline-flex; align-items: center; gap: 2px; color: var(--gs-ink-3); font-family: var(--gs-font-stage); font-size: var(--gs-text-meta); font-variant-numeric: tabular-nums; }

.showcase-songs-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gs-space-2) var(--gs-space-5); }
.showcase-song-card { display: flex; align-items: center; gap: var(--gs-space-3); min-width: 0; padding: var(--gs-space-3) var(--gs-space-2); border: 0; border-bottom: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: transparent; }
.showcase-songs-all-card { display: flex; align-items: center; justify-content: space-between; gap: var(--gs-space-3); padding: var(--gs-space-3) var(--gs-space-4); border: 1px solid var(--gs-line); border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink); text-align: left; cursor: pointer; transition: background-color var(--gs-motion-feedback) var(--gs-ease-out), transform var(--gs-motion-feedback) var(--gs-ease-out); }
.showcase-songs-all-copy { display: grid; gap: 2px; }
.showcase-songs-all-copy strong { font-size: var(--gs-text-ui); }
.showcase-songs-all-copy small { font-size: var(--gs-text-meta); color: var(--gs-ink-2); }

.showcase-catalog-title { margin: 0 0 var(--gs-space-2); color: var(--gs-ink-3); font-size: var(--gs-text-meta); font-weight: var(--gs-weight-semibold); }

/* Idol Workspace Cards (R1 editorial breathing wall: 4:5 portrait WebP on desktop, adaptive 3-4 col native icons on phone) */
.workspace-cards-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); row-gap: var(--gs-space-7); column-gap: var(--gs-space-5); }
.workspace-card-tile { display: flex; flex-direction: column; gap: var(--gs-space-3); padding: 0; border: 0; border-radius: var(--gs-radius-control); background: transparent; color: var(--gs-ink); text-align: left; cursor: pointer; transition: transform var(--gs-motion-feedback) var(--gs-ease-out), color var(--gs-motion-feedback) var(--gs-ease-out); }
.workspace-card-art { position: relative; width: 100%; aspect-ratio: 4 / 5; border-radius: var(--gs-radius-media); background: var(--gs-paper-2); box-shadow: inset 0 0 0 1px var(--gs-line); overflow: hidden; }
.workspace-card-art img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 18%; display: block; transition: transform var(--gs-current-motion); }
.workspace-card-art.is-icon { aspect-ratio: 1 / 1; border-radius: 0; background: transparent; box-shadow: none; overflow: visible; }
.workspace-card-art.is-icon img { object-fit: contain; object-position: center; }
.workspace-card-meta { display: grid; gap: var(--gs-space-1); justify-items: start; min-width: 0; }
.workspace-card-rarity {
  color: var(--gs-rarity-n);
  font-family: var(--gs-font-stage);
  font-size: var(--gs-text-caption);
  font-style: italic;
  font-weight: var(--gs-weight-bold);
  line-height: 1.2;
  letter-spacing: .03em;
}
.workspace-card-rarity[data-rarity="SSR"] { color: var(--gs-rarity-ssr); }
.workspace-card-rarity[data-rarity="SR"] { color: var(--gs-rarity-sr); }
.workspace-card-rarity[data-rarity="R"] { color: var(--gs-rarity-r); }
.workspace-card-rarity.is-corner {
  position: absolute;
  top: var(--gs-space-2);
  left: var(--gs-space-2);
  padding: 1px var(--gs-space-2);
  border-radius: var(--gs-radius-media);
  background: var(--gs-rarity-n-bg);
  box-shadow: var(--gs-shadow-1);
}
.workspace-card-rarity.is-corner[data-rarity="SSR"] { background: var(--gs-rarity-ssr-bg); }
.workspace-card-rarity.is-corner[data-rarity="SR"] { background: var(--gs-rarity-sr-bg); }
.workspace-card-rarity.is-corner[data-rarity="R"] { background: var(--gs-rarity-r-bg); }
.workspace-card-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--gs-ink); font-size: var(--gs-text-ui); font-weight: var(--gs-weight-semibold); line-height: 1.42; }

.comm-inline-emoji { display: inline-block; width: 1.25em; height: 1.25em; vertical-align: -0.2em; object-fit: contain; }

/* Filter chips: stories by kind. One scrolling row. */
.overview-story-tabs { display:flex;gap:var(--gs-space-5);overflow-x:auto;margin:0 0 var(--gs-space-2);padding:0;scrollbar-width:none; }
.overview-story-tabs button { flex:none;min-height:var(--gs-control-compact);padding:0 var(--gs-space-1);border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--gs-ink-3);font-size:var(--gs-text-ui);white-space:nowrap; }
.overview-story-tabs button[aria-pressed=true] { border-bottom-color:var(--gs-mint);color:var(--gs-ink);font-weight:var(--gs-weight-semibold); }
.overview-story-tabs small { margin-left:var(--gs-space-2);color:var(--gs-ink-3);font-weight:var(--gs-weight-regular);font-variant-numeric:tabular-nums; }

/* Rows: picture, title and one line of meta, split by hairlines; the whole row opens. */
.overview-song-list, .overview-story-list { display:grid; }
.overview-song, .overview-story { display:flex;align-items:center;gap:var(--gs-space-4);min-width:0;padding:var(--gs-space-4) 0;border-bottom:1px solid var(--gs-line); }
.overview-song-cover { flex:none; }
.overview-song-copy { flex:1;min-width:0; }
.overview-song-detail { display:grid;gap:2px;width:100%;min-width:0;min-height:var(--gs-control-touch);padding:0;border:0;background:transparent;color:inherit;text-align:left; }
.overview-song strong, .overview-story strong { font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);line-height:1.5;overflow-wrap:anywhere; }
.overview-event strong { font-size:var(--gs-text-ui);font-weight:var(--gs-weight-semibold);line-height:1.5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
.overview-event small { overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
.overview-song small, .overview-story small, .overview-event small { color:var(--gs-ink-3);font-size:var(--gs-text-meta);overflow-wrap:anywhere; }
/* Relation labels are meta, not badges. */
.overview-relation { color:var(--gs-ink-2) !important; }
.overview-stage-button { display:grid;flex:none;place-items:center;width:var(--gs-control-touch);height:var(--gs-control-touch);padding:0;border:0;border-radius:var(--gs-radius-control);background:transparent;color:var(--gs-ink-2); }
.overview-song-image, .overview-story-image, .overview-event-image { position:relative;display:flex;flex:none;align-items:center;justify-content:center;margin:0;padding:0;border:0;border-radius:var(--gs-radius-media);overflow:hidden;background:var(--gs-paper-2); }
.overview-song-image { width:56px;height:56px; }
.overview-story-visual { display:grid;place-items:center;flex:none;width:64px;color:var(--gs-ink-3); }
.overview-story-image { width:64px;height:36px; }
.overview-story-image > img { display:block;width:100%;height:100%;margin:0;object-fit:cover; }
.overview-story-unit-logo { display:grid;place-items:center;width:64px;height:36px;padding:var(--gs-space-1) var(--gs-space-2);border:1px solid var(--gs-line);border-radius:var(--gs-radius-media);background:var(--gs-paper);box-sizing:border-box; }
.overview-story-unit-logo img { width:100%;height:100%;object-fit:contain; }
.overview-story-badge { display:grid;place-items:center;width:38px;height:38px;border:1px solid var(--gs-line);border-radius:50%;background:var(--gs-paper);color:var(--gs-ink-2); }
.overview-event-image { width:132px;height:72px;background:var(--gs-paper); }
.overview-song-image :deep(img) { display:block;width:100%;height:100%;min-height:0;max-height:none;margin:0;object-fit:cover; }
/* Banners are about 47:25.5 with their text at the edge: show the whole picture instead of cropping it. */
.overview-event-image :deep(img) { display:block;width:100%;height:100%;min-height:0;max-height:none;margin:0;object-fit:contain; }
.overview-song-image:deep(.domain-resource-empty), .overview-event-image:deep(.domain-resource-empty) { display:flex;align-items:center;justify-content:center;width:100%;height:100%;min-height:0;margin:0;background:transparent;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-song-image:deep(.domain-resource-empty span), .overview-song-image:deep(figcaption) { display:none; }
.overview-event-image:deep(figcaption) { position:absolute;inset:auto var(--gs-space-3) var(--gs-space-2);margin:0;color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.portal-overview :deep(.domain-media-preview button) { min-height:var(--gs-control-touch);padding:0 var(--gs-space-3);border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-surface);color:var(--gs-ink-2);font-size:var(--gs-text-ui); }
.overview-song-image:deep(button) { width:var(--gs-control-touch);padding:0;font-size:var(--gs-text-meta); }
.overview-story > button, .overview-event > button { display:flex;flex:1;align-items:center;justify-content:space-between;gap:var(--gs-space-4);min-width:0;min-height:var(--gs-control-touch);padding:0;border:0;background:transparent;color:inherit;text-align:left; }
.overview-story > button > span, .overview-event > button > span { display:grid;gap:2px;min-width:0; }
.overview-story-copy { flex:1; }
.overview-story > button > svg, .overview-event > button > svg { flex:none;color:var(--gs-ink-3); }
.overview-story > button > .overview-story-cast { display:flex;flex:none;align-items:center;gap:0; }
.overview-story-cast :deep(.idol-avatar-shell) { box-shadow:0 0 0 1.5px var(--gs-paper); }
.overview-story-cast :deep(.idol-avatar-shell + .idol-avatar-shell) { margin-left:-6px; }
.overview-story .overview-story-cast > small { margin-left:var(--gs-space-2);color:var(--gs-ink-3);font-size:var(--gs-text-meta);font-variant-numeric:tabular-nums; }
.overview-event-grid { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:var(--gs-space-6); }
.overview-event { display:flex;align-items:center;gap:var(--gs-space-4);min-width:0;padding:var(--gs-space-4) 0;border-bottom:1px solid var(--gs-line); }

/* Scope dialog and footer. */
.overview-dialog-note { margin:0 0 var(--gs-space-4);color:var(--gs-ink-3);font-size:var(--gs-text-ui); }
.overview-scope-actions { display:grid;grid-template-columns:1fr 1fr;gap:var(--gs-space-4);margin-bottom:var(--gs-space-5); }
.overview-scope-actions.is-single { grid-template-columns:minmax(0,1fr); }
.overview-scope-actions button { display:flex;align-items:center;justify-content:center;gap:var(--gs-space-3);min-height:52px;border:1px solid var(--gs-line);border-radius:var(--gs-radius-control);background:var(--gs-surface);color:var(--gs-ink);font:inherit; }
.overview-scope-actions button[aria-pressed=true] { border-color:var(--gs-selected-line);background:var(--gs-selected-bg);color:var(--gs-selected-ink); }
.overview-footer { margin-top:var(--gs-space-section);padding:var(--gs-space-5) 0;border-top:1px solid var(--gs-line);color:var(--gs-ink-3);font-size:var(--gs-text-meta); }
.overview-footer-link { min-height:var(--gs-control-touch);padding:0;border:0;background:none;color:var(--gs-mint-ink);font:inherit;text-decoration:underline;text-underline-offset:3px; }

/* Tactile Press Feedback: graduated scale, no filter muddying */
.showcase-chapter-card:active:not(:disabled),
.workspace-card-tile:active:not(:disabled),
.showcase-songs-all-card:active:not(:disabled) { transform:scale(0.988);filter:none; }
.showcase-cat-btn:active:not(:disabled) { transform:scale(0.988);background:var(--gs-hover);filter:none; }
.overview-lens-switch:active:not(:disabled),
.overview-hero-fav:active:not(:disabled),
.overview-home-action:active:not(:disabled),
.workspace-expand-btn:active:not(:disabled),
.workspace-collapse-btn:active:not(:disabled),
.workspace-dir-btn:active:not(:disabled),
.workspace-tab:active:not(:disabled) { transform:scale(0.97);filter:none; }
.almanac-showcase-row:active:not(:disabled),
.overview-story > button:active:not(:disabled),
.overview-song-detail:active:not(:disabled),
.overview-event > button:active:not(:disabled) { background:var(--gs-hover);transform:none;filter:none; }

@media (hover:hover) and (pointer:fine) {
  .overview-heading-chips button:not(:disabled):hover, .overview-story-tabs button:hover { color:var(--gs-ink); }
  .overview-section-heading button:hover, .overview-search-results li > button:hover { color:var(--gs-ink); }
  .overview-song-detail:hover strong, .overview-story > button:hover strong, .overview-event > button:hover strong { color:var(--gs-ink); }
  .overview-stage-button:hover, .overview-home-action:hover, .overview-dock-link:hover { background:var(--gs-hover);color:var(--gs-ink); }
  .overview-hero-fav:hover { background:var(--hero-wash,var(--gs-paper-2)); }
  .overview-lens-switch:hover { border-color:var(--gs-rule);color:var(--gs-ink); }
  .workspace-tab:hover { color:var(--gs-ink); }
  .workspace-sub-tabs :deep(.gs-tab:not([aria-pressed='true']):hover) { background:var(--gs-hover);color:var(--gs-ink); }
  .showcase-cat-btn:hover, .workspace-expand-btn:hover, .workspace-collapse-btn:hover, .workspace-dir-btn:hover, .showcase-songs-all-card:hover, .overview-search-full-link:hover { background:var(--gs-hover);color:var(--gs-ink); }
  .almanac-showcase-row:hover { background:var(--gs-hover); }
  .showcase-chapter-card:hover .showcase-chapter-info strong, .almanac-showcase-row:hover .almanac-showcase-copy strong, .workspace-card-tile:hover .workspace-card-title { color:var(--gs-ink); }
  .workspace-card-tile:hover .workspace-card-art img { transform:scale(1.03); }
  .overview-unit-tile:hover { background:var(--gs-hover); }
}

/* Narrow page (the shell's middle tier or a phone): stacked Hero + Mosaic. */
@container portal (min-width:841px) {
  .almanac-showcase-list { grid-template-columns:repeat(2,minmax(0,1fr));column-gap:var(--gs-space-6); }
}
@container portal (max-width:980px) {
  .overview-chip-heading { flex-wrap:wrap;row-gap:var(--gs-space-2); }
  .overview-chip-heading .overview-heading-chips { order:3;flex-basis:100%;margin:0 calc(-1 * var(--gs-space-1)); }
  .overview-featured { grid-template-columns:minmax(0,1fr);gap:var(--gs-space-6); }
  .overview-personal { display:flex;flex-direction:column;align-items:stretch; }
  .overview-event-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@container portal (max-width:860px) {
  .workspace-cards-grid { grid-template-columns:repeat(4,minmax(0,1fr));row-gap:var(--gs-space-6);column-gap:var(--gs-space-4); }
}
@container portal (min-width:720px) {
  .overview-featured { grid-template-columns:repeat(2,minmax(0,1fr));column-gap:var(--gs-space-8);align-items:stretch;margin-top:var(--gs-space-4); }
  .overview-featured .overview-identity { flex:1;height:auto;min-height:240px; }
  .overview-featured .overview-personal { display:flex;flex-direction:column;align-items:stretch;gap:var(--gs-space-3); }
}
@container portal (min-width:641px) {
  .workspace-progressive-foot { display:flex;align-items:center;justify-content:space-between;gap:var(--gs-space-4); }
  .workspace-expand-btn, .workspace-collapse-btn { flex:none; }
}
@container portal (max-width:640px) {
  .overview-birthday-watermark { left:-6px;bottom:-6px;font-size:clamp(48px,14cqi,64px);color:color-mix(in srgb,var(--hero-ink,var(--gs-ink-2)) 17%,transparent); }
  .workspace-sub-toolbar .workspace-inline-search { flex:1 1 100%;max-width:none; }
  .overview-personal { display:flex;align-items:stretch; }
  .overview-unit-matrix { grid-template-columns:repeat(4,minmax(0,1fr)); }
  .overview-unit-tile { height:84px; }
  .overview-event-grid, .showcase-chapters-grid, .showcase-songs-grid { grid-template-columns:minmax(0,1fr); }
  .showcase-chapters-grid { gap:var(--gs-space-5); }
  .showcase-chapter-card + .showcase-chapter-card { padding-top:var(--gs-space-5);border-top:1px solid var(--gs-line); }
  .showcase-cat-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .workspace-cards-grid { grid-template-columns:repeat(auto-fill,minmax(88px,1fr));row-gap:var(--gs-space-6);column-gap:var(--gs-space-4); }
  .workspace-card-tile { gap:var(--gs-space-2); }
  .workspace-card-title { font-size:var(--gs-text-meta);line-height:1.38; }
  .overview-event-image { width:116px;height:63px; }
  .overview-scope-actions { grid-template-columns:minmax(0,1fr); }
  .overview-section-heading h2, .overview-section-heading h3 { font-size:var(--gs-text-subtitle); }
}
@container portal (max-width:480px) {
  .dock-label-full, .overview-home-voices { display:none; }
  .dock-label-short { display:inline; }
  .overview-identity-dock { padding-inline:var(--gs-space-3);gap:var(--gs-space-1); }
}

/* Shell tiers. Middle and phone: tighter gutters, the search on its own row. */
@media (min-width:761px) {
  .overview-heading-chips { flex-wrap:wrap;overflow-x:visible; }
  .overview-heading-chips.has-overflow { -webkit-mask-image:none;mask-image:none; }
  .overview-story-tabs { flex-wrap:wrap;gap:var(--gs-space-2) var(--gs-space-5);overflow-x:visible; }
}
@media (max-width:1100px) {
  .portal-overview { padding:var(--gs-space-5); }
  .overview-toolbar { grid-template-columns:minmax(0,auto) minmax(140px,1fr);grid-template-rows:auto auto;row-gap:var(--gs-space-2);column-gap:var(--gs-space-4);height:auto;padding:var(--gs-space-3) var(--gs-space-5); }
  .overview-brand { display:contents; }
  .overview-brand h1 { grid-column:1;grid-row:1;align-self:center; }
  .overview-toolbar-actions { grid-column:2;grid-row:1;justify-self:end;min-width:0;max-width:100%; }
  .overview-lens-group { grid-column:1;grid-row:2;height:var(--gs-control-normal); }
  .overview-toolbar > .overview-search { grid-column:2;grid-row:2;justify-self:end;max-width:260px; }
}
@media (max-width:760px), (pointer:coarse) {
  .overview-home-action, .overview-dock-link, .overview-hero-fav { min-height:var(--gs-control-touch); }
}
/* Phones have no sidebar: 资料馆 and tools on row 1, underline lens on row 2, floating search on row 3. */
@media (max-width:760px) {
  .portal-overview { padding:var(--gs-space-3) var(--gs-space-5) var(--gs-space-8); } /* the same 16px side margin as the other pages */
  .overview-personal { display:flex;align-items:stretch; }
  .overview-workspace { margin-inline:calc(-1 * var(--gs-space-5));border-radius:0;background:transparent;box-shadow:none; }
  .workspace-sticky-bar { top:0;padding:0 var(--gs-space-5);border-radius:0;background:color-mix(in srgb,var(--gs-paper) 95%,transparent); }
  .workspace-tabs { display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:0;overflow-x:visible; }
  .workspace-tab { justify-content:center;padding:0;font-size:var(--gs-text-ui); }
  .workspace-body { padding:var(--gs-space-4) var(--gs-space-5) var(--gs-space-5); }
  .overview-unit-hub { margin-inline:calc(-1 * var(--gs-space-5));padding:var(--gs-space-4) var(--gs-space-5);border-radius:0;background:transparent;box-shadow:none; }
  .overview-toolbar { position:static;grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:minmax(var(--gs-control-touch),auto);row-gap:0;align-items:center;height:auto;padding:calc(var(--gs-space-3) + var(--gs-safe-top)) var(--gs-space-5) 0;border-bottom:0; }
  .overview-brand { display:contents; }
  .overview-brand h1 { align-self:center; }
  .overview-toolbar-actions { grid-column:2 / -1;grid-row:1;justify-self:end;min-width:0;max-width:100%; }
  .overview-lens-group { grid-column:1 / -1;grid-row:2;justify-content:space-between;width:100%;height:var(--gs-control-touch);margin-top:var(--gs-space-2);border-bottom:1px solid var(--gs-line);gap:var(--gs-space-3); }
  .overview-lens { height:100%;border-bottom:0;gap:var(--gs-space-5); }
  .overview-lens :deep(.gs-tab) { min-height:var(--gs-control-touch); }
  .overview-toolbar > .overview-search { grid-column:1 / -1;grid-row:3;justify-self:stretch;max-width:none;margin-top:var(--gs-space-4); }
  .overview-search-results { width:100%;top:calc(var(--gs-control-touch) + var(--gs-space-2)); }
  .overview-panel { margin-top:var(--gs-space-8); }
  .overview-featured { margin-top:var(--gs-space-3);gap:var(--gs-space-6); }
  .overview-unit-matrix { grid-template-columns:repeat(4,minmax(0,1fr)); }
  .overview-unit-tile { height:68px; }
  .overview-unit-logo { padding:var(--gs-space-3); }
  .overview-unit-logo img { max-width:92px; }
  .overview-unit-members { display:none; }
  .overview-story-tabs button, .overview-search-shortcuts > button, .overview-section-heading button { min-height:var(--gs-control-touch); }
}
@media (prefers-reduced-motion:reduce) {
  .portal-overview :where(button, a) { transform:none !important; }
  .showcase-chapter-card, .almanac-showcase-row, .workspace-card-tile, .workspace-card-art img, .showcase-cat-btn, .showcase-songs-all-card, .overview-lens-switch, .overview-hero-fav, .overview-dock-link, .overview-home-action, .workspace-expand-btn, .workspace-collapse-btn, .workspace-dir-btn, .workspace-tab { transition:none; }
}
</style>
