<template>
  <div id="story-viewer">

    <ArchiveShell
      v-if="archiveShellVisible"
      :active-section="archiveSection"
      compact-mobile
      :immersive-tool="view === 'song_detail'"
      :home-focus="view === 'home' && homeFocus"
      :title="archiveTitle"
      :show-back="archiveShowBack"
      :breadcrumbs="archiveBreadcrumbs"
      @navigate="navigateArchiveSection"
      @follow="followArchiveLink"
      @back="goArchiveBack"
      @open-search="openGlobalSearch($event)"
    >
      <template v-if="COLLECTION_SECTIONS.includes(archiveSection)" #subnav>
        <ArchiveCollectionTabs :current="archiveSection" :counts="portalData.overview.value?.collectionCounts || null" @select="navigateArchiveSection" />
      </template>
      <template #sidebar-identity>
        <ArchiveStageIdolSwitch
          :idol="preferredArchiveIdol"
          :name="preferredArchiveIdol ? idolDisplayName(preferredArchiveIdol.id) || preferredArchiveIdol.name : ''"
          :stage-light="Boolean(stageLightIdol)"
          :idols="archivePickerIdols"
          :idol-name="idolDisplayName"
          :idol-search="idolEntitySearchText"
          @save-preferred="savePreferredIdol"
          @save-startup="storeUserPreferences"
        />
      </template>
      <template #drawer-identity>
        <ArchiveStageIdolSwitch
          inline
          :idol="preferredArchiveIdol"
          :name="preferredArchiveIdol ? idolDisplayName(preferredArchiveIdol.id) || preferredArchiveIdol.name : ''"
          :stage-light="Boolean(stageLightIdol)"
          :idols="archivePickerIdols"
          :idol-name="idolDisplayName"
          :idol-search="idolEntitySearchText"
          @save-preferred="savePreferredIdol"
          @save-startup="storeUserPreferences"
        />
      </template>
      <ArchiveStoryReader :idol-name-from-source="idolDisplayNameFromSource" :reader-context="readerContext" v-if="view === 'reader'" :state="readingState" :chapter="chapterReadingState" :chapter-navigation="readingChapterNavigation" @chapter="selectReaderChapter" :document-id="readingDocumentId" :mode="readingMode" :anchor="readingRowId" :idol-directory="archiveBootstrap.idols"
        :related-event="currentEventId" @open-event="openEventDetail({event_id:currentEventId},'reader')"
        :notice="readingPlaybackNotice" :busy="loading" @refresh="refreshStoryReader" @play-document="openReaderPlayback(readingRowId, { fullDocument: true })" @select="selectReaderDocument" @retry-segment="chapterReadingSession.retry" @play-segment="playChapterReadingSegment" @locate-segment="locateChapterReadingRow" @mode="updateReadingMode" @locate="locateReadingRow" @back="closeStoryReader" @retry="openStoryReader(readingDocumentId)" />
      <ArchivePortalLauncher
        v-if="view === 'portal'"
        :preferred-reference="preferredArchiveIdolReference"
        :idol-name="idolDisplayName"
        :idol-search="idolEntitySearchText"
        :idols="archivePickerIdols"
        :preference-notice="userPreferenceNotice"
        :view-reference="portalViewReference"
        @select-scope="portalData.selectScope"
        :desktop-overview="portalData.overview.value"
        :load-story-preview="portalData.loadStoryPreview"
        :global-search="portalData.search.value"
        @search="portalData.updateSearch"
        @open-search="openGlobalSearch"
        @open-result="openPortalResult"
        @open-directory="openPortalDirectory"
        @open-stage="openPortalStage"
        @retry-overview="portalData.refresh"
        @expand-cards="portalData.expandCardPool"
        @expand-stories="portalData.expandStoryPool"
        @load-mobile-comm="portalData.loadMobileComm"
        @save-preferred="savePreferredIdol"
        :loading-section="gashaReadModelStatus || homeEntryStatus || legacyEntryStatus"
        :retry-section="gashaReadModelStatus && !loading ? 'gashas' : ''"
        :can-go-back="Boolean(portalFrom)"
        @navigate="navigateArchiveSection"
        @back="closeArchivePortal"
        @settings="openWelcomeSettings"
        @open-home="openGameHome"
        @open-preferred="openPreferredDestination"
      />
      <ArchiveWelcome
        v-if="view === 'welcome' || view === 'idol_picker' || (view === 'home' && !homeSelectedId)"
        :idols="view === 'idol_picker' && currentPickTarget !== 'home' ? archivePickerIdols : archiveHomeIdols"
        :idol-name="idolDisplayName"
        :idol-search="idolEntitySearchText"
        :preferences="userPreferences"
        :preferred-idols="archivePickerIdols"
        :notice="userPreferenceNotice"
        :data-ready="archiveBootstrap.idols.length > 0"
        :selection-only="view === 'home' || view === 'idol_picker'"
        :can-cancel="view === 'idol_picker' || view === 'welcome'"
        :target-label="idolPickerLabel"
        @cancel="cancelWelcomeOrPicker"
        @choose-idol="chooseImmersiveIdol"
        @save-preferred="savePreferredIdol"
        @save-startup="storeUserPreferences"
        @settings-applied="userPreferences = loadArchiveUserPreferences().preferences"
      />
      <ArchiveImmersiveHome
        v-if="view === 'home' && homeSelectedId"
        :selected-id="homeSelectedId"
        @update:selected-id="selectHomeIdol"
        v-model:selected-cue="homeSelectedCue"
        v-model:selected-costume="homeSelectedCostume"
        :costume-images="homeCostumeImages"
        :no-audio="NO_AUDIO"
        :idols="archiveHomeIdols"
        :idol-name="idolDisplayName"
        :home-mode="userPreferences.homeMode === 'card' ? 'card' : 'spine'"
        @update:home-mode="storeUserPreferences({ homeMode: $event })"
        @focus-change="homeFocus = $event"
        :can-return-to-archive="Boolean(homeFrom)"
        @open-archive="openArchivePortal(homeSelectedId)"
        @settings="openWelcomeSettings"
        @return-to-archive="closeHomeVisit"
        :stats="archiveStats"
        @open-story="navigateArchiveSection('stories')"
        @open-cards="openHomeCards"
        @open-idol="openHomeIdol"
        @open-chat="openHomeChat"
        @open-card="openHomeCard"
        @open-other-voices="navigateArchiveSection('unused')"
      />

      <ArchiveAbout v-if="view === 'about'" />
      <ArchiveSearchPage
        v-if="view === 'search'"
        :query="filterQuery"
        :domain="currentSearchDomain"
        :bootstrap="archiveBootstrap"
        :client="readModelClient"
        :preferred-idol="preferredArchiveIdol"
        :idol-name="idolDisplayName"
        :idol-search="idolEntitySearchText"
        :card-title="source => archiveNamedText('card', source, 'title')"
        :card-search="source => archiveNamedSearchText('card', source, 'title')"
        :song-title="source => source || ''"
        :gasha-title="gashaText"
        @update:query="filterQuery = $event; syncArchiveRoute({ replace: true })"
        @update:domain="currentSearchDomain = $event; syncArchiveRoute({ replace: true })"
        @open-result="openPortalResult"
      />
      <ArchiveUnusedVoices v-if="view === 'unused_archive'" :idol-name="idolDisplayName" :shelf="currentVoiceShelf" @shelf="currentVoiceShelf = $event; syncArchiveRoute({ replace: true })" @preview-office-voice="previewOfficeVoice" />
      <ArchiveScoreArchive v-if="view === 'score_archive'" :shelf="currentSoundShelf" :load-stories="loadStoryReadModelCatalog" @shelf="currentSoundShelf = $event; syncArchiveRoute({ replace: true })" @open-story="openStoryDetail($event, 'score_archive')" @open-song="openSong" />
      <ArchiveToolLanding v-if="view === 'live' || view === 'studio'" :kind="view" :busy="routePending" :songs="stageSongDirectory" :preferred-idol="preferredArchiveIdol" :preferred-name="preferredArchiveIdol ? idolDisplayName(preferredArchiveIdol.id) || preferredArchiveIdol.name : ''" :idols="archiveBootstrap.idols" :idol-name="idolDisplayName"
        @charts="openChartTool" @chart-song="openChartSong" @stage="openChibiStage()" @stage-song="openChibiStage({ songCode: $event })" @photo="startPictureStudio" />
      <ArchiveIdolGrid
        v-if="view === 'idols'"
        :model-value="filterQuery"
        @update:model-value="updateArchiveFilter('filterQuery', $event)"
        :idols="filteredIdols"
        :idol-name="idolDisplayName"
        :unit-options="idolUnitOptions"
        :current-unit="currentIdolUnitFilter"
        :idols-before-unit-filter="searchMatchedIdols.length"
        @select="openIdol"
        @select-unit="updateArchiveFilter('currentIdolUnitFilter', $event)"
        @open-unit="openArchiveUnit"
      />

      <ArchiveCardList
        v-if="view === 'cards'"
        :model-value="filterQuery"
        @update:model-value="updateArchiveFilter('filterQuery', $event)"
        :cards="filteredCardRows"
        :idol-name="idolDisplayName"
        :rarity-tabs="cardRarityTabs"
        :current-rarity="currentCardRarity"
        :current-attribute="currentCardAttribute"
        :current-asset-state="currentCardAssetState"
        :current-relation-state="currentCardRelationState"
        :idols="bootstrapIdolSwitcher"
        :selected-idol="currentCharacterId"
        v-model:layout="cardLayout"
        @select-card="openCard"
        @select-rarity="updateArchiveFilter('currentCardRarity', $event)"
        @select-attribute="updateArchiveFilter('currentCardAttribute', $event)"
        @select-asset-state="updateArchiveFilter('currentCardAssetState', $event)"
        @select-relation-state="updateArchiveFilter('currentCardRelationState', $event)"
        @select-idol="selectCardIdol"
      />

      <ArchiveIdolDetail
        v-if="view === 'idol_detail'"
        :idol="currentIdolProfile"
        :idol-name="idolDisplayName"
        :stats="currentIdolStats" :photo="currentIdolDetail?.photo" :honors="currentIdolDetail?.honors || []"
        :self-introduction="currentIdolDetail?.selfIntroduction || null"
        :work="currentIdolWork?.id === currentCharacterId ? currentIdolWork : null"
        :events="currentIdolEvents"
        :songs="currentIdolSongs"
        :idols="bootstrapIdolSwitcher"
        :selected-idol="currentCharacterId"
        :has-home="validArchiveHomeIdols.includes(currentCharacterId)"
        :is-favorite="userPreferences.preferredIdol === currentCharacterId"
        @open-home="openGameHome"
        @open-domain="openIdolDomain" @open-honor="openCollectionEntity"
        @open-unit="openUnitFromIdol"
        @open-event="openIdolEvent"
        @open-song="openSong"
        @play-introduction="previewIdolIntroduction"
        @select-idol="selectPrimaryIdol"
      />

      <ArchiveCardDetail
        v-if="view === 'card_detail'"
        embedded
        :card="currentCard"
        :owner-reference="currentCardOwnerReference"
        :asset-status="currentCardAssetStatus"
        :limitbreak-material="currentCardLimitbreakMaterial"
        :skill-movie="currentCardSkillMovie"
        :acquisition="currentCardAcquisition"
        :art-mode="cardArtMode"
        :series-cards="currentSeriesCards"
        :event-relation="currentCardEventRelation"
        :gasha-relation="currentCardGashaRelation"
        :focus-voice="homeCardFocus.card === currentCard?.resource_id ? homeCardFocus.voice : ''"
        @back="goArchiveBack"
        @preview-voice="previewCardVoice"
        @open-scenario="openCardScenario"
        @navigate-related-card="openRelatedCard"
        @open-event="openCardEvent"
        @open-gasha="openCardGasha"
        @open-idol="openCardIdol"
        @open-entity="openCollectionEntity"
        @update:art-mode="cardArtMode = $event"
      />

      <ArchiveGashaCatalog
        v-if="view === 'gashas'"
        :model-value="filterQuery"
        @update:model-value="updateArchiveFilter('filterQuery', $event)"
        :gashas="filteredGashas"
        :category-options="gashaCategoryOptions"
        :category="currentGashaCategory"
        :total-gashas="gashaCatalog.length"
        :loaded="Boolean(gashaReadModelCatalog)"
        :busy="loading"
        :status="gashaReadModelStatus"
        @retry="openGashaCatalog({preserveBrowse:true})"
        @select="openGasha"
        @update:category="updateArchiveFilter('currentGashaCategory', $event)"
      />

      <ArchiveGashaDetail
        v-if="view === 'gasha_detail'"
        :gasha="currentGasha"
        :client="readModelClient"
        :bootstrap="archiveBootstrap"
        :idol-name="idolDisplayName"
        @open-gasha="openGasha"
        @open-card="openGashaCard"
        @open-item="openCollectionEntity"
        @open-entity="openCollectionEntity"
      />

      <ArchiveSongCatalog
        v-if="view === 'song_catalog'"
        :catalog="songReadModelCatalog"
        :scope-idol="catalogScopeIdol" @clear-idol="clearCatalogIdol"
        :idol-name="idolDisplayName"
        :idol-search="idolEntitySearchText"
        :status="songReadModelStatus"
        :scope="currentSongScope"
        :query="filterQuery"
        @open="openSong"
        @retry="ensureSongCatalog"
        @update:scope="updateArchiveFilter('currentSongScope', $event)"
        @update:query="updateArchiveFilter('filterQuery', $event)"
      />

      <ArchiveSongDetail
        v-if="view === 'song_detail' && currentSongPresentation"
        :key="currentSongPresentation.id"
        ref="songDetailView"
        :song="currentSongPresentation"
        :idol-directory="archiveBootstrap.idols"
        :idol-name="idolDisplayName"
        :idol-search="idolEntitySearchText"
        @open-chart="openChartLab"
        @open-song="openSong"
        @open-unit="openSongUnit"
        @open-idol="openSongIdol"
        @open-related-story="openSongRelatedStory"
        @open-event="openEventDetail($event, 'song_detail')"
        @open-stage="openSongStage"
        @ready="restoreSongDetailView"
      />

      <ArchiveEventDetail
        v-if="view === 'event_detail'"
        :view="currentEventProjection" :load-reading-document="loadSynopsisReadingDocument"
        :client="readModelClient" :bootstrap="archiveBootstrap"
        :external-resources="EXTERNAL_STORY_RESOURCES_ENABLED ? currentEventExternalResources : []"
        @read="openEventReader"
        :display-idol-name="idolDisplayName"
        @play="playCurrentEvent"
        @play-episode="playCurrentEventEpisode"
        @open-card="openEventCard"
        @open-collection-card="openCollectionCard"
        @open-idol="openEventIdol"
        @open-unit="openEventUnit"
        @open-entity="openCollectionEntity" @open-target="openDomainTarget" @open-seasonal="openSeasonalCampaign"
        @open-event="openEventDetail($event, 'event_detail')"
        @open-song="openSong"
      />

      <ArchiveEventCatalog v-if="view==='event_catalog'" :client="readModelClient" :bootstrap="archiveBootstrap" :query="filterQuery"
        :scope-idol="catalogScopeIdol" :idol-name="idolDisplayName" :load-idol="loadIdolDetail" @clear-idol="clearCatalogIdol"
        :browse-state="currentEventBrowseState" @query="updateEventCatalogQuery" @browse="updateEventBrowse" @ready="onEventCatalogReady" @open-event="openEventDetail($event,view)" />
      <ArchiveCollectionCatalog v-if="view==='collection_catalog'" :display-idol-name="idolDisplayName" :client="readModelClient" :bootstrap="archiveBootstrap" :entity="currentEntityKey" :browse-state="currentCollectionState" :query="filterQuery"
        @query="filterQuery=$event; currentCollectionState={...currentCollectionState,page:0}; syncArchiveRoute({replace:true})" @browse="updateCollectionBrowse" @entity="openCollectionEntity" @open-card="openCollectionCard" @open-event="openEventDetail($event,view)" @open-gasha="openGasha" @open-idol="code => openIdolReadModel(code, { captureSource: true, resetContext: true })" />
      <ArchivePhotoCatalog v-if="view==='photo_catalog'" :client="readModelClient" :bootstrap="archiveBootstrap" :photo-idol="currentPhotoIdol" :photo-entity="currentPhotoEntity" :query="filterQuery" :display-idol-name="idolDisplayName"
        @query="updatePhotoCatalogQuery" @photo-idol="selectPhotoIdol" @photo-entity="selectPhotoEntity" @ready="onPhotoCatalogReady" @open-studio="openPictureStudio" />


      <ArchiveStatus
        v-if="view === 'archive_status'"
        :manifest="resourceReadModelDetail?.view?.manifest || null"
        :verification="resourceReadModelDetail?.view?.verification || null"
        :ui-assets="resourceReadModelDetail?.view?.uiAssets || null"
        @open-spine-lab="openSpineLab"
      />

      <ArchiveStoryCatalog
        v-if="view === 'story_catalog'"
        :entries="visibleStoryCatalogEntries"
        :scope-idol="catalogScopeIdol" @clear-idol="clearCatalogIdol"
        :all-entries="catalogStoryEntries"
        :unscoped-entries="storyCatalogEntries"
        :search-entries="filteredStoryCatalog"
        :idol-directory="archiveBootstrap.idols"
        :search-query="filterQuery" @update:search-query="updateArchiveFilter('filterQuery',$event)"
        :idol-name="idolDisplayName"
        :idol-search="idolEntitySearchText"
        :domain-options="storyDomainOptions"
        :domain="currentStoryDomain"
        :section="currentStorySection"
        :mode="currentStoryMode"
        :event-scope-options="storyEventScopeOptions"
        :event-scope="currentEventScope"
        :availability="currentStoryAvailability"
        :sort="currentStorySort"
        :catalog-total="catalogStoryEntries.length"
        :filtered-total="filteredStoryCatalog.length"
        :seasonal-count="storyCatalogIndex?.seasonalCount ?? 0"
        :work-count="storyCatalogIndex?.workCount ?? 0"
        :birthday-count="storyCatalogIndex?.birthdayCount ?? 0"
        :birthday-shared-count="storyCatalogIndex?.birthdaySharedCount ?? 0"
        :idol-story-count="archiveBootstrap.idols.length"
        :external-resource-count="externalStoryNavigationEntries.length"
        :main-domain="mainStoryDomain"
        :extra-domain="extraStoryDomain"
        :birthday-domain="birthdayStoryDomain"
        :initial-birthday-tab="currentBirthdayCatalogTab"
        :load-collection-detail="loadProducerBirthdayDetail"
        :catalog-loading="storyCatalogLoading"
        :catalog-loaded="Boolean(storyReadModelCatalog)"
        :catalog-error="storyReadModelStatus"
        @retry-catalog="retryStoryCatalog"
        @select="openCatalogStory" @read-event="readEventStory"
        @open-event="openEventDetail($event,'story_catalog')"
        @browse="browseStoryCollection"
        @read-producer-entry="readProducerBirthdayEntry"
        @play-producer-entry="playProducerBirthdayEntry"
        @open-external-resources="openExternalStoryResources"
        @open-seasonal="openSeasonalCampaign()"
        @open-work="openWorkArchive(preferredArchiveIdol?.id || '')"
        @open-idol-story="openIdolStoryArchive($event || preferredArchiveIdol?.id || '')"
        @load-more="storyVisibleLimit += 80"
        @clear-section="updateArchiveFilter('currentStorySection', '')"
        @update:mode="setStoryMode"
        @update:domain="setStoryDomain"
        @update:event-scope="updateArchiveFilter('currentEventScope', $event)"
        @update:availability="updateArchiveFilter('currentStoryAvailability', $event)"
        @update:sort="updateArchiveFilter('currentStorySort', $event)"
      />

      <ArchiveExternalStoryResources
        v-if="view === 'external_story_resources'"
        :entries="externalStoryNavigationEntries"
        @open-internal="openExternalStoryInternal"
        @open-catalog="openStoryCatalog()"
      />

      <div v-if="sharedPersonStoryHero" class="story-page shared-idol-story-shell" data-archive-scroll-container>
        <ArchiveBirthdayHero
          :subject-kind="sharedPersonStoryHero.subjectKind"
          :code="sharedPersonStoryHero.code"
          :name="sharedPersonStoryHero.name"
          :kana="sharedPersonStoryHero.kana"
          :color="sharedPersonStoryHero.color"
          :unit-code="sharedPersonStoryHero.unitCode"
          :unit-name="sharedPersonStoryHero.unitName"
          :birthday-label="sharedPersonStoryHero.birthdayLabel"
          :active-tab="sharedPersonStoryHero.activeTab"
          :show-personal-tab="sharedPersonStoryHero.showPersonalTab"
          :idols="bootstrapIdolSwitcher"
          :twin-code="sharedPersonStoryHero.twinCode"
          :twin-name="sharedPersonStoryHero.twinName"
          @select-tab="handleSharedStoryTab"
          @select-idol="handleSharedStoryIdol"
          @open-unit="openArchiveUnit"
          @open-idol="openStoryIdol"
        />
        <Transition name="story-pane-fade" mode="out-in">
          <ArchiveIdolStory
            v-if="view === 'idol_story_archive'"
            :key="`idol-story:${currentIdolStoryPage?.idol_code || ''}`"
            embedded-hero
            :story="currentIdolStoryPage" :load-reading-document="loadSynopsisReadingDocument"
            :reading-entries="readingCatalogEntries"
            @read-episode="openIdolStoryReader"
            :idols="bootstrapIdolSwitcher"
            :idol-directory="archiveBootstrap.idols"
            :idol-name="idolDisplayName"
            :external-resources="EXTERNAL_STORY_RESOURCES_ENABLED ? currentIdolStoryExternalResources : []"
            :focused-section-id="currentStorySection"
            :focused-episode-id="currentEpisodeId"
            @select-idol="selectIdolStory"
            @play-section="playIdolStorySection"
            @play-episode="playIdolStoryEpisode"
            @open-communication="openStoryCommunication"
            @open-birthday="openIdolBirthdayArchive"
            @open-unit="openArchiveUnit"
            @open-idol="openStoryIdol"
          />
          <ArchiveStoryCollection
            v-else-if="view === 'story_collection'"
            :key="`bday:${currentStoryCollection?.sectionId || ''}`"
            embedded-hero
            :collection="currentStoryCollection"
            :load-birthday-sources="loadBirthdaySources" :idols="bootstrapIdolSwitcher"
            :idol-directory="archiveBootstrap.idols"
            @select-birthday="openProjectedCollection($event)"
            @open-producer-catalog="openProducerBirthdayCatalog"
            @open-communication="openStoryCommunication"
            :external-resources="EXTERNAL_STORY_RESOURCES_ENABLED ? currentStoryCollectionExternalResources : []"
            :initial-chapter-id="currentStoryCollectionChapter?.id || ''"
            :members="currentStoryCollectionMembers" :unit-code="currentStoryCollectionUnitCode" :identity="bootstrapIdolDictionary" :manifest="bootstrapMembership"
            @open-idol="openStoryIdol" @open-unit="openArchiveUnit"
            :idol-name="idolDisplayName"
            :reading-entries="readingCatalogEntries" :reader-source="currentArchiveRoute()" :load-reading-document="loadSynopsisReadingDocument"
            @read-episode="openCollectionReader"
            @play-chapter="playStoryCollectionChapter"
            @play-episode="playStoryCollectionEpisode"
            @select-chapter="selectStoryCollectionChapter"
            @open-gasha="openGasha"
            @open-song="openSong"
            @open-idol-story="openBirthdayIdolStory"
          />
        </Transition>
      </div>

      <ArchiveStoryCollection
        v-if="view === 'story_collection' && !sharedPersonStoryHero"
        :collection="currentStoryCollection"
        :load-birthday-sources="loadBirthdaySources" :idols="bootstrapIdolSwitcher"
        :idol-directory="archiveBootstrap.idols"
        @select-birthday="openProjectedCollection($event)"
        @open-producer-catalog="openProducerBirthdayCatalog"
        @open-communication="openStoryCommunication"
        :external-resources="EXTERNAL_STORY_RESOURCES_ENABLED ? currentStoryCollectionExternalResources : []"
        :initial-chapter-id="currentStoryCollectionChapter?.id || ''"
        :members="currentStoryCollectionMembers" :unit-code="currentStoryCollectionUnitCode" :identity="bootstrapIdolDictionary" :manifest="bootstrapMembership"
        @open-idol="openStoryIdol" @open-unit="openArchiveUnit"
        :idol-name="idolDisplayName"
        :reading-entries="readingCatalogEntries" :reader-source="currentArchiveRoute()" :load-reading-document="loadSynopsisReadingDocument"
        @read-episode="openCollectionReader"
        @play-chapter="playStoryCollectionChapter"
        @play-episode="playStoryCollectionEpisode"
        @select-chapter="selectStoryCollectionChapter"
        @open-gasha="openGasha"
        @open-song="openSong"
        @open-idol-story="openBirthdayIdolStory"
      />

      <ArchiveSeasonalCampaign
        v-if="view === 'seasonal_campaign' && currentSeasonalPage"
        :page="currentSeasonalPage"
        :focus-id="currentStorySection"
        :participant-code="currentCharacterId"
        :idols="archiveBootstrap.idols"
        :idol-name="idolDisplayName"
        @read="openSeasonalReader"
        @select="selectSeasonalCampaign"
        @select-participant="selectSeasonalParticipant"
        @play="playSeasonalCampaignStory"
        @play-participant="playSeasonalParticipant"
      />

      <ArchiveWorkStory
        v-if="view === 'work_archive'"
        :idol="currentWorkIdol" :load-reading-document="loadSynopsisReadingDocument"
        :idols="bootstrapIdolSwitcher"
        :idol-name="idolDisplayName"
        :reading-entries="readingCatalogEntries"
        :initial-file="currentStoryFile"
        :mode="currentWorkMode"
        @read="openWorkReader"
        @select-idol="selectWorkIdol"
        @update:mode="setWorkMode"
        @play="playWorkStory"
      />

      <ArchiveIdolStory
        v-if="view === 'idol_story_archive' && !sharedPersonStoryHero"
        :story="currentIdolStoryPage" :load-reading-document="loadSynopsisReadingDocument"
        :reading-entries="readingCatalogEntries"
        @read-episode="openIdolStoryReader"
        :idols="bootstrapIdolSwitcher"
        :idol-directory="archiveBootstrap.idols"
        :idol-name="idolDisplayName"
        :external-resources="EXTERNAL_STORY_RESOURCES_ENABLED ? currentIdolStoryExternalResources : []"
        :focused-section-id="currentStorySection"
        :focused-episode-id="currentEpisodeId"
        @select-idol="selectIdolStory"
        @play-section="playIdolStorySection"
        @play-episode="playIdolStoryEpisode"
        @open-communication="openStoryCommunication"
        @open-birthday="openIdolBirthdayArchive"
        @open-unit="openArchiveUnit"
        @open-idol="openStoryIdol"
      />

      <ArchiveMobileArchive
        v-if="view === 'mobile_archive'"
        :idol-data="mobileIdolReadModelDetail" :load-reading-document="loadSynopsisReadingDocument"
        :unit-data="mobileUnitReadModelDetail"
        :idols="mobileIdolOptions"
        :units="mobileUnitOptions"
        :selected-idol="currentCharacterId"
        :selected-unit="currentArchiveUnitCode"
        :mode="currentMobileMode"
        :focused-scenario-id="currentMobileScenarioId"
        :idol-name-from-source="idolDisplayNameFromSource"
        @select-idol="selectMobileIdol"
        @select-unit="selectMobileUnit"
        @update:mode="setMobileMode"
        @play="playMobileScenario"
        @play-random-topic="playRandomTalkTopic"
        @open-card="openMobileCard"
        @open-idol-story="openMobileIdolStory"
      />

      <ArchiveUnitCatalog
        v-if="view === 'unit_catalog'"
        :entries="unitCatalogEntries"
        @select="openArchiveUnit"
      />

      <ArchiveUnitDetail
        v-if="view === 'unit_detail'"
        :idol-name="idolDisplayName"
        :unit="currentArchiveUnit"
        :members="currentArchiveUnitMembers"
        :identity="bootstrapIdolDictionary"
        :manifest="bootstrapMembership"
        :stories="currentArchiveUnitStories"
        :songs="currentArchiveUnitSongs"
        :card-stats="currentArchiveUnitEntry?.cardStats"
        :event-relations="currentArchiveUnitEntry?.eventRelations"
        @open-idol="openUnitMember"
        @open-story="openUnitStory"
        @open-event="openUnitEvent"
        @open-cards="openUnitCards"
        @open-song="openSong"
      />
      <template #pending>
        <GsLoadingIndicator v-if="routePending" variant="inline" :message="routePendingMessage" />
        <GsLoadingIndicator v-else-if="loadNotice?.kind === 'loading'" variant="inline" :message="loadNotice.message" />
        <ArchiveLoadNotice v-else-if="loadNotice" :message="loadNotice.message" />
      </template>
    </ArchiveShell>
    <ArchiveOnboarding
      v-if="onboardingVisible"
      :idols="archivePickerIdols"
      :home-idol-ids="validArchiveHomeIdols"
      :idol-name="idolDisplayName"
      :idol-search="idolEntitySearchText"
      :initial-favorite="userPreferences.preferredIdol || ''"
      @finish="completeOnboarding"
    />

    <!-- ====== STORY PLAYER ====== -->
    <PlayerSessionShell v-if="playerSessionOpen">
    <section v-if="(playbackError || playbackReadiness?.status === 'blocked') && !loading" ref="playbackFailure" class="playback-failure" role="alert" tabindex="-1">
      <p v-if="playbackError">演出暂时无法载入，请重试或返回。</p>
      <p v-else-if="playbackReadiness.reason === 'step-runtime'">当前段落未能准备完成，请重试或返回。</p>
      <p v-else>当前段落的必要{{ playbackReadiness.reason === 'voice-renderable' ? '语音' : '画面' }}未能准备完成，请重试或返回。</p>
      <details v-if="MAINTAINER"><summary>加载详情</summary><p>{{ playbackError || playbackReadiness?.reason }}</p></details>
      <div class="playback-failure-actions">
        <button v-if="playbackController.canRetry.value" type="button" @click="playbackController.retry()">重试载入</button>
        <button v-else-if="playbackReadiness?.status === 'blocked'" type="button" @click="playbackController.retryCurrentStep()">重试当前段落</button>
        <button type="button" @click="playbackController.close()">返回</button>
      </div>
      <details v-if="MAINTAINER && preloadStatus?.failed"><summary>失败资源</summary>
        <ul><li v-for="task in preloadStatus.tasks.filter(task => task.state === 'failed')" :key="task.key">{{ task.id }}：{{ task.error }}</li></ul>
      </details>
    </section>
    <details v-if="MAINTAINER && view === 'player' && !loading && preloadStatus?.failed" class="preload-notice">
      <summary>预载诊断记录（{{ preloadStatus.failed }} 项）</summary>
      <p>以下是先前预载未成功的记录，不代表当前画面仍然缺失。当前段落状态以播放器提示为准。</p>
      <ul><li v-for="task in preloadStatus.tasks.filter(task => task.state === 'failed')" :key="task.key">{{ task.id }}：{{ task.error }}</li></ul>
    </details>
    <StoryViewer
      v-if="view === 'player' && currentScenario"
      :key="currentScenarioInstance"
      :scenario-json="currentScenario"
      :preview-only="Boolean(currentPreviewCue)"
      :playback-instance="currentScenarioInstance"
      @step-change="playbackController.stepChanged"
      @readiness-change="playbackController.readinessChanged"
      :start-step="currentScenarioStartStep"
      :end-step="currentScenarioEndStep"
      :initial-step="currentScenarioInitialStep"
      :intro-step="currentScenarioIntroStep"
      :handoff-pending="playbackController.inHandoff.value"
      :next-target="playerLabels.nextTarget"
      :position-label="playerLabels.position.badge"
      :menu-position-label="playerLabels.position.title"
      :return-label="({ reader: '返回阅读页', mobile_archive: '返回通信', idol_detail: '返回偶像资料', card_detail: '返回卡片', unused_archive: '返回其他语音' })[returnViewAfterPlayer] || '返回来源目录'"
      :transition-pending="loading && Boolean(playbackController.pendingEntry.value)"
      :recovery-open="Boolean(playbackError || playbackReadiness?.status === 'blocked') && !loading"
      :queue-status="playbackController.queueStatus.value"
      :queue-snapshot="playerLabels.snapshot" @select-episode="selectPlayerEpisode"
      :queue-error="playbackController.queueError.value"
      @retry-queue="playbackController.ensureQueue({ retry: true })"
      :continuous-playback="playbackController.continuationOverride.value ?? continuousPlayback"
      @back="closePlayer" @replay-preview="replayVoicePreview"
      @ready="onPlayerReady"
      @next-episode="playNextEpisode"
      @update:continuous-playback="updateContinuousPlayback($event)"
      :format-episode-label="playerEpisodeLabel"
      :live-link="storyLiveLink(currentScenario.scenario_id)"
      @open-song="openSongFromPlayer"
    >
      <template #language-switch><ArchiveLanguageSwitch /></template>
    </StoryViewer>

    <LoadingScreen :can-cancel="Boolean(playbackController.pendingEntry.value) || playbackBuffering" @cancel="playbackController.close()" :visible="!briefHandoff && !pickerPreparing && (hardLoading || playbackBuffering) && !(view === 'player' && !loading && playbackReadiness?.status === 'waiting' && playbackReadiness?.hasFrame)" :status="preloadStatus" :readiness="playbackReadiness" :message="loadingMessage" surface="player" />
    </PlayerSessionShell>

    <ArchiveExperimentFrame v-if="view === 'chart_lab'" title="谱面预览" :back-label="detailSourceRoute ? '返回来源页' : currentSongId ? '返回歌曲' : '返回 LIVE'" @back="closeFullScreenExperiment">
      <ArchiveChartLab v-if="!currentSongId || currentSongPresentation?.gameplay" :song="currentSongPresentation?.gameplay ? currentSongPresentation : null"
        :songs="chartSongs" :difficulty="chartDifficulty" :status="songReadModelStatus" @select-song="selectChartSong" />
      <p v-else role="status">{{ songReadModelStatus || '正在读取谱面资料…' }}</p>
    </ArchiveExperimentFrame>
    <PictureStudio v-if="view === 'picture_studio'" standalone :client="readModelClient" :bootstrap="archiveBootstrap" :photo-idol="currentPhotoIdol" :photo-idols="studioPhotoIdols" :photo-entity="currentPhotoEntity" :open-reference="studioOpenReference" :open-spot-id="studioOpenSpotId" :restore-on-open="studioRestorePending" :restore-source="studioRestoreSource" :open-materials="studioOpenMaterials" :preferred-idol="preferredArchiveIdol" :costume-images="homeCostumeImages" :idol-name="idolDisplayName" :idol-search="idolEntitySearchText" @back="closeFullScreenExperiment" />
    <!-- ====== SPINE LAB ====== -->
    <SpineViewer v-if="view === 'spine_lab'" :idols="archiveBootstrap.idols" :idol-name="idolDisplayName" :idol-search="idolEntitySearchText" :back-label="labBackLabel" @back="closeArchiveExperiment" @open-stage="openChibiStage" />
    <ChibiStageViewer
      v-if="view === 'chibi_stage'"
      :audio-experiments="stageAudioExperiments"
      :idol-directory="archiveBootstrap.idols"
      :idol-name="idolDisplayName"
      :idol-search="idolEntitySearchText"
      :original-performers="stageOriginalPerformers"
      :original-slot-ordered="stageOriginalSlotOrdered"
      :song-directory="stageSongDirectory"
      :stage-target-id="stageTargetId"
      :stage-song-code="currentSongId"
      :stage-handoff="stageHandoff"
      :back-label="stageBackLabel"
      @back="closeArchiveExperiment"
      @open-lab="openSpineLab"
      @target-change="updateStageTarget"
    />

    <details v-if="PLAYER_TRACE" class="player-trace-panel">
      <summary>播放诊断</summary>
      <button type="button" @click="copyPlayerDiagnostics">复制诊断 JSON</button>
      <pre v-if="diagnosticCopyText">{{ diagnosticCopyText }}</pre>
    </details>

    <!-- ====== PRELOADER LOADING SCREEN ====== -->
    <GsLoadingIndicator v-if="routePending && !archiveShellVisible" class="archive-route-pending-fallback"
      variant="inline" :message="routePendingMessage" />
    <LoadingScreen v-if="!playerSessionOpen" :can-cancel="Boolean(playbackController.pendingEntry.value) || playbackBuffering" @cancel="playbackController.close()" :visible="!pickerPreparing && (hardLoading || playbackBuffering) && view !== 'reader' && !(view === 'player' && !loading && playbackReadiness?.status === 'waiting' && playbackReadiness?.hasFrame)" :status="preloadStatus" :readiness="playbackReadiness" :message="loadingMessage"
      :surface="loadingPurpose === 'stage' ? 'stage' : (playbackBuffering || view === 'player' || loadingPurpose === 'story-playback' ? 'player' : 'archive')" />

  </div>
