# Galgame / SideM 怪文书编辑器（`/maker/`）二期交接文档

日期：2026-12-03  
前置基线：第一阶段（开发者仪表盘 `/status/` 重写、双模式 `Spine 实验室`（正比立绘 + 舞台小人）以及可复用正比立绘目录与舞台预览组件）已在分支 `portal/20261201-archive-reader` 完成并验证。  
适用对象：下一阶段负责设计与实现 `/maker/` 二创短剧工作台的开发代理或维护者。

---

## 一、已拍板产品决策（`/grill-me` 结论）

以下关键产品与工程边界已与站长对齐，二期可直接按此规格展开，无需重复征询大方向：

1. **投入档位：L2 可玩短剧编辑器（纯前端，零后端维护）**
   - 相比静态拼图器（L1），支持完整分镜编辑 + 实时调用站内剧情引擎试播 + 分支选项。
   - 相比录屏/云端平台（L3），不引入后端投稿服务或 FFmpeg/WebCodecs 视频转码，保持纯粹静态前端站点定位。
2. **部署与仓内架构：同仓懒加载独立工具页（`/maker/`）**
   - 与 [PictureStudio.vue](../../src/components/archive/PictureStudio.vue)（`/studio/`）、`LIVE` 同级，挂载为独立动态异步路由，**零资产复制、零多仓同步成本**，首屏 JS 体积零增长。
   - 页面顶栏与导出口须在视觉上明确标注「**二创工作台**」，与官方资料馆考据内容清晰区隔。
3. **创作体验：增量继承分镜模式（Incremental Inheritance）**
   - 新增一幕时，自动沿用上一幕的背景、色彩滤镜、BGM 与场上角色站位/服装/状态，创作者只需填写台词并修改「本幕发生变化的项」。
4. **首版（MVP）素材与功能边界**
   - **视觉**：全部 49 位偶像与 NPC 的 728 套正比 Spine 立绘（左/中/右站位、入退场、全量动作、表情、颈部姿态、脸红 `cheek` / 汗滴 `swet` 特效、说话高亮/暗态）、399 张原作背景、4 种原生 `ColorFilter` 色彩矩阵滤镜。
   - **音频**：站内现有 BGM 与音效（SE）；**暂不接入官方角色语音关键词检索与拼接**。
   - **剧本结构**：支持自定义说话人名（如「制作人」「山村 賢」「社长」「？？？」）、旁白、2–3 项分支选择跳转。
   - **导出与分享**：
     1. 自动草稿保存在本地浏览器 IndexedDB（支持多作品列表管理）。
     2. `.json` 工程文件导入/导出（他人拖入 `/maker/` 即可直接游玩或二改）。
     3. 单幕 16:9 原作风 PNG 截图导出，以及多幕拼接**连环画长图**导出。
     4. 提供可开关的「**二创预览**」角标/水印选项（默认开启）。

---

## 二、一期已沉淀的可复用资产与地基

整个二创短剧底层 **约 80% 的核心运行能力已经就位**，二期重点只在「编辑态文档模型 + 编译器 + 三栏工作台 UI + 导出器」：

| 已有能力 | 对应文件 | 二期用法 |
| --- | --- | --- |
| **正比 Spine 全量目录 & 解析器** | [portraitSpineCatalog.js](../../src/core/portraitSpineCatalog.js)、[portraitSpineCatalog.json](../../src/data/portraitSpineCatalog.json) | 直接提供 728 个模型 ID、399 张背景 ID、按角色分组、模型轨分类（`motion / face / neck / lip`） |
| **正比 Spine 渲染与选择器模式** | [SpinePortraitLab.vue](../../src/components/archive/SpinePortraitLab.vue) | 已验证 `ArchivePersonPicker` + `GsFilterMenu` + `loadAndCreateSpine` + `SPINE_TRACK` + `neckOverlayAnimation` + `faceEffectSlots` 联动逻辑，可抽出选角/动作/表情检视子面板共用 |
| **完整剧情播放器内核** | [StoryViewer.vue](../../src/core/StoryViewer.vue) | 支持直接传入内存中的 `:scenario-json` 对象（配合 `preview-only` 或正常游玩模式）完成全屏演出，无需请求 `/compiled/` |
| **剧情舞台与对话框组件** | [SpineStage.vue](../../src/components/SpineStage.vue)、[AdvUI.vue](../../src/components/AdvUI.vue) | 原版正比多角色同台调度、说话高亮、退场、姓名牌与对话框 |
| **原生色彩矩阵滤镜** | [ColorFilter.js](../../shared/story/ColorFilter.js)、[PictureStudioPolicy.mjs](../../src/core/PictureStudioPolicy.mjs) | `sepia` / `sepia_light` / `gray` / `mono` 矩阵与 Pixi/SVG 滤镜一致 |
| **音乐 / 音效与资源寻址** | [AssetResolver.js](../../src/utils/AssetResolver.js) | `getBgUrl`、`getBgmUrl`、`getSeUrl`、`getSpineAtlasUrl`、`getSpineSkelUrl` 统一处理本地与 R2 路径 |
| **Pixi 画布导出经验** | [PictureStudio.vue](../../src/components/archive/PictureStudio.vue)、[StudioCompositionStage.js](../../src/core/StudioCompositionStage.js) | 可参考其高分屏导出限流与 PNG 下载交互 |

