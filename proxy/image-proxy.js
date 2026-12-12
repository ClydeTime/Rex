/**
 * Rex 通用图片解密
 * 支持：Surge / Loon / Stash / Egern / Quantumult X / Shadowrocket
 */
function detectEnv() {
  if (typeof Egern !== "undefined") return "Egern";
  if (typeof $environment !== "undefined" && $environment["surge-version"]) return "Surge";
  if (typeof $environment !== "undefined" && $environment["stash-version"]) return "Stash";
  if (typeof $environment !== "undefined" && $environment["loon-version"]) return "Loon";
  if (typeof $task !== "undefined") return "Quantumult X";
  if (typeof $loon !== "undefined") return "Loon";
  if (typeof $rocket !== "undefined") return "Shadowrocket";
  return "Unknown";
}

var PLATFORM = detectEnv();

function log(message) {
  console.log("[rex-image] " + message);
}

/* ---------------- AES-128-CBC 解密 ---------------- */

var SBOX = [];
var INV = [];

(function buildSbox() {
  function gmul(a, b) {
    var r = 0;
    for (var i = 0; i < 8; i++) {
      if (b & 1) r ^= a;
      a = ((a << 1) ^ ((a & 0x80) ? 0x1b : 0)) & 0xff;
      b >>>= 1;
    }
    return r;
  }
  for (var x = 0; x < 256; x++) {
    var y = 0;
    if (x) {
      y = 1;
      for (var p = 0; p < 254; p++) y = gmul(y, x);
    }
    var v = (y ^ 99) & 0xff;
    for (var s = 1; s <= 4; s++) v ^= ((y << s) | (y >>> (8 - s))) & 0xff;
    SBOX[x] = v;
    INV[v] = x;
  }
})();

// 密钥是字符串的 ASCII 字节（不是十六进制），与站点脚本一致。
var KEY_TEXT = "f5d965df75336270";
var IV_TEXT = "97b60394abc2fbe1";

var KEY = KEY_TEXT.split("").map(function (c) { return c.charCodeAt(0); });
var CHAIN = IV_TEXT.split("").map(function (c) { return c.charCodeAt(0); });

var ROUND_KEY = (function expand() {
  var w = KEY.slice(0);
  var rcon = 1;
  for (var k = 16; k < 176; k += 4) {
    var t = w.slice(k - 4, k);
    if (k % 16 === 0) {
      t.push(t.shift());
      for (var i = 0; i < 4; i++) t[i] = SBOX[t[i]];
      t[0] ^= rcon;
      rcon = gmul(rcon, 2);
    }
    for (var j = 0; j < 4; j++) w[k + j] = w[k + j - 16] ^ t[j];
  }
  return w;
})();

function gmul(a, b) {
  var r = 0;
  for (var i = 0; i < 8; i++) {
    if (b & 1) r ^= a;
    a = ((a << 1) ^ ((a & 0x80) ? 0x1b : 0)) & 0xff;
    b >>>= 1;
  }
  return r & 0xff;
}

// 预计算 GF(2^8) 乘法表，把 AES 还原列变换从 ~4 亿次位运算降到查表。
var M9 = new Uint8Array(256), M11 = new Uint8Array(256),
    M13 = new Uint8Array(256), M14 = new Uint8Array(256);
(function buildMul() {
  for (var x = 0; x < 256; x++) {
    M9[x] = gmul(x, 9);
    M11[x] = gmul(x, 11);
    M13[x] = gmul(x, 13);
    M14[x] = gmul(x, 14);
  }
})();

// 两块固定缓冲区轮换，避免每轮 slice 分配（AES 每块 9 次，百万块就是百万次 GC）。
var _a = new Uint8Array(16), _b = new Uint8Array(16);

