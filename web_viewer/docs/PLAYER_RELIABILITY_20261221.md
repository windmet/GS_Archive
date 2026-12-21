# 剧情播放器可靠性验收（2026-12-21）

对白节奏见第五批，转场与分支见第六批，通信与时间字幕见第七批，话内续播和跨话确认沿用第四批，前几批的跨话自动播放记录仅描述当时版本。基线为 a6554a35。测试使用本地 Vite 5188 与 Chromium，未在 Preview、生产站或真机上验证。

## 大河武的 Small Talk

- 录制时手工指定了第 1 话正篇、第 2 话正篇和第一年生日三份合并文件。第 2 话开头三段另存于 `1_x_038tak_2_1_2_038_12.json`，原队列遗漏了整份文件。核对已选文件内的语音数不能证明收齐了目录。以后按章、段 ID、文件及起止步核对。
- 本地主数据 `public/data/masterdata/idol_episode_index.json` 中，038tak 的第二话 23802 按序包含 2380201–2380203（Small Talk）及 2380204–2380208（Episode）。当前站点使用分段文件，依次为 `episodes/1_2_038_12_{a,b,c}.json` 与 `episodes/1_2_038_02_{a,b,c,d,e}.json`。
- 独立复现的站点缺陷是全局连播关闭时，点击“连播演出”仍在第一段结束后停下，显示下一段为 SMALL TALK 02。现在[个人剧情入口](../src/composables/useStoryArchiveNavigation.js)传入本次章节连播意图，第一批保留原单段入口。打开 `/stories/idol_story/038tak/?story_section=23802`，全局连播关闭、Auto 开启，点击“连播演出”。实测队列 8 段，Small Talk 01 → 02 → 03 → EP01，前三段 15 个 M4A 各请求一次，存储中的连播偏好仍为 0。第一批尚未加入跨话或跨生日分类。

## 原版静态依据

本地 IL2CPP dump 的 AdventureSectionData（TypeDefIndex 13587）含 isCntinuous（+0x82，保留原拼写）和 PlayEpisodeDatas（+0x90，Queue<long>）。已有 Ghidra 导出位于本地 .analysis/story-player-20261106，以下为 RVA。

- decompiled18.annotated.c 中 StoryFinishAPI（0x1f5dc00）对队列 Dequeue，JumpView（0x1f5d0e8）检查剩余数量、连播开关及分支条件，再 Peek 下一项并检查开放条件。仅凭该处无法推断所有入口怎样构造初始队列。
- decompiled19.annotated.c 中 WaitAnimationEnd.MoveNext（0x1d1233c）检查 hasVoicingCharacter、角色演出与其他等待项后调用 ScenarioController.Next。没有证据表明原版采用下述网络重试策略。没有运行原版客户端。

## 语音与弱网

- [语音播放器](../src/core/useVoicePlayer.js)仅对剧情前台请求的临时网络错误、超时、408、500、502、503、504 重试一次。默认总等待预算仍为 20 秒，首试上限 10 秒，重试前等待 400 毫秒。永久缺失保持原有候选文件回退。预取只在当前范围向前最多四步，准备下一条可用语音和口型，遇到选择停止。已有背景和 Spine 预载独立运行，此批不承诺消除全部转场等待。
- 在本地浏览器打开 `/?view=player&scenario=1_2_038tak_01_1_2_038_01.json&at_step=7&return=idol_detail&idol=038tak`，原速 Auto，仅拦截 `/assets/voice/1_2_038_01_a1001.m4a`。单次 503 后第二次成功，播完推进。连续两次 503 时 6/74 保持超过 3.2 秒，开关菜单后重试成功，约 7 秒后进入 7/74。点跳过本句可继续，无第三次请求。该模拟不确定线上故障的唯一成因。
- 1280×720、390×844、667×375、568×320 检查失败操作，短横屏两行台词可见。仅为视口测试。
- build:check、verify:story-loading-safety、verify:voice-load-recovery、verify:story-runtime-foundation、verify:story-localization、verify:design-tokens、verify:player-qa、个人剧情与剧情目录导航回归通过。仅同步 AdvUI、StoryViewer 的交互清单与关联引用。全站 verify-interaction-contracts 仍有本批以外的既有清单差异（包括 App.vue）。

