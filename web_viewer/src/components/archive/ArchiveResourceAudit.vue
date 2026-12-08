<template>
  <section class="resource-audit" aria-label="资源与资产概览">
    <header class="audit-top">
      <div>
        <h2>资源与资产概览</h2>
        <p class="audit-subtitle">{{ audit.scope }} · 最近统计 {{ formatDate(audit.auditedAt) }}</p>
      </div>
      <span class="audit-tag">本地工作区快照</span>
    </header>

    <div class="health-grid" aria-label="关键状态摘要">
      <article class="health-card">
        <span>主数据目录</span>
        <strong>{{ idolCount }} 位偶像 · {{ cardCount }} 张卡片</strong>
        <small>衣装 {{ costumeCount }} 套 · 阅读文档 {{ readerCount }} 篇</small>
      </article>
      <article class="health-card" :class="{ 'is-warn': chartIssues > 0 }">
        <span>谱面文件校验</span>
        <strong>{{ chartHealthy }} / {{ audit.chartIntegrity.files }} 完整</strong>
        <small v-if="chartIssues === 0">全部谱面与清单元信息及哈希一致</small>
        <small v-else>缺失 {{ audit.chartIntegrity.missing }} 个 · 哈希变化 {{ audit.chartIntegrity.changed }} 个</small>
      </article>
      <article class="health-card">
        <span>本地素材库（public/assets）</span>
        <strong>{{ formatGb(audit.localAssets.bytes) }}</strong>
        <small>共 {{ audit.localAssets.files.toLocaleString() }} 个静态文件</small>
      </article>
      <article class="health-card" :class="{ 'is-warn': audit.storage && !audit.storage.belowLimit }">
        <span>R2 预览存储桶</span>
        <strong>{{ audit.storage ? `${formatGb(audit.storage.bytes)} / ${formatGb(audit.storage.limitBytes)}` : '暂未核对' }}</strong>
        <small v-if="audit.storage">
          已用 {{ storagePercent }}% · 核对于 {{ formatDate(audit.storage.checkedAt) }}
        </small>
        <small v-else>运行 npm run audit:resources:r2 可刷新线上桶容量</small>
        <div v-if="audit.storage" class="storage-track" aria-hidden="true">
          <span :style="{ width: `${Math.min(100, storagePercent)}%` }" />
        </div>
      </article>
    </div>

    <dl class="resource-counts" aria-label="主数据条目计数">
      <div v-for="row in audit.counts" :key="row.label">
        <dt>{{ row.label }}</dt>
        <dd>{{ row.count.toLocaleString() }}</dd>
      </div>
    </dl>

    <section v-if="audit.supplements?.length" class="supplements" aria-labelledby="supplements-title">
      <div class="supplements-head">
        <h3 id="supplements-title">补录数据源</h3>
        <span v-if="pendingCount">{{ pendingCount }} 项待读模型上线</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>数据源</th>
            <th>规模</th>
            <th>接入页面</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in audit.supplements" :key="row.id">
            <td>
              <strong>{{ row.label }}</strong>
              <small>{{ row.detail }}</small>
              <code>{{ row.source }}</code>
            </td>
            <td class="cell-num">{{ row.count.toLocaleString() }} {{ row.unit }}</td>
            <td>{{ row.surface }}</td>
            <td>
              <span :class="['supplement-state', row.state]">{{ states[row.state] || row.state }}</span>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="audit.supplementsUnavailable?.length" class="audit-note">
        当前目录未包含 {{ audit.supplementsUnavailable.length }} 个可选补录文件：{{ audit.supplementsUnavailable.join('、') }}
      </p>
    </section>

    <details class="audit-details">
      <summary>本地素材分类明细与源码校验指纹</summary>
      <div class="details-body">
        <table>
          <thead>
            <tr>
              <th>素材目录</th>
              <th>文件数</th>
              <th>占用体积</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, key) in audit.localAssets.groups" :key="key">
              <td>{{ key }}</td>
              <td>{{ row.files.toLocaleString() }}</td>
              <td>{{ formatGb(row.bytes) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="audit.localAssets.unavailable.length" class="audit-note">
          跳过未读取路径：{{ audit.localAssets.unavailable.join('、') }}
        </p>
        <div class="source-list">
          <p class="source-digest">校验指纹：<code>{{ audit.sourceDigest }}</code></p>
          <ul>
            <li v-for="source in audit.sources" :key="source.file">
              <code>{{ source.file }}</code>
            </li>
          </ul>
        </div>
      </div>
    </details>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import audit from '../../../config/resource-audit.json'

const formatDate = value =>
  new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
const formatGb = bytes => `${(Number(bytes || 0) / 1e9).toFixed(2)} GB`
const countOf = prefix => (audit.counts.find(row => row.label.startsWith(prefix))?.count || 0).toLocaleString()

const idolCount = countOf('偶像')
const cardCount = countOf('卡片资料')
const costumeCount = countOf('衣装资料')
const readerCount = countOf('阅读文档')

const chartIssues = (audit.chartIntegrity?.missing || 0) + (audit.chartIntegrity?.changed || 0)
const chartHealthy = (audit.chartIntegrity?.files || 0) - chartIssues

const storagePercent = computed(() => {
  if (!audit.storage?.limitBytes) return 0
  return Math.round((audit.storage.bytes / audit.storage.limitBytes) * 1000) / 10
})

const pendingCount = (audit.supplements || []).filter(row => row.state !== 'live').length
const states = { live: '已接入页面', 'pending-release': '待读模型重建' }
</script>

<style scoped>
.resource-audit {
  padding: var(--gs-space-6);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-panel);
  background: var(--gs-surface);
  color: var(--gs-ink);
  font-size: var(--gs-text-ui);
  line-height: 1.6;
}
.audit-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--gs-space-3);
}
.audit-top h2 {
  margin: 0;
  font-size: var(--gs-text-title);
  font-weight: var(--gs-weight-bold);
}
.audit-subtitle {
  margin: var(--gs-space-1) 0 0;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}