function decryptBlock(src, offset, prev) {
  var st = _a, tmp = _b;
  for (var i = 0; i < 16; i++) st[i] = src[offset + i] ^ ROUND_KEY[160 + i];

  for (var round = 9; round >= 0; round--) {
    var k = round * 16;
    // 逆字节代换 + 逆列移位（展开避免取模与双重循环）
    tmp[0]  = INV[st[0]]  ^ ROUND_KEY[k];
    tmp[1]  = INV[st[13]] ^ ROUND_KEY[k + 1];
    tmp[2]  = INV[st[10]] ^ ROUND_KEY[k + 2];
    tmp[3]  = INV[st[7]]  ^ ROUND_KEY[k + 3];
    tmp[4]  = INV[st[4]]  ^ ROUND_KEY[k + 4];
    tmp[5]  = INV[st[1]]  ^ ROUND_KEY[k + 5];
    tmp[6]  = INV[st[14]] ^ ROUND_KEY[k + 6];
    tmp[7]  = INV[st[11]] ^ ROUND_KEY[k + 7];
    tmp[8]  = INV[st[8]]  ^ ROUND_KEY[k + 8];
    tmp[9]  = INV[st[5]]  ^ ROUND_KEY[k + 9];
    tmp[10] = INV[st[2]]  ^ ROUND_KEY[k + 10];
    tmp[11] = INV[st[15]] ^ ROUND_KEY[k + 11];
    tmp[12] = INV[st[12]] ^ ROUND_KEY[k + 12];
    tmp[13] = INV[st[9]]  ^ ROUND_KEY[k + 13];
    tmp[14] = INV[st[6]]  ^ ROUND_KEY[k + 14];
    tmp[15] = INV[st[3]]  ^ ROUND_KEY[k + 15];

    if (round) {
      // 逆列混淆
      var c0 = tmp[0], c1 = tmp[1], c2 = tmp[2], c3 = tmp[3];
      st[0] = M14[c0] ^ M11[c1] ^ M13[c2] ^ M9[c3];
      st[1] = M14[c1] ^ M11[c2] ^ M13[c3] ^ M9[c0];
      st[2] = M14[c2] ^ M11[c3] ^ M13[c0] ^ M9[c1];
      st[3] = M14[c3] ^ M11[c0] ^ M13[c1] ^ M9[c2];
      c0 = tmp[4]; c1 = tmp[5]; c2 = tmp[6]; c3 = tmp[7];
      st[4] = M14[c0] ^ M11[c1] ^ M13[c2] ^ M9[c3];
      st[5] = M14[c1] ^ M11[c2] ^ M13[c3] ^ M9[c0];
      st[6] = M14[c2] ^ M11[c3] ^ M13[c0] ^ M9[c1];
      st[7] = M14[c3] ^ M11[c0] ^ M13[c1] ^ M9[c2];
      c0 = tmp[8]; c1 = tmp[9]; c2 = tmp[10]; c3 = tmp[11];
      st[8]  = M14[c0] ^ M11[c1] ^ M13[c2] ^ M9[c3];
      st[9]  = M14[c1] ^ M11[c2] ^ M13[c3] ^ M9[c0];
      st[10] = M14[c2] ^ M11[c3] ^ M13[c0] ^ M9[c1];
      st[11] = M14[c3] ^ M11[c0] ^ M13[c1] ^ M9[c2];
      c0 = tmp[12]; c1 = tmp[13]; c2 = tmp[14]; c3 = tmp[15];
      st[12] = M14[c0] ^ M11[c1] ^ M13[c2] ^ M9[c3];
      st[13] = M14[c1] ^ M11[c2] ^ M13[c3] ^ M9[c0];
      st[14] = M14[c2] ^ M11[c3] ^ M13[c0] ^ M9[c1];
      st[15] = M14[c3] ^ M11[c0] ^ M13[c1] ^ M9[c2];
    } else {
      for (var j = 0; j < 16; j++) st[j] = tmp[j];
    }
  }

  for (var o = 0; o < 16; o++) st[o] ^= prev[o];
  return st;
}

function decrypt(buf) {
  if (!buf.length || buf.length % 16) throw new Error("响应体长度不是 16 的倍数");
  var out = new Uint8Array(buf.length);
  // 初始向量 = 8 字节前缀 + 8 个 0
  var prev = CHAIN.concat([0, 0, 0, 0, 0, 0, 0, 0]);
  for (var off = 0; off < buf.length; off += 16) {
    var block = decryptBlock(buf, off, prev);
    for (var i = 0; i < 16; i++) out[off + i] = block[i];
    prev = Array.prototype.slice.call(buf, off, off + 16);
  }
  return out;
}