## 第二批 · 连续播放与跨话衔接

- 静态依据补充见本地 `.analysis/story-player-20261106/decompiled18.annotated.c` 的 StoryView.EndAdventure.MoveNext（RVA 0x22c6870）。结束演出包含 StoryEndFade、停止声音和约一秒等待，再进入 StoryFinishAPI 与 JumpView 的出队、检查及取下一项流程。由此可以确认结束顺序，无法据此确认每个入口初始队列跨几话。下述连播范围、缓存和时间均为本站设计，未做原版客户端运行对照。
- 个人剧情“连播演出”从本话首段开始，同一偶像按目录相邻话延续。第二批的单段入口默认停在段末（第三批改为跟随偏好），菜单可在当前会话切换。Auto 负责段内推进。第 2 话播完不进入生日。通用剧情仍以同一合集为界，Reader 保留来源校验和原返回锚点。个人剧情保留未收录项，首段缺失时禁用整话入口，中途遇缺段停下。Live 交接留给用户选择。
- [播放控制器](../src/core/useStoryPlaybackController.js)在当前段可播放、已启用连播且进入末五步后，只为相邻一段预取剧本与开头附近资源。Reader 不参与。新段加载成功才提交队列、话号与返回位置。关闭连播或离开会中止预取。预取失败仍走正常加载。
- [播放器](../src/core/StoryViewer.vue)在可续播时淡出并等待约一秒，段末、话末使用同一判断。菜单、回看记录、恢复弹层、横屏提示和页面隐藏会中止计时。关闭连播后保留手动下一段或下一话。快速切换隐藏全屏加载层，等待超过 800 毫秒时提供进度与取消。段内画面缓冲仍保留独立提示。
- 本地 Chromium 1280×720 从武 2380105 第 19 步进入，直接链接首次按提示解锁声音。原速 Auto 经过 2380201、2380202、2380203，到达 2380204，依次为三段 Small Talk 和 EP01。检查地址中的 story_section、episode 和范围，单次顺序播放每段剧本只请求一次。单段模式在第 1 话末显示“下一话 · 第2话 · SMALL TALK 01”，手动继续保留单段模式。另从 2380208 末步实测停在“当前观看范围已结束”，返回目录保留 story_section=23802。390×844 视口从个人剧情页点连播确认首段和下一话标识。未做真机、Preview 或生产验收。
- 在下一话首段剧本上模拟预取 503、正式请求延迟 1.6 秒后再报 503，确认出现“取消并返回”，原地址、队列位置保持在 2380105。重试成功进入 2380201。一次完整跨话测试中，监测到的全屏加载和结束面板均为零。另一次首帧耗时约 850 毫秒，超过阈值后短暂显示加载层。弱网仍会等待，不保证所有切换无提示。
- build:check 通过。回归包括 verify:player-qa、verify:story-loading-safety、verify:design-tokens、verify:story-localization、verify-archive-loading-copy，以及个人剧情、通用剧情、Reader 和异步导航。更新 StoryViewer 交互清单和对应场景引用。全站 verify-interaction-contracts 仍有既有清单差异，未批量改写无关条目。

## 第三批 · 默认续播与暂停恢复

