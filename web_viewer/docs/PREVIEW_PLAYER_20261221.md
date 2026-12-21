# 2026-12-21 测试站部署与复测交接

[测试站](https://preview.gs-archive.com/)已包含主干 [#236](https://github.com/windmet/GS_Archive/pull/236) 的样式和 [#237](https://github.com/windmet/GS_Archive/pull/237) 的播放器。后者停在 08e0f47a，[源码检查通过](https://github.com/windmet/GS_Archive/actions/runs/50833135114)，按用户决定等实测反馈后再合入。合入前重新检查 PR 状态，只用 merge commit。

## 复测入口

打开[大河武第 2 话](https://preview.gs-archive.com/stories/idol_story/038tak/?story_section=23802)，点「连播演出」并开启 AUTO。观察 Small Talk 01、02、03 到 EP01 的衔接。话内自动切换，跨话手动确认。弱网和通知打断的记录方法、电话及聊天节奏待办见[播放器交接](PLAYER_RELIABILITY_20261221.md)。

- 测试站 Chromium 实跑按序到达 EP01，15 个不同的 Small Talk 语音文件均记录到 200。首句出现请求取消后重发，第三段首句出现重复请求。未逐句录音核听，不能据此断定没有漏音或重音。
- 在浏览器内拦截第 1 话第 6 / 74 句语音并返回两次 503。等待 3.2 秒仍停留原句，手动重试与跳过均可继续。仅注入一次 503 的用例首次超过 15 秒观察窗口。独立复测约 17 秒看到下一句，期间包含资源准备、自动重试和播放。尚需真机复测真实网络与后台中断。
- [活动](https://preview.gs-archive.com/events/410001/)与[卡池](https://preview.gs-archive.com/gashas/1300012/)在 390 和 1280 CSS 像素宽度下未见页面横向溢出。
- 首轮线上检查中 `/_app/index-Dl7Psq4S.js` 一次返回 404。随后交替普通和带时间戳请求共 8 次，7 次返回 200 且 SHA-256 与发布包相同，另一次本机 curl 在 TLS 握手阶段失败。尚无证据将此与播放中漏句归为同一原因。下次异常请保留 URL、发生时间、响应状态及可用的 CF-Ray。

## 发布依据

- [预览回执](https://preview.gs-archive.com/preview-receipt.json)从 931a66c4 切到 6ca3e4ba9f4ad738d2e53dda3f3303ad9425055c。[Pages 部署 beda7826](https://beda7826.gs-archive-preview.pages.dev) 对应 gs-architecture-device-test。
- 发布分支 `release/20261221-preview-player` 相对 PR 仅保留原测试站四个绑定文件，读模型 6a135bee，数据 d049f4fa，compiled 4afb61ee。勿将测试站绑定合至主干。正式站部署前后均为 7123e47a，未写共享 R2。
- `npm run build:check` 与本地包检查通过。发布包 `release-20261221-preview-player-reader` 的 manifest SHA-256 为 `a6ad3f2de93b342931ddcffcd1b7c5d927b2f7689730eb4d6ae4dd112cca04a4`。较早的无 reader 后缀候选未部署。
- 第二轮 verify-deployed-site 对照发布包复查通过，覆盖入口脚本、23 个域索引、6 个资源抽样和 7 个页面入口。首轮已验证线上译文 f2f3542efea8 的 1666 个文件逐一匹配。发布约束及回滚见[发布契约](RELEASE_CONTRACT.md)。