/* ---------------- 工具 ---------------- */

function sniff(b) {
  if (!b || b.length < 12) return "";
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return "image/jpeg";
  if (b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71 &&
      b[4] === 13 && b[5] === 10 && b[6] === 26 && b[7] === 10) return "image/png";
  if (b[0] === 71 && b[1] === 73 && b[2] === 70 && b[3] === 56 &&
      (b[4] === 55 || b[4] === 57) && b[5] === 97) return "image/gif";
  if (b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 &&
      b[8] === 87 && b[9] === 69 && b[10] === 66 && b[11] === 80) return "image/webp";
  if (b[0] === 0 && b[1] === 0 && b[2] === 0 && (b[3] === 12 || b[3] === 20) &&
      String.fromCharCode(b[4], b[5], b[6], b[7]) === "ftyp") return "image/avif";
  return "";
}

function toBytes(body, alt) {
  if (body && typeof body.length === "number" && body.BYTES_PER_ELEMENT === 1 && body.buffer) return body;
  if (typeof ArrayBuffer !== "undefined" && body instanceof ArrayBuffer) return new Uint8Array(body);
  if (alt && typeof alt.length === "number" && alt.BYTES_PER_ELEMENT === 1 && alt.buffer) return alt;
  if (typeof ArrayBuffer !== "undefined" && alt instanceof ArrayBuffer) return new Uint8Array(alt);
  return null;
}

function cleanHeaders(headers, type) {
  var out = {};
  Object.keys(headers || {}).forEach(function (k) {
    if (!/^(content-type|content-length|content-encoding|transfer-encoding|etag|content-md5|digest|content-digest|repr-digest|accept-ranges|content-range|cache-control)$/i.test(k)) {
      out[k] = headers[k];
    }
  });
  out["Content-Type"] = type;
  out["Cache-Control"] = "no-store";
  out["X-Rex-Image"] = "decrypted-v1";
  return out;
}

// 图片域名逐个列举，新增域名时在这里补一项。
var HOSTS = /^https:\/\/pic\.(?:(?:qnlycc|drleao|eanfog|zdmhyg|tuafjz|hfdqcn)\.cn|(?:elcvgx|adjykj)\.com)\//i;

/* ---------------- 主流程 ---------------- */

(function main() {
  try {
    if (!HOSTS.test(String($request && $request.url || ""))) return $done({});
    // 源站超时/错误时，body 是 CDN 的错误页（几百字节），放行会给客户端一坨乱码。
    // 直接 abort，让客户端按「图片加载失败」处理，比显示错误页更干净。
    if (Number($response && $response.status) !== 200) {
      log("upstream " + $response.status + ", abort");
      return $done({ abort: true });
    }

    var body = toBytes($response.body, $response.bodyBytes);
    if (!body) { log("no binary body"); return $done({}); }

    // 已经是明文（或重复命中、别的模块已解密）就不再处理。
    if (sniff(body)) return $done({});

    // 长度不是 16 的倍数：不是 AES 块，多半是明文或错误页，原样放行。
    if (!body.length || body.length % 16) { log("len " + body.length + " not %16, pass"); return $done({}); }

    var plain = decrypt(body);
    var type = sniff(plain);
    if (!type) { log("decrypt result not an image, pass"); return $done({}); }

    var result = { headers: cleanHeaders($response.headers, type), body: plain };
    if (PLATFORM === "Quantumult X") {
      result = {
        headers: result.headers,
        bodyBytes: plain.buffer.slice(plain.byteOffset, plain.byteOffset + plain.byteLength)
      };
    }
    log("decoded " + plain.length + " bytes " + type);
    return $done(result);
  } catch (error) {
    log("failed: " + (error && error.message || error));
    return $done({ abort: true });
  }
})();