.audit-tag {
  padding: var(--gs-space-1) var(--gs-space-3);
  border-radius: var(--gs-radius-control);
  background: var(--gs-mint-wash);
  color: var(--gs-mint-ink);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-semibold);
}
.health-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--gs-space-3);
  margin: var(--gs-space-5) 0;
}
.health-card {
  display: flex;
  flex-direction: column;
  gap: var(--gs-space-1);
  min-width: 0;
  padding: var(--gs-space-4);
  border: 1px solid var(--gs-line);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
}
.health-card.is-warn {
  border-color: var(--gs-critical);
}
.health-card > span {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}
.health-card > strong {
  color: var(--gs-ink);
  font-size: var(--gs-text-subtitle);
  font-weight: var(--gs-weight-bold);
  font-variant-numeric: tabular-nums;
}
.health-card.is-warn > strong {
  color: var(--gs-critical);
}
.health-card > small {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
.storage-track {
  height: 5px;
  margin-top: var(--gs-space-1);
  border-radius: var(--gs-radius-pill);
  background: var(--gs-line);
  overflow: hidden;
}
.storage-track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--gs-mint);
}
.resource-counts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(136px, 1fr));
  gap: var(--gs-space-3);
  margin: 0 0 var(--gs-space-5);
}
.resource-counts > div {
  padding: var(--gs-space-3) var(--gs-space-4);
  border-radius: var(--gs-radius-control);
  background: var(--gs-paper);
}
.resource-counts dt {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
}
.resource-counts dd {
  margin: var(--gs-space-1) 0 0;
  font-size: var(--gs-text-section);
  font-weight: var(--gs-weight-bold);
  font-variant-numeric: tabular-nums;
}
.supplements {
  padding-top: var(--gs-space-5);
  border-top: 1px solid var(--gs-line);
}
.supplements-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--gs-space-3);
  margin-bottom: var(--gs-space-3);
}
.supplements h3 {
  margin: 0;
  font-size: var(--gs-text-subtitle);
  font-weight: var(--gs-weight-semibold);
}
.supplements-head > span {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}
.resource-audit table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: var(--gs-text-ui);
}
.resource-audit th,
.resource-audit td {
  padding: var(--gs-space-3) var(--gs-space-2);
  border-bottom: 1px solid var(--gs-line);
  vertical-align: top;
}
.resource-audit th {
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
  font-weight: var(--gs-weight-medium);
}
.cell-num {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.supplements td small,
.supplements td code {
  display: block;
  margin-top: 2px;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-caption);
  overflow-wrap: anywhere;
}
.supplement-state {
  display: inline-block;
  padding: 2px var(--gs-space-2);
  border-radius: var(--gs-radius-media);
  background: var(--gs-mint-wash);
  color: var(--gs-mint-ink);
  font-size: var(--gs-text-caption);
  white-space: nowrap;
}
.supplement-state.pending-release {
  background: var(--gs-paper);
  color: var(--gs-ink-2);
  box-shadow: inset 0 0 0 1px var(--gs-rule);
}
.audit-note {
  margin: var(--gs-space-3) 0 0;
  color: var(--gs-ink-3);
  font-size: var(--gs-text-meta);
}
.audit-details {
  margin-top: var(--gs-space-5);
  border-top: 1px solid var(--gs-line);
}
.audit-details summary {
  min-height: var(--gs-control-normal);
  padding: var(--gs-space-3) 0;
  color: var(--gs-mint-ink);
  font-size: var(--gs-text-ui);
  font-weight: var(--gs-weight-semibold);
  cursor: pointer;
}
.audit-details summary:focus-visible {
  outline: var(--gs-focus-ring) solid var(--gs-mint);
  outline-offset: var(--gs-focus-offset);
}
.details-body {
  display: grid;
  gap: var(--gs-space-4);
  padding-bottom: var(--gs-space-2);
}
.source-digest {
  margin: 0 0 var(--gs-space-2);
  color: var(--gs-ink-2);
  font-size: var(--gs-text-meta);
}
.source-list code {
  font-size: var(--gs-text-caption);
  overflow-wrap: anywhere;
}
.source-list ul {
  margin: 0;
  padding-left: var(--gs-space-5);
  color: var(--gs-ink-3);
}
@media (max-width: 1100px) {
  .health-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 760px) {
  .resource-audit {
    padding: var(--gs-space-4);
  }
  .health-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .resource-counts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .supplements thead {
    display: none;
  }
  .supplements tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--gs-space-1) var(--gs-space-3);
    padding: var(--gs-space-3) 0;
    border-bottom: 1px solid var(--gs-line);
  }
  .supplements td {
    padding: 0;
    border: 0;
  }
  .supplements td:first-child {
    grid-column: 1 / -1;
  }
}
</style>
