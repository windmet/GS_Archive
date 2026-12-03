<template>
  <section class="translation-audit" aria-labelledby="translation-audit-title">
    <header class="audit-heading">
      <div>
        <h3 id="translation-audit-title">翻译与校对进度</h3>
        <p>{{ audit.scope }}</p>
      </div>
      <button type="button" class="audit-export" @click="exportSummary">导出审计摘要 JSON</button>
    </header>

    <div class="translation-summary" aria-label="译文汇总指标">
      <div class="summary-chip">
        <span>通用词条（去重 / 引用）</span>
        <strong>{{ audit.general.unique.toLocaleString() }} / {{ audit.general.references.toLocaleString() }}</strong>
        <small v-if="audit.general.orphans || audit.general.unpublished">
          孤立 {{ audit.general.orphans }} · 未发布 {{ audit.general.unpublished }}
        </small>
        <small v-else>翻译记忆 {{ audit.general.memory.toLocaleString() }} 条已同步</small>
      </div>
      <div class="summary-chip">
        <span>剧情阅读单元</span>
        <strong>{{ audit.reader.units.toLocaleString() }} 句</strong>
        <small>覆盖 {{ audit.reader.documents.toLocaleString() }} 篇阅读文档</small>
      </div>
      <div class="summary-chip">
        <span>校对完成比</span>
        <strong>{{ reviewedPercent }}%</strong>
        <small>已校对 {{ reviewedTotal.toLocaleString() }} / 总计 {{ allTotal.toLocaleString() }}</small>
      </div>
      <div v-if="audit.gasha" class="summary-chip">
        <span>卡池名称补录</span>
        <strong>{{ audit.gasha.translation_names }} 个名称</strong>
        <small>{{ audit.gasha.supplemental_groups }} 条来自道具反查（{{ audit.gasha.unlinked_selection_tickets }} 种自选券待绑定）</small>
      </div>
    </div>

    <div class="audit-legend">
      <span v-for="(label, key) in statuses" :key="key" :class="key">{{ label }}</span>
    </div>

    <nav class="audit-scopes" aria-label="翻译审计范围">
      <button v-for="item in scopes" :key="item.id" type="button" :aria-pressed="scope === item.id" @click="scope = item.id; selectedDomain = ''">
        {{ item.label }}
      </button>
    </nav>

    <div class="audit-groups">
      <button v-for="group in scopedGroups" :key="group.id" type="button" class="audit-group" :aria-pressed="selectedDomain === group.id" @click="openGroup(group.id)">
        <span class="audit-group-label">{{ group.label }}</span>
        <span class="audit-bar" aria-hidden="true">
          <span v-for="key in ['reviewed', 'final', 'draft', 'stale', 'missing']" :key="key" :class="key" :style="{ width: `${group.total ? (group[key] / group.total) * 100 : 0}%` }" />
        </span>
        <strong>{{ (((group.draft + group.reviewed + group.final) / Math.max(1, group.total)) * 100).toFixed(1) }}% 已译</strong>
        <small>
          {{ group.reviewed + group.final }} 已校对 / {{ group.total.toLocaleString() }} 条
          <span v-if="group.stale"> · {{ group.stale }} 条待重查</span>
          <span v-if="group.uncertain"> · {{ group.uncertain }} 项待定术语</span>
        </small>
      </button>
    </div>

    <details v-if="audit.pending?.length" class="pending-list">
      <summary>待补录与未纳入统计项目（{{ audit.pending.length }} 项）</summary>
      <ul class="audit-pending">
        <li v-for="entry in audit.pending" :key="entry.id">
          <strong>{{ entry.label }}</strong>
          <template v-if="entry.total != null"> · {{ entry.total.toLocaleString() }} 条</template>
          <span>：{{ entry.note }}</span>
        </li>
      </ul>
    </details>

    <div v-if="selectedDomain" class="audit-review">
      <div class="audit-heading">
        <h4>{{ selectedLabel }} · 逐条校对清单</h4>
        <button type="button" class="audit-close" @click="selectedDomain = ''">收起清单</button>
      </div>
      <p v-if="busy" role="status" class="review-status">正在读取校对清单…</p>
      <p v-if="error" role="alert" class="review-error">
        {{ error }} <button type="button" @click="openGroup(selectedDomain)">重试</button>
      </p>
      <template v-if="!busy && !error">
        <div class="audit-filters">
          <label class="audit-search">
            <span>搜索</span>
            <input v-model="query" type="search" placeholder="筛选原文、译文或来源 key…" aria-label="查找原文、译文或来源" />
          </label>
          <GsFilterMenu v-model="status" label="状态" neutral="" :options="statusFilterOptions" />
          <GsFilterMenu v-if="!isStory && batches.length" v-model="batch" label="批次" neutral="" :options="batchFilterOptions" />
        </div>
        <p class="review-meta">
          共 {{ filtered.length.toLocaleString() }} 条
          <span v-if="isStory"> · 点击链接可在阅读器中逐行核对。</span>
          <span v-else> · 同域内相同原文共享一条译文记录。</span>
        </p>
        <ol class="audit-entries">
          <li v-for="row in visible" :key="row.key || row.id">
            <template v-if="isStory">
              <strong>{{ row.title }}</strong>
              <p>{{ row.reviewed + row.final }} 已校对 · {{ row.draft }} 初译 · {{ row.missing }} 缺译 · {{ row.stale }} 原文变更 / 共 {{ row.total }} 句</p>
              <a :href="row.url">打开阅读页</a>
              <details>
                <summary>文档标识</summary>
                <code>{{ row.id }}</code>
                <p>{{ row.sourceHash }}</p>
              </details>
            </template>
            <template v-else>
              <div class="audit-text-pair">
                <p lang="ja"><small>日文原文</small>{{ row.source }}</p>
                <p lang="zh-CN"><small>{{ statuses[row.status] }}<template v-if="row.batch"> · {{ row.batch }}</template></small>{{ row.translation || '尚无译文' }}</p>
              </div>
              <p v-if="row.notes.length" class="audit-note">{{ row.notes.join('；') }}</p>
              <details>
                <summary>引用位置（{{ row.references.length }} 处）与译文记录</summary>
                <p>{{ row.translator }} · {{ row.decision || '初译待校对' }}</p>
                <code>{{ row.key }}</code>
                <ul>
                  <li v-for="ref in row.references" :key="`${ref.id}:${ref.field}`">{{ ref.kind }} · {{ ref.id }} · {{ ref.field }}</li>
                </ul>
              </details>
            </template>
          </li>
        </ol>
        <nav v-if="filtered.length > 25" class="audit-pagination" aria-label="校对清单分页">
          <button type="button" :disabled="!page" @click="page--">上一页</button>
          <span>{{ page + 1 }} / {{ Math.ceil(filtered.length / 25) }}</span>
          <button type="button" :disabled="(page + 1) * 25 >= filtered.length" @click="page++">下一页</button>
        </nav>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, shallowRef, watch } from 'vue'
