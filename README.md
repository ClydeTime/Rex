# 黄果短剧 · Rex 模块

给 [Rex](https://rexnow.tv/) 用的黄果短剧（huangguoai.com）模块：最近更新、推荐榜、AI短剧、AI漫剧、热播榜、飙升榜、吃瓜、搜索与播放。

## 安装

1. 打开 [模块测试](https://modules.rexnow.app/)；
2. 把本仓库的 `huangguo.js` 全文粘贴进源码栏；
3. 「诊断」应为 0 error，再把文件导入 Rex。

## 入口

| 入口 | 对应站点 | 数据来源 |
|---|---|---|
| 最近更新 | `/ai-duanju/` | `/api/videos?sort=new` |
| 推荐榜 | — | `/api/feed/recommend` |
| AI短剧 | `/ai-duanju/hot/` | 页面 hot 面板 |
| AI漫剧 | `/ai-manju/hot/` | 页面 hot 面板 |
| 热播榜 | `/ranks/hot/` | 页面排行 |
| 飙升榜 | `/ranks/potential/` | 页面排行 |
| 吃瓜 | `/blog/gossip/` | `/api/posts` |
| 搜索 | — | `/api/search` |
| 播放线路 | — | `/api/videos/:id/episodes/:ep/playback`、`/api/posts/:id/playback` |

## 实现要点

- **播放地址稳定性**：Rex 会比对两次 `loadResource` 的 URL，黄果每次调用都重新签名 `auth_key`。模块把地址写进 `Widget.storage` 并带别名键，同一集在窗口内复用同一份签名；详情页同时把 `videoUrl` 直接写进分集，播放时不再回查。
- **请求体兼容**：播放接口只认「POST + 空实体 / 显式 JSON 空对象」。模块依次尝试三种发法，避免 App 不补 `Content-Type` 时被判 `播放参数无效`。
- **吃瓜图文帖**：正文里挂的是另一部短剧（`/video/<id>/`），模块自动转到该剧的视频详情，不会停在无资源状态。
- **榜单对齐网页**：站点排行由服务端按自有算法渲染，`/api/ranks/*` 顺序与页面不一致；模块直接解析页面已渲染的卡片，保证与网页逐条一致，接口作为兜底。

## 本地校验

装好 Rex 模块 skill 后：

```sh
node ~/.codex/skills/rex-modules/scripts/validate.mjs huangguo.js
node ~/.codex/skills/rex-modules/scripts/run-module.mjs huangguo.js loadLatest --mode live --params '{"page":"1"}'
node ~/.codex/skills/rex-modules/scripts/run-module.mjs huangguo.js loadResource --mode live --params '{"link":"huangguo:video:17741"}'
```

## 许可

MIT，见 [LICENSE](LICENSE)。数据与内容版权归黄果短剧所有。
