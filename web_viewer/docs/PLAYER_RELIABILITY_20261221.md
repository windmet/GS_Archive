# 剧情播放器第一批可靠性验收（2026-12-21）

基线为 a6554a35。测试使用本地 Vite 5188 与 Chromium，未在 Preview、生产站或真机上验证。

## 大河武的 Small Talk

- 录制时手工指定了第 1 话正篇、第 2 话正篇和第一年生日三份合并文件。第 2 话开头三段另存于 `1_x_038tak_2_1_2_038_12.json`，原队列遗漏了整份文件。核对已选文件内的语音数不能证明收齐了目录。以后按章、段 ID、文件及起止步核对。
- 本地主数据 `public/data/masterdata/idol_episode_index.json` 中，038tak 的第二话 23802 按序包含 2380201–2380203（Small Talk）及 2380204–2380208（Episode）。当前站点使用分段文件，依次为 `episodes/1_2_038_12_{a,b,c}.json` 与 `episodes/1_2_038_02_{a,b,c,d,e}.json`。
- 独立复现的站点缺陷是全局连播关闭时，点击“连播演出”仍在第一段结束后停下，显示下一段为 SMALL TALK 02。现在[个人剧情入口](../src/composables/useStoryArchiveNavigation.js)传入本次章节连播意图，单段入口不变。打开 `/stories/idol_story/038tak/?story_section=23802`，全局连播关闭、Auto 开启，点击“连播演出”。实测队列 8 段，Small Talk 01 → 02 → 03 → EP01，前三段 15 个 M4A 各请求一次，存储中的连播偏好仍为 0。未把跨话或跨生日分类加入自动队列。

## 原版静态依据

本地 IL2CPP dump 的 AdventureSectionData（TypeDefIndex 13587）含 isCntinuous（+0x82，保留原拼写）和 PlayEpisodeDatas（+0x90，Queue<long>）。已有 Ghidra 导出位于本地 .analysis/story-player-20261106，以下为 RVA。

- decompiled18.annotated.c 中 StoryFinishAPI（0x1f5dc00）对队列 Dequeue，JumpView（0x1f5d0e8）检查剩余数量、连播开关及分支条件，再 Peek 下一项并检查开放条件。仅凭该处无法推断所有入口怎样构造初始队列。
- decompiled19.annotated.c 中 WaitAnimationEnd.MoveNext（0x1d1233c）检查 hasVoicingCharacter、角色演出与其他等待项后调用 ScenarioController.Next。没有证据表明原版采用下述网络重试策略。没有运行原版客户端。

## 语音与弱网

- [语音播放器](../src/core/useVoicePlayer.js)仅对剧情前台请求的临时网络错误、超时、408、500、502、503、504 重试一次。默认总等待预算仍为 20 秒，首试上限 10 秒，重试前等待 400 毫秒。永久缺失保持原有候选文件回退。预取只在当前范围向前最多四步，准备下一条可用语音和口型，遇到选择停止。已有背景和 Spine 预载独立运行，此批不承诺消除全部转场等待。
- 在本地浏览器打开 `/?view=player&scenario=1_2_038tak_01_1_2_038_01.json&at_step=7&return=idol_detail&idol=038tak`，原速 Auto，仅拦截 `/assets/voice/1_2_038_01_a1001.m4a`。单次 503 后第二次成功，播完推进。连续两次 503 时 6/74 保持超过 3.2 秒，开关菜单后重试成功，约 7 秒后进入 7/74。点跳过本句可继续，无第三次请求。该模拟不确定线上故障的唯一成因。
- 1280×720、390×844、667×375、568×320 检查失败操作，短横屏两行台词可见。仅为视口测试。
- build:check、verify:story-loading-safety、verify:voice-load-recovery、verify:story-runtime-foundation、verify:story-localization、verify:design-tokens、verify:player-qa、个人剧情与剧情目录导航回归通过。仅同步 AdvUI、StoryViewer 的交互清单与关联引用。全站 verify-interaction-contracts 仍有本批以外的既有清单差异（包括 App.vue）。
