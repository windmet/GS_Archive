# 2026-12-14 阅读器与沉浸工具改稿台账

在 #235 的 P0-1 提交 bd2c85b1 上继续，主干 8fdcd6c4。没有合入其他草稿或测试站绑定。设计与验证依照 [交互规范](GS_UI_CONSTITUTION.md) 和 [构建约束](BUILD_ACCEPTANCE_POLICY.md)。

## 浏览器检查

Browser plugin not available。使用 Python Playwright 和 Chromium，复用本地 Vite 5188。两档视口为 390×844、1280×900。截图和日志保留在本机 .analysis/p023/，文件名为场景名加宽度。以下结论限开发服务与所列样本。

| 场景 | 结果 |
| --- | --- |
| reader、contents、ep04、search | 活动 410001 的序章与 10 段连读。简介前后同名标题折叠，保留行锚点。手机顶栏高 48px，正文首屏超过一半。选 EP 04 后刷新，段头距顶约 48 / 53px。查找制作人可定位到序章第 5 步，纯滚动不改 URL。 |
| main、mainend、next、end | 主线 101 序章下滚收起、上滚与文末恢复手机底栏。第 2 段下方续读进入第 1 话第 1 段。活动末段显示返回来源。 |
| work-read、line-read | 003hok 工作与场景台词居中，单段无空白目录轨。工作模板的占位梗概仍可见，清理逻辑在独立草稿 #233。 |
| read-settings | 手机检查语言、主题、P 名字、搜索及脚注。桌面检查顶栏和独立 P 名字面板。 |
| edit、shoot、flip | 从空画布添加担当并水平翻转，手机更多菜单进入纯享预览。手机画布下栏空态与选中态宽度均为 390px，无横向裁切。翻转标记通过人物与贴纸文件往返测试。 |
| stage、stage-view | BRAND NEW FIELD 在小屏首次默认轻量，桌面选择完整，均进入编队。冷启动两次样本各约 19.5 MB，按本地浏览器已完成请求响应体累计，排除脚本、样式。请求在选择前已开始，数值不能推算其他编队或线上压缩流量。 |
| chart、long | 曲名打开切歌，信息按钮打开弹窗，切换难度、进出沉浸并切长轨。手机检查设置分组及方向键。两种视图画布起点均约 109px，长轨跟随和导出移入观看设置。 |

## 自动验证与边界

- npm run build:check 使用 .analysis/build-check，不复制 public。保留现有大分块警告。资源审计脚本生成的无关卡池摘要不随本次提交。
- scripts/verify-*.mjs 通过的项目包括 design-tokens、gs-primitives、reader-controls、reader-viewport、reader-navigation、reader-language-control、reader-theme、reader-titles、reader-loading、reading-render、reading-navigation、reading-playback、studio-layer-editing、studio-gestures、studio-actor-placement、studio-composition、stage-intent、song-chart-playback-cadence、song-chart-timing 和 song-chart-presentation。
- 未做真机触控与安全区、长时间播放、线上带宽或全量媒体包验收。未部署。