import GsFilterMenu from '../gs/GsFilterMenu.vue'
import audit from '../../../config/translation-audit/summary.json'

const loaders = import.meta.glob('../../../config/translation-audit/general-*.json', { import: 'default' })
const statuses = { draft: '初译待校', reviewed: '已校对', final: '终稿', missing: '缺译', stale: '原文变化待重查' }
const scopes = [
  { id: 'general', label: '通用资料' },
  { id: 'story', label: '剧情文本' },
  { id: 'ui', label: '界面与人名' },
]

const allTotal = audit.groups.reduce((sum, g) => sum + (g.total || 0), 0)
const reviewedTotal = audit.groups.reduce((sum, g) => sum + (g.reviewed || 0) + (g.final || 0), 0)
const reviewedPercent = allTotal ? ((reviewedTotal / allTotal) * 100).toFixed(1) : '0.0'

const scope = ref('general')
const scopedGroups = computed(() =>
  audit.groups.filter((g) =>
    scope.value === 'story'
      ? g.id.startsWith('story:')
      : scope.value === 'ui'
        ? g.id === 'ui' || g.id.startsWith('entity-')
        : !g.id.startsWith('story:') && g.id !== 'ui' && !g.id.startsWith('entity-'),
  ),
)

const selectedDomain = ref('')
const query = ref('')
const status = ref('')
const batch = ref('')
const page = ref(0)
const busy = ref(false)
const error = ref('')
const general = shallowRef([])
const stories = shallowRef([])

