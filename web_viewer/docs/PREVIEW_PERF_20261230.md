# 预览站翻译缓存与实体直链预加载验收（2026-12-30）

## 发布范围

- [PR #242](https://github.com/windmet/GS_Archive/pull/242) 合并提交 4475394e，[PR #243](https://github.com/windmet/GS_Archive/pull/243) 合并提交 a5a07d5a。两次 Source-only contract 均通过。
- release/20261230-preview-perf 单独取回 8f8288c8 的四项绑定，源码 ac91e015188c87f0ba0477facd47c7f46c95ebbf，读模型 6a135bee，data d049f4fa，compiled 4afb61ee，译文 57fe434df52d。绑定不合入主干。
- Pages gs-archive-preview / gs-architecture-device-test 部署 5ff0b354，https://preview.gs-archive.com 已核对。上版 7d595e92。未部署正式站，未写 R2。
- E:/Web_build/GS_Archive_Domain_Work/release-20261230-preview-perf 共 7625 文件、173016697 B，manifestSha256 为 884da1221046c6e109bcec84c2731d5b89bf69ac0e59c641e7e2d21e7cfffe3f。使用 models-20261212-preview，按 [发布合同](RELEASE_CONTRACT.md) 打包。

## 验收

npm run build:check 未复制 public。入口 212983 B gzip，余量 3081 B。实体外壳、启动守卫、发布契约与构建审计 progress 通过。离线包校验通过，线上 verify-deployed-site.mjs --with-translations 通过 11 项烟测及 1666 份译文逐字节比对。1525 个外壳中 1352 个预载，无门户链接混入，826 个卡片详情均仅两条。

预览域规则集 v2 新增 40e37e98841244239282b748d592f46c，保留前三条。仅 preview.gs-archive.com 的 /translations/zh-CN/ 下 .json，查询以 rev= 开头、总长 68 且无 &。只检查形状，不验证哈希内容。边缘 30 天，400–599 不缓存。Pages 路径头让裸包也有一天浏览器缓存。清单 no-cache。HKG 实测剧情包 MISS 后 HIT，裸地址、prev、短 rev 和清单均 DYNAMIC。发布时曾短暂交替返回新旧缓存头。HKG 全量复查第一轮 1661 HIT、5 MISS，第二轮 1666 HIT，均为 public, max-age=86400，逐项 SHA-256 一致。仅代表该节点本轮结果。

Browser plugin not available。Playwright 驱动 Edge 159，1366×850，独立上下文直达后刷新。以下为 Resource Timing 相对导航起点的毫秒数，反映请求时序。预载目标各一条记录，均返回 200。四页标题和正文正常，前后均有 static.cloudflareinsights.com 统计脚本超时。未做移动真机验收。

| 路径 | 旧版 JSON 起始 | 新版入口 JS 起始 | 新版 JSON 起始 | 刷新译文传输 B（前 → 后） |
|---|---|---|---|---|
| /idols/001tom/ | 1511–2003 | 686 | 686–687 | 1200 → 0 |
| /events/10019/ | 2505–3493 | 660 | 660 | 5100 → 0 |
| /stories/idol_story/001tom/ | 1399–2060 | 682 | 682 | 3600 → 0 |
| /cards/001tom_n01/ | 1397–3663 | 662 | 663 | 1800 → 0 |

本地截图和网络记录位于 E:/Web_build/GS_Archive_Domain_Work/perf-20261230。此前基准中 portal-index 改前两次 TTFB 为 1473 和 223 ms，改后两次 HIT 为 220 和 210 ms，不能据此推断稳定 7 倍提速。活动与卡池列表抽样均为 940×510 原图，1366 和 390 视口分别展示为 160 和 96 px 宽。活动桌面 24 张图传输 5161438 B。缩略图及入口拆包留待后续。