- 本地 Ghidra 导出 decompiled18.annotated.c 中 StoryView.onUpdateContinuousSwitch（RVA 0x1f5fe14）把开关写入 AdventureSectionData +0x82。set_isPause（0x1f5be74）与 set_isAutoStop（0x1f5bf64）分别维护暂停和自动推进停止状态。decompiled19.annotated.c 的 WaitAnimationEnd（0x1d1233c）在语音及演出条件满足后推进。静态代码没有证明首次开关值或浏览器音频恢复方案。
- 本站把自动续播设为首次默认值，保留已存的关闭偏好。普通个人剧情、合集、活动和阅读器整段播放跟随偏好，阅读器从指定台词开始仍限定当前段。主动选择连播或链接指定 play_mode 只覆盖当前会话。仅手动切换菜单开关才写入本机偏好。活动保留空缺段落，避免默认续播跨过缺项。段内 Auto 默认仍关，保留已有设定和等待时间。
- [播放菜单](../src/core/StoryViewer.vue)把自动续播和 Auto 放在下一段附近。普通菜单和横屏询问暂停音频时钟，保留原语音。回看仍使用独立的语音重播行为。[自动推进](../src/core/story-runtime/PlaybackModeController.js)按当前画面复用同一份台词快照，允许无语音台词阅读时间与演出重叠，暂停期间冻结阅读计时和剩余等待。
- 本地 Chromium 1280×720 无存储偏好，普通播放武第 2 话 Small Talk 01 后手动开启 Auto，中途进入菜单，语音 a1000.m4a 的音频时钟在 2.152 秒保持 1.5 秒，关闭后继续至 2.552 秒。另一次原速测试自动进入 02。手动关闭后重新进入仍关闭，显式连播临时开启，再次普通进入仍关闭。667×375 视口可直接看到两个开关。仅为浏览器验证，未测真机或线上。
- 分享链接实测 segment 关闭、chapter 开启、未指定时按首次默认开启，三次均未写入存储。未指定模式时从第 1 话 EP05 末步接上第 2 话 Small Talk 01。
- build:check、加载安全、语音恢复、播放器 QA、运行时基础、原生 cut 等待、路由与相关导航、剧情本地化及设计令牌检查通过。已同步本批交互绑定。全站 verify-interaction-contracts 仍受历史清单差异影响。

## 第四批 · 话内自动续播，跨话手动确认

- 本地静态导出 `.analysis/story-player-20261106/decompiled18.annotated.c` 中，StoryView.JumpView（RVA 0x1f5d0e8）检查剩余队列、连播状态、类型和开放条件。StorySelectView.NextEpisodePopup（0x1d3aa74）准备「とじる」「次のエピソード」两个操作，RewardPopupDestroyAction 回调（0x22bbd94）按结果 1 进入 SelectNextEpisode，结果 2 进入 JumpLive。原版存在两种路径。本站按话划分自动播放范围，未由静态结果推定所有原版队列都只含一话。
- [播放控制器](../src/core/useStoryPlaybackController.js)只预取本话下一段，自动请求无权开启另一话。沿用默认开启与用户已存开关，旧链接 play_mode=chapter 也遵守该边界。Auto 仍单独控制台词。手动进入下一话后保留当前模式，从首段开始。缺段、合集终点和 Live 继续沿用保护。
- [结束栏](../src/core/StoryViewer.vue)在下一话可用时列出话名、首段、回看、返回和下一话操作。无倒计时，点击一次即可接上新话。关闭续播时在中间段显示“本段播放完毕”。
- 本地 Chromium 使用武第 1 话 EP05 第 21 步，默认模式及显式 chapter 分别等待 3 秒及 3.5 秒，均停在 23801，网络记录中没有下一话剧本。返回保留原目录。点击下一话一次进入 2380201（Small Talk 01），原速 Auto 自动进入 2380202（02）。另测下一话首个请求 503，停在原话，手动重试进入 01。检查 1280×720、667×375、390×844、320×568 视口，结束栏无横向溢出。未做真机、Preview 或生产验收。
- build:check、播放器 QA、加载安全、运行时基础、剧情本地化、设计令牌、Reader 与剧情导航、原生 cut 等待、通信控件和音频会话测试通过。同步上批遗漏的菜单暂停与回看重播测试预期。仅更新 StoryViewer 交互清单与场景引用，全站 verify-interaction-contracts 仍有既有差异。

## 第五批 · ADV 文字时间与话内衔接

### 客户端依据

本地 Ghidra 工程 sidem_il2cpp 的 libil2cpp.decrypted.so 静态分析，地址为 RVA。未以原版真机逐帧比对。网页仍整句显示，不播放制作人的逐字提示音。

