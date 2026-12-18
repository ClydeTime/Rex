# Rex 通用图片解密

Rex 模块的封面和详情页图片经过加密，需要配合代理工具解密才能正常显示。

## 使用方法

按你的代理软件选择对应文件导入：

| 代理软件 | 文件 |
|---|---|
| Surge | `rex-image.sgmodule` |
| Loon | `rex-image.plugin` |
| Stash | `rex-image.stoverride` |
| Egern | `rex-image.yaml` |
| Quantumult X | `rex-image.conf` |
| Shadowrocket | `rex-image.module` |

所有模块都引用同一份脚本 `image-proxy.min.js`。模块里已经配好 MITM 域名和二进制响应体，导入后开启 MITM 即可。

Quantumult X 需要手动把 `rex-image.conf` 里的规则加进 `[rewrite_local]`，并把下面这行加进 `[mitm]`：

```
hostname = pic.hfdqcn.cn, pic.adjykj.com, pic.elcvgx.com, pic.qnlycc.cn, pic.drleao.cn, pic.eanfog.cn, pic.zdmhyg.cn, pic.tuafjz.cn, pic.ksfwni.cn
```

## 文件说明

| 文件 | 说明 |
|---|---|
| `image-proxy.js` | 通用脚本（可读版，便于查看和修改） |
| `image-proxy.min.js` | 压缩版，模块实际引用这个 |
| `rex-image.*` | 各代理软件的模块文件 |