const isStory = computed(() => selectedDomain.value.startsWith('story:'))
const selectedLabel = computed(() => audit.groups.find((g) => g.id === selectedDomain.value)?.label || '')
const rows = computed(() => (isStory.value ? stories.value.filter((r) => r.domain === selectedDomain.value) : general.value.filter((r) => r.kind === selectedDomain.value)))
const batches = computed(() => [...new Set(rows.value.map((r) => r.batch).filter(Boolean))])

const statusFilterOptions = computed(() => [
  { value: '', label: '全部状态' },
  ...Object.entries(statuses).map(([value, label]) => ({ value, label })),
  { value: 'uncertain', label: '待定术语' },
])
const batchFilterOptions = computed(() => [
  { value: '', label: '全部批次' },
  ...batches.value.map((id) => ({ value: id, label: id })),
])

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return rows.value.filter(
    (r) =>
      (!batch.value || r.batch === batch.value) &&
      (!status.value || (isStory.value ? r[status.value] > 0 : status.value === 'uncertain' ? r.decision === 'uncertain' : r.status === status.value)) &&
      (!q || JSON.stringify(r).toLowerCase().includes(q)),
  )
})
const visible = computed(() => filtered.value.slice(page.value * 25, (page.value + 1) * 25))
watch([query, status, batch, selectedDomain], () => {
  page.value = 0
})

let request = 0
async function openGroup(id) {
  const turn = ++request
  selectedDomain.value = id
  query.value = ''
  status.value = ''
  batch.value = ''
  error.value = ''
  busy.value = true
  try {
    if (id.startsWith('story:')) {
      if (!stories.value.length) {
        const value = (await import('../../../config/translation-audit/stories.json')).default
        if (turn === request) stories.value = value
      }
    } else {
      const value = await loaders[`../../../config/translation-audit/general-${id}.json`]()
      if (turn === request) general.value = value
    }
  } catch {
    if (turn === request) error.value = '校对清单载入失败。'
  } finally {
    if (turn === request) busy.value = false
  }
}