- AdventureBalloonTextPanel.UpdateText.MoveNext（0x2002be0）对 GetPlainText（0x2004ce8）结果按 C# char 计数。普通字符 80 ms，换行 300 ms，二者从同一时刻检查，换行不再加 80 ms。浮点常量地址分别为 0x032d3518 和 0x031757f8。IsNoSoundChar（0x241f77c）和 PlayTelopSE（0x241f45c）控制提示音，静音的空白和标点仍占时间。末尾按 Time.time 再等 1.5 秒，倍速只缩短前面的逐字时间。
- 网页使用代入称呼后的日文原文，去除常见富文本标签，统一换行，以 UTF-16 单元计数。原文、译文、双语共用同一时长，无 8 秒上限。Unity 字形过滤、逐帧调度与网页计时可能有偏差。聊天、电话和梗概不套用 ADV 公式。
- WaitAnimationEnd.MoveNext（0x1d1233c）并行检查文本框、语音及演出。Auto 等最晚一项完成，再计额外等待和剧本切段等待。旧设置中的 800 ms 无法区分默认与手填，升级到 v4 时一次性改为 0，其他自定义值保留。v4 手填 800 ms 可正常保存。
- 末步等待 0.5 秒，EndAdventure（0x22c6870）在 1 秒等待内启动 StoryEndFade（0x1d356ec）的 0.5 秒淡出。网页话内衔接共预留 1.5 秒，之后加载耗时另计。跨话仍需确认。

### 本地 Chromium 验收

武第 1 话，1 倍速，默认额外等待 0。用动画帧记录可播放状态至下一步开始，包含剧本 post_wait 0.5 秒。

| 文件及步号 | 制作人台词 | 文字时间 | 含剧本等待 | 网页实测约 |
| --- | --- | ---: | ---: | ---: |
| 1_2_038_01_b 第 9 步 | いいですね！ | 1.98 s | 2.48 s | 2.48 s |
| 1_2_038_01_a 第 6 步 | 28 字及 1 次换行 | 4.04 s | 4.54 s | 4.56 s |
| 1_2_038_01_a 第 8 步 | 45 字及 1 次换行 | 5.40 s | 5.90 s | 5.91 s |

- 第 7 步武的语音约 5.42 秒，长于文字时间，语音结束后约 0.53 秒进入下一步。第 8 步双语 2 倍速约 3.71 秒，预期 3.70 秒。短句 1.5 倍速在剧本等待期间开菜单约 1.45 秒，关闭后约 0.30 秒才进入下一步。
- 第 2 话 Small Talk 01、02、03 顺序进入 EP01，三次切换均观测到约 0.5 秒保持、0.5 秒淡出，再留黑至换段。模拟语音请求一次 503 可自动恢复，连续两次 503 停在原句，可重试或跳过。
- 代码检查覆盖计时、暂停与改速、旧设置与备份迁移、剧情运行时、语音恢复、标题转场、导航、交互矩阵、语言和设计令牌。编译使用 npm run build:check，不含资源打包。

## 第六批 · 转场时长与选项分支出口

### 原版依据与处理范围

本地 Ghidra 只读反编译。StoryScreenMaskController.PlayScreenMask（0x1d350d0）分派遮罩指令，get_isAnimation（0x1d34f44）检查背景移动和遮罩完成状态。StoryScreenMask.CoFadeColorAlpha（0x22ba9e0）及 Wait（0x22bac30）、BackgroundChange.PlayMove（0x1f03fb8）及 Wait（0x1f04280）先等待指定延迟，再按时长执行动画，常规播放使用 deltaTime 与速度。StoryView.WaitAnimationEnd（0x1d1233c）检查动画后按分支走 JumpCut 或 Next。未发现每次淡入淡出再等 450 ms、每次滑动再等 100 ms 的依据。

- [转场计时](../src/utils/StoryStepFlow.js)去除这两项附加时间。隐藏文本框的独立补时、时间字幕和标题动画未调整。话内段尾仍沿用第五批的结束流程。
- [转场推进](../src/core/useStepSceneEffects.js)等动画、阻塞演出及当前句语音完成，再开始下一段独立的剧本等待。菜单暂停保留剩余时间，手动推进会撤销旧计时。分支使用与手动推进相同的 finiteBranchNextIndex，以实际目标取 pre_wait，结尾不取范围外下一句的等待。
- 扫描本地 compiled/episodes 发现 6 个非相邻的自动转场分支出口，其中 1 个直接结束，原有末步检查已覆盖。其余 5 个分别为 1_3_10002_01_d 第 13、16 步，1_3_30005_01_c 第 7、10 步，5_01_030_22_b 第 10 步。数量为静态筛查结果。

### 本地 Chromium 验收

