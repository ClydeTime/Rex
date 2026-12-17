# Rex 模块

Rex 模块与配套工具。

## 模块

### 黄果短剧

AI 短剧、AI 漫剧、黄果原创、热门标签、专题专辑、榜单与吃瓜，支持搜索与播放。

**安装模块**：[点此在 Rex 中安装](https://rexnow.tv/widget/?url=https://raw.githubusercontent.com/ClydeTime/Rex/refs/heads/main/modules/huangguo.js)

**安装发现页**：[下载 huangguo-home.rex](home/huangguo-home.rex)，在 Rex 中导入

> 封面和详情页图片需要配合代理工具解密，见 [proxy](#proxy)。

## home

黄果短剧发现页，包含首屏、榜单、标签、专题、原创等 21 个页面板块。

| 文件 | 说明 |
|---|---|
| `huangguo-home.rex` | 可直接导入 Rex 的发现页包 |
| `huangguo-home/` | 解包后的源文件，便于修改 |

## proxy

Rex 通用图片解密脚本，支持 Surge、Loon、Stash、Egern、Quantumult X、Shadowrocket。

| 代理软件 | 模块文件 |
|---|---|
| Surge | [rex-image.sgmodule](proxy/rex-image.sgmodule) |
| Loon | [rex-image.plugin](proxy/rex-image.plugin) |
| Stash | [rex-image.stoverride](proxy/rex-image.stoverride) |
| Egern | [rex-image.yaml](proxy/rex-image.yaml) |
| Quantumult X | [rex-image.conf](proxy/rex-image.conf) |
| Shadowrocket | [rex-image.module](proxy/rex-image.module) |

导入模块并开启 MITM 即可。详细说明见 [proxy/README.md](proxy/README.md)。

## 安装方式

模块在 `modules/` 目录下，用 `rexnow.tv/widget` 带上原始地址：

```
https://rexnow.tv/widget/?url=https://raw.githubusercontent.com/ClydeTime/Rex/refs/heads/main/modules/<模块文件名>.js
```

## 许可

MIT，见 [LICENSE](LICENSE)。
