# Rex 模块

Rex 模块与配套工具。

## 模块

### 黄果短剧

AI 短剧、AI 漫剧、榜单和吃瓜，支持搜索与播放。

**安装**：[点此在 Rex 中安装](https://rexnow.tv/widget/?url=https://raw.githubusercontent.com/ClydeTime/Rex/refs/heads/main/modules/huangguo.js)

> 封面和详情页图片需要配合代理工具解密，见 [proxy](#proxy)。

## proxy

黄果短剧的图片解密脚本，支持 Surge、Loon、Stash、Egern、Quantumult X、Shadowrocket。

| 代理软件 | 模块文件 |
|---|---|
| Surge | [huangguo-image.sgmodule](proxy/huangguo-image.sgmodule) |
| Loon | [huangguo-image.plugin](proxy/huangguo-image.plugin) |
| Stash | [huangguo-image.stoverride](proxy/huangguo-image.stoverride) |
| Egern | [huangguo-image.yaml](proxy/huangguo-image.yaml) |
| Quantumult X | [huangguo-image.conf](proxy/huangguo-image.conf) |
| Shadowrocket | [huangguo-image.module](proxy/huangguo-image.module) |

导入模块并开启 MITM 即可。详细说明见 [proxy/README.md](proxy/README.md)。

## 安装方式

模块在 `modules/` 目录下，用 `rexnow.tv/widget` 带上原始地址：

```
https://rexnow.tv/widget/?url=https://raw.githubusercontent.com/ClydeTime/Rex/refs/heads/main/modules/<模块文件名>.js
```

## 许可

MIT，见 [LICENSE](LICENSE)。
