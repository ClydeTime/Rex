# 发布流程

源码放在本地 `src/`，**不进仓库**；仓库只放加密后的 `modules/<模块>.js`。

## 每次发布

```sh
# 1) 改本地源码
vi src/huangguo.source.js

# 2) 先本地校验（加密后就没法再测了）
node ~/.codex/skills/rex-modules/scripts/validate.mjs src/huangguo.source.js
node ~/.codex/skills/rex-modules/scripts/run-module.mjs src/huangguo.source.js loadLatest \
  --mode live --params '{"page":"1"}'

# 3) 用官方加密服务生成发布文件
node tools/encrypt.mjs src/huangguo.source.js modules/huangguo.js

# 4) 提交并推送
git add modules/huangguo.js
git commit -m "release: huangguo v<版本>"
git push
```

## 确认加密成功

```sh
head -1 modules/huangguo.js     # 必须是 REXENC
python3 -c "import json;print(json.load(open('modules/huangguo.js'))if 0 else '')" 2>/dev/null
```

加密头是第 2 行 JSON，包含 `"v"`、`"alg"`、`"iv"`、`"kb"`。

## 注意

- 每次改完源码都要**重新加密**，直接改 `modules/huangguo.js` 会破坏签名；
- 加密模块只能在 Rex App 中运行，网页测试器和本地脚本都不认；
- 版本号写在源码的 `WidgetMetadata.version`，加密后无法修改。