</template>

<script setup>
import { resolveHomeSelection } from './core/HomeSelection.js'
import ArchiveExperimentFrame from './components/archive/ArchiveExperimentFrame.vue'
import ArchivePageLoadError from './components/archive/ArchivePageLoadError.vue'
import ArchiveLoadNotice from './components/archive/ArchiveLoadNotice.vue'
import ArchiveLanguageSwitch from './components/archive/ArchiveLanguageSwitch.vue'
import { fetchSongTimelineManifest } from './utils/songPerformanceData.js'
import { warmScenarioEntry } from './data/prepareScenario.js'
import { isDirectScenarioEntry, playerReturnRoute, selectCollectionContinuation } from './core/PlayerEntryRequest.js'
import { withLoadDeadline } from './core/AsyncLoadBoundary.js'
import { useDeveloperMode } from './core/maintainerMode.js'
import { tracePlayer, playerTraceSnapshot } from './core/PlayerTrace.js'
import { EXTERNAL_STORY_RESOURCES_ENABLED } from '../shared/deploy/ExternalStoryResourcePolicy.js'
import { PRODUCER_NAME_SAMPLE } from './components/archive/producerNameSample.js'
import {loadArchiveNames,loadArchiveLines,archiveNamedText,archiveNamesSettled,archiveNamedSearchText,archiveNamedTranslation} from './components/archive/useArchiveNamedText.js'
import { eventText } from './components/archive/useArchiveEventText.js'
import { gashaText } from './components/archive/useArchiveGashaText.js'
import { useStoryPlaybackController } from './core/useStoryPlaybackController.js'
import { useEpisodeQueue } from './core/useEpisodeQueue.js'
import { buildCardVoicePreviewScenario, findCardVoiceCue } from './data/cardVoicePreview.js'
import { buildIdolIntroPreviewScenario } from './data/idolIntroPreview.js'
import { HOME_VOICE_KEYS } from './localization/story/HomeVoiceTranslations.js'
import { warmLipCurves } from './core/VoiceLipStore.js'
import { storyLiveLink } from './data/storyLiveLinks.js'
import { createArchiveNavigationCoordinator } from './core/ArchiveNavigationCoordinator.js'
import { useArchiveNavigationState } from './core/useArchiveNavigationState.js'
import { ref, shallowRef, computed, defineAsyncComponent, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import { IDOL_ID_TO_NAME } from './utils/IdolNameMap.js'
const preloadScenario = async (...args) => (await import('./utils/Preloader.js')).Preloader.preloadScenario(...args)
import { prepareArchiveRoute } from './core/prepareArchiveRoute.js'
import PlayerSessionShell from './components/player/PlayerSessionShell.vue'
import LoadingScreen from './components/LoadingScreen.vue'
import GsLoadingIndicator from './components/GsLoadingIndicator.vue'
import ArchiveShell from './components/archive/ArchiveShell.vue'
import ArchiveCollectionTabs from './components/archive/ArchiveCollectionTabs.vue'
import ArchiveStageIdolSwitch from './components/archive/ArchiveStageIdolSwitch.vue'
import { useArchivePortalData } from './components/archive/useArchivePortalData.js'
import { buildIdolReference } from './presentation/IdolReferencePresentation.js'
import { IDOL_THEME_TOKENS, STAGE_LIGHT_TOKENS, idolStageLightProperties, idolThemeProperties } from './presentation/idolStageLight.js'
import { playerHeadings } from './presentation/PlayerHeadings.js'
import { useReaderTitles } from './components/archive/useReaderTitles.js'
import { queueEpisodeLabel, playerEpisodeLabel } from './presentation/idolEpisodeLabel.js'
import { resolveMobileArchiveUnit } from './core/mobileArchiveIdentity.js'
import {
  loadArchiveUserPreferences,
  saveArchiveUserPreferences,
} from './data/archiveUserPreferences.js'
import { resolveArchiveHomeAction, resolveArchiveStartup } from './core/archiveStartup.js'
import { createArchiveNotFoundState } from './core/archiveNotFound.js'
import { archiveCardName, archiveSongChartName, archiveSongStageName, archiveDocumentTitle, archiveIdolPlaceName, archiveSectionTitle, archiveTabSectionTitle } from './presentation/ArchiveDocumentTitle.js'
import { ARCHIVE_BRAND, STORY_KINDS, sectionLabel, ARCHIVE_SECTION_GROUPS } from './core/archiveSections.js'
import { readBootstrap } from '../readmodels/runtime/readBootstrap.mjs'
import { DomainRepository } from '../readmodels/runtime/DomainRepository.mjs'
import { ReadModelClient } from '../readmodels/runtime/ReadModelClient.mjs'
import {
  archiveSectionForRoute,
  buildArchiveBreadcrumbs,
  buildArchiveSourceQuery,
  ownsArchiveSource,
  readArchiveSourceRoute,
  buildArchiveUrl,
  normalizeArchiveRoute,
  onArchivePopState,
  readArchiveRoute,
  writeArchiveRoute,
  OFFICE_VOICE_CUE,
  IDOL_INTRO_CUE,
} from './core/archiveRoute.js'
import { COLLECTION_KINDS, collectionKindForEntity } from './core/CollectionRouteState.js'
import { normalizeEventBrowseState } from './core/EventCatalogRouteState.js'
import {
  buildArchiveViewContext,
  captureArchiveViewState,
  readArchiveViewRestoration,
  restoreArchiveViewState,
} from './core/archiveViewRestoration.js'
import { installSpineAnimationDebug } from './debug/installSpineAnimationDebug.js'
import { useStageSongProjection } from './composables/useStageSongProjection.js'
import { useStageNavigation } from './composables/useStageNavigation.js'
import { useSongNavigation } from './composables/useSongNavigation.js'
import { usePhotoCatalogNavigation } from './composables/usePhotoCatalogNavigation.js'
import { useStoryCatalogProjection } from './composables/useStoryCatalogProjection.js'
import { useStoryNavigation } from './composables/useStoryNavigation.js'
import { useStoryArchiveNavigation } from './composables/useStoryArchiveNavigation.js'
import { SEASONAL_SEASON_LABEL } from '../shared/reading/ReadingCatalog.js'
import { useResourceNavigation } from './composables/useResourceNavigation.js'
import { useGashaNavigation } from './composables/useGashaNavigation.js'
import { useCardNavigation } from './composables/useCardNavigation.js'
import { useUnitNavigation } from './composables/useUnitNavigation.js'
import { useIdolNavigation } from './composables/useIdolNavigation.js'
import { useHomeNavigation } from './composables/useHomeNavigation.js'
import { useEventNavigation } from './composables/useEventNavigation.js'
import { useMobileNavigation } from './composables/useMobileNavigation.js'
import { useReaderNavigation } from './composables/useReaderNavigation.js'
import { usePortalNavigation } from './composables/usePortalNavigation.js'
import { EntityTranslationRepository } from './localization/story/EntityTranslationRepository.js'
import { storyCollectionTitle, seasonalCampaignTitle } from './presentation/StoryPageTitle.js'
import { PlayerPreferencesRepository } from './core/story-runtime/PlayerPreferencesRepository.js'
import { storyOwner } from './core/StoryOwner.js'
import {
  setStoryLanguagePreferences,
  storyTranslationLocale,
  uiLocale,
} from './utils/LanguageStore.js'
import {
  externalResourcesForCollection,
  externalResourcesForIdolStory,
} from './data/externalStoryResources.js'

setStoryLanguagePreferences(new PlayerPreferencesRepository().load())
const entityTranslationRepository = new EntityTranslationRepository()
const URL_FLAGS = new URLSearchParams(window.location.search)
const NO_AUDIO = URL_FLAGS.get('noAudio') === '1'
const MAINTAINER = useDeveloperMode()

function localStorageValue(key) {
  try { return window.localStorage.getItem(key) } catch { return null }
}

function setLocalStorageValue(key, value) {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

const storyViewerLoader = () => import('./core/StoryViewer.vue')
const immersiveHomeLoader = () => import('./components/archive/ArchiveImmersiveHome.vue')
const spineViewerLoader = () => import('./components/SpineViewer.vue')
const chibiStageViewerLoader = () => import('./components/ChibiStageViewer.vue')
// A tab left open across a deploy asks for chunk hashes that no longer exist; the error component lets the viewer reload
// instead of showing nothing (the page-level components below do the same).
const defineArchivePage = loader => defineAsyncComponent({ loader, errorComponent: ArchivePageLoadError })
const ArchivePortalLauncher = defineArchivePage(() => import('./components/archive/ArchivePortalLauncher.vue'))
const StoryViewer = defineArchivePage(storyViewerLoader)
// Only a first visit or explicit picker/settings open needs it.
const ArchiveOnboarding = defineArchivePage(() => import('./components/archive/ArchiveOnboarding.vue'))
const ArchiveWelcome = defineArchivePage(() => import('./components/archive/ArchiveWelcome.vue'))
const ArchiveImmersiveHome = defineArchivePage(immersiveHomeLoader)
const SpineViewer = defineArchivePage(spineViewerLoader)
const ChibiStageViewer = defineArchivePage(chibiStageViewerLoader)
const archiveRouteLoaders = {
  event_catalog: () => import('./components/archive/ArchiveEventCatalog.vue'),
  collection_catalog: () => import('./components/archive/ArchiveCollectionCatalog.vue'),
  photo_catalog: () => import('./components/archive/ArchivePhotoCatalog.vue'),
  live: () => import('./components/archive/ArchiveToolLanding.vue'),
  studio: () => import('./components/archive/ArchiveToolLanding.vue'),
  about: () => import('./components/archive/ArchiveAbout.vue'),
  search: () => import('./components/archive/ArchiveSearchPage.vue'),
  unused_archive: () => import('./components/archive/ArchiveUnusedVoices.vue'),
  score_archive: () => import('./components/archive/ArchiveScoreArchive.vue'),
  chart_lab: () => import('./components/archive/ArchiveChartLab.vue'),
  picture_studio: () => import('./components/archive/PictureStudio.vue'),
  reader: () => import('./components/archive/ArchiveStoryReader.vue'),
  event_detail: () => import('./components/archive/ArchiveEventDetail.vue'),
  story_catalog: () => import('./components/archive/ArchiveStoryCatalog.vue'),
  story_collection: () => import('./components/archive/ArchiveStoryCollection.vue'),
  seasonal_campaign: () => import('./components/archive/ArchiveSeasonalCampaign.vue'),
  work_archive: () => import('./components/archive/ArchiveWorkStory.vue'),
  idol_story_archive: () => import('./components/archive/ArchiveIdolStory.vue'),
  cards: () => import('./components/archive/ArchiveCardList.vue'),
  card_detail: () => import('./components/archive/ArchiveCardDetail.vue'),
  gashas: () => import('./components/archive/ArchiveGashaCatalog.vue'),
  gasha_detail: () => import('./components/archive/ArchiveGashaDetail.vue'),
  song_catalog: () => import('./components/archive/ArchiveSongCatalog.vue'),
  song_detail: () => import('./components/archive/ArchiveSongDetail.vue'),
  mobile_archive: () => import('./components/archive/ArchiveMobileArchive.vue'),
  unit_catalog: () => import('./components/archive/ArchiveUnitCatalog.vue'),
  unit_detail: () => import('./components/archive/ArchiveUnitDetail.vue'),
  idols: () => import('./components/archive/ArchiveIdolGrid.vue'),
  idol_detail: () => import('./components/archive/ArchiveIdolDetail.vue'),
  archive_status: () => import('./components/archive/ArchiveStatus.vue'),
  external_story_resources: () => import('./components/archive/ArchiveExternalStoryResources.vue'),
}
const ArchiveStoryReader = defineArchivePage(archiveRouteLoaders.reader)
const ArchiveEventDetail = defineArchivePage(archiveRouteLoaders.event_detail)
const ArchiveEventCatalog = defineArchivePage(archiveRouteLoaders.event_catalog)
const ArchiveCollectionCatalog = defineArchivePage(archiveRouteLoaders.collection_catalog)
const ArchivePhotoCatalog = defineArchivePage(archiveRouteLoaders.photo_catalog)
const ArchiveToolLanding = defineArchivePage(archiveRouteLoaders.live)
const ArchiveAbout = defineArchivePage(archiveRouteLoaders.about)
const ArchiveSearchPage = defineArchivePage(archiveRouteLoaders.search)
const ArchiveUnusedVoices = defineArchivePage(archiveRouteLoaders.unused_archive)
const ArchiveScoreArchive = defineArchivePage(archiveRouteLoaders.score_archive)
const ArchiveChartLab = defineArchivePage(archiveRouteLoaders.chart_lab)
const PictureStudio = defineArchivePage(archiveRouteLoaders.picture_studio)
const ArchiveStoryCatalog = defineArchivePage(archiveRouteLoaders.story_catalog)
const ArchiveStoryCollection = defineArchivePage(archiveRouteLoaders.story_collection)
const ArchiveSeasonalCampaign = defineArchivePage(archiveRouteLoaders.seasonal_campaign)
const ArchiveWorkStory = defineArchivePage(archiveRouteLoaders.work_archive)
const ArchiveIdolStory = defineArchivePage(archiveRouteLoaders.idol_story_archive)
const ArchiveBirthdayHero = defineArchivePage(() => import('./components/archive/ArchiveBirthdayHero.vue'))
const ArchiveCardList = defineArchivePage(archiveRouteLoaders.cards)
const ArchiveCardDetail = defineArchivePage(archiveRouteLoaders.card_detail)
const ArchiveGashaCatalog = defineArchivePage(archiveRouteLoaders.gashas)
const ArchiveGashaDetail = defineArchivePage(archiveRouteLoaders.gasha_detail)
const ArchiveSongCatalog = defineArchivePage(archiveRouteLoaders.song_catalog)
const ArchiveSongDetail = defineArchivePage(archiveRouteLoaders.song_detail)
const ArchiveMobileArchive = defineArchivePage(archiveRouteLoaders.mobile_archive)
const ArchiveUnitCatalog = defineArchivePage(archiveRouteLoaders.unit_catalog)
const ArchiveUnitDetail = defineArchivePage(archiveRouteLoaders.unit_detail)
const ArchiveIdolGrid = defineArchivePage(archiveRouteLoaders.idols)
const ArchiveIdolDetail = defineArchivePage(archiveRouteLoaders.idol_detail)
const ArchiveStatus = defineArchivePage(archiveRouteLoaders.archive_status)
const ArchiveExternalStoryResources = defineArchivePage(archiveRouteLoaders.external_story_resources)
const ROUTE_PENDING_LABELS = Object.freeze({
  portal: sectionLabel('portal'),
  home: sectionLabel('home'),
  welcome: '欢迎设置',
  idol_picker: '偶像选择',
  idols: sectionLabel('idols'),
  idol_detail: '偶像详情',
  unit_catalog: sectionLabel('units'),
  unit_detail: '组合详情',
  cards: sectionLabel('cards'),
  card_detail: '卡片详情',
  gashas: sectionLabel('gashas'),
  gasha_detail: '卡池详情',
  song_catalog: sectionLabel('songs'),
  song_detail: '歌曲详情',
  score_archive: sectionLabel('scores'),
  event_catalog: sectionLabel('events'),
  event_detail: '活动详情',
  collection_catalog: '图鉴',
  photo_catalog: sectionLabel('photos'),
  unused_archive: sectionLabel('unused'),
  story_catalog: sectionLabel('stories'),
  story_collection: '故事章节',
  story_detail: '故事',
  seasonal_campaign: '季节企划',
  work_archive: '工作剧情',
  idol_story_archive: '个人剧情',
  mobile_archive: sectionLabel('interactions'),
  external_story_resources: '外部剧情资源',
  reader: '阅读器',
  player: '演出播放器',
  live: sectionLabel('live'),
  studio: sectionLabel('studio'),
  picture_studio: sectionLabel('studio'),
  chart_lab: '谱面预览',
  spine_lab: 'Spine 实验室',
  chibi_stage: '2D 舞台',
  search: '全站搜索',
  about: sectionLabel('about'),
  archive_status: sectionLabel('resources'),
})
function prepareArchivePage(routeView, data) {
  if (typeof routePendingMessage !== 'undefined') {
    routePendingMessage.value = `正在打开${ROUTE_PENDING_LABELS[routeView] || '下一页'}…`
  }
  // The shared pending notice owns progress; discard notices from superseded routes.
  for (const status of [mobileReadModelStatus, songReadModelStatus, idolReadModelStatus,
    unitReadModelStatus, gashaReadModelStatus, cardReadModelStatus, eventReadModelStatus,
    seasonalReadModelStatus, workReadModelStatus, idolStoryReadModelStatus,
    collectionReadModelStatus, storyReadModelStatus, resourceReadModelStatus]) status.value = ''
  return prepareArchiveRoute(archiveRouteLoaders, routeView, data)
}

function beginPendingRoute(routeView, message = '') {
  routePendingMessage.value = message || `正在打开${ROUTE_PENDING_LABELS[routeView] || '下一页'}…`
  loading.value = true
}

const archiveComponentPending = ref(false)
const routePendingMessage = ref('正在准备下一页…')
let componentLoadRevision = 0
function primeArchiveRouteComponent(routeView) {
  const revision = ++componentLoadRevision
  routePendingMessage.value = `正在打开${ROUTE_PENDING_LABELS[routeView] || '下一页'}…`
  const load = archiveRouteLoaders[routeView]
  archiveComponentPending.value = Boolean(load)
  if (load) load().catch(error => console.error(`[ArchiveRoute] Could not load ${routeView}:`, error))
    .finally(async () => {
      await nextTick()
      if (revision === componentLoadRevision) archiveComponentPending.value = false
    })
}

const {
  view,
  playerEntryRoute,
  currentPickTarget,
  portalFrom,
  portalScope, portalQuery, homeFrom,
  detailSourceRoute,
  readingDocumentId,
  readingRowId,
  readingMode,
  readingRevision, readingRevisionPinned, readingScope, playMode,
  currentScenarioInitialStep,
  returnViewAfterPlayer,
  storyCollectionParentView,
  songParentView,
  eventParentView,
  gashaParentView,
  homeSelectedId,
  homeSelectedCue,
  homeSelectedCostume,
  currentCategoryId,
  currentCharacterId,
  currentArchiveUnitCode,
  currentIdolUnitFilter,
  currentStoryDomain,
  currentStoryMode,
  currentStorySection,
  currentStoryFile,
  currentWorkMode,
  currentMobileMode,
  currentMobileScenarioId,
  currentEventScope,
  currentStoryAvailability,
  currentStorySort,
  currentEpisodeId,
  currentCardId,
  currentSongId,
  stageTargetId,
  currentSongScope,
  currentEventId,
  currentEventBrowseState,
  currentEntityKey,
  currentCollectionState,
  currentPhotoIdol,
  currentPhotoEntity,
  currentVoiceShelf,
  currentSoundShelf,
  currentGashaId,
  currentGashaCategory,
  currentCardRarity,
  currentCardAttribute,
  currentCardAssetState,
  currentCardRelationState,
  currentSearchDomain,
  filterQuery,
  currentScenarioFile,
  currentScenarioStartStep,
  currentScenarioEndStep,
  currentPreviewCue,
  currentArchiveRoute,
} = useArchiveNavigationState({ portalScopeShown: () => preferredArchiveIdol.value?.id || 'all' })
const currentScenarioIntroStep = ref(null)
const stageHandoff = ref(null)

const PLAYER_TRACE = new URLSearchParams(window.location.search).get('playerTrace') === '1'
const diagnosticCopyText = ref('')
async function copyPlayerDiagnostics() {
  const report = playerTraceSnapshot({ entry: playbackController.inspect(),
    runtime: window.__GS_PLAYER_DIAGNOSTICS__?.() || null })
  const text = JSON.stringify(report, null, 2)
  // Keep an inspectable export even when an embedded browser's clipboard is
  // isolated from the host clipboard or silently unavailable to the recipient.
  diagnosticCopyText.value = text
  try { await navigator.clipboard.writeText(text) }
  catch { /* The visible JSON remains available for manual copying. */ }
}
const externalStoryResourcesData = ref(null)
const idolEntityTranslationRevision = ref(0)
// The first idol name overlay has loaded or failed; tab titles wait for it (see archiveTabEntityName).
const idolNamesSettled = ref(false)
const initialUserPreferences = loadArchiveUserPreferences()
const archiveBootstrap = readBootstrap()
const readModelClient = new ReadModelClient({ release: archiveBootstrap.release, observe: event => tracePlayer('read-model', event) })
const initialArchiveStartup = resolveArchiveStartup(window.location.href, initialUserPreferences.preferences,
  archiveBootstrap.idols.filter(idol => idol.home_available).map(idol => idol.id), { history: true })
const bootstrapIdolDictionary = { by_idol_code: Object.fromEntries(archiveBootstrap.idols.map(idol => [idol.id, {
  display_name: idol.name, unit_name: idol.unitName, color: idol.color,
}])) }
const bootstrapMembership = { unit_membership_by_idol: Object.fromEntries(archiveBootstrap.idols.map(idol => [idol.id, {
  unit_name: idol.unitName,
  unit_code: idol.unitCode,
}])) }
const bootstrapIdolSwitcher = computed(() => archiveBootstrap.idols.map(idol => ({
  idol_code: idol.id, display_name: idolDisplayName(idol.id), unit_name: idol.unitName, color: idol.color || '',
})))
const mobileIdolReadModelCatalog = shallowRef(null)
const mobileUnitReadModelCatalog = shallowRef(null)
const mobileIdolReadModelDetail = shallowRef(null)
const mobileUnitReadModelDetail = shallowRef(null)
const mobileReadModelStatus = ref('')
const homeFocus = ref(false)
const userPreferences = ref(initialUserPreferences.preferences)
const userPreferenceNotice = ref(initialUserPreferences.issue)
const legacyEntryStatus = ref('')
const songReadModelCatalog = shallowRef(null)
const songReadModelDetail = shallowRef(null)
const songReadModelStatus = ref('')
const idolReadModelCatalog = shallowRef(null)
const idolReadModelDetail = shallowRef(null)
const idolReadModelStatus = ref('')
const unitReadModelCatalog = shallowRef(null)
const unitReadModelDetail = shallowRef(null)
const unitReadModelStatus = ref('')
const gashaReadModelCatalog = shallowRef(null)
const gashaCatalogFunctions = shallowRef(null)
const gashaReadModelDetail = shallowRef(null)
const gashaReadModelStatus = ref('')
const cardReadModelCatalog = shallowRef(null)
const cardReadModelDetail = shallowRef(null)
const cardReadModelStatus = ref('')
const eventReadModelCatalog = shallowRef(null)
const eventReadModelDetail = shallowRef(null)
const eventReadModelStatus = ref('')
const seasonalReadModelCatalog = shallowRef(null)
const seasonalReadModelDetail = shallowRef(null)
const seasonalReadModelStatus = ref('')
const workReadModelCatalog = shallowRef(null)
const workReadModelDetail = shallowRef(null)
const workReadModelStatus = ref('')
const idolStoryReadModelCatalog = shallowRef(null)
const idolStoryReadModelDetail = shallowRef(null)
const idolStoryReadModelStatus = ref('')
const collectionReadModelCatalog = shallowRef(null)
const collectionReadModelDetail = shallowRef(null)
const collectionReadModelStatus = ref('')
const storyReadModelCatalog = shallowRef(null)
const storyReadModelStatus = ref('')
const storyCatalogIndex = shallowRef(null)
const storyCatalogLanding = shallowRef(null)
const resourceReadModelDetail = shallowRef(null)
const resourceReadModelStatus = ref('')
const homeReadModelIndex = shallowRef(null)
const homeReadModelProfiles = shallowRef({})
const homeEntryStatus = ref('')
// One reader-facing message for whatever archive page is being read. Producers keep
// their own status refs (each navigation function is tested against them); this is
// the single place that decides which one is shown and how.
const loadNotice = computed(() => {
  const current = view.value
  const scoped = [
    [current === 'home', homeEntryStatus.value],
    [['idols', 'idol_detail'].includes(current), idolReadModelStatus.value],
    [current === 'song_detail', songReadModelStatus.value || legacyEntryStatus.value],
    [current === 'mobile_archive', mobileReadModelStatus.value],
    [['unit_catalog', 'unit_detail'].includes(current), unitReadModelStatus.value],
  ].filter(([applies]) => applies).map(([, message]) => message)
  const ambient = loading.value ? [] : [
    cardReadModelStatus.value,
    current === 'song_catalog' || songReadModelStatus.value.startsWith('正在') ? '' : songReadModelStatus.value,
    ['portal', 'gashas'].includes(current) ? '' : gashaReadModelStatus.value,
    eventReadModelStatus.value, seasonalReadModelStatus.value, workReadModelStatus.value,
    idolStoryReadModelStatus.value, collectionReadModelStatus.value, storyReadModelStatus.value,
    resourceReadModelStatus.value,
  ]
  const message = [...scoped, ...ambient].find(Boolean)
  if (!message) return null
  const inProgress = message.startsWith('正在')
  // A full-page loading screen already covers in-progress reads; only failures stay visible.
  return inProgress && loading.value ? null : { message, kind: inProgress ? 'loading' : 'error' }
})
const continuousPlayback = ref(localStorageValue('sidem:continuous-playback') !== '0')
const loading = ref(initialArchiveStartup.route.view === 'player' || !isBootstrapRoute(initialArchiveStartup.route) || ['song_catalog', 'song_detail', 'idol_detail', 'unit_catalog', 'unit_detail', 'seasonal_campaign', 'work_archive', 'idol_story_archive', 'mobile_archive', 'story_collection', 'story_detail', 'story_catalog', 'archive_status'].includes(initialArchiveStartup.route.view) || initialArchiveStartup.route.view === 'home' && Boolean(initialArchiveStartup.route.homeIdol))
const loadingPurpose = ref('archive-data')
const hardLoading = computed(() => loading.value && (view.value === '__boot__'
  || loadingPurpose.value !== 'archive-data' || Boolean(playbackController.pendingEntry.value)))
const routePending = computed(() => archiveComponentPending.value || (loading.value && !hardLoading.value))
const preloadProgress = ref(0)

// View preferences and history lifecycle (navigation refs are owned above).
const cardLayout = ref('compact')
const cardArtMode = ref('clean')
const storyVisibleLimit = ref(80)
let archiveRouteReady = false
let pendingPreReadyRoute = null
let activeArchiveViewContext = null
let archiveViewRestoreRevision = 0
let adoptedArchiveView = ''
let pendingEventCatalogRestore = null
let pendingPhotoCatalogRestore = null
const songDetailView = ref(null)
let pendingSongDetailRestore = null
let pendingPortalRestore = null
const navigation = createArchiveNavigationCoordinator({ onFinish: () => { loading.value = false; loadingPurpose.value = 'archive-data' } })
const playbackController = useStoryPlaybackController({
  state: { view, playMode, playerEntryRoute, currentArchiveRoute, loading, preloadProgress, currentScenarioFile, currentScenarioStartStep, currentScenarioEndStep, currentScenarioInitialStep, currentScenarioIntroStep, currentPreviewCue, returnViewAfterPlayer },
  navigation, loadPlayer: storyViewerLoader,
  preloadAssets: (plan, progress, options) => preloadScenario(plan, progress, options),
  warmEntry: warmScenarioEntry, continuousDefault: () => continuousPlayback.value,
  syncRoute: () => syncArchiveRoute(), returnTo: restorePlaybackDestination, resolveQueue: loadPlayerQueue,
  resolveReaderSource: (...args) => resolveReaderContinuationSource(...args),
  queue: useEpisodeQueue({ formatLabel: queueEpisodeLabel }),
})
const { currentScenario, currentScenarioInstance, error: playbackError,
  preloadStatus, playbackBuffering, playbackReadiness } = playbackController
const translatePlayerTitle = useReaderTitles()
const playerLabels = computed(() => playerHeadings(playbackController.queue.snapshot.value,
  playbackController.continuation.value, playbackController.nextTarget.value, uiLocale.value, translatePlayerTitle))
// Keep a quick automatic cut black. A slow one still offers cancel and progress.
const briefHandoff = ref(false)
watch(playbackController.inHandoff, (pending, _, onCleanup) => {
  briefHandoff.value = pending
  if (!pending) return
  const timer = setTimeout(() => { briefHandoff.value = false }, 800)
  onCleanup(() => clearTimeout(timer))
})
const playerSessionOpen = computed(() => view.value === 'player' || Boolean(playbackController.pendingEntry.value))
const loadingMessage = computed(() => playbackBuffering.value || view.value === 'player' || loadingPurpose.value === 'story-playback'
  ? '正在准备演出…'
  : loadingPurpose.value === 'stage' ? '正在准备舞台…' : '正在读取资料馆数据…')
let removeArchivePopState = null
let removeSpineAnimationDebug = null

const {
  openMobileArchive, openStoryCommunication, selectMobileIdol, selectMobileUnit,
  setMobileMode, playMobileScenario, playRandomTalkTopic, openMobileCard,
  openStoryPhone, loadMobileCatalog, loadMobileDetail, loadMobileRoute,
  mobileIdolOptions, mobileUnitOptions, goBackFromMobileArchive, invalidateMobileNavigation,
  prepareMobileRoute,
} = useMobileNavigation({
  mobileIdolReadModelCatalog, mobileUnitReadModelCatalog, mobileIdolReadModelDetail, mobileUnitReadModelDetail,
  mobileReadModelStatus, legacyEntryStatus, currentCharacterId, currentMobileMode,
  currentArchiveUnitCode, currentMobileScenarioId, currentStoryDomain, currentStoryMode,
  currentCategoryId, currentCardId, cardReadModelDetail, archiveBootstrap,
  bootstrapMembership, navigation, readModelClient, idolDisplayName,
  openIdolPicker, captureDetailSource, commitView, commitArchiveSelection,
  goHome, loadScenario, loadCardDetail: (...args) => loadCardDetail(...args),
  loading, prepareArchivePage,
})

// Story costume labels merge into Home profiles. They load beside the Home index instead of in the startup chunk.
const storyCostumeMerge = shallowRef(null)
let storyCostumeLoad = null
function loadStoryCostumes() {
  storyCostumeLoad ||= Promise.all([import('./data/archiveHomeState.js'), import('./data/storyCostumes.json')])
    .then(([module, data]) => { storyCostumeMerge.value = { merge: module.withStoryCostumes, costumes: data.default.costumes } })
    .catch(error => { storyCostumeLoad = null; throw error })
  return storyCostumeLoad
}
const archiveStats = computed(() => homeReadModelIndex.value?.stats || [])
const archiveHomeIdols = computed(() => homeReadModelIndex.value
  ? homeReadModelIndex.value.idols.map(idol => {
    const profile = homeReadModelProfiles.value[idol.id] || idol
    return storyCostumeMerge.value ? storyCostumeMerge.value.merge(profile, storyCostumeMerge.value.costumes) : profile
  })
  : archiveBootstrap.idols.filter(idol => idol.home_available))
const archivePickerIdols = computed(() => archiveBootstrap.idols)
const validArchiveHomeIdols = computed(() => archiveHomeIdols.value.map(idol => idol.id))
const preferredArchiveIdol = computed(() =>
  archivePickerIdols.value.find(idol => idol.id === userPreferences.value.preferredIdol) || null)
const preferredArchiveIdolReference = computed(() => preferredArchiveIdol.value
  ? buildIdolReference(preferredArchiveIdol.value.id, bootstrapIdolDictionary,
    bootstrapMembership, 'portal:preferred')
  : null)
const idolPickerLabel = computed(() => ({
  home: sectionLabel('home'),
  profile: '偶像资料',
  work: STORY_KINDS.work.label,
  story: STORY_KINDS.idol_story.label,
  mobile: sectionLabel('interactions'),
})[currentPickTarget.value] || sectionLabel('home'))
const {
  loadHomeIndex, loadHomeIdol, openGameHome, closeHomeVisit,
  homeVisits, handleHomeIdolChange, prepareHomeRoute, invalidateHomeNavigation,
} = useHomeNavigation({
  homeReadModelIndex, homeReadModelProfiles, homeEntryStatus, view,
  loading, userPreferenceNotice, userPreferences, validArchiveHomeIdols,
  homeSelectedId, homeSelectedCue, homeSelectedCostume, homeFrom,
  portalFrom, detailSourceRoute, navigation, archiveBootstrap,
  readModelClient, currentArchiveRoute, openIdolPicker, commitView,
  captureActiveArchiveView, restoreRoute, syncArchiveRoute, window,
  loadHomeSupplements: loadStoryCostumes, prepareArchivePage,
})
const onboardingVisible = computed(() => view.value === 'portal' && !userPreferences.value.onboardingComplete && archivePickerIdols.value.length > 0)
// The sheet's main line (producerNameSample.js) is requested with the decision to show the sheet.
watch(onboardingVisible, visible => { if (visible) loadArchiveLines([PRODUCER_NAME_SAMPLE]).catch(() => {}) }, { immediate: true })

const {
  openPrimaryIdol, openIdolReadModel, openIdolDirectory, selectPrimaryIdol,
  loadIdolCatalog, loadIdolDetail, currentIdolDetail, currentIdolProfile,
  currentIdolDisplayName, currentIdolStats, currentIdolEvents, currentIdolSongs,
  handleIdolDetailChange, prepareIdolRoute, invalidateIdolNavigation,
} = useIdolNavigation({
  idolReadModelCatalog, idolReadModelDetail, idolReadModelStatus, currentCharacterId,
  currentEventId, eventParentView, currentCategoryId,
  currentArchiveUnitCode, currentCardId, filterQuery, view,
  loading, currentIdolUnitFilter, navigation, archiveBootstrap,
  readModelClient, openIdolPicker, captureDetailSource, commitArchiveSelection,
  commitView, idolDisplayName,
})

// The 担当 colour takes over the stage light when the producer opts in. The role tokens
// resolve on :root, so the override must sit on the root element itself.
const stageLightIdol = computed(() => userPreferences.value.stageLight === 'idol' ? preferredArchiveIdol.value : null)
watch(() => stageLightIdol.value?.color || '', color => {
  const root = document.documentElement
  const properties = idolStageLightProperties(color)
  for (const token of STAGE_LIGHT_TOKENS) {
    if (properties[token]) root.style.setProperty(token, properties[token])
    else root.style.removeProperty(token)
  }
}, { immediate: true })
// Layer 2: the 担当 theme (identity colour, ink, wash) follows the 担当 itself, not the stage-light switch.
watch(() => preferredArchiveIdol.value?.color || '', color => {
  const root = document.documentElement
  const properties = idolThemeProperties(color)
  for (const token of IDOL_THEME_TOKENS) {
    if (properties[token]) root.style.setProperty(token, properties[token])
    else root.style.removeProperty(token)
  }
}, { immediate: true })
const portalData = useArchivePortalData({ view, bootstrap: archiveBootstrap, client: readModelClient,
  scope: portalScope, searchQuery: portalQuery,
  preferredIdol: preferredArchiveIdol,
  loadCards: options => loadCardCatalog(options),
  idolName: idolDisplayName, idolSearch: idolEntitySearchText,
  cardTitle: source => archiveNamedText('card', source, 'title'),
  cardSearch: source => archiveNamedSearchText('card', source, 'title'),
  songTitle: source => source || '',
})
const portalViewReference = computed(() => portalData.scopeIdol.value
  ? buildIdolReference(portalData.scopeIdol.value.id, bootstrapIdolDictionary, bootstrapMembership, 'portal:view') : null)
const stageBackLabel = computed(() => (
  (detailSourceRoute.value && readArchiveSourceRoute(detailSourceRoute.value).view === 'song_detail') ||
  (!detailSourceRoute.value && stageTargetId.value && currentSongId.value)
    ? '返回歌曲'
    : '返回资料馆'
))
// Lab exits the experiment to its archive source; it does not push Stage into the generic source stack.
const labBackLabel = computed(() => (
  detailSourceRoute.value && readArchiveSourceRoute(detailSourceRoute.value).view === 'song_detail'
    ? '返回歌曲详情'
    : detailSourceRoute.value ? '返回来源页' : '返回资料馆'
))

// Public idol and card member grids use the inline bootstrap and card directory.
const idolList = computed(() => {
  if (currentCategoryId.value !== 'cards') {
    return archiveBootstrap.idols.map(idol => ({
      id: idol.id, name: idol.name, color: idol.color, unitId: idol.unitId,
      unitCode: idol.unitCode, unitName: idol.unitName, _isGroup: false,
    }))
  }
  const counts = new Map()
  for (const card of cardReadModelCatalog.value || []) counts.set(card.character_id, (counts.get(card.character_id) || 0) + 1)
  return archiveBootstrap.idols.filter(idol => counts.has(idol.id)).map(idol => ({
    ...idol, cardCount: counts.get(idol.id), _isGroup: false,
  }))
})

const searchMatchedIdols = computed(() => {
  const q = filterQuery.value.toLowerCase()
  if (!q) return idolList.value
  return idolList.value.filter(ch =>
    idolEntitySearchText(ch.id, ch.name).includes(q) ||
    String(ch.unitName || '').toLowerCase().includes(q),
  )
})

const filteredIdols = computed(() => {
  if (!currentIdolUnitFilter.value) return searchMatchedIdols.value
  return searchMatchedIdols.value.filter(entry => entry.unitId === currentIdolUnitFilter.value)
})

const idolUnitOptions = computed(() => {
  if (!['idol', 'cards'].includes(currentCategoryId.value)) return []
  const counts = new Map()
  for (const entry of idolList.value) {
    if (entry.unitId) counts.set(entry.unitId, (counts.get(entry.unitId) || 0) + 1)
  }
  const units = [...new Map(archiveBootstrap.idols.map(idol => [idol.unitId, {
    unit_id: idol.unitId, unit_code: idol.unitCode, unit_name: idol.unitName,
  }])).values()]
  return units.map(unit => ({
    id: String(unit.unit_id),
    code: unit.unit_code,
    name: unit.unit_name,
    color: unitReadModelCatalog.value?.find(row => row.id === String(unit.unit_id))?.catalog.unit.unit_color || '',
    count: counts.get(String(unit.unit_id)) || 0,
  })).filter(unit => unit.count)
})

const categoryHeaderText = computed(() => {
  if (currentCategoryId.value === 'cards') return sectionLabel('cards')
  if (currentCategoryId.value === 'idol_chat') return '个人聊天'
  if (currentCategoryId.value === 'idol_phone') return STORY_KINDS.card_scenarios.label
  return sectionLabel('idols')
})

const mainStoryDomain = computed(() => storyCatalogLanding.value?.main || null)

const {
  currentSeasonalPage, currentSeasonalCampaign, currentWorkIdol, currentIdolStoryPage,
  openSeasonalCampaign, selectSeasonalCampaign, selectSeasonalParticipant, playSeasonalCampaignStory, playSeasonalParticipant,
  openWorkArchive, selectWorkIdol, setWorkMode, playWorkStory,
  openIdolStoryArchive, selectIdolStory, openBirthdayIdolStory, openIdolBirthdayArchive,
  playIdolStorySection, playIdolStoryEpisode, openMobileIdolStory,
  loadSeasonalCatalog, loadSeasonalDetail, loadSeasonalLedgerOnly, loadWorkCatalog, loadWorkDetail, loadWorkSummary, loadIdolStoryCatalog, loadIdolStoryDetail,
  goBackFromSeasonalCampaign, goBackFromWorkArchive, goBackFromIdolStoryArchive,
  invalidateStoryArchiveNavigation, prepareStoryArchiveRoute,
} = useStoryArchiveNavigation({
  loading, filterQuery, currentStoryDomain, currentStoryMode, currentStorySection, currentStoryFile,
  currentCharacterId, currentWorkMode, currentEpisodeId, currentMobileScenarioId, storyCollectionParentView,
  currentMobileMode, mobileUnitReadModelDetail, mobileIdolReadModelDetail,
  seasonalReadModelCatalog, seasonalReadModelDetail, seasonalReadModelStatus,
  workReadModelCatalog, workReadModelDetail, workReadModelStatus,
  idolStoryReadModelCatalog, idolStoryReadModelDetail, idolStoryReadModelStatus,
  navigation, archiveBootstrap, readModelClient, prepareArchivePage, captureDetailSource, commitView, commitArchiveSelection,
  openIdolPicker, loadScenario, startEpisodeQueue,
  openStoryCatalog: (...args) => openStoryCatalog(...args),
  openProjectedCollection: (...args) => openProjectedCollection(...args),
})

const currentIdolStoryExternalResources = computed(() =>
  externalResourcesForIdolStory(
    externalStoryResourcesData.value,
    currentIdolStoryPage.value,
  ),
)

const storyCatalogEntries = computed(() => storyReadModelCatalog.value || [])
const catalogScopeIdol = computed(() => archiveBootstrap.idols.find(row => row.id === currentCharacterId.value) || null)
const { storyDomainOptions, storyEventScopeOptions, catalogStoryEntries, filteredStoryCatalog, visibleStoryCatalogEntries } = useStoryCatalogProjection({
  storyCatalogEntries, catalogScopeIdol, filterQuery, currentStoryAvailability, currentStoryDomain,
  currentStorySection, currentEventScope, currentStorySort, storyVisibleLimit,
})

const extraStoryDomain = computed(() => storyCatalogLanding.value?.extra || null)
const birthdayStoryDomain = computed(() => storyCatalogLanding.value?.birthday || null)

const currentStoryCollection = computed(() => {
  const collection = collectionReadModelDetail.value?.view?.collection
  return collection?.domain === currentStoryDomain.value &&
    (collection.sectionId === currentStorySection.value ||
      collection.legacySectionIds?.includes(currentStorySection.value))
    ? collection : null
})

const sharedPersonStoryHero = computed(() => {
  const buildTwin = code => {
    const twinCode = code === '012yus' ? '013kys' : code === '013kys' ? '012yus' : ''
    const twinName = twinCode ? (idolDisplayName(twinCode) || (twinCode === '013kys' ? '苍井享介' : '苍井悠介')) : ''
    return { twinCode, twinName }
  }
  if (view.value === 'idol_story_archive' && currentIdolStoryPage.value) {
    const story = currentIdolStoryPage.value
    const code = story.idol_code
    const dir = archiveBootstrap.idols.find(row => row.id === code) || null
    return {
      subjectKind: 'idol',
      code,
      name: idolDisplayName(code, story.idol_name) || story.idol_name,
      kana: dir?.kana || '',
      color: story.color || dir?.color || '',
      unitCode: story.unitCode || dir?.unitCode || '',
      unitName: story.unitName || dir?.unitName || '',
      birthdayLabel: story.birthday || '',
      activeTab: 'personal',
      showPersonalTab: Boolean(story.birthdayArchive?.entryCount),
      ...buildTwin(code),
    }
  }
  const collection = currentStoryCollection.value
  if (view.value === 'story_collection' && collection?.domain === 'birthday' && ['idol', 'npc'].includes(collection.subject?.kind)) {
    const subject = collection.subject
    const code = subject.code
    const dir = archiveBootstrap.idols.find(row => row.id === code) || null
    return {
      subjectKind: subject.kind,
      code,
      name: subject.kind === 'idol' ? (idolDisplayName(code) || subject.displayName) : subject.displayName,
      kana: dir?.kana || '',
      color: dir?.color || bootstrapIdolDictionary.by_idol_code?.[code]?.color || '',
      unitCode: dir?.unitCode || bootstrapMembership.unit_membership_by_idol?.[code]?.unit_code || '',
      unitName: dir?.unitName || bootstrapIdolDictionary.by_idol_code?.[code]?.unit_name || '',
      birthdayLabel: collection.officialBirthdayLabel || '',
      activeTab: 'idol',
      showPersonalTab: subject.kind === 'idol',
      ...buildTwin(code),
    }
  }
  return null
})
function handleSharedStoryTab(target) {
  const hero = sharedPersonStoryHero.value
  if (!hero) return
  if (target === 'personal' && hero.activeTab !== 'personal') {
    return openBirthdayIdolStory({ idolCode: hero.code })
  }
  if (target === 'idol' && hero.activeTab !== 'idol') {
    return openProjectedCollection({ domain: 'birthday', section: hero.code, parent: 'idol_story_archive', birthdayTarget: 'idol' })
  }
}
function handleSharedStoryIdol(code) {
  if (!code) return
  if (view.value === 'idol_story_archive') return selectIdolStory(code)
  return openProjectedCollection({ domain: 'birthday', section: code })
}

const currentBirthdayCatalogTab = ref('idol')
let pendingProducerCatalogTab = false
function openProducerBirthdayCatalog() {
  pendingProducerCatalogTab = true
  currentBirthdayCatalogTab.value = 'producer'
  return openStoryCatalog({ domain: 'birthday' })
}
watch([view, currentStoryDomain], ([nextView, nextDomain]) => {
  if (nextView === 'story_catalog' && nextDomain === 'birthday') {
    if (pendingProducerCatalogTab) pendingProducerCatalogTab = false
    else if (currentBirthdayCatalogTab.value === 'producer') return
    return
  }
  if (nextView === 'story_catalog' && nextDomain !== 'birthday') {
    currentBirthdayCatalogTab.value = 'idol'
    pendingProducerCatalogTab = false
  }
})
function loadProducerBirthdayDetail(domain, section) {
  return loadCollectionDetail(domain, section, {})
}
function readProducerBirthdayEntry({ code, file, documentId }) {
  if (!documentId) return
  return openStoryReader(documentId, { storyType: 'birthday', storySection: code, story: file, readingScope: 'chapter' })
}
function playProducerBirthdayEntry({ file }) {
  if (file) loadScenario(file, 'story_catalog')
}
async function loadBirthdaySources(code, signal) {
  const owner = archiveBootstrap.idols.find(idol => idol.id === code)
  if (!owner) throw new Error('Unknown birthday subject')
  const [story, unit] = await Promise.all([
    loadIdolStoryDetail(code, { signal }),
    loadMobileDetail('mobile-units', owner.unitCode, { signal }),
  ])
  return { page: story.view.page, unitBundles: unit.view.unitBundles }
}

const currentStoryCollectionExternalResources = computed(() =>
  externalResourcesForCollection(externalStoryResourcesData.value, currentStoryCollection.value),
)

const currentStoryCollectionChapter = computed(() =>
  currentStoryCollection.value?.chapters?.find(chapter =>
    (chapter.story?.file || chapter.file) === currentStoryFile.value,
  ) || null,
)

// A unit's prequel lists the unit's members (bootstrap idols share the unit id with the story section).
const currentStoryCollectionMemberIdols = computed(() => currentStoryCollection.value?.domain === 'unit_story'
  ? archiveBootstrap.idols.filter(idol => String(idol.unitId) === String(currentStorySection.value)) : [])
const currentStoryCollectionMembers = computed(() => currentStoryCollectionMemberIdols.value.map(idol => idol.id))
const currentStoryCollectionUnitCode = computed(() => currentStoryCollectionMemberIdols.value[0]?.unitCode || '')

const externalStoryNavigationEntries = []

// Only a deliberate menu change persists. Opening a shared link or choosing
// an explicit chapter run must not overwrite the viewer's ordinary preference.
function updateContinuousPlayback(enabled) {
  continuousPlayback.value = enabled
  setLocalStorageValue('sidem:continuous-playback', enabled ? '1' : '0')
  playbackController.setContinuous(enabled)
}


const {
  openStoryCatalog, setStoryDomain, setStoryMode, browseStoryCollection, openExternalStoryResources, openExternalStoryInternal,
  openProjectedCollection, openCatalogStory, readEventStory, openStoryDetail, resolveStoryOwner, openStoryOwner, selectStoryCollectionChapter, openStoryIdol,
  playStoryCollectionChapter, playStoryCollectionEpisode,
  loadCollectionCatalog, loadCollectionDetail, loadStoryReadModelCatalog, loadStoryReadModelLanding, loadStoryReadModelDetail,
  storyCatalogLoading, retryStoryCatalog,
  goBackFromStoryCatalog, goBackFromStoryCollection,
  invalidateStoryNavigation, normalizeStoryRoute, prepareStoryRoute,
} = useStoryNavigation({
  view, loading, detailSourceRoute, filterQuery, currentStoryDomain, currentCharacterId, currentStoryMode, currentStorySection, currentStoryFile,
  storyCollectionParentView, currentEventScope, currentStoryAvailability, currentStorySort,
  currentMobileMode, currentMobileScenarioId, storyVisibleLimit, currentCategoryId, currentSongId,
  collectionReadModelCatalog, collectionReadModelDetail, collectionReadModelStatus,
  storyReadModelCatalog, storyReadModelStatus, storyCatalogIndex, storyCatalogLanding,
  navigation, archiveBootstrap, readModelClient, prepareArchivePage, captureDetailSource, commitView, commitArchiveSelection,
  goHome, openEventDetail: (...args) => openEventDetail(...args), openIdolStoryArchive, openStoryPhone, loadScenario, startEpisodeQueue,
  openStoryReader: (...args) => openStoryReader(...args),
  openIdolStoryChapter, openWorkArchive,
})

const {
  openArchiveUnit, openUnitCatalog, openUnitFromIdol, openUnitMember, openUnitStory,
  openUnitEvent, loadUnitCatalog, loadUnitDetail, unitCatalogEntries,
  currentArchiveUnit, currentArchiveUnitEntry, currentArchiveUnitMembers, currentArchiveUnitStories,
  currentArchiveUnitSongs, prepareUnitRoute, invalidateUnitNavigation,
} = useUnitNavigation({
  unitReadModelCatalog, unitReadModelDetail, unitReadModelStatus, currentArchiveUnitCode,
  currentEventId, eventParentView, currentCategoryId, currentCharacterId,
  loading, navigation, archiveBootstrap, readModelClient,
  prepareArchivePage, captureDetailSource, commitView, openIdolReadModel,
  loadScenario, openEventDetail: (...args) => openEventDetail(...args),
  openProjectedCollection,
})

const {
  loadCardFacets, loadCardCatalog, loadCardDetail, openUnitCards,
  openPrimaryCards, openCard, selectCardIdol, goBackToCards,
  openCardIdol, openRelatedCard, openCollectionCard, goBackFromCards,
  openCardScenario, openCardEvent, openCardGasha, currentCards,
  cardRarityTabs, filteredCards, filteredCardRows, currentCard,
  currentCardOwnerReference, currentCardAssetStatus, currentCardEventRelation, currentCardGashaRelation,
  currentCardLimitbreakMaterial, currentCardSkillMovie, currentCardAcquisition,
  currentSeriesCards, currentCardCharacterName, prepareCardRoute, invalidateCardNavigation,
} = useCardNavigation({
  cardReadModelCatalog, cardReadModelDetail, cardReadModelStatus, currentCharacterId,
  currentCardId, currentCardRarity, currentCardAttribute, currentCardAssetState,
  currentCardRelationState, filterQuery, currentArchiveUnit, unitReadModelStatus,
  currentCategoryId, currentArchiveUnitCode, currentIdolUnitFilter,
  detailSourceRoute, currentEventId, eventParentView, view,
  loading, navigation, archiveBootstrap, readModelClient,
  prepareArchivePage, captureDetailSource, commitView, restoreDetailSource,
  commitArchiveSelection, openIdolReadModel, loadScenario, openEventDetail: (...args) => openEventDetail(...args),
  openGasha: (...args) => openGasha(...args), idolDisplayName, idolSourceName, archiveNamedSearchText,
  fetch: (...args) => fetch(...args),
})

watch(view,nextView=>{
  if (nextView === 'idols') void loadUnitCatalog().catch(error=>console.warn('Unit display metadata unavailable',error));
  if (['portal','cards','card_detail','story_catalog','mobile_archive','home'].includes(nextView)) {
    void loadArchiveNames('cards').catch(error=>console.warn('Card name translations unavailable',error));
  }
},{immediate:true});

const {
  openGashaCatalog, openGasha, goBackFromGasha, openGashaCard,
  loadGashaCatalog, loadGashaDetail, gashaCatalog, gashaCategoryOptions,
  filteredGashas, currentGasha, prepareGashaRoute, invalidateGashaNavigation,
} = useGashaNavigation({
  gashaReadModelCatalog, gashaReadModelDetail, gashaReadModelStatus, gashaCatalogFunctions,
  currentGashaId, currentGashaCategory, gashaParentView, currentStoryDomain,
  currentStoryCollection, cardReadModelCatalog, currentCategoryId, currentCharacterId,
  currentCardId, filterQuery, detailSourceRoute, view,
  loading, navigation, archiveBootstrap, readModelClient,
  prepareArchivePage, captureDetailSource, commitView, loadCardCatalog,
  openCard, idolEntitySearchText,
})
const {
  openEventDetail, goBackFromEvent, playCurrentEvent, playCurrentEventEpisode,
  openEventCard, openEventIdol, openEventUnit, loadEventCatalog,
  loadEventDetail, currentEventProjection, currentEvent, currentEventEpisodes,
  currentEventExternalResources, prepareEventRoute, invalidateEventNavigation,
} = useEventNavigation({
  eventReadModelCatalog, eventReadModelDetail, eventReadModelStatus, view,
  loading, currentEventId, eventParentView, detailSourceRoute,
  currentCharacterId, cardReadModelCatalog, currentCard, currentArchiveUnit,
  externalStoryResourcesData, navigation, archiveBootstrap, readModelClient,
  prepareArchivePage, captureDetailSource, commitView, restoreDetailSource,
  openStoryCatalog, openEventCatalog, startEpisodeQueue, loadScenario, loadCardCatalog,
  openCard, openIdolReadModel, openArchiveUnit,
  applyArchiveRoute, prepareReturnRoute: prepareRouteData, currentCardId, currentArchiveUnitCode, currentCategoryId,
})

const {
  readingState, chapterReadingState, readingPlaybackNotice, readingCatalogEntries, readingChapterNavigation, chapterReadingSession,
  loadSynopsisReadingDocument, openStoryReader, refreshStoryReader, openCollectionReader,
  selectReaderDocument, selectReaderChapter, locateChapterReadingRow, playChapterReadingSegment,
  readerContext, closeStoryReader, returnToReader, openEventReader, openIdolStoryReader, openWorkReader, openSeasonalReader,
  openReaderPlayback, updateReadingMode, locateReadingRow, resolveReaderContinuationSource,
  applyReaderRoute, loadReaderQueue,
} = useReaderNavigation({
  view, readingDocumentId, readingRowId, readingMode, readingRevision, readingRevisionPinned, readingScope,
  currentStoryDomain, currentStorySection, currentEpisodeId, currentStoryFile, currentWorkMode, currentCharacterId,
  currentEventId, eventParentView, currentCategoryId, currentArchiveUnitCode, detailSourceRoute, currentScenarioFile,
  loading, loadingPurpose, collectionReadModelDetail, eventReadModelDetail,
  workReadModelDetail, idolStoryReadModelDetail, currentStoryCollection, currentEventProjection,
  currentWorkIdol, currentIdolStoryPage, navigation, archiveBootstrap, readModelClient, playbackController, playbackError,
  applyArchiveRoute, syncArchiveRoute, currentArchiveRoute, restoreDetailSource, openStoryCatalog, loadCollectionDetail, loadPlayerQueue,
  prepareArchivePage,
  prepareReturnRoute: prepareRouteData,
  loadSeasonalLedger: () => loadSeasonalLedgerOnly(),
  loadIdolStoryDetail,
  seasonalParticipantName: participant => (participant.participant_type === 'idol' && idolDisplayName(participant.participant_code, participant.display_name)) || participant.display_name,
})
const pickerPreparing = ref(false)
let pickerRequest = 0
const playbackFailure = ref(null)
watch(() => Boolean(playbackError.value || playbackReadiness.value?.status === 'blocked') && !loading.value, async open => {
  if (!open) return
  await nextTick()
  playbackFailure.value?.querySelector('button')?.focus()
}, { flush:'post' })

const archiveShellVisible = computed(() => !['__boot__', 'player', 'spine_lab', 'chibi_stage', 'chart_lab', 'picture_studio'].includes(view.value))

const {
  currentSong, currentSongPresentation, chartSongs, chartDifficulty,
  loadSongCatalog, ensureSongCatalog, loadSongDetail,
  openSongCatalog, openSong, openSongUnit, openSongIdol, openSongRelatedStory,
  openChartLab, openChartTool, openChartSong, selectChartSong, closeChartTool, goBackFromSong,
  invalidateSongNavigation, prepareSongRoute,
} = useSongNavigation({
  view, currentSongId, currentSongScope, songParentView, currentCharacterId, currentCategoryId, filterQuery, detailSourceRoute,
  songReadModelCatalog, songReadModelDetail, songReadModelStatus, currentArchiveUnit, archiveBootstrap, readModelClient, navigation,
  captureDetailSource, commitView, restoreDetailSource, goHome, openArchiveUnit, openPrimaryIdol, openProjectedCollection,
  loading, prepareArchivePage,
})
const { stageAudioExperiments, stageOriginalSlotOrdered, stageOriginalPerformers, stageSongDirectory } = useStageSongProjection({
  songReadModelDetail, currentSongId, view, songReadModelCatalog,
})

const archiveSection = computed(() => archiveSectionForRoute({
  view: view.value,
  reading: readingDocumentId.value,
  category: currentCategoryId.value,
  idol: currentCharacterId.value,
  card: currentCardId.value,
  song: currentSongId.value,
  gasha: currentGashaId.value,
  unit: currentArchiveUnitCode.value,
  scenario: view.value === 'player' ? currentScenarioFile.value : '',
  voice: view.value === 'player' ? currentPreviewCue.value : '',
  collection: view.value === 'collection_catalog' ? currentCollectionState.value : undefined,
}))

const COLLECTION_SECTIONS = ['collections', 'honors', 'currencies', 'costumes', 'photos', 'unused']
const COLLECTION_PAGE_TITLE = ARCHIVE_SECTION_GROUPS.find(group => group.id === 'collection').label

const archiveTitle = computed(() => {
  if (view.value === 'reader') return '剧情阅读'
  // Section pages carry their navigation name, without a suffix (core/archiveSections.js).
  if (view.value === 'portal') return sectionLabel('portal')
  if (view.value === 'home') return sectionLabel('home')
  if (view.value === 'live') return sectionLabel('live')
  if (view.value === 'studio') return sectionLabel('studio')
  if (view.value === 'about') return sectionLabel('about')
  if (view.value === 'search') return sectionLabel('search')
  if (view.value === 'welcome') return '制作人设置'
  if (view.value === 'idol_picker') return '选择偶像'
  if (view.value === 'unused_archive') return COLLECTION_PAGE_TITLE
  if (view.value === 'score_archive') return sectionLabel('scores')
  if (view.value === 'archive_status') return '数据状态'
  // 图鉴 is one page; the category is the selected tab.
  if (view.value === 'collection_catalog') return COLLECTION_PAGE_TITLE
  if (view.value === 'photo_catalog') return COLLECTION_PAGE_TITLE
  if (view.value === 'picture_studio') return sectionLabel('studio')
  if (view.value === 'event_catalog') return sectionLabel('events')
  if (view.value === 'story_catalog') {
    if (currentStoryMode.value === 'portal' && currentStoryDomain.value === 'main') return '主线剧情'
    if (currentStoryMode.value === 'portal' && currentStoryDomain.value === 'extra') return '额外剧情'
    if (currentStoryMode.value === 'portal' && currentStoryDomain.value === 'birthday') return '生日档案'
    if (currentStoryMode.value === 'portal' && currentStoryDomain.value === 'unit_story') return '组合前传'
    if (currentStoryMode.value === 'portal' && currentStoryDomain.value === 'event') return '活动剧情'
    return sectionLabel('stories')
  }
  if (view.value === 'external_story_resources') return STORY_KINDS.external.label
  if (view.value === 'story_collection') return storyCollectionTitle(currentStoryCollection.value, idolDisplayName) || '故事章节'
  if (view.value === 'seasonal_campaign') return '季节企划'
  if (view.value === 'work_archive') return `${currentWorkIdol.value ? idolDisplayName(currentWorkIdol.value.idol_code, currentWorkIdol.value.display_name) : ''} ${STORY_KINDS.work.label}`.trim()
  if (view.value === 'idol_story_archive') return `${currentIdolStoryPage.value ? idolDisplayName(currentIdolStoryPage.value.idol_code, currentIdolStoryPage.value.idol_name) : ''} ${STORY_KINDS.idol_story.label}`.trim()
  if (view.value === 'mobile_archive') return sectionLabel('interactions')
  if (view.value === 'gashas') return sectionLabel('gashas')
  if (view.value === 'gasha_detail') return gashaCatalogFunctions.value?.translatedGashaName(currentGasha.value?.display_name,uiLocale.value) || '卡池详情'
  if (view.value === 'song_catalog') return sectionLabel('songs')
  if (view.value === 'song_detail') return currentSong.value?.title || '歌曲详情'
  if (view.value === 'event_detail') return eventText(currentEvent.value?.title) || '活动详情'
  if (view.value === 'unit_catalog') return sectionLabel('units')
  if (view.value === 'unit_detail') return currentArchiveUnit.value?.unit_name || '组合详情'
  if (view.value === 'idols') return categoryHeaderText.value
  if (view.value === 'idol_detail') return currentIdolDisplayName.value || '偶像详情'
  if (view.value === 'cards') return currentCardCharacterName.value
  if (view.value === 'card_detail') return archiveNamedText('card',currentCard.value?.title,'title') || '卡片详情'
  return ARCHIVE_BRAND.english
})

const archiveShowBack = computed(() => view.value === 'home' ? Boolean(homeFrom.value) : (view.value !== 'portal' || Boolean(portalFrom.value)))

// Names wait for their translation overlay, so a slow first visit keeps the head shell's title instead of
// switching to the Japanese source name and back.
const archiveTabEntityName = computed(() => {
  if (view.value === 'story_catalog') return archiveTitle.value
  if (view.value === 'story_collection') return idolNamesSettled.value ? storyCollectionTitle(currentStoryCollection.value, idolDisplayName) : ''
  if (view.value === 'seasonal_campaign') return seasonalCampaignTitle(currentSeasonalCampaign.value)
  if (view.value === 'idol_story_archive') return idolNamesSettled.value ? archiveIdolPlaceName(view.value, currentIdolStoryPage.value && idolDisplayName(currentIdolStoryPage.value.idol_code, currentIdolStoryPage.value.idol_name)) : ''
  if (view.value === 'work_archive') return idolNamesSettled.value ? archiveIdolPlaceName(view.value, currentWorkIdol.value && idolDisplayName(currentWorkIdol.value.idol_code, currentWorkIdol.value.display_name)) : ''
  if (view.value === 'unit_detail') return currentArchiveUnit.value?.unit_name || ''
  // Song titles have no translation overlay; they are shown in the source everywhere.
  if (view.value === 'song_detail') return currentSong.value?.title || ''
  if (view.value === 'chart_lab') return currentSongId.value ? archiveSongChartName(currentSong.value?.title) : '谱面预览'
  if (view.value === 'chibi_stage') return currentSongId.value ? archiveSongStageName(currentSong.value?.title) : '2D舞台'
  if (view.value === 'event_detail') return eventText(currentEventProjection.value?.identity?.title)
  if (view.value === 'collection_catalog') return archiveTabSectionTitle(view.value, currentCollectionState.value?.kind)
  // Same zh-CN pool name as the gasha's head shell; empty until the catalogue functions load.
  if (view.value === 'gasha_detail') return gashaCatalogFunctions.value?.translatedGashaName(currentGasha.value?.display_name, uiLocale.value) || ''
  if (!idolNamesSettled.value) return ''
  if (view.value === 'idol_detail') return currentIdolDisplayName.value
  // Same name as the /office/<idol>/ and /mobile/<idol>/ head shells.
  if (view.value === 'home') return archiveIdolPlaceName('home', homeSelectedId.value && idolDisplayName(homeSelectedId.value))
  if (view.value === 'mobile_archive') return archiveIdolPlaceName('mobile_archive', currentCharacterId.value && idolDisplayName(currentCharacterId.value))
  if (view.value !== 'card_detail' || !currentCard.value || !archiveNamesSettled('cards')) return ''
  return archiveCardName(archiveNamedText('card', currentCard.value.title, 'title'), idolDisplayName(currentCard.value.character_id))
})

watch(() => archiveDocumentTitle(view.value, archiveTabEntityName.value), title => {
  if (title) document.title = title
}, { immediate: true })

const archiveBreadcrumbs = computed(() => {
  const route = currentArchiveRoute()
  const entityByView = {
    idol_detail: {
      title: currentIdolDisplayName.value,
      id: currentCharacterId.value,
    },
    unit_detail: {
      title: currentArchiveUnit.value?.unit_name,
      id: currentArchiveUnitCode.value,
    },
    card_detail: {
      title: archiveNamedText('card',currentCard.value?.title,'title'),
      id: currentCardId.value,
    },
    gasha_detail: {
      title: gashaCatalogFunctions.value?.translatedGashaName(currentGasha.value?.display_name,uiLocale.value),
      id: currentGashaId.value,
    },
    event_detail: {
      title: eventText(currentEvent.value?.title),
      id: currentEventId.value,
    },
    story_collection: {
      title: storyCollectionTitle(currentStoryCollection.value, idolDisplayName),
      id: currentStorySection.value,
      domainLabel: currentStoryCollection.value?.domain === 'birthday' ? '生日档案' : currentStoryCollection.value?.domainLabel,
    },
    seasonal_campaign: {
      title: currentSeasonalCampaign.value ? `${currentSeasonalCampaign.value.year} ${SEASONAL_SEASON_LABEL[currentSeasonalCampaign.value.season] || ''}`.trim() : '季节企划',
      id: currentStorySection.value,
    },
    work_archive: {
      title: archiveTitle.value,
      id: currentCharacterId.value,
    },
    idol_story_archive: {
      title: archiveTitle.value,
      id: currentCharacterId.value,
    },
    mobile_archive: {
      title: archiveTitle.value,
      id: currentCharacterId.value,
    },
  }
  return buildArchiveBreadcrumbs(route, entityByView[view.value] || {
    title: archiveTitle.value,
  })
})

function idolSourceName(id, fallback = '') {
  if (!id) return ''
  return bootstrapIdolDictionary.by_idol_code[id]?.display_name ||
    IDOL_ID_TO_NAME[id] ||
    fallback ||
    id
}

function idolTranslatedName(id) {
  idolEntityTranslationRevision.value
  return entityTranslationRepository.getEntry({
    entityType: 'idol',
    entityId: id,
    locale: storyTranslationLocale.value,
  })?.name || ''
}

// A source (Japanese) idol name as it appears inside game text, shown in the reader's language.
const idolCodeBySourceName = computed(() => new Map(Object.entries(bootstrapIdolDictionary.by_idol_code || {})
  .map(([code, row]) => [String(row.display_name || '').replace(/\s+/g, ''), code])))
function idolDisplayNameFromSource(sourceName) {
  const code = idolCodeBySourceName.value.get(String(sourceName || '').replace(/\s+/g, ''))
  return code ? idolDisplayName(code, sourceName) : sourceName
}

function idolDisplayName(id, fallbackSourceName = '') {
  const sourceName = idolSourceName(id, fallbackSourceName)
  return uiLocale.value === 'ja-JP' ? sourceName : idolTranslatedName(id) || sourceName
}

function idolEntitySearchText(id, fallbackSourceName = '') {
  idolEntityTranslationRevision.value
  const sourceName = idolSourceName(id, fallbackSourceName)
  return entityTranslationRepository.getSearchText({
    entityType: 'idol',
    entityId: id,
    sourceName,
    locale: storyTranslationLocale.value,
  })
}

async function loadIdolEntityTranslations(locale = storyTranslationLocale.value) {
  await entityTranslationRepository.loadEntity({
    entityType: 'idol',
    locale,
    sourceNames: IDOL_ID_TO_NAME,
  })
  idolEntityTranslationRevision.value += 1
}

function captureActiveArchiveView() {
  if (activeArchiveViewContext) captureArchiveViewState(activeArchiveViewContext)
}

function adoptArchiveViewContext({ restore = true, fresh = false } = {}) {
  activeArchiveViewContext = buildArchiveViewContext(window.location.href, window.history.state)
  const context = activeArchiveViewContext
  const revision = ++archiveViewRestoreRevision
  const navigationRevision = navigation.getRevision()
  const stayedOnView = adoptedArchiveView === view.value
  adoptedArchiveView = view.value
  pendingSongDetailRestore = null
  pendingPortalRestore = restore && view.value === 'portal' ? {context,revision,navigationRevision} : null
  pendingEventCatalogRestore = restore && view.value==='event_catalog'
    ? {context:activeArchiveViewContext,revision,navigationRevision:navigation.getRevision()} : null
  pendingPhotoCatalogRestore = restore && view.value==='photo_catalog'
    ? {context:activeArchiveViewContext,revision,navigationRevision:navigation.getRevision()} : null
  if (!restore) return
  if (view.value === 'portal') { nextTick(restorePortalPosition); return }
  if (view.value === 'song_detail') {
    pendingSongDetailRestore = { context, revision, navigationRevision, songId: currentSongId.value }
    nextTick(() => restoreSongDetailView())
    return
  }
  nextTick(() => {
    const isCurrent = () => context === activeArchiveViewContext && revision === archiveViewRestoreRevision &&
      navigationRevision === navigation.getRevision() && !navigation.isDisposed()
    if (!isCurrent()) return
    // A new history entry on the same page (the next card, another idol) starts at its top, not at
    // whatever depth the previous entry was read to; a different page mounts its own scroll area at
    // the top already. The reader positions itself by anchor and is left alone.
    if (fresh && stayedOnView && view.value !== 'reader' && !readArchiveViewRestoration(context)) {
      document.querySelector('[data-archive-scroll-container]')?.scrollTo({ top: 0 })
      return
    }
    restoreArchiveViewState(context, { isCurrent }).catch(error => {
      console.error('[ArchiveNavigation] Failed to restore view position:', error)
    })
  })
}

async function restorePortalPosition() {
  const pending = pendingPortalRestore
  if (!pending || portalData.overview.value.loading || portalData.search.value.loading) return
  const isCurrent = () => pending === pendingPortalRestore && pending.context === activeArchiveViewContext && pending.revision === archiveViewRestoreRevision && pending.navigationRevision === navigation.getRevision() && view.value === 'portal' && !navigation.isDisposed()
  await nextTick()
  if (!isCurrent()) return
  await restoreArchiveViewState(pending.context, {isCurrent})
  if (isCurrent()) pendingPortalRestore = null
}
watch([() => portalData.overview.value.loading, () => portalData.search.value.loading], () => { void restorePortalPosition() })

async function restoreSongDetailView({ songId } = {}) {
  const pending = pendingSongDetailRestore
  const component = songDetailView.value
  if (!pending || pending.running || (songId && songId !== pending.songId) ||
      typeof component?.prepareRestoreFocus !== 'function') return false
  const isCurrent = () => pending === pendingSongDetailRestore && component === songDetailView.value &&
    pending.context === activeArchiveViewContext && pending.revision === archiveViewRestoreRevision &&
    pending.navigationRevision === navigation.getRevision() && !navigation.isDisposed() &&
    view.value === 'song_detail' && currentSongId.value === pending.songId
  if (!isCurrent()) return false
  pending.running = true
  try {
    const saved = readArchiveViewRestoration(pending.context)
    if (!saved) return false
    await component.prepareRestoreFocus({ focusId: saved.focusId, songId: pending.songId, isCurrent })
    if (!isCurrent()) return false
    return await restoreArchiveViewState(pending.context, { isCurrent })
  } catch (error) {
    console.error('[ArchiveNavigation] Failed to restore song detail position:', error)
    return false
  } finally {
    if (pending === pendingSongDetailRestore) pendingSongDetailRestore = null
  }
}

function syncArchiveRoute({ replace = false, restoreView = true } = {}) {
  if (!archiveRouteReady || navigation.isRestoring()) return
  writeArchiveRoute(currentArchiveRoute(), { replace })
  adoptArchiveViewContext({ restore: restoreView, fresh: !replace })
}

function commitView(nextView, options = {}) {
  primeArchiveRouteComponent(nextView)
  captureActiveArchiveView()
  navigation.invalidate()
  if (nextView !== 'player') playbackController.reset()
  loading.value = false
  loadingPurpose.value = 'archive-data'
  view.value = nextView
  if (!archiveRouteReady) pendingPreReadyRoute = currentArchiveRoute()
  syncArchiveRoute(options)
}

function commitArchiveSelection() {
  navigation.invalidate()
  loading.value = false
  syncArchiveRoute({ restoreView: false })
}

function updateArchiveFilter(key, value) {
  const target = {
    filterQuery, currentIdolUnitFilter, currentCardRarity, currentCardAttribute, currentCardAssetState,
    currentCardRelationState, currentGashaCategory, currentSongScope,
    currentStorySection, currentEventScope, currentStoryAvailability, currentStorySort,
  }[key]
  if (!target || Object.is(target.value, value)) return
  navigation.invalidate()
  loading.value = false
  target.value = value
}

async function restoreVoicePreview(route, intent) {
  if (OFFICE_VOICE_CUE.test(route.voice || '')) return previewOfficeVoice(route.voice, { intent, syncRoute: false })
  if (IDOL_INTRO_CUE.test(route.voice || '')) {
    const intro = currentIdolDetail.value?.selfIntroduction
    return intro?.voice.replace(/\.m4a$/, '') === route.voice ? previewIdolIntroduction(intro, { intent, syncRoute: false }) : false
  }
  const card = cardReadModelDetail.value?.id === route.card ? cardReadModelDetail.value.card : null
  if (!card || !route.voice) return false
  const cue = findCardVoiceCue(card, route.voice, card.operational_voice_cues || [])
  if (!cue) return false
  const scenario = translatedVoicePreview(card, cue)
  if (!scenario) return false
  return startVoicePreview(() => scenario, route.voice, route.returnView || 'card_detail', { intent, syncRoute: false })
}

async function applyArchiveRoute(route, { restoring = true, intent: inherited } = {}) {
  primeArchiveRouteComponent(route.view)
  captureActiveArchiveView()
  loadingPurpose.value = route.view === 'player' ? 'story-playback' : 'archive-data'
  return navigation.run(async intent => {
    if (isDirectScenarioEntry(route)) {
      // The URL already identifies the media. Parent catalogs are return context,
      // not evidence required to render this scenario. Reader proof is excluded.
      const destination = playerReturnRoute(route)
      playbackController.reset()
      return playbackController.restore(route.scenario, destination.view,
        { startStep: route.startStep, endStep: route.endStep, initialStep: route.initialStep, entryIntent: route.playMode },
        [], intent, destination)
    }
    if (route.view === 'reader' || (route.view === 'player' && route.returnView === 'reader')) {
      return applyReaderRoute(route, intent)
    }
    if (route.view === 'portal') {
      portalFrom.value = route.portalFrom || ''
      const lens = route.portalScope === 'all' || archiveBootstrap.idols.some(row => row.id === route.portalScope) ? route.portalScope : userPreferences.value.portalDefaultScope === 'all' ? 'all' : ''
      // The address always names a lens; one equal to what following the favorite shows is that default, so it keeps following.
      portalScope.value = lens && userPreferences.value.portalDefaultScope !== 'all' && lens === (preferredArchiveIdol.value?.id || 'all') ? '' : lens
      portalQuery.value = route.portalQuery || ''
      playbackController.reset()
      view.value = 'portal'
      return
    }
    const cardOwnerView = route.view === 'player' ? route.returnView : route.view
    if (route.card && (route.voice || cardOwnerView === 'card_detail') &&
        cardReadModelDetail.value?.id !== route.card) {
      const detail = await loadCardDetail(route.card)
      if (!intent.isCurrent()) return
      cardReadModelDetail.value = detail
    }
    if (route.view === 'idols' && route.category === 'cards') await loadCardCatalog()
    if (!intent.isCurrent()) return
    if ((route.view === 'mobile_archive' || (route.view === 'player' && route.returnView === 'mobile_archive')) &&
      route.idol && archiveBootstrap.idols.some(idol => idol.id === route.idol)) {
      const mobile = await loadMobileRoute(route.idol, route.mobileMode || 'personal', route.unit || '')
      if (!intent.isCurrent()) return
      mobileIdolReadModelDetail.value = mobile.idol
      mobileUnitReadModelDetail.value = mobile.unit
    }
    if (route.view === 'story_catalog' || (route.view === 'player' && route.returnView === 'story_catalog')) {
      await loadStoryReadModelLanding()
      if (!intent.isCurrent()) return
    }
    if (route.view === 'archive_status') {
      const detail = await loadResourceStatus()
      if (!intent.isCurrent()) return
      resourceReadModelDetail.value = detail
    }
    if ((route.view === 'idol_story_archive' || (route.view === 'player' && route.returnView === 'idol_story_archive')) && route.idol) {
      const detail = await loadIdolStoryDetail(route.idol)
      if (!intent.isCurrent()) return
      idolStoryReadModelDetail.value = detail
    }
    if ((route.view === 'story_collection' || (route.view === 'player' && route.returnView === 'story_collection')) && route.storyType && route.storySection) {
      const detail = await loadCollectionDetail(route.storyType, route.storySection)
      if (!intent.isCurrent()) return
      collectionReadModelDetail.value = detail
    }
    // A story link (story_detail) opens the page that owns the story (core/StoryOwner.js): old links to the
    // retired story detail page and story file browser, and the Reader's way back from an unsectioned story.
    if (route.view === 'story_detail') {
      const detail = await loadStoryReadModelDetail(route.story).catch(error => {
        console.error('[StoryReadModel] Failed to open story link:', error)
        return null
      })
      if (!intent.isCurrent()) return
      const owner = detail && await resolveStoryOwner(detail.story)
      if (!intent.isCurrent()) return
      if (owner) return openStoryOwner(owner, detail.story, route.parentView || '')
      // No page owns it (no story in the current read model): the stories page says so.
      await loadStoryReadModelLanding()
      if (!intent.isCurrent()) return
      storyReadModelStatus.value = detail ? '这篇故事没有所属页面。' : '故事暂时无法读取，请重试。'
      route = normalizeArchiveRoute({ view: 'story_catalog' })
    }
    if (!intent.isCurrent()) return
    filterQuery.value = route.query || ''
    const idolOwnerView = route.view === 'player' ? route.returnView : route.view
    const validRouteIdol = !route.idol || (['idol_detail', 'cards', 'card_detail', 'work_archive', 'idol_story_archive', 'mobile_archive', 'story_collection', 'song_catalog', 'story_catalog', 'event_catalog'].includes(idolOwnerView)
      ? archiveBootstrap.idols.some(idol => idol.id === route.idol)
      // The seasonal ledger also lists the two office staff, who are not archive idols, and the shared openings.
      : idolOwnerView === 'seasonal_campaign' ? /^(?:[0-9]{3}[a-z]{3}|common)$/.test(route.idol)
      : Boolean(bootstrapIdolDictionary.by_idol_code[route.idol]))
    const invalidIdolPickTarget = !validRouteIdol ? ({
      idol_detail: 'profile',
      work_archive: 'work',
      idol_story_archive: 'story',
      mobile_archive: 'mobile',
    }[idolOwnerView] || '') : ''
    currentPickTarget.value = invalidIdolPickTarget || route.pickTarget || ''
    currentCategoryId.value = route.view === 'idols' && !route.category ? 'idol' : (route.category || '')
    currentCharacterId.value = validRouteIdol ? (route.idol || '') : ''
    currentCardId.value = route.card || ''
    currentEventId.value = route.event || ''
    currentEventBrowseState.value = normalizeEventBrowseState(route.eventBrowse)
    currentEntityKey.value = route.entity || ''
    currentCollectionState.value = route.collection || {kind:'items',category:'',idol:'',unit:'',attribute:'',page:0}
    currentPhotoIdol.value = route.photoIdol || ''
    currentPhotoEntity.value = route.photoEntity || ''
    currentVoiceShelf.value = route.voiceShelf || ''
    currentSoundShelf.value = route.soundShelf || ''
    eventParentView.value = route.parentView || ''
    detailSourceRoute.value = ownsArchiveSource(route.view, route.returnView) ? (route.sourceRoute || '') : ''
    storyCollectionParentView.value = (
      route.view === 'story_collection' ||
      (route.view === 'player' && route.returnView === 'story_collection')
    ) ? (route.parentView || '') : ''
    currentGashaId.value = route.gasha || ''
    gashaParentView.value = route.view === 'gasha_detail' && route.parentView === 'story_collection'
      && route.storyType === 'extra' && route.storySection ? 'story_collection' : ''
    currentGashaCategory.value = route.gashaType || 'all'
    currentSongId.value = route.song || ''
    stageTargetId.value = route.view === 'chibi_stage' ? (route.stageId || '') : ''
    stageHandoff.value = null
    currentSongScope.value = route.songScope || 'all'
    songParentView.value = route.view === 'song_detail' ? (route.parentView || '') : ''
    currentCardRarity.value = route.rarity || 'all'
    currentSearchDomain.value = route.searchDomain || 'all'
    currentCardAttribute.value = route.cardAttribute || 'all'
    currentCardAssetState.value = route.assetState || 'all'
    currentCardRelationState.value = route.relationState || 'all'
    currentIdolUnitFilter.value = route.unitFilter || ''
    currentStoryDomain.value = route.storyType || ''
    currentStoryMode.value = route.view === 'story_catalog' && currentCharacterId.value ? 'search' : route.storyMode || 'portal'
    currentStorySection.value = route.storySection || ''
    currentStoryFile.value = route.story || ''
    currentWorkMode.value = route.workMode || 'stories'
    currentEventScope.value = route.eventScope || 'all'
    currentStoryAvailability.value = route.availability || 'all'
    currentStorySort.value = route.sort || 'domain'
    currentMobileMode.value = route.mobileMode || 'personal'
    currentMobileScenarioId.value = route.mobileScenario || ''
    currentEpisodeId.value = route.episode || ''
    const requestedHomeIdol = route.homeIdol
      ? archiveHomeIdols.value.find(idol => idol.id === route.homeIdol)
      : null
    const homeSelection = resolveHomeSelection(requestedHomeIdol, route)
    homeSelectedId.value = homeSelection.id
    homeFrom.value = route.view === 'home' ? route.homeFrom || '' : ''
    homeSelectedCue.value = homeSelection.cue
    homeSelectedCostume.value = homeSelection.costume
    const restoresEventContext = route.view === 'event_detail' ||
      (route.view === 'player' && route.returnView === 'event_detail')
    currentArchiveUnitCode.value = (
      ['unit_catalog', 'unit_detail', 'mobile_archive'].includes(route.view) ||
      (route.view === 'song_detail' && route.parentView === 'unit_detail') ||
      (route.view === 'player' && route.returnView === 'unit_detail') ||
      (restoresEventContext && route.parentView === 'unit_detail')
    ) ? (route.view === 'mobile_archive'
      ? resolveMobileArchiveUnit({
          idolCode: currentCharacterId.value,
          mode: currentMobileMode.value,
          requestedUnit: route.unit,
          manifest: bootstrapMembership,
          units: mobileUnitOptions.value,
          archive: { by_unit_code: Object.fromEntries(mobileUnitOptions.value.map(unit => [unit.unit_code, true])) },
        })
      : route.unit || '') : ''
    playbackController.reset()

    if (route.view === 'player' && route.voice) {
      if (await restoreVoicePreview(route, intent)) return
      if (!intent.isCurrent()) return
      view.value = OFFICE_VOICE_CUE.test(route.voice) ? 'unused_archive' : IDOL_INTRO_CUE.test(route.voice) ? 'idol_detail'
        : currentCard.value ? 'card_detail' : 'cards'
      return
    }
    if (route.view === 'spine_lab') await spineViewerLoader()
    if (route.view === 'chibi_stage') {
      await chibiStageViewerLoader()
      void ensureSongCatalog()
    }

    if (!intent.isCurrent()) return
    if (invalidIdolPickTarget) view.value = 'idol_picker'
    else if (route.view === 'unit_detail' && !currentArchiveUnit.value) view.value = 'unit_catalog'
    else if (route.view === 'idol_detail' && !currentIdolProfile.value) view.value = 'idols'
    else if (route.view === 'card_detail' && !currentCard.value) view.value = 'cards'
    else if (route.view === 'gasha_detail' && !currentGasha.value) view.value = 'gashas'
    else if (route.view === 'song_detail' && !currentSong.value) view.value = 'song_catalog'
    else if (route.view === 'event_detail' && !currentEvent.value) view.value = 'story_catalog'
    else if (route.view === 'story_collection' && !currentStoryCollection.value) view.value = 'story_catalog'
    else if (route.view === 'seasonal_campaign' && !currentSeasonalPage.value) view.value = 'story_catalog'
    else if (route.view === 'work_archive' && !currentWorkIdol.value) view.value = 'story_catalog'
    else if (route.view === 'idol_story_archive' && !currentIdolStoryPage.value) view.value = 'story_catalog'
    else if (route.view === 'mobile_archive' && !mobileIdolReadModelDetail.value) view.value = 'story_catalog'
    else view.value = route.view || 'home'
  }, { restoring, intent: inherited })
}

function goHome() {
  detailSourceRoute.value = ''
  filterQuery.value = ''
  currentCategoryId.value = ''
  currentCharacterId.value = ''
  currentArchiveUnitCode.value = ''
  currentEpisodeId.value = ''
  currentCardId.value = ''
  currentEventId.value = ''
  eventParentView.value = ''
  storyCollectionParentView.value = ''
  currentGashaId.value = ''
  currentSongId.value = ''
  currentSongScope.value = 'all'
  songParentView.value = ''
  currentCardRarity.value = 'all'
  currentCardAttribute.value = 'all'
  currentCardAssetState.value = 'all'
  currentCardRelationState.value = 'all'
  currentIdolUnitFilter.value = ''
  currentStoryDomain.value = ''
  currentStoryMode.value = 'portal'
  currentStorySection.value = ''
  currentStoryFile.value = ''
  currentEventScope.value = 'all'
  currentStoryAvailability.value = 'all'
  currentStorySort.value = 'domain'
  currentMobileMode.value = 'personal'
  currentMobileScenarioId.value = ''
  const destination = resolveArchiveHomeAction(userPreferences.value, validArchiveHomeIdols.value)
  if (destination.view === 'portal') {
    portalFrom.value = ''
    commitView('portal')
  } else if (destination.view === 'home') {
    return openGameHome(destination.homeIdol || '')
  } else {
    commitView('welcome')
  }
}

function openPortalDirectory({ domain, idolCode = '', rarity = '', attribute = '', storyDomain = '' } = {}) {
  if (view.value !== 'portal' || !['cards','songs','stories','events'].includes(domain)) return
  if (idolCode && !archiveBootstrap.idols.some(row => row.id === idolCode)) return
  captureDetailSource()
  currentStoryDomain.value = ''; currentStorySection.value = ''; currentStoryFile.value = ''
  currentStoryMode.value = 'portal'; currentStoryAvailability.value = 'all'; currentStorySort.value = 'domain'
  currentEventScope.value = 'all'; currentSongScope.value = 'all'
  currentCardRarity.value = 'all'; currentCardAttribute.value = 'all'
  currentCardAssetState.value = 'all'; currentCardRelationState.value = 'all'
  if (domain === 'cards') return openPrimaryCards(idolCode, { rarity, attribute })
  if (domain === 'songs') return openSongCatalog({ idolCode })
  if (domain === 'stories') return openStoryCatalog({ idolCode, mode: idolCode ? 'search' : 'portal', domain: storyDomain || undefined })
  return openDomainCatalog('events', { idolCode })
}

function clearCatalogIdol() {
  navigation.invalidate()
  currentCharacterId.value = ''
  currentStoryAvailability.value = 'all'
  storyVisibleLimit.value = 80
  currentEventBrowseState.value = { ...currentEventBrowseState.value, page: 0 }
  syncArchiveRoute({ replace: true })
}

function navigateArchiveSection(section) {
  // The Portal's 通信 block names the tab as well as the section; every other caller passes the id alone.
  const mobileMode = typeof section === 'object' && section ? section.mobileMode : ''
  if (typeof section === 'object' && section) section = section.section
  if (section !== 'gashas') gashaReadModelStatus.value = ''
  if (section === 'portal') {
    loading.value = false
    if (view.value === 'portal') {
      const scroller = document.querySelector('.archive-content [data-archive-scroll-container]')
      if (scroller && scroller.scrollTop > 0) {
        const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
        scroller.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
      }
      return
    }
    return openRootPortal()
  }
  if (!['home', 'search', 'stories', 'songs', 'scores', 'idols', 'units', 'gashas', 'cards', 'resources', 'spine_lab', 'interactions','events','collections','honors','currencies','costumes','photos','unused','live','studio','about'].includes(section)) return
  if (section !== 'portal' && section !== 'home') {
    detailSourceRoute.value = view.value === 'portal' ? buildArchiveSourceQuery(currentArchiveRoute()) : ''
  }
  if (section === 'home') goHome()
  else if (section === 'stories') openStoryCatalog()
  else if (section === 'songs') openSongCatalog()
  else if (section === 'idols') openIdolDirectory()
  else if (section === 'units') openUnitCatalog()
  else if (section === 'cards') openPrimaryCards(preferredArchiveIdol.value?.id || '')
  else if (section === 'interactions') {
    if (preferredArchiveIdol.value) openMobileArchive({ idolCode: preferredArchiveIdol.value.id,
      mode: ['personal', 'unit', 'phone', 'random'].includes(mobileMode) ? mobileMode : 'personal', fromSection: true })
    else openIdolPicker('mobile')
  }
  else if (section === 'gashas') openGashaCatalog()
  else if (section === 'live' || section === 'studio') { filterQuery.value = ''; commitView(section) }
  else if (section === 'about') { filterQuery.value = ''; commitView('about') }
  else if (section === 'search') openGlobalSearch()
  else if (section === 'unused') { filterQuery.value = ''; currentVoiceShelf.value = ''; commitView('unused_archive') }
  else if (section === 'scores') { filterQuery.value = ''; currentSoundShelf.value = ''; commitView('score_archive') }
  else if (section === 'resources') openArchiveStatus()
  else if (section === 'spine_lab') openSpineLab()
  else if (['events','collections','honors','currencies','costumes','photos'].includes(section)) openDomainCatalog(section)
}

function openDomainCatalog(section, { idolCode = '' } = {}) {
  currentEventBrowseState.value=normalizeEventBrowseState()
  currentCollectionState.value={kind:COLLECTION_KINDS[section]?section:'items',category:'',idol:'',unit:'',attribute:'',page:0}
  filterQuery.value = ''; currentEntityKey.value = ''; currentPhotoIdol.value = ''; currentPhotoEntity.value = ''
  currentEventId.value = ''; currentCategoryId.value = ''; currentCharacterId.value = idolCode
  commitView(({events:'event_catalog',collections:'collection_catalog',honors:'collection_catalog',currencies:'collection_catalog',costumes:'collection_catalog',photos:'photo_catalog'})[section])
}
function openEventCatalog() { return openDomainCatalog('events') }
function openCollectionEntity(key) {
  if (!key && view.value==='collection_catalog') {currentEntityKey.value='';syncArchiveRoute({replace:true});return}
  const kind=collectionKindForEntity(key)
  if (!kind) return
  if (view.value !== 'collection_catalog' || currentCollectionState.value.kind !== kind) {if (view.value !== 'collection_catalog') captureDetailSource();filterQuery.value='';currentCollectionState.value={kind,category:'',idol:'',unit:'',attribute:'',page:0}}
  currentEntityKey.value=key; currentEventId.value=''; currentCharacterId.value=''; currentCategoryId.value=''
  commitView('collection_catalog')
}
function updateCollectionBrowse(next) {
  if(next.kind!==currentCollectionState.value.kind){currentEntityKey.value='';filterQuery.value=''}
  currentCollectionState.value=next
  syncArchiveRoute({replace:true})
}
function updateEventBrowse(next) {
  currentEventBrowseState.value=normalizeEventBrowseState(next)
  syncArchiveRoute({replace:true,restoreView:false})
}
function updateEventCatalogQuery(query) {
  updateArchiveFilter('filterQuery',query)
  currentEventBrowseState.value={...currentEventBrowseState.value,page:0}
  syncArchiveRoute({replace:true,restoreView:false})
}
async function onEventCatalogReady() {
  const pending=pendingEventCatalogRestore
  pendingEventCatalogRestore=null
  if(!pending)return
  await nextTick()
  if(view.value!=='event_catalog'||pending.context!==activeArchiveViewContext||pending.revision!==archiveViewRestoreRevision||pending.navigationRevision!==navigation.getRevision()||navigation.isDisposed())return
  return restoreArchiveViewState(pending.context).catch(error=>{
    console.error('[ArchiveNavigation] Failed to restore event directory position:',error)
  })
}
const { selectPhotoIdol, updatePhotoCatalogQuery, selectPhotoEntity, openPictureStudio } = usePhotoCatalogNavigation({
  view, currentPhotoIdol, currentPhotoEntity, filterQuery, syncArchiveRoute, captureDetailSource, commitView,
})

// The studio's entry page offers starts with the 担当, a full unit, a reference composition, a chosen background,
// or a locally saved/autosaved composition.
const studioRestorePending = ref(false)
const studioRestoreSource = ref('')
const studioOpenMaterials = ref(false)
const studioOpenReference = ref('')
const studioOpenSpotId = ref(0)
const studioPhotoIdols = ref([])
async function startPictureStudio({ idolCode = '', idolCodes = [], reference = '', spotId = 0, restore = false, restoreSource = '', background = false } = {}) {
  studioRestorePending.value = restore
  studioRestoreSource.value = restore ? (restoreSource || 'saved') : ''
  studioOpenMaterials.value = background
  studioOpenReference.value = reference
  studioOpenSpotId.value = Number(spotId) || 0
  currentPhotoIdol.value = ''
  currentPhotoEntity.value = ''
  studioPhotoIdols.value = []
  const requestedCodes = Array.isArray(idolCodes) && idolCodes.length ? idolCodes : idolCode ? [idolCode] : []
  let handedOff = false
  const sourceRevision = navigation.getRevision()
  if (requestedCodes.length) {
    beginPendingRoute('picture_studio')
    try {
      const catalog = await new DomainRepository(readModelClient, archiveBootstrap).catalog('photos')
      if (sourceRevision !== navigation.getRevision() || navigation.isDisposed()) return
      const byCode = new Map(catalog.filter(row => row.idolCode).map(row => [row.idolCode, row.id]))
      const ids = requestedCodes.map(code => byCode.get(code)).filter(Boolean)
      if (Array.isArray(idolCodes) && idolCodes.length) studioPhotoIdols.value = ids
      else currentPhotoIdol.value = ids[0] || ''
    } catch (error) {
      if (sourceRevision !== navigation.getRevision() || navigation.isDisposed()) return
      console.error('[Studio] Could not resolve the photo actor of the 担当:', error)
    } finally {
      if (!handedOff && sourceRevision === navigation.getRevision() && !navigation.isDisposed()) {
        // openPictureStudio runs immediately after unless we exited early above.
      }
    }
  }
  if (requestedCodes.length && (sourceRevision !== navigation.getRevision() || navigation.isDisposed())) return
  handedOff = true
  openPictureStudio()
}

async function onPhotoCatalogReady() {
  const pending=pendingPhotoCatalogRestore
  pendingPhotoCatalogRestore=null
  if(!pending)return
  await nextTick()
  if(view.value!=='photo_catalog'||pending.context!==activeArchiveViewContext||pending.revision!==archiveViewRestoreRevision||pending.navigationRevision!==navigation.getRevision()||navigation.isDisposed())return
  return restoreArchiveViewState(pending.context).catch(error=>{
    console.error('[ArchiveNavigation] Failed to restore photo directory position:',error)
  })
}

async function openDomainTarget(target){
  if(target?.view==='card_detail' && /^[a-z0-9_]+$/.test(target.card || ''))return openEventCard({card_resource_id:target.card})
  if(target?.view==='photo_catalog' && /^(spots|scenes|stickers|frames|filters):\d+$/.test(target.photoEntity || '')){captureDetailSource();currentPhotoIdol.value='';currentPhotoEntity.value=target.photoEntity;currentEventId.value='';currentCharacterId.value='';currentCategoryId.value='';filterQuery.value='';commitView('photo_catalog')}
}

function storeUserPreferences(next) {
  const result = saveArchiveUserPreferences({ ...userPreferences.value, ...next })
  userPreferences.value = result.preferences
  userPreferenceNotice.value = result.issue
  return result.preferences
}

function openRootPortal() {
  legacyEntryStatus.value = ''
  portalFrom.value = ''
  commitView('portal')
  nextTick(() => {
    if (view.value !== 'portal' || !portalFrom.value) return
    portalFrom.value = ''
    syncArchiveRoute({ replace: true, restoreView: false })
  })
}

// First visit: the archive is the default start; the onboarding sheet records the producer
// name (stored by its own field), a favourite idol, and may send the visitor to that idol's home.
function completeOnboarding({ preferredIdol = '', openHome = false } = {}) {
  const idol = archivePickerIdols.value.some(row => row.id === preferredIdol) ? preferredIdol : ''
  const next = { onboardingComplete: true }
  if (userPreferences.value.startupPage === 'unset') next.startupPage = 'portal'
  if (idol) next.preferredIdol = idol
  if (idol && validArchiveHomeIdols.value.includes(idol)) next.startupIdol = idol
  storeUserPreferences(next)
  if (openHome && next.startupIdol) openGameHome(idol)
}

function chooseImmersiveIdol({ idolCode, rememberStartup = true, setPreferred = false, homeMode = 'spine' } = {}) {
  const isGeneralPicker = view.value === 'idol_picker' && currentPickTarget.value !== 'home'
  if (!(isGeneralPicker ? archivePickerIdols.value : archiveHomeIdols.value).some(idol => idol.id === idolCode)) return
  const next = {}
  if (rememberStartup || currentPickTarget.value === 'home' || (view.value === 'home' && !homeSelectedId.value)) {
    Object.assign(next, { startupIdol: idolCode, onboardingComplete: true })
    if (rememberStartup) Object.assign(next, { startupPage: 'home', homeMode })
  }
  if (setPreferred) next.preferredIdol = idolCode
  if (Object.keys(next).length) storeUserPreferences(next)
  if (view.value === 'idol_picker') {
    const target = currentPickTarget.value
    captureDetailSource()
    currentPickTarget.value = ''
    if (target === 'profile') openPrimaryIdol(idolCode)
    else if (target === 'work') openWorkArchive(idolCode)
    else if (target === 'story') openIdolStoryArchive(idolCode)
    else if (target === 'mobile') openMobileArchive({ idolCode, mode: 'personal' })
    else openGameHome(idolCode)
    return
  }
  openGameHome(idolCode)
}

function selectHomeIdol(idolCode) {
  if (!archiveHomeIdols.value.some(idol => idol.id === idolCode)) return
  homeSelectedId.value = idolCode
  storeUserPreferences({ startupIdol: idolCode })
}

function savePreferredIdol(idolCode) {
  if (idolCode && !archivePickerIdols.value.some(idol => idol.id === idolCode)) return
  const preferredIdol = idolCode || null
  storeUserPreferences({ preferredIdol })
  if (view.value === 'portal' && portalScope.value !== 'all') {
    portalScope.value = ''
  }
}

function openWelcomeSettings() {
  legacyEntryStatus.value = ''
  userPreferenceNotice.value = ''
  captureDetailSource()
  commitView('welcome')
}

function openIdolPicker(target) {
  if (!['home', 'profile', 'work', 'story', 'mobile'].includes(target)) return
  captureDetailSource()
  currentPickTarget.value = target
  commitView('idol_picker')
}

function cancelWelcomeOrPicker() {
  legacyEntryStatus.value = ''
  if (detailSourceRoute.value) return restoreDetailSource(openRootPortal)
  if (['idol_picker', 'welcome'].includes(view.value)) openRootPortal()
}

function openPreferredDestination(request) {
  const destination = typeof request === 'string' ? request : request?.action
  const idolCode = typeof request === 'string' ? preferredArchiveIdol.value?.id : request?.idolCode
  if (!idolCode || !archiveBootstrap.idols.some(row => row.id === idolCode)) return
  if (destination === 'profile') return openIdolReadModel(idolCode, { captureSource: true, resetContext: true })
  if (destination === 'cards') captureDetailSource()
  if (destination === 'cards') openPrimaryCards(idolCode)
  else if (destination === 'work') openWorkArchive(idolCode)
  else if (destination === 'birthday') openProjectedCollection({ domain: 'birthday', section: idolCode })
  else if (destination === 'story') openIdolStoryArchive(idolCode)
  else if (destination === 'mobile') openMobileArchive({ idolCode, mode: ['personal', 'unit', 'phone', 'random'].includes(request?.mobileMode) ? request.mobileMode : 'personal' })
}

const { openArchivePortal, closeArchivePortal } = usePortalNavigation({
  view, homeSelectedId, homeVisits, currentArchiveRoute, archiveShellVisible, legacyEntryStatus, archiveBootstrap,
  portalScope, portalFrom, commitView, navigation, applyArchiveRoute, syncArchiveRoute, loading, beginPendingRoute,
  loadHomeIdol, loadIdolDetail, idolReadModelDetail, loadUnitCatalog, loadUnitDetail, unitReadModelDetail,
  loadGashaCatalog, loadGashaDetail, gashaReadModelDetail, loadCardCatalog, loadCardDetail, cardReadModelDetail,
  loadEventDetail, eventReadModelDetail, loadSeasonalDetail, seasonalReadModelDetail, loadWorkDetail, workReadModelDetail,
  loadIdolStoryDetail, idolStoryReadModelDetail, loadCollectionDetail, collectionReadModelDetail,
  ensureSongCatalog, loadSongDetail, songReadModelDetail,
})

function openHomeIdol(idolId) {
  currentCategoryId.value = 'idol'
  openIdol({ id: idolId })
}

function openHomeCards(idolId) {
  return openPrimaryCards(idolId, { captureSource: true })
}

// The home dialogue's card link: the card page, scrolled to that touch voice. The mark lasts
// while the reader stays on the card (including its voice previews), not as part of the route.
const homeCardFocus = ref({ card: '', voice: '' })
watch(view, next => { if (!['card_detail', 'player'].includes(next)) homeCardFocus.value = { card: '', voice: '' } })
function openHomeCard({ idolId, cardId, voice }) {
  homeCardFocus.value = { card: cardId, voice }
  return openCard({ resource_id: cardId, character_id: idolId }, { resetContext: true, captureSource: true })
}

function openHomeChat(idolId) {
  openMobileArchive({ idolCode: idolId, mode: 'personal' })
}

// An in-archive link (a breadcrumb level) opens the page its address names, as a fresh entry with no source,
// exactly what the link opens in a new tab, but without reloading the archive.
function followArchiveLink(href) {
  return restoreRoute(readArchiveRoute(href, { history: false }), { restoring: false }).catch(error => {
    console.error('[ArchiveRoute] Failed to follow an archive link:', error)
  })
}

function goArchiveBack() {
  if (view.value === 'home' && homeFrom.value) return closeHomeVisit()
  if (view.value === 'reader') return closeStoryReader()
  if (view.value === 'portal') return closeArchivePortal()
  if (view.value === 'welcome' || view.value === 'idol_picker') return cancelWelcomeOrPicker()
  if (detailSourceRoute.value) return restoreDetailSource(goHome)
  const backByView = {
    event_catalog:goHome,
    collection_catalog:goHome,
    photo_catalog:goHome,
    unused_archive:goHome,
    score_archive:goHome,
    picture_studio:()=>commitView('studio'),
    idols: goHome,
    idol_detail: goHome,
    cards: goBackFromCards,
    card_detail: goBackToCards,
    gashas: goHome,
    gasha_detail: goBackFromGasha,
    song_catalog: goHome,
    song_detail: goBackFromSong,
    event_detail: goBackFromEvent,
    archive_status: goHome,
    story_catalog: goBackFromStoryCatalog,
    external_story_resources: openStoryCatalog,
    story_collection: goBackFromStoryCollection,
    seasonal_campaign: goBackFromSeasonalCampaign,
    work_archive: goBackFromWorkArchive,
    idol_story_archive: goBackFromIdolStoryArchive,
    mobile_archive: goBackFromMobileArchive,
    unit_catalog: () => commitView('idols'),
    unit_detail: () => {
      currentArchiveUnitCode.value = ''
      commitView('unit_catalog')
    },
  }
  const handler = backByView[view.value] || goHome
  handler()
}

function closeFullScreenExperiment() {
  if (view.value === 'chart_lab') return closeChartTool()
  studioRestorePending.value = false
  studioRestoreSource.value = ''
  studioOpenMaterials.value = false
  studioOpenReference.value = ''
  studioOpenSpotId.value = 0
  studioPhotoIdols.value = []
  if (detailSourceRoute.value) return restoreDetailSource(goHome)
  commitView('studio')
}

const { openSongStage, openSpineLab, openChibiStage, closeArchiveExperiment, updateStageTarget } = useStageNavigation({
  view, currentSongId, detailSourceRoute, stageTargetId, stageHandoff, songReadModelDetail,
  loading, loadingPurpose, preloadProgress, navigation, captureDetailSource, commitView, restoreDetailSource, goHome,
  syncArchiveRoute, spineViewerLoader, chibiStageViewerLoader, loadSongDetail, ensureSongCatalog,
})

const { openArchiveStatus, loadResourceStatus, invalidateResourceNavigation } = useResourceNavigation({
  resourceReadModelDetail, resourceReadModelStatus, view, loading,
  detailSourceRoute, filterQuery, currentStoryDomain, currentEventScope,
  currentStoryAvailability, currentStorySort, navigation, archiveBootstrap,
  readModelClient, prepareArchivePage, commitView,
})

function openIdol(entry) {
  if (currentCategoryId.value !== 'cards') return openIdolReadModel(entry.id, { captureSource: true })
  captureDetailSource()
  filterQuery.value = ''
  currentCharacterId.value = entry.id
  currentCardId.value = ''
  currentCardRarity.value = 'all'
  currentCardAttribute.value = 'all'
  currentCardAssetState.value = 'all'
  currentCardRelationState.value = 'all'
  commitView('cards')
}

function openIdolDomain(domain) {
  if(domain==='photos' && currentIdolDetail.value?.photo){captureDetailSource();currentPhotoIdol.value=String(currentIdolDetail.value.photo.idolId);currentPhotoEntity.value='';currentEventId.value='';currentCharacterId.value='';currentCategoryId.value='';filterQuery.value='';commitView('photo_catalog');return}
  if (domain === 'cards') return openPrimaryCards(currentCharacterId.value, { captureSource: true })
  if (domain === 'stories') {
    openIdolStoryArchive(currentCharacterId.value)
    return
  }
  if (domain === 'birthday') {
    return openProjectedCollection({ domain: 'birthday', section: currentCharacterId.value, parent: 'idol_detail' })
  }
  if (domain === 'seasonal') return openSeasonalCampaign('', currentCharacterId.value)
  if (domain === 'work') return openWorkArchive(currentCharacterId.value)
  if (domain === 'chat' || domain === 'phone') {
    openMobileArchive({
      idolCode: currentCharacterId.value,
      mode: domain === 'phone' ? 'phone' : 'personal',
    })
    return
  }
}

function openIdolEvent(event) {
  return openEventDetail(event, 'idol_detail')
}

function captureDetailSource() {
  detailSourceRoute.value = buildArchiveSourceQuery(currentArchiveRoute())
}

async function restoreDetailSource(fallback) {
  const source = detailSourceRoute.value
  detailSourceRoute.value = ''
  if (!source) {
    fallback()
    return
  }
  let route = readArchiveSourceRoute(source)
  const beforeLoad = navigation.getRevision()
  const needsPreload = (route.view === 'home' && Boolean(route.homeIdol))
    || (route.view === 'idol_detail' && Boolean(route.idol))
    || route.view === 'unit_catalog'
    || (route.view === 'unit_detail' && Boolean(route.unit))
    || route.view === 'gashas'
    || (route.view === 'gasha_detail' && Boolean(route.gasha))
    || route.view === 'cards'
    || (route.view === 'card_detail' && Boolean(route.card))
    || (route.view === 'event_detail' && Boolean(route.event))
    || route.view === 'seasonal_campaign'
    || (route.view === 'work_archive' && Boolean(route.idol))
    || (route.view === 'idol_story_archive' && Boolean(route.idol))
    || (route.view === 'story_collection' && Boolean(route.storyType && route.storySection))
    || route.view === 'song_catalog'
    || (['song_detail', 'chart_lab'].includes(route.view) && Boolean(route.song))
  let handedOff = false
  if (needsPreload) beginPendingRoute(route.view)
  try {
    if (route.view === 'home' && route.homeIdol) await loadHomeIdol(route.homeIdol)
    if (route.view === 'idol_detail' && route.idol) idolReadModelDetail.value = await loadIdolDetail(route.idol)
    if (route.view === 'unit_catalog') await loadUnitCatalog()
    if (route.view === 'unit_detail' && route.unit) unitReadModelDetail.value = await loadUnitDetail(route.unit)
    if (route.view === 'gashas') await loadGashaCatalog()
    if (route.view === 'gasha_detail' && route.gasha) gashaReadModelDetail.value = await loadGashaDetail(route.gasha)
    if (route.view === 'cards') await loadCardCatalog()
    if (route.view === 'card_detail' && route.card) cardReadModelDetail.value = await loadCardDetail(route.card)
    if (route.view === 'event_detail' && route.event) eventReadModelDetail.value = await loadEventDetail(String(route.event))
    if (route.view === 'seasonal_campaign') {
      seasonalReadModelDetail.value = await loadSeasonalDetail(route.storySection)
      route = { ...route, storySection: seasonalReadModelDetail.value.id }
    }
    if (route.view === 'work_archive' && route.idol) workReadModelDetail.value = await loadWorkDetail(route.idol)
    if (route.view === 'idol_story_archive' && route.idol) idolStoryReadModelDetail.value = await loadIdolStoryDetail(route.idol)
    if (route.view === 'story_collection' && route.storyType && route.storySection) collectionReadModelDetail.value = await loadCollectionDetail(route.storyType, route.storySection)
    if (route.view === 'song_catalog') await ensureSongCatalog()
    if (['song_detail', 'chart_lab'].includes(route.view) && route.song) songReadModelDetail.value = await loadSongDetail(route.song)
    if (navigation.isDisposed() || beforeLoad !== navigation.getRevision()) return
    handedOff = true
    const pending = applyArchiveRoute(route, { restoring: false })
    const revision = navigation.getRevision()
    return pending.then(() => {
      if (navigation.getRevision() === revision) syncArchiveRoute()
    })
  } finally {
    if (needsPreload && !handedOff && !navigation.isDisposed() && beforeLoad === navigation.getRevision()) {
      loading.value = false
    }
  }
}

function openGlobalSearch(payload = '') {
  const query = typeof payload === 'string' ? payload : (payload?.query || '')
  const domain = typeof payload === 'object' && payload?.domain ? payload.domain : 'all'
  if (view.value !== 'search') captureDetailSource()
  filterQuery.value = String(query || '').slice(0, 120)
  currentSearchDomain.value = domain
  commitView('search')
}

async function openPortalResult(result) {
  if (!['portal', 'search'].includes(view.value) || !result?.target) return
  const originView = view.value
  const target = result.target, sourceRevision = navigation.getRevision()
  const stillHere = () => view.value === originView && sourceRevision === navigation.getRevision() && !navigation.isDisposed()
  let pendingStarted = false, handedOff = false
  try {
    if (target.domain === 'collection' && target.view === 'collection_entity' && target.entityKey) {
      return openCollectionEntity(target.entityKey)
    }
    if (target.domain === 'units' && target.view === 'unit_detail' && archiveBootstrap.idols.some(row => row.unitCode === target.unitCode)) {
      return openArchiveUnit({unit_code: target.unitCode})
    } else if (target.view === 'story_gateway') {
      if (target.gateway === 'idol_story') return openIdolStoryArchive(preferredArchiveIdol.value?.id || '')
      if (target.gateway === 'work') return openWorkArchive(preferredArchiveIdol.value?.id || '')
      if (target.gateway === 'seasonal_campaign') return openSeasonalCampaign()
      if (['birthday','extra','event','unit_story'].includes(target.gateway)) {
        captureDetailSource()
        return openStoryCatalog({domain:target.gateway})
      }
    } else if (target.domain === 'collections' && target.view === 'story_collection') {
      pendingStarted = true
      beginPendingRoute('story_collection')
      const rows = await loadCollectionCatalog()
      if (stillHere() && rows.some(row => row.id === target.collectionId && row.chapterCount > 0)) {
        handedOff = true
        return openProjectedCollection({domain: target.storyDomain, section: target.sectionId})
      }
    } else if (target.domain === 'cards' && target.view === 'card_detail') {
      pendingStarted = true
      beginPendingRoute('card_detail')
      const rows = await loadCardCatalog()
      if (!stillHere()) return
      const card = rows.find(row => row.resource_id === target.cardId && row.character_id === target.idolCode)
      if (card) {
        handedOff = true
        return openCard(card, { resetContext: true, captureSource: true, clearEventContext: true })
      }
    } else if (target.domain === 'songs' && target.view === 'song_detail') {
      pendingStarted = true
      beginPendingRoute('song_detail')
      const catalog = await loadSongCatalog()
      if (stillHere() && catalog.songs[target.songCode]) {
        handedOff = true
        return openSong(target.songCode)
      }
    } else if (target.domain === 'idols' && target.view === 'idol_detail' && archiveBootstrap.idols.some(row => row.id === target.idolCode)) {
      return openIdolReadModel(target.idolCode, { captureSource: true, resetContext: true, clearEventContext: true })
    } else if (target.domain === 'stories' && target.view === 'story_detail') {
      if (stillHere()) return openStoryDetail({ file: target.file, domain: target.storyDomain, sectionId: target.sectionId }, originView)
    } else if (target.domain === 'events' && target.view === 'event_detail') {
      pendingStarted = true
      beginPendingRoute('event_detail')
      const rows = await loadEventCatalog()
      if (stillHere() && rows.some(row => String(row.id) === target.eventId)) {
        handedOff = true
        return openEventDetail({ event_id: target.eventId }, originView)
      }
    } else if (target.domain === 'gashas' && target.view === 'gasha_detail') {
      if (stillHere()) return openGasha({ id: target.gashaId })
    } else if (target.domain === 'mobile' && target.view === 'mobile_archive') {
      if (stillHere()) return openMobileArchive({
        idolCode: target.idolCode || preferredArchiveIdol.value?.id || '',
        mode: ['personal', 'phone', 'unit', 'random'].includes(target.mobileMode) ? target.mobileMode : 'personal',
        scenarioId: target.scenarioId || '',
        scenarioFile: target.file || '',
      })
    }
  } catch (error) {
    if (stillHere()) userPreferenceNotice.value = '该资料暂时无法打开，请重试。'
  } finally {
    if (pendingStarted && !handedOff && stillHere()) loading.value = false
  }
}

async function openPortalStage(target) {
  if (view.value !== 'portal' || !target?.songCode || !target?.choreographyId) return
  const sourceRevision = navigation.getRevision()
  let handedOff = false
  beginPendingRoute('chibi_stage')
  try {
    const [catalog, manifest] = await Promise.all([loadSongCatalog(), fetchSongTimelineManifest()])
    if (view.value !== 'portal' || sourceRevision !== navigation.getRevision() || navigation.isDisposed()) return
    const entry = manifest.songs[target.songCode]?.find(row => row.id === target.choreographyId && ['choreography_candidate', 'special_single'].includes(row.stageKind))
    if (catalog.songs[target.songCode] && entry) {
      handedOff = true
      return openChibiStage({ songCode: target.songCode, choreographyId: entry.id })
    }
  } catch (error) {
    if (view.value === 'portal' && sourceRevision === navigation.getRevision()) userPreferenceNotice.value = '舞台资料暂时无法打开，请重试。'
  } finally {
    if (!handedOff && view.value === 'portal' && sourceRevision === navigation.getRevision() && !navigation.isDisposed()) loading.value = false
  }
}

// A personal-story chapter belongs to its owner's story page (episodes, small talks, follow-up
// call); core/StoryOwner.js names the owner from the file name.
function openIdolStoryChapter(story) {
  const owner = storyOwner(story, { idolIds: new Set(archiveBootstrap.idols.map(idol => idol.id)) })
  return owner?.view === 'idol_story_archive' ? openBirthdayIdolStory({ idolCode: owner.idol, compiledFile: story.file }) : undefined
}

async function previewCardVoice(cue) {
  const card = currentCard.value
  if (!card || !cue) return
  await openVoicePreview(card, cue, 'card_detail')
}

function startEpisodeQueue(episodes, index, returnView, options = {}) {
  const collection = returnView === 'story_collection' ? currentStoryCollection.value
    : returnView === 'idol_story_archive' ? currentIdolStoryPage.value : null
  const continuation = collection ? selectCollectionContinuation(collection, episodes[index]?.file, episodes[index]) : null
  return playbackController.startQueue(episodes, index, returnView, { ...options, continuation })
}

async function selectPlayerEpisode(request) {
  const token = ++pickerRequest
  pickerPreparing.value = true
  try {
    const selected = await playbackController.selectEpisode(request)
    if (token === pickerRequest) request.onComplete?.(selected)
    return selected
  }
  finally { if (token === pickerRequest) pickerPreparing.value = false }
}

function playNextEpisode(request = {}) { return playbackController.next(request.instance, { chapter: request.chapter === true, automatic: request.automatic === true }) }

// A voice preview is built once to learn the lines it speaks, then again with their card-line shards in.
// keys: the card-lines [kind, field] pairs its line translates through, in order (a kind alone: its text).
// The line's lip curve is fetched before the player opens, since a voice already heard on the page starts at once.
async function translatedPreview(build, keys) {
  const pairs = typeof keys === 'string' ? [[keys, 'text']] : keys
  const sources = []
  await build(source => { sources.push(source); return '' })
  await loadArchiveLines(sources).catch(error => console.warn('Card line translations unavailable', error))
  const scenario = await build(source => pairs.map(([kind, field]) => archiveNamedTranslation(kind, source, field)).find(Boolean) || '')
  await warmLipCurves(scenario?.steps)
  return scenario
}

// Card voice previews are touch voices; the player gets their card-lines translation inline. Null when
// the cue has no stage preview; otherwise the scenario promise, whose shard load overlaps the player's
// and which the playback controller awaits under its own navigation ownership.
function translatedVoicePreview(card, cue) {
  if (!buildCardVoicePreviewScenario(card, cue)) return null
  return translatedPreview(translate => buildCardVoicePreviewScenario(card, cue, { translate }), 'card-touch')
}

// Every voice preview starts here and is kept (its scenario built once), so the end bar can replay it.
let currentVoicePreview = null
function startVoicePreview(makeScenario, cue, returnView, options = {}) {
  let made = null
  currentVoicePreview = { makeScenario: () => (made ??= makeScenario()), cue, returnView }
  loadingPurpose.value = 'story-playback'
  return playbackController.preview(currentVoicePreview.makeScenario, cue, returnView, options)
}
function replayVoicePreview() {
  if (!currentVoicePreview || view.value !== 'player') return false
  const { makeScenario, cue, returnView } = currentVoicePreview
  return playbackController.preview(makeScenario, cue, returnView, { syncRoute: false })
}

async function openVoicePreview(card, cue, returnView) {
  const scenario = translatedVoicePreview(card, cue)
  if (!scenario) return false
  return startVoicePreview(() => scenario, typeof cue === 'string' ? cue : cue.cue, returnView)
}

// Yamamura's office lines open in the player from the other-voices archive and return there.
async function officeVoiceScenario(cue) {
  const { buildOfficeVoicePreviewScenario } = await import('./data/officeVoicePreview.js')
  return translatedPreview(translate => buildOfficeVoicePreviewScenario(cue, { translate }), 'office-voice')
}
function previewOfficeVoice(cue, options = {}) {
  return startVoicePreview(() => officeVoiceScenario(cue), cue, 'unused_archive', options)
}
// The profile's self-introduction plays as a preview of its one line and returns to the profile.
function previewIdolIntroduction(intro, options = {}) {
  return startVoicePreview(() => translatedPreview(translate => buildIdolIntroPreviewScenario(intro, { translate }), HOME_VOICE_KEYS),
    intro.voice.replace(/\.m4a$/, ''), 'idol_detail', options)
}

async function restorePlaybackDestination(destination, route) {
  if (destination === 'reader') return returnToReader()
  // A player opened from nothing (a shared link) has no page to return to.
  if (!destination && !route) return goHome()
  if (!route) return commitView(destination)
  return restoreRoute(route, { restoring: false })
}

async function loadPlayerQueue(route, request) {
  return withLoadDeadline(async signal => {
    const options = { signal, priority: 'background' }
    if (route.view === 'reader' && route.storyType === 'idol_story' && route.idol) {
      const detail = await loadIdolStoryDetail(route.idol, options)
      return selectCollectionContinuation(detail.view.page, request.file, { ...request, verifiedWholeFile:true })
    }
    if (['story_collection', 'reader'].includes(route.view) && route.storyType && route.storyType !== 'seasonal_campaign' && route.storySection) {
      const detail = await loadCollectionDetail(route.storyType, route.storySection, options)
      return selectCollectionContinuation(detail.view.collection, request.file, { ...request, verifiedWholeFile:route.view === 'reader' })
    }
    if (['event_detail', 'reader'].includes(route.view) && route.event) {
      const detail = await loadEventDetail(String(route.event), options)
      return detail.view.episodes || []
    }
    if (route.view === 'idol_story_archive' && route.idol) {
      const detail = await loadIdolStoryDetail(route.idol, options)
      return selectCollectionContinuation(detail.view.page, request.file, request)
    }
    if (route.view === 'reader' && route.reading) {
      return loadReaderQueue(route)
    }
    return []
  }, { signal: request.signal, timeoutMs: 15000, label: 'episode-queue' })
}

function closePlayer() { return playbackController.close() }
// The April Fools story hands over to its Live: leave the Player, then open the song from the story's page.
async function openSongFromPlayer(code) { await closePlayer(); return openSong(code) }
function onPlayerReady() { playbackController.ready() }

async function loadScenario(name, returnView = '', options = {}) {
  loadingPurpose.value = 'story-playback'
  return playbackController.load(name, returnView, options)
}

function isBootstrapRoute(route) {
  if (['event_catalog','collection_catalog','photo_catalog','picture_studio'].includes(route.view)) return true
  return (!EXTERNAL_STORY_RESOURCES_ENABLED && route.view === 'external_story_resources') ||
    ['live', 'studio', 'experiments', 'about', 'unused_archive', 'score_archive', 'chart_lab', 'portal', 'welcome', 'idol_picker', 'home', 'reader', 'idol_detail', 'unit_catalog', 'unit_detail', 'song_catalog', 'song_detail', 'gashas', 'gasha_detail', 'cards', 'card_detail', 'event_detail', 'seasonal_campaign', 'work_archive', 'idol_story_archive', 'mobile_archive', 'story_collection', 'story_detail', 'story_catalog', 'archive_status', 'spine_lab', 'chibi_stage'].includes(route.view) ||
    (route.view === 'player' && route.returnView === 'reader') ||
    (route.view === 'player' && route.returnView === 'mobile_archive') ||
    (route.view === 'player' && ['story_catalog', 'story_collection'].includes(route.returnView)) ||
    (route.view === 'player' && ['event_detail', 'seasonal_campaign', 'work_archive', 'idol_story_archive'].includes(route.returnView)) ||
    (route.view === 'player' && ['unit_detail', 'card_detail', 'idol_detail'].includes(route.returnView)) ||
    route.view === 'idols'
}

// Loads the read-model data a route's page needs; null when superseded. Shared by URL restore and Reader returns.
async function prepareRouteData(route, isCurrent) {
  route = await prepareHomeRoute(route, { isCurrent })
  if (!route) return null
  route = await prepareMobileRoute(route, { isCurrent })
  if (!route) return null
  route = await prepareIdolRoute(route, { isCurrent })
  if (!route) return null
  route = await prepareUnitRoute(route, { isCurrent })
  if (!route) return null
  route = await prepareGashaRoute(route, { isCurrent })
  if (!route) return null
  route = await prepareCardRoute(route, { isCurrent })
  if (!route) return null
  route = await prepareEventRoute(route, { isCurrent })
  if (!route) return null
  route = await prepareStoryArchiveRoute(route, { isCurrent })
  if (!route) return null
  route = await prepareStoryRoute(route, { isCurrent })
  if (!route) return null
  const song = await prepareSongRoute(route, { isCurrent })
  if (!song) return null
  // true keeps the route; a route object (an unknown song) replaces it.
  return song === true ? route : song
}

// A not-found start or restore lands on the portal with a notice and a noindex meta; the state ends when the
// visitor leaves the page it landed on (core/archiveNotFound.js).
const archiveNotFound = createArchiveNotFoundState({ view, notice: userPreferenceNotice, watch })
let startupRouteNormalized = false
let restoreRequest = 0
async function restoreRoute(route, { restoring = true } = {}) {
  return navigation.run(async intent => {
    const request = ++restoreRequest
    primeArchiveRouteComponent(route.view)
    invalidateSongNavigation()
    invalidateHomeNavigation()
    invalidateIdolNavigation()
    invalidateUnitNavigation()
    invalidateGashaNavigation()
    invalidateCardNavigation()
    invalidateEventNavigation()
    invalidateStoryArchiveNavigation()
    invalidateMobileNavigation()
    invalidateStoryNavigation()
    invalidateResourceNavigation()
    loading.value = true
    loadingPurpose.value = route.view === 'player' ? 'story-playback' : 'archive-data'
    tracePlayer('route-restore', { view: route.view, directPlayer: isDirectScenarioEntry(route) })
    if (!isDirectScenarioEntry(route)) {
      legacyEntryStatus.value = ''
      route = normalizeStoryRoute(route)
      route = await prepareRouteData(route, () => intent.isCurrent() && request === restoreRequest)
      if (!route) return
    }
    const outcome = archiveNotFound.resolve(route)
    route = outcome.route
    if (navigation.isDisposed() || !intent.isCurrent() || request !== restoreRequest) return
    const pending = applyArchiveRoute(route, { restoring, intent })
    const expected = navigation.getRevision()
    await pending
    if (navigation.isDisposed() || expected !== navigation.getRevision()) return
    // Failed media preparation must not rewrite a deep link to an empty catalog.
    if (isDirectScenarioEntry(route) && playbackError.value) return
    archiveNotFound.show(outcome.decision)
    if (!startupRouteNormalized) {
      loading.value = false
      startupRouteNormalized = true
      writeArchiveRoute(currentArchiveRoute(), { replace: true })
    } else if (outcome.decision) writeArchiveRoute(currentArchiveRoute(), { replace: true })
    if (!restoring) writeArchiveRoute(currentArchiveRoute())
    adoptArchiveViewContext()
  }, { restoring: true })
}

onMounted(async () => {
  cardLayout.value = localStorageValue('sidem-archive-card-layout') === 'grid' ? 'grid' : 'compact'
  cardArtMode.value = localStorageValue('sidem-archive-card-art-mode') === 'framed' ? 'framed' : 'clean'
  loadIdolEntityTranslations().catch(error => {
    console.error('[EntityTranslations] Failed to load idols:', error)
  }).finally(() => { idolNamesSettled.value = true })
  archiveRouteReady = true
  // Listen before restoration: a newer history entry may finish before the
  // initial route's assets. Only its completion may finalize startup.
  removeArchivePopState = onArchivePopState(route => {
    restoreRoute(route).catch(error => {
      console.error('[ArchiveRoute] Failed to restore browser history:', error)
    })
  })
  removeSpineAnimationDebug = installSpineAnimationDebug()
  const startup = pendingPreReadyRoute
    ? { route: pendingPreReadyRoute, source: 'early-action' }
    : initialArchiveStartup
  if (startup.source === 'invalid-home-idol') {
    userPreferenceNotice.value = '之前选择的首页偶像当前不可用，请重新选择。'
  }
  if (isBootstrapRoute(startup.route) && !['song_catalog', 'song_detail', 'idol_detail', 'unit_catalog', 'unit_detail', 'seasonal_campaign', 'work_archive', 'idol_story_archive', 'mobile_archive', 'story_collection', 'story_detail', 'story_catalog', 'archive_status'].includes(startup.route.view) && !(startup.route.view === 'home' && startup.route.homeIdol)) loading.value = false
  try {
    await restoreRoute(startup.route)
    globalThis.__gsBoot?.mark('ready')
  } catch (error) {
    // A failed first read must not leave a blank page: the portal degrades gracefully offline.
    console.error('[ArchiveRoute] Failed to open the initial route:', error)
    if (view.value !== '__boot__') { globalThis.__gsBoot?.mark('ready'); return }
    loading.value = false
    userPreferenceNotice.value = '该页面暂时无法打开，已回到资料馆。'
    commitView('portal')
    globalThis.__gsBoot?.mark('ready')
  }
})

// App owns assembled catalogues only while their directory/detail is in use.
// The shared client keeps its independently bounded immutable-byte LRU.
watch(view,next=> {
  if(['player','reader'].includes(next))return
  for(const [catalog,detail,owners] of [
    [cardReadModelCatalog,cardReadModelDetail,['cards','card_detail','idols']],
    // The chart tool owns the song detail it shows and the catalogue its picker lists; LIVE lists the same
    // catalogue (and only asks for it when it is missing, before this post-flush sweep runs).
    [songReadModelCatalog,songReadModelDetail,['song_catalog','song_detail','chibi_stage','chart_lab','live']],
    [idolReadModelCatalog,idolReadModelDetail,['idol_detail','idols']],
    [unitReadModelCatalog,unitReadModelDetail,['unit_catalog','unit_detail']],
    [gashaReadModelCatalog,gashaReadModelDetail,['gashas','gasha_detail']],
    [eventReadModelCatalog,eventReadModelDetail,['event_catalog','event_detail']],
    [seasonalReadModelCatalog,seasonalReadModelDetail,['seasonal_campaign']],
    [workReadModelCatalog,workReadModelDetail,['work_archive']],
    [idolStoryReadModelCatalog,idolStoryReadModelDetail,['idol_story_archive']],
    [collectionReadModelCatalog,collectionReadModelDetail,['collection_catalog','story_collection']],
    [storyReadModelCatalog,null,['story_catalog']],
    [mobileIdolReadModelCatalog,mobileIdolReadModelDetail,['mobile_archive']],
    [mobileUnitReadModelCatalog,mobileUnitReadModelDetail,['mobile_archive']],
  ])if(!owners.includes(next)){catalog.value=null;if(detail)detail.value=null}
},{flush:'post'})

watch([filterQuery, currentSongScope, currentCardRarity, currentCardAttribute, currentCardAssetState, currentCardRelationState, currentGashaCategory, currentIdolUnitFilter, currentStoryDomain, currentStoryMode, currentStorySection, currentEventScope, currentStoryAvailability, currentStorySort, currentMobileMode, currentMobileScenarioId], () => {
  syncArchiveRoute({ replace: true, restoreView: false })
})

watch([portalScope, portalQuery, () => preferredArchiveIdol.value?.id], () => {
  if (view.value === 'portal' && !navigation.isRestoring()) { captureActiveArchiveView(); syncArchiveRoute({replace:true,restoreView:false}) }
})

watch([homeSelectedId, homeSelectedCue, homeSelectedCostume], () => {
  if (view.value === 'home') syncArchiveRoute({ replace: true, restoreView: false })
})

watch(homeSelectedId, handleHomeIdolChange)

watch([view, currentCharacterId], handleIdolDetailChange)

watch(cardLayout, layout => {
  setLocalStorageValue('sidem-archive-card-layout', layout)
})

// The home console and studio costume thumbnails are the collection's own images (the costumes catalogue, read once).
const homeCostumeImages = shallowRef(null)
watch(view, nextView => {
  if (!['home', 'picture_studio'].includes(nextView) || homeCostumeImages.value) return
  new DomainRepository(readModelClient, archiveBootstrap).catalog('costumes', { priority: 'background' })
    .then(rows => { homeCostumeImages.value = new Map(rows.map(row => [row.id, row.image || null])) })
    .catch(error => console.warn('[Home] Costume images unavailable:', error))
}, { immediate: true })

// The profile's 工作剧情 row: counts from the work read model, fetched after the profile is up.
const currentIdolWork = shallowRef(null)
watch(() => [view.value, currentCharacterId.value], ([nextView, idolCode]) => {
  if (nextView !== 'idol_detail' || !idolCode || currentIdolWork.value?.id === idolCode) return
  loadWorkSummary(idolCode).then(summary => {
    if (view.value === 'idol_detail' && currentCharacterId.value === idolCode) currentIdolWork.value = summary
  }).catch(error => console.warn('[WorkReadModel] Profile summary unavailable:', error))
}, { immediate: true })

watch(cardArtMode, mode => {
  setLocalStorageValue('sidem-archive-card-art-mode', mode)
})

watch(storyTranslationLocale, locale => {
  loadIdolEntityTranslations(locale).catch(error => {
    console.error('[EntityTranslations] Failed to reload idols:', error)
  })
})

onBeforeUnmount(() => {
  invalidateHomeNavigation()
  readModelClient.dispose()
  playbackController.dispose()
  navigation.dispose()
  removeArchivePopState?.()
  removeSpineAnimationDebug?.()
})
</script>

<style scoped>
#story-viewer {
  width: 100%; height: 100vh; height: 100dvh; min-height: 100%; color: #222;
  background: var(--gs-paper); overflow: hidden;
}
.player-trace-panel { position: fixed; z-index: 130; top: calc(72px + env(safe-area-inset-top, 0px)); right: 8px; max-width: calc(100vw - 16px); padding: 8px 12px; border: 1px solid #9abab7; border-radius: 8px; background: #f7faf9; color: #193c44; font: 13px/1.5 system-ui; }
.player-trace-panel button { min-height: 44px; }
.player-trace-panel pre { max-height: 45dvh; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
.playback-failure { position: fixed; top: 64px; width: min(480px, calc(100vw - 24px)); left: 50%; transform: translateX(-50%); z-index: 120; max-width: calc(100vw - 32px); margin: 0; padding: 12px 18px; border: 1px solid #e4b7b7; border-radius: 8px; background: #fff4f4; color: #7f3434; font: 14px/1.6 system-ui, sans-serif; overflow-wrap: anywhere; max-height: 60vh; overflow: auto; box-sizing: border-box; }
.playback-failure p { margin: 0 0 10px; }
.playback-failure-actions { display: flex; gap: 12px; }
.playback-failure button { white-space: nowrap; flex-shrink: 0; min-height: 44px; padding: 8px 16px; cursor: pointer; }
.preload-notice { position: fixed; top: 64px; left: 12px; z-index: 120; max-width: min(440px, calc(100vw - 24px)); max-height: 35vh; overflow: auto; box-sizing: border-box; padding: 10px 14px; border: 1px solid #d6b86b; border-radius: 8px; background: #fff8e6; color: #654d18; font: 14px/1.6 system-ui, sans-serif; overflow-wrap: anywhere; }
.preload-notice summary { cursor: pointer; min-height: 24px; }
.preload-notice p { margin: 8px 0; }
.preload-notice ul { margin: 0; padding-left: 20px; }
.shared-idol-story-shell { display: flex; flex-direction: column; height: 100%; overflow-x: hidden; overflow-y: auto; container: story-page / inline-size; background: var(--gs-paper); }
.story-pane-fade-enter-active { transition: opacity var(--gs-motion-feedback) var(--gs-ease-out); }
.story-pane-fade-leave-active { transition: opacity var(--gs-motion-feedback) var(--gs-ease-in); }
.story-pane-fade-enter-from, .story-pane-fade-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .story-pane-fade-enter-active, .story-pane-fade-leave-active { transition: none; }
}
</style>

<style>
/* Global reset: no page-level scrollbar */
html, body { margin: 0; padding: 0; height: 100%; overflow-x: hidden; overflow-y: hidden; }
/* iPad Safari can resolve 100dvh a few pixels short of the html box; the uncovered strip must be
   the archive's paper, not the browser's white. */
html, body { background: var(--gs-paper); }
*, *::before, *::after { box-sizing: border-box; }
#app { overflow-x: hidden; }
/* Non-archive source pages keep the existing non-blocking feedback semantics. */
.archive-route-pending-fallback {
  position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
  z-index: 1000; max-width: calc(100% - 32px); pointer-events: none;
  animation: gs-route-feedback-in 120ms ease-out var(--gs-pending-delay) both;
}
@keyframes gs-route-feedback-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .archive-route-pending-fallback { animation: none; }
}
</style>
