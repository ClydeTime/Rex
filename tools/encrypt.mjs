#!/usr/bin/env node
// 用 Rex 官方加密服务把源码编译成可导入的加密模块。
// 用法: node tools/encrypt.mjs src/huangguo.source.js modules/huangguo.js
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, basename } from 'node:path';

const ENDPOINT = 'https://api.rexnow.tv/api/widgets/encrypt';
const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('用法: node tools/encrypt.mjs <源码.js> <输出.js>');
  process.exit(1);
}

const source = await readFile(input, 'utf8');
if (!/^\s*(?:var|let|const)?\s*WidgetMetadata\s*=/.test(source)) {
  console.error('✗ 源码里没有顶层 WidgetMetadata 声明');
  process.exit(1);
}
if (/^(?:FWENC|REXENC)/.test(source.trimStart())) {
  console.error('✗ 这是已加密文件，需要原始源码');
  process.exit(1);
}

console.error(`→ 加密 ${basename(input)} (${(Buffer.byteLength(source) / 1024).toFixed(1)} KiB)`);
const res = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  body: source,
  credentials: 'omit',
  cache: 'no-store'
});

if (!res.ok) {
  const hint = { 400: '服务无法识别这个模块', 413: '文件过大', 422: '源码无法混淆', 429: '请求过于频繁', 503: '服务繁忙' }[res.status] ?? '未知错误';
  console.error(`✗ 加密失败 HTTP ${res.status}：${hint}`);
  process.exit(1);
}

const encrypted = (await res.text()).trim();
const lines = encrypted.split('\n');
if (lines[0] !== 'REXENC' || lines.length < 3) {
  console.error('✗ 返回内容不是合法的加密模块');
  process.exit(1);
}

let header;
try { header = JSON.parse(lines[1]); } catch { console.error('✗ 加密头无法解析'); process.exit(1); }

await mkdir(dirname(output), { recursive: true });
await writeFile(output, encrypted + '\n');

const version = /version:\s*"([^"]+)"/.exec(source)?.[1] ?? '?';
console.error(`✓ 已生成 ${output}`);
console.error(`  版本 ${version} · ${header.alg} · ${(Buffer.byteLength(encrypted) / 1024).toFixed(1)} KiB`);
console.error('  注意：加密模块只能在 Rex 中运行，本地无法再校验。');