> **注意核对清单**：动手实现编译器前，请先阅读 [StoryViewer.vue](../../src/core/StoryViewer.vue) 和 `SpineStage.vue` 消费 `compiledData.steps` 的实际字段格式（如 `step_id`、`type: 'adv' | 'choice'`、`dialogue`、`characters` / `idols`、`bg`、`bgm`、`se`、`branch_choices`），以代码实际解析字段为准，不要凭印象猜测 schema。

---

## 三、技术架构设计建议

### 1. 编辑态文档模型：`MakerDocumentV1`（增量继承模型）

建议新建纯 JS 模块 `web_viewer/src/core/maker/MakerDocument.js`：

```js
// 单个角色槽位补丁：未提供的字段继承上一幕状态；action='leave' 表示本幕退场
// slot: 'left' | 'center' | 'right'
const exampleScene = {
  id: 'scene-1',
  kind: 'dialogue', // 'dialogue' | 'choice' | 'branch_label'
  label: '',        // 可选跳转锚点名称（用于分支跳转）
  nextLabel: '',    // 可选顺序跳出分支后的汇聚锚点
  bg: { mode: 'inherit', id: 'ADV_BG_315pro_home_00' },        // 'inherit' | 'set' | 'clear'
  filter: { mode: 'inherit', id: '' },                         // 'inherit' | 'set'
  bgm: { mode: 'inherit', id: '' },                            // 'inherit' | 'set' | 'stop'
  se: '',                                                      // 一次性音效，不跨幕继承
  actors: {
    left: { mode: 'inherit', modelId: '', motion: '', face: '', neck: '', blush: false, sweat: false },
    center: { mode: 'set', modelId: '004ter_002_00', motion: 'wait_01', face: 'face_smile', neck: '', blush: false, sweat: false },
    right: { mode: 'clear' },
  },
  speaker: { mode: 'idol', idolCode: '004ter', customName: '' }, // 'idol' | 'custom' | 'narration'
  text: 'プロデューサー、今日はいい天気ですね！',
  activeSlot: 'center', // 控制说话亮暗与口型动画归属槽位
  choices: [
    // kind === 'choice' 时使用：2–3 个选项，指向 scene id 或 label
    // { label: '走吧！去摄影棚', targetSceneId: 'scene-2' }
  ],
}
```

### 2. 编译器：`compileMakerDocumentToScenario(doc)`

建议放在 `web_viewer/src/core/maker/MakerScenarioCompiler.js`（纯函数，无 Vue/DOM 依赖，便于 Node 单元测试）：

- **自顶向下展开继承态**：遍历 `doc.scenes`，维护当前生效的 `{ bg, filter, bgm, actors: { left, center, right } }`，生成每一步的完整快照与差量命令。
- **生成 `StoryViewer` 兼容的 `scenarioJson`**：
  - `scenario_id: \`maker:${doc.id}\``
  - `steps`: 按 `step_id: index + 1` 映射每幕的视觉/音频状态，分支选择页对齐 `FiniteBranchFlow.js` 的跳转结构，确保在 `StoryViewer.vue` 中可进、可退（Backlog 回看、上一步、分支跳转全部正常）。
- **单幕预览与全剧试播共用同一编译链路**：右侧画布的实时单幕预览直接消费编译后的第 `N` 个 `step` 对象，保证「所见即所得」与试播完全一致。

### 3. 三栏工作台 UI 与移动端降级

- **路由与懒加载**：
  - 在 `archiveSections.js`、`archiveRoute.js`、`App.vue` 新增 `maker` 视图（对应 URL `/maker/`），纳入 `VALID_VIEWS` 与 `readmodels/contracts/routes.json`（标记为 `experimental` 或已迁移 `feature-local` 动态入口，严禁进入首屏入口包）。
  - 工具栏入口：在 `Studio` / 工具区卡片中增加「怪文书编辑器 `/maker/`」入口。