function exportSummary() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(audit, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'GS_Archive_translation_audit.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<style scoped>
.translation-audit {
  margin: var(--gs-space-5) 0;
  padding: var(--gs-space-6);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-panel);
  background: var(--gs-surface);
  color: var(--gs-ink);
  font-size: var(--gs-text-ui);
}
.audit-heading {
  display: flex;
  gap: var(--gs-space-3);
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}
.audit-heading h3,
.audit-heading h4 {
  margin: 0;
  font-size: var(--gs-text-subtitle);
  font-weight: var(--gs-weight-semibold);
}
.audit-heading p {
  margin: var(--gs-space-1) 0 0;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  line-height: 1.6;
}
.translation-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--gs-space-3);
  margin: var(--gs-space-5) 0 var(--gs-space-4);
}
.summary-chip {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-1);
  padding: var(--gs-space-3) var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
}
.summary-chip span {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
.summary-chip strong {
  color: var(--gs-ink);
  font-size: var(--gs-text-subtitle);
  font-weight: var(--gs-weight-bold);
  font-variant-numeric: tabular-nums;
}
.summary-chip small {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
.audit-export,
.audit-close,
.audit-pagination button {
  min-height: var(--gs-control-normal);
  padding: 0 var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  cursor: pointer;
}
.audit-legend {
  display: flex;
  gap: var(--gs-space-4);
  flex-wrap: wrap;
  margin: var(--gs-space-4) 0;
  font-size: var(--gs-text-meta);
  color: var(--gs-ink-2);
}
.audit-legend > span::before {
  content: '';
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: var(--gs-radius-media);
  background: var(--tone);
  margin-right: var(--gs-space-1);
}
.draft { --tone: var(--gs-attr-passion); }
.reviewed,
.final { --tone: var(--gs-mint); }
.missing { --tone: var(--gs-line); }
.stale { --tone: var(--gs-critical); }
.audit-scopes {
  display: flex;
  gap: var(--gs-space-2);
  flex-wrap: wrap;
  margin-bottom: var(--gs-space-4);
}
.audit-scopes button {
  min-height: var(--gs-control-compact);
  padding: 0 var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-pill);
  background: transparent;
  color: var(--gs-ink-2);
  font: inherit;
  font-size: var(--gs-text-ui);
  cursor: pointer;
}
.audit-scopes button[aria-pressed='true'] {
  background: var(--gs-selected-bg);
  border-color: var(--gs-selected-line);
  color: var(--gs-selected-ink);
  font-weight: var(--gs-weight-semibold);
}
.audit-groups {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--gs-space-2);
}
.audit-group {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: var(--gs-space-2);
  padding: var(--gs-space-3) var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.audit-group[aria-pressed='true'] {
  border-color: var(--gs-selected-line);
  background: var(--gs-mint-wash);
}
.audit-group-label {
  font-weight: var(--gs-weight-semibold);
}
.audit-group strong {
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-medium);
  font-variant-numeric: tabular-nums;
}
.audit-group small {
  grid-column: 1 / -1;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
.audit-bar {
  display: flex;
  height: 5px;
  border-radius: var(--gs-radius-media);
  overflow: hidden;
  grid-column: 1 / -1;
  grid-row: 2;
  background: var(--gs-line);
}
.audit-bar > span {
  background: var(--tone);
}
.pending-list {
  margin-top: var(--gs-space-4);
  padding-top: var(--gs-space-3);
  border-top: 1px solid var(--gs-line);
}
.pending-list summary {
  min-height: var(--gs-control-normal);
  padding: var(--gs-space-2) 0;
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
.audit-pending {
  margin: var(--gs-space-2) 0 0;
  padding-left: var(--gs-space-5);
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  line-height: 1.7;
}
.audit-review {
  margin-top: var(--gs-space-5);
  padding-top: var(--gs-space-5);
  border-top: 1px solid var(--gs-line);
}
.audit-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--gs-space-3);
  margin: var(--gs-space-4) 0;
}
.audit-search {
  position: relative;
  flex: 1 1 220px;
  min-width: 0;
}
.audit-search > span {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.audit-search input {
  width: 100%;
  box-sizing: border-box;
  height: var(--gs-control-compact);
  padding: 0 var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-field);
  background: var(--gs-paper);
  color: var(--gs-ink);
  font: inherit;
  font-size: var(--gs-text-ui);
}
.review-meta,
.review-status {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}
.review-error {
  color: var(--gs-critical);
  font-size: var(--gs-text-meta);
}
.audit-entries {
  list-style: none;
  padding: 0;
  margin: 0;
}
.audit-entries > li {
  padding: var(--gs-space-4) 0;
  border-bottom: 1px solid var(--gs-line);
}
.audit-entries > li a {
  display: inline-block;
  margin-top: var(--gs-space-1);
  color: var(--gs-mint-ink);
  font-size: var(--gs-text-meta);
}
.audit-text-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--gs-space-5);
}
.audit-text-pair p {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.6;
}
.audit-text-pair small {
  display: block;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
  margin-bottom: var(--gs-space-1);
}
.audit-entries details {
  margin-top: var(--gs-space-2);
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
  overflow-wrap: anywhere;
}
.audit-entries summary {
  cursor: pointer;
}
.audit-note {
  margin: var(--gs-space-2) 0 0;
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
}
.audit-pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: var(--gs-space-3);
  margin-top: var(--gs-space-4);
}
.audit-pagination button:disabled {
  opacity: 0.45;
  cursor: default;
}
.translation-audit :is(button, input, summary, a):focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}
@media (hover: hover) {
  .audit-export:hover,
  .audit-close:hover,
  .audit-scopes button:hover,
  .audit-group:hover,
  .audit-pagination button:not(:disabled):hover {
    background: var(--gs-hover);
  }
}
@media (max-width: 760px) {
  .translation-audit {
    padding: var(--gs-space-4);
  }
  .audit-groups,
  .audit-text-pair {
    grid-template-columns: minmax(0, 1fr);
  }
  .audit-search {
    flex: 1 1 100%;
  }
  .audit-search input {
    height: var(--gs-control-touch);
    font-size: var(--gs-text-subtitle);
  }
}
</style>