- 1_3_10002_01_d 关闭 Auto，从第 13 步进入，修复前走 13 → 14 → 15，误播另一选项，修复后走 13 → 20 → 21。开启 Auto 从第 10 步实际点击第一项，路径为 10 → 11 → 12 → 13 → 20 → 21。受控计时测试另覆盖三个选项出口及不同 pre_wait。
- 武 1_2_038_01_e 第 17、18 步，按每步可播放至下一步开始计，排除加载。1 倍速两步合计从约 3.93 秒降至 3.03 秒，剧本为 1 秒淡出、1 秒延迟和 1 秒淡入。2 倍速约 1.56 秒。
- 武 1_2_038_02_e 第 9、10 步，滑入滑出各 0.5 秒，末尾剧本等待 0.5 秒。1 倍速复测合计约 1.55 至 1.68 秒，2 倍速约 0.82 秒。关闭 Auto 后，第 10 步中打开菜单约 1.34 秒，关闭后约 0.35 秒进入下一步。网页有轮询、帧调度及渲染开销，未做原版真机逐帧比对。
- 回归覆盖 native-cut-wait-runtime、story-step-playback-state、story-audio-session、story-interaction-matrix、title-transition、story-playback-range、story-navigation、player-immersive、story-runtime-foundation、voice-load-recovery、story-loading-safety、player-qa、design-tokens 和 raw-selection-flow。使用 build:check 编译，不打包资源。

## 第七批 · 电话、聊天、贴图与时间字幕

### 客户端和资源依据

- 电话。StoryPhone.PhoneText（0x1d305ec）将类型 8 送入 TextAnimation（0x1d30820），使用 AdventureBalloonTextPanel.UpdateText。get_isPlay（0x1d2f5d4）通过 get__PlayTelePhone（0x1d2f540）检查同一文本框的动画标志。网页采用第五批日文原文时长，语音和文字并行，取较晚完成者后再处理剧本等待。倍速沿用现有静音规则。
- 聊天与贴图。TextCommandData.SetCommandData（0x211a8a4）把 Values[3] 读作 endTime（+0x64）。StoryView.TalkText（0x1f62a84）和 TalkStamp（0x1f62c24）写入 StoryTalkData.durationTime（+0x48）。PostCoroutine（0x22ba0c0）先加入消息，DurationCoroutine（0x22b93d4）按 deltaTime × speed 倒计时。StoryChatPartnerTalkBase.DurationCoroutine（0x1ce1ffc）等到结束再关闭输入提示、显示内容。明确的 0 立即显示，负数按原版随机取 1 至 1.5 秒。剧本 post_wait 另计。
- 时间字幕。StoryView.TimeTextAnimation（0x1f60ad8）调用 AdventureTimePanel.ShowAnimation（0x1ef9764），检查 Animation.isPlaying。Android 本体 resources.assets 中 Time 对象的 Animation 46643、46644 引用旧版动画片段 TimeAnimation 1151。60 Hz 下 CanvasGroup 透明度在第 0、10、90、100 帧依次为 0、1、1、0，切线为零。网页按实际曲线末帧取 1.667 秒。OnChangeSpeedValue（0x1f5f92c）未见对该面板的调速，因此片段保持原速，后续剧本等待仍跟随倍速。减少动态效果时保留静态字幕。

### 数据与网页处理

- [生成脚本](../scripts/build-story-message-delays.py)使用 Python 和 UnityPy，只读本地 RAW。以去掉 assets/resources/ 前缀后的资源路径和 command_end 匹配，同时核对指令类型、原文或贴图编号。001tom_301 和 028soi_302 存在同名同序号、等待不同的消息。不能仅按文件名去重。
- 本地执行 `python scripts/build-story-message-delays.py` 从带来源的编译数据得到 728 个路径、9,041 条唯一指令，全部匹配。只提交[路径与毫秒表](../src/core/story-runtime/storyMessageDelays.json)，无正文、无新增网络请求。新增或重编剧本时需要重新生成。旧文件没有来源证据时仍用旧阅读估时或贴图时长。
- Auto 开关继续决定普通聊天是否自动进到下一步。手动下一步可以提前显示正在输入的内容。恢复历史时不重复输入。贴图沿用剧本自动过渡。网页对播放范围末尾无 post_wait 的消息保留阅读时间，聊天 1.5 秒、贴图 1 秒（贴图随倍速），这两项是网页保护值。没有新增电话铃声或消息提示音，未复刻手机开合动画。

