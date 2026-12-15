<template>
  <section class="external-story-navigation" data-archive-scroll-container>
    <template v-if="EXTERNAL_STORY_RESOURCES_ENABLED">
    <header class="resource-hero">
      <div>
        <h2>社区剧情</h2>
        <p>只收录已经与本地 GROWING STARS 剧情完成精确核对的原始投稿。</p>
      </div>
      <strong>{{ entries.length }} 条精确资源</strong>
    </header>

    <div v-if="entries.length" class="resource-grid">
      <article v-for="entry in entries" :key="entry.id" class="resource-card">
        <div class="resource-visual">
          <img v-if="entry.visualUrl" :src="entry.visualUrl" :alt="entry.title" />
          <BookOpen v-else :size="40" />
          <span>{{ entry.categoryLabel }}</span>
        </div>

        <div class="resource-copy">
          <small>{{ entry.contextLabel }}</small>
          <h3>{{ entry.title }}</h3>
          <dl>
            <div><dt>译制投稿</dt><dd>{{ entry.resource.uploader.name }}</dd></div>
            <div><dt>覆盖范围</dt><dd>{{ coverageLabel(entry.resource.translation.coverage) }}</dd></div>
            <div><dt>平台</dt><dd>Bilibili · {{ entry.resource.platform.bvid }}</dd></div>
          </dl>
        </div>

        <div class="resource-actions">
          <button @click="emit('open-internal', entry)">
            <BookOpen :size="16" />
            <span>在资料馆查看</span>
          </button>
          <a
            :href="entry.resource.platform.canonical_url"
            target="_blank"
            rel="noopener noreferrer external"
          >
            <ExternalLink :size="16" />
            <span>前往观看</span>
          </a>
        </div>
      </article>
    </div>

    <p v-else class="empty-state">当前没有通过精确关系校验的社区剧情。</p>

    <footer>
      <ShieldCheck :size="16" />
      <span>链接指向原投稿并显示 uploader；本站不镜像视频、字幕、封面或头像。</span>
    </footer>
    </template>
    <div v-else class="closed-resources">
      <p role="status">站外视频导航已暂时关闭。站内剧情仍可阅读和播放。</p>
      <button type="button" @click="emit('open-catalog')">前往站内剧情总览</button>
    </div>
  </section>
</template>

<script setup>
import { EXTERNAL_STORY_RESOURCES_ENABLED } from '../../../shared/deploy/ExternalStoryResourcePolicy.js'
import { BookOpen, ExternalLink, ShieldCheck } from '@lucide/vue'

defineProps({ entries: { type: Array, default: () => [] } })
const emit = defineEmits(['open-internal', 'open-catalog'])

function coverageLabel(coverage) {
  return ({
    'complete-story': '完整剧情',
    'complete-collection': '完整合集',
    partial: '部分覆盖',
    excerpt: '片段',
    unknown: '待确认',
  })[coverage] || coverage
}
</script>

<style scoped>
.external-story-navigation { container: external-resources / inline-size; height: 100%; overflow-x: hidden; overflow-y: auto; background: var(--gs-paper); color: var(--gs-ink); }
.resource-hero { display: flex; align-items: end; justify-content: space-between; gap: 24px; padding: 34px max(24px, calc((100% - 1120px) / 2)); border-bottom: 1px solid var(--gs-line); background: linear-gradient(135deg, var(--gs-hover) 0%, var(--gs-surface) 62%); }
.resource-hero h2 { margin: 5px 0 8px; font-size: 1.5rem; }
.resource-hero p { margin: 0; color: var(--gs-ink-2); font-size: var(--gs-text-ui); line-height: 1.7; }
.resource-hero > strong { flex: none; color: var(--gs-mint-ink); font-size: var(--gs-text-ui); }
.resource-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gs-space-5) var(--gs-space-6); padding: 24px max(24px, calc((100% - 1120px) / 2)); }
.resource-card { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 0 var(--gs-space-4); padding-bottom: var(--gs-space-3); border-bottom: 1px solid var(--gs-line); }
.resource-visual { position: relative; display: grid; place-items: center; min-height: 145px; overflow: hidden; border-radius: var(--gs-radius-media); color: var(--gs-mint-ink); }
.resource-visual img { width: 100%; height: 100%; object-fit: contain; }
.resource-visual > span { position: absolute; left: 8px; bottom: 8px; padding: 4px 7px; border-radius: 3px; background: rgba(28, 49, 53, .82); color: var(--gs-surface); font-size: var(--gs-text-caption); font-weight: var(--gs-weight-bold); }
.resource-copy { min-width: 0; padding: var(--gs-space-2) 0; }
.resource-copy > small { color: var(--gs-mint-ink); font-size: var(--gs-text-caption); font-weight: 700; }
.resource-copy h3 { margin: 5px 0 12px; font-size: var(--gs-text-body); line-height: 1.45; }
.resource-copy dl { margin: 0; }
.resource-copy dl div { display: grid; grid-template-columns: 60px minmax(0, 1fr); gap: 7px; padding: 4px 0; font-size: var(--gs-text-caption); }
.resource-copy dt { color: var(--gs-ink-3); }.resource-copy dd { overflow-wrap: anywhere; margin: 0; color: var(--gs-ink-2); }
.resource-actions { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: var(--gs-space-5); }
.resource-actions button, .resource-actions a { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: var(--gs-control-touch); padding: 0; border: 0; background: none; color: var(--gs-mint-ink); cursor: pointer; font: inherit; font-size: var(--gs-text-caption); font-weight: 700; text-decoration: none; }
.resource-actions button:hover, .resource-actions a:hover { background: var(--gs-hover); color: var(--gs-mint-ink); }
.empty-state { margin: 40px auto; color: var(--gs-ink-3); text-align: center; }
footer { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 20px 30px; color: var(--gs-ink-3); font-size: var(--gs-text-caption); }
@container external-resources (max-width: 840px) { .resource-grid { grid-template-columns: 1fr; }.resource-card { grid-template-columns: 130px minmax(0, 1fr); } }
@container external-resources (max-width: 520px) { .resource-hero { align-items: start; flex-direction: column; padding: 24px 14px; }.resource-grid { padding: 14px 10px; }.resource-card { grid-template-columns: 105px minmax(0, 1fr); }.resource-copy { padding: var(--gs-space-1) 0; }.resource-copy h3 { font-size: var(--gs-text-ui); }.resource-copy dl div { grid-template-columns: 52px minmax(0, 1fr); } }
.closed-resources { margin:var(--gs-space-6) auto; max-width:42em; padding:var(--gs-space-6); background:var(--gs-current-bg); box-shadow:var(--gs-current-shadow); border-radius:var(--gs-radius-panel); }
.closed-resources p { margin:0 0 var(--gs-space-4); color:var(--gs-ink-2); line-height:1.7; }
.closed-resources button { min-height:var(--gs-control-touch); padding:0 var(--gs-space-4); background:var(--gs-action-bg); color:var(--gs-action-ink); border:0; border-radius:var(--gs-radius-control); font:inherit; cursor:pointer; }
.closed-resources button:focus-visible { outline:var(--gs-focus-ring) solid var(--gs-mint); outline-offset:var(--gs-focus-offset); }
</style>
