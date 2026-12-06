# 黄果短剧图片解密

黄果短剧的封面和详情页图片经过加密，需要配合代理工具解密才能正常显示。

脚本作者：MK

## 使用方法

按你的代理软件选择对应文件导入：

| 代理软件 | 文件 |
|---|---|
| Surge | `huangguo-image.sgmodule` |
| Loon | `huangguo-image.plugin` |
| Stash | `huangguo-image.stoverride` |
| Egern | `huangguo-image.yaml` |
| Quantumult X | `huangguo-image.conf` |
| Shadowrocket | `huangguo-image.module` |

所有模块都引用同一份脚本 `image-proxy.min.js`。模块里已经配好 MITM 域名和二进制响应体，导入后开启 MITM 即可。

Quantumult X 需要手动把 `huangguo-image.conf` 里的内容加进 `[rewrite_local]`，并把域名加进 `[mitm]` 的 `hostname`。

## 文件说明

| 文件 | 说明 |
|---|---|
| `image-proxy.js` | 通用脚本（可读版，便于查看和修改） |
| `image-proxy.min.js` | 压缩版，模块实际引用这个 |
| `huangguo-image.*` | 各代理软件的模块文件 |
