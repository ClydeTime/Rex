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

// 预置 S 盒，避免每次运行现算（256×254 次乘法）。
var SBOX = [99, 124, 119, 123, 242, 107, 111, 197, 48, 1, 103, 43, 254, 215, 171, 118, 202, 130, 201, 125, 250, 89, 71, 240, 173, 212, 162, 175, 156, 164, 114, 192, 183, 253, 147, 38, 54, 63, 247, 204, 52, 165, 229, 241, 113, 216, 49, 21, 4, 199, 35, 195, 24, 150, 5, 154, 7, 18, 128, 226, 235, 39, 178, 117, 9, 131, 44, 26, 27, 110, 90, 160, 82, 59, 214, 179, 41, 227, 47, 132, 83, 209, 0, 237, 32, 252, 177, 91, 106, 203, 190, 57, 74, 76, 88, 207, 208, 239, 170, 251, 67, 77, 51, 133, 69, 249, 2, 127, 80, 60, 159, 168, 81, 163, 64, 143, 146, 157, 56, 245, 188, 182, 218, 33, 16, 255, 243, 210, 205, 12, 19, 236, 95, 151, 68, 23, 196, 167, 126, 61, 100, 93, 25, 115, 96, 129, 79, 220, 34, 42, 144, 136, 70, 238, 184, 20, 222, 94, 11, 219, 224, 50, 58, 10, 73, 6, 36, 92, 194, 211, 172, 98, 145, 149, 228, 121, 231, 200, 55, 109, 141, 213, 78, 169, 108, 86, 244, 234, 101, 122, 174, 8, 186, 120, 37, 46, 28, 166, 180, 198, 232, 221, 116, 31, 75, 189, 139, 138, 112, 62, 181, 102, 72, 3, 246, 14, 97, 53, 87, 185, 134, 193, 29, 158, 225, 248, 152, 17, 105, 217, 142, 148, 155, 30, 135, 233, 206, 85, 40, 223, 140, 161, 137, 13, 191, 230, 66, 104, 65, 153, 45, 15, 176, 84, 187, 22];
var INV = [82, 9, 106, 213, 48, 54, 165, 56, 191, 64, 163, 158, 129, 243, 215, 251, 124, 227, 57, 130, 155, 47, 255, 135, 52, 142, 67, 68, 196, 222, 233, 203, 84, 123, 148, 50, 166, 194, 35, 61, 238, 76, 149, 11, 66, 250, 195, 78, 8, 46, 161, 102, 40, 217, 36, 178, 118, 91, 162, 73, 109, 139, 209, 37, 114, 248, 246, 100, 134, 104, 152, 22, 212, 164, 92, 204, 93, 101, 182, 146, 108, 112, 72, 80, 253, 237, 185, 218, 94, 21, 70, 87, 167, 141, 157, 132, 144, 216, 171, 0, 140, 188, 211, 10, 247, 228, 88, 5, 184, 179, 69, 6, 208, 44, 30, 143, 202, 63, 15, 2, 193, 175, 189, 3, 1, 19, 138, 107, 58, 145, 17, 65, 79, 103, 220, 234, 151, 242, 207, 206, 240, 180, 230, 115, 150, 172, 116, 34, 231, 173, 53, 133, 226, 249, 55, 232, 28, 117, 223, 110, 71, 241, 26, 113, 29, 41, 197, 137, 111, 183, 98, 14, 170, 24, 190, 27, 252, 86, 62, 75, 198, 210, 121, 32, 154, 219, 192, 254, 120, 205, 90, 244, 31, 221, 168, 51, 136, 7, 199, 49, 177, 18, 16, 89, 39, 128, 236, 95, 96, 81, 127, 169, 25, 181, 74, 13, 45, 229, 122, 159, 147, 201, 156, 239, 160, 224, 59, 77, 174, 42, 245, 176, 200, 235, 187, 60, 131, 83, 153, 97, 23, 43, 4, 126, 186, 119, 214, 38, 225, 105, 20, 99, 85, 33, 12, 125];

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
  out["Cache-Control"] = "public, max-age=604800, immutable";
  out["X-Rex-Image"] = "decrypted-v2";
  return out;
}

// 图片域名逐个列举，新增域名时在这里补一项。
var HOSTS = /^https:\/\/pic\.(?:(?:qnlycc|drleao|eanfog|zdmhyg|tuafjz|hfdqcn|ksfwni)\.cn|(?:elcvgx|adjykj)\.com)\//i;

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