- **桌面三栏布局（复用 `PictureStudio` 视觉规范与 `--gs-*` token）**：
  - **顶栏**：返回 + 工程标题 + 「二创工作台」徽章 + 草稿保存状态 + **试播**（全屏拉起 `StoryViewer`） + **导出**（`.json` / 单幕 PNG / 多幕长图）。
  - **左栏（分镜时间线）**：缩略卡片列表（序号 + 说话人 + 台词摘要 + 背景/立绘状态标识），支持新增一幕（默认继承）、复制一幕、上下移动/拖拽重排、删除。
  - **中栏（16:9 实时舞台预览 + 台词输入条）**：上方实时展示 `SpineStage` + `AdvUI`（支持切换显示「二创预览」角标）；下方直接提供「说话人 + 正文文本框 + 快速切表情/换行 + Enter 新建下一幕」的高速写稿区。
  - **右栏（当前幕属性检查器）**：分「画面与角色（左/中/右槽位）」「氛围与音乐（背景/滤镜/BGM/SE）」「分支与全局设置（水印开关 / `.json` 导入导出）」三组折叠或 Tab。
- **窄屏与移动端（`@media (max-width: 760px)`）**：保持顶部舞台预览固定视口，下半区用分段标签切换「分镜 / 写台词 / 调演出」。

### 4. 存储、导入导出与长图生成

- **草稿存储（IndexedDB）**：新建 `MakerProjectRepository.js`，结构 `{ id, title, updatedAt, schemaVersion: 1, doc }`，支持防抖自动保存与多剧本切换；设置兜底提示（不依赖服务端）。
- **`.json` 分享校验**：导出 JSON 附带 `{ schema: 'sidem-maker-v1', exportedAt, doc }`；导入时严格校验字段长度、合法模型/背景/BGM ID（仅允许站内白名单与文本字段，拒绝任意 URL 或脚本注入）。
- **多幕长图导出**：
  - 方案 A（推荐）：使用离屏 `PIXI.Application`（或逐幕渲染共享 `SpineStage` 到 `RenderTexture`/Canvas）叠加矢量绘制的 `AdvUI` 对话框（含姓名牌、半透明框体、自动换行文字与可选「二创预览」水印），导出单张 PNG 或按最大单张高度（如 `<= 8192px`）垂直拼接输出连环画长图（超长时自动分卷下载）。

---

## 四、分期拆解与成本评估（约 1.5–2 周）

| 里程碑 | 核心交付 | 预估耗时 | 验收方式 |
| --- | --- | --- | --- |
| **M1 · 数据层与编译器** | `MakerDocument.js`、`MakerScenarioCompiler.js`、`.json` 校验器 | 1.5–2 天 | 纯 Node 单测（增量继承、退场清空、分支跳转、`StoryViewer` 兼容校验） |
| **M2 · 三栏工作台 MVP** | `MakerWorkspace.vue`、左栏分镜流、中栏实时 `SpineStage + AdvUI` + 高速写台词区、右栏选人/换装/动作/表情/背景/BGM 检查器 | 3–4 天 | 桌面 `1440×900` 与移动端 `390×844` 无溢出、全套 `--gs-*` token 通过 |
| **M3 · 试播 & 草稿 & JSON 互通** | IndexedDB 自动保存、工程切换、全屏拉起 `StoryViewer` 从当前幕试播、`.json` 导入导出 | 1.5–2 天 | 浏览器端到端试播（含选择分支与回看），刷新后草稿保留 |
| **M4 · PNG & 长图导出 + 路由准入** | 单幕 16:9 PNG 导出、多幕连环画长图拼接、「二创预览」水印开关、`routes.json` & `build:check` 预算验证 | 1.5–2 天 | `verify-design-tokens`、`verify-archive-build-audit --entry`、`npm run build:check` 全绿 |

---

## 五、接手开发前必跑与门禁提醒

二期合入及打包发布前须遵守 [RELEASE_CONTRACT.md](RELEASE_CONTRACT.md)：
1. `/maker/` 必须严格按路由动态懒加载（检查 `readmodels/contracts/routes.json` 与 `verify-archive-build-audit.mjs`），不可推高首屏 JS 体积上限（`startup-policy.json`）。
2. 所有样式禁止新增裸字号（<12px）、裸 hex 色值、非标断点（仅限 `760px` / `1100px`）与未包 `@media (hover: hover)` 的 hover 规则，务必跑通 `node scripts/verify-design-tokens.mjs`。
3. 如二期同步开放「从官方剧情某一步复制骨架到 `/maker/`」，注意保持官方 Reader 页面纯粹性，仅在开发者模式或工作台内引入，避免给普通读者界面带来无关复杂控件。