### 本地 Chromium 验收

- 1_3_10001_01_h 第 31 步，1 倍速电话语音结束后约 0.55 秒推进，剧本等待 0.5 秒。双语 2 倍速静音时文字 2.69 秒，剧本等待 0.25 秒，合计实测约 2.97 秒。
- 同段第 44 至 46 步，1 倍速首条立即显示，后两条输入提示约 0.51、1.01 秒，随后各停约 2 秒，到第 47 步选项停止。2 倍速后两条分别约 0.26、0.50 秒。隐藏界面再恢复仍有三条消息。
- 048mom_302_2_3_048_02_09_a 第 4 步，贴图约 2 秒到达，图片自然宽度 320，随后约 2 秒切到下一条。关闭 Auto 后输入途中菜单暂停 2.4 秒，未偷跑。第 5 步用右方向键提前显示，等待超过原计时仍停在同一句。
- 武 1_2_038_01_e 第 2 步，时间字幕从淡入到切步约 2.19 秒，含 0.5 秒剧本等待。2 倍速打开菜单超过 2 秒仍可见，恢复后淡出。另测 390 × 844 竖屏双语，选择继续当前方向。均为本地开发服务，未测原版真机或线上站点。
- build:check、原版切段等待、通信展示和资源、播放器 UI、语音恢复、加载、分支、标题、导航、设计令牌与语言回归通过。本批三份 Vue 文件的 67 个绑定和 11 个场景引用逐项匹配。全站 verify-interaction-contracts 仍因 App.vue、ChibiStageViewer.vue 等无关清单过期而失败。

## 收尾交接与剩余待办

播放器七批代码截至 ef3f0ddc，已包含主干 e58c53fd 的 [P1 样式改造](ARCHIVE_P1_20261215.md)。继续保留话内自动续播、跨话确认、Auto 独立开关和制作人无提示音。自定义倍速下没有语音是当前规则。测试网络漏句请用 1 倍速。

### 测试站复测顺序

1. 从[大河武第 2 话](https://preview.gs-archive.com/stories/idol_story/038tak/?story_section=23802)选择整话连播，打开 Auto，完成浏览器首次音频授权。先用日常网络冷启动，再用相同设备和网络重播。核对 Small Talk 01、02、03 各段首尾语音和进入 EP01 的第一句。话末应等待点击，不要把手动跨话计作卡住。
2. 另测[大河武第 1 话](https://preview.gs-archive.com/stories/idol_story/038tak/?story_section=23801)的制作人长句、语音和转场。网络中断后，临时故障应重试一次，仍失败则停在当前句，恢复后可重试。核对菜单暂停与切后台返回是否漏播、重播或提前推进。
3. 如复现，请保留设备、浏览器、网络、当地时间、话与段、步号及前后句，说明是文字跳过、仅语音缺失、系统通知打断，还是出现恢复按钮。可取证时记录请求状态码、耗时、缓存命中和音频播放状态。分享前去除 Cookie、授权头及个人数据。不要仅凭一次缓存命中判定弱网问题已解决。

### 后续工作

- 优先用实测失败样本区分网络请求、资源解码、音频上下文中断和步骤调度。对照首批处理检查真实超时、断流、弱网恢复与后台切换，补足 Android 和 iOS 真机回归。当前浏览器视口测试不能替代真机。
- 追查 StoryPhone.PhoneAnimation 的进入、退出与通话结束时机。已见 StoryPhoneOpen 和 StoryPhoneClose 资源，仍需核对实际状态机、跳过与暂停路径。补测消息列表滚动、贴图加载、多人连续发言和选择回复。
- 对照 WaitSound、AmbienceDucking 和手机提示音的触发点检查 BGM、环境音、通话与挂断衔接。单独核实隐藏文本框补时和纯文本结尾保护，不把网页保护值当作原版常量。
- 后续剧本重编时重新生成消息时长表，核对同名资源与旧文件缺证据的回退。查清依据后再考虑把字段并入编译契约。全站交互清单漂移另批处理。
- 本轮只发布 preview，不改生产和共享 R2。正式发布另按[发布契约](RELEASE_CONTRACT.md)执行。
