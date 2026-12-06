# 发布流程

源码放在本地 `src/`，不进仓库；仓库只放加密后的 `modules/<模块>.js`。

## 每次发布

```sh
# 1) 改源码
vi src/huangguo.source.js

# 2) 先校验（加密后无法再测）
node ~/.codex/skills/rex-modules/scripts/validate.mjs src/huangguo.source.js

# 3) 加密生成发布文件
node tools/encrypt.mjs src/huangguo.source.js modules/huangguo.js

# 4) 提交推送
git add modules/huangguo.js && git commit -m "release: v<版本>" && git push
```

## 新增模块

1. 源码放 `src/<模块>.js`；
2. `node tools/encrypt.mjs src/<模块>.js modules/<模块>.js`；
3. 在 README 的「模块」下加一行，安装链接：

```
https://rexnow.tv/widget/?url=https://raw.githubusercontent.com/ClydeTime/Rex/refs/heads/main/modules/<模块>.js
```

## 注意

- 改完源码必须重新加密，直接改 `modules/*.js` 会破坏签名；
- 加密模块只能在 Rex App 中运行，网页测试器和本地脚本都不认；
- 版本号写在源码的 `WidgetMetadata.version`，加密后无法修改。
