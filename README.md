# Rex

Rex 模块仓库。

## modules/

| 文件 | 说明 |
|---|---|
| `huangguo.js` | 黄果短剧模块（加密发布版，只能导入 Rex 使用） |

## 安装

1. 打开 Rex，导入 `modules/huangguo.js`；
2. 或在 [模块测试](https://modules.rexnow.app/) 里粘贴该文件内容。

加密模块无法在本地脚本和网页测试器中运行，最终效果以 Rex App 为准。

## 黄果短剧 · 黄果短剧模块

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

实现要点：

- 播放地址在同一集内复用同一份签名，避免 Rex 判定「所选资源已变化」；
- 播放接口按「空实体 → 显式 JSON」兼容，避免「播放参数无效」导致资源为空；
- 吃瓜图文帖会自动转到正文里指向的那部短剧；
- AI 短剧 / AI 漫剧 / 榜单直接读取网页已渲染的卡片，与网页逐条一致。

## 许可

MIT，见 [LICENSE](LICENSE)。数据与内容版权归黄果短剧所有。
