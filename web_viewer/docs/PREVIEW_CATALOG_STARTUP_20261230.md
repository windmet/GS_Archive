# 预览站目录缩略图与入口拆包验收（2026-12-30）

## 发布范围

- [PR #244](https://github.com/windmet/GS_Archive/pull/244) 合并提交 `8065f023`（活动与卡池列表 360px 宽、q80 WebP 缩略图及原图回退），[PR #245](https://github.com/windmet/GS_Archive/pull/245) 合并提交 `9d76784d`（首页门户组件按需拆分，且仅在首页预载其静态依赖图）。
- `release/20261230-preview-catalog-startup` 绑定提交 `18bba95dbce9c7f9d7dcadb33fb196a0c6f0c210`，读模型 `6a135bee`，`dataRevision` `d049f4fa`，`compiledRevision` `4afb61ee`，`translationRelease` `57fe434df52d`（1,666 份）。绑定不合入主干。
- Pages `gs-archive-preview` / `gs-architecture-device-test` 部署 `0bffe953`（`https://0bffe953.gs-archive-preview.pages.dev`，别名 `https://gs-architecture-device-test.gs-archive-preview.pages.dev`），`https://preview.gs-archive.com` 已核对。上一版 `5ff0b354`。**未部署正式站，未修改正式域名规则。**
- 本地发布包 `E:/Web_build/GS_Archive_Domain_Work/release-20261230-preview-catalog-startup` 共 `7648` 文件、`173027963 B`，`manifestSha256` 为 `a7470dee5efe1bb6a4b1e51cad24fa9db42ccf69ad9fd0c44c6b0672d194e1cc`。
- R2 `sidem-archive-preview` 已增量上传并逐对象校验 `234` 张 360px q80 WebP 缩略图（约 `4.56 MB`），预览域全部返回 `image/webp` 且与本地逐字节一致。Cloudflare Zone 规则集 v2 维持 4 条仅限 `preview.gs-archive.com` 的规则（`37644eb7`、`8cb2ac04`、`c5a8d2bf`、`40e37e98`）。

## 验收

- 入口 JS 体积：`189334 B` gzip（上限 `216064 B`，余量 `26730 B`），`1525` 个实体直链外壳通过校验。
- 线上 `verify-deployed-site.mjs --with-translations`（`cd-live.log`）：**12/12 PASS**，含 `1666` 份译文包逐字节一致。
- 缩略图缺失回退（`livefallback.log`）：桌面 1366 与窄屏 390 下，活动与卡池列表在模拟缩略图失败时均回退至原图并正常渲染（活动 `4909222 B`，零错误）。
- 首页交互回程：跳过首次引导弹窗后，搜索、进入偶像详情、返回并恢复搜索框焦点均通过。
- 本地截图与原始数据位于 `E:/Web_build/GS_Archive_Domain_Work/perf-20261230`；汇总脚本 `web_viewer/.analysis/cd-summary.py` 全部断言通过。未做移动真机验收。

### 列表前 24 张图片传输量对比（`preview.gs-archive.com`）

| 列表 | 视口 | 旧版原图 B | 新版 360px WebP B | 降幅 | 回退原图验证 |
| --- | --- | --- | --- | --- | --- |
| 活动列表（前 24 张） | 1366×850 | 5161438 | 552380 | **89.30%** | 4909222 B，逐张对应原图，0 错误 |
| 活动列表（前 24 张） | 390×844 | 5161438 | 552380 | **89.30%** | 4909222 B，逐张对应原图，0 错误 |
| 卡池列表（前 24 张） | 1366×850 | 3590172 | 591020 | **83.54%** | 逐张对应原图，0 错误 |
| 卡池列表（前 24 张） | 390×844 | 3590172 | 591020 | **83.54%** | 逐张对应原图，0 错误 |

### 实体直链 JS 传输量对比（`5ff0b354` → `0bffe953`）

四条直链均不含 `ArchivePortalLauncher`，预载链接与 `fetch` 一一对应（零重复请求），零错误：

| 路径 | 预载条数 | `5ff0b354` JS B | `0bffe953` JS B | 差值 B |
| --- | --- | --- | --- | --- |
| `/idols/001tom/` | 3 | 295431 | 273591 | -21840 |
| `/events/10019/` | 3 | 316920 | 298669 | -18251 |
| `/stories/idol_story/001tom/` | 3 | 232169 | 209962 | -22207 |
| `/cards/001tom_n01/` | 2 | 324509 | 304390 | -20119 |

### 首页配对复测（`5ff0b354` vs `0bffe953`，各 5 轮 × 2 视口）

`*.pages.dev` 原始 HTML 首字节时间存在最高 `2411 ms` 的抖动，因此同时报告原始 `LCP` 与扣除 HTML 导航等待后的 `LCP - nav`（单位 ms；两版 10 对测试均为 0 控制台/页面错误）：

| 视口 | `nav` 中位（旧 → 新） | `ready - nav` 中位（旧 → 新，配对中位差） | `LCP` 中位（旧 → 新） | `LCP - nav` 中位（旧 → 新，配对中位差） | 结论 |
| --- | --- | --- | --- | --- | --- |
| 1366×850 | 232 → 273 | 498 → 634（+163） | 2000 → 2468 | 1760 → 1736（**-110**） | 无桌面 LCP 回退 |
| 390×844 | 195 → 231 | 458 → 552（+95） | 1368 → 1600 | 1169 → 1345（**-52**） | 5 对中 3 对更快（52–110 ms），处于网络抖动范围内，无系统性 LCP 回退 |
