var WidgetMetadata = {
  id: "local.rex.huangguo",
  title: "黄果短剧",
  version: "4.2.0",
  requiredVersion: "0.0.7",
  contentType: "video",
  description: "AI短剧、AI漫剧、推荐、榜单与吃瓜视频。",
  author: "Jax · adapted from WEP-56/community",
  site: "https://huangguoai.com",
  iconurl: "https://huangguoai.com/favicon.ico",
  detailCacheDuration: 60,
  modules: [
    { id: "latest", title: "最近更新", functionName: "loadLatest", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page" }] },
    { id: "feed", title: "推荐榜", functionName: "loadFeed", type: "video", cacheDuration: 300,
      params: [{ name: "page", title: "页码", type: "page" }] },
    { id: "aiDrama", title: "AI短剧", functionName: "loadAIDrama", type: "video", cacheDuration: 300,
      params: [
        { name: "sort", title: "排序", type: "enumeration", enumOptions: [
          { title: "当前热播", value: "hot" },
          { title: "最近更新", value: "new" },
          { title: "小蓝原创", value: "original" }
        ] },
        { name: "page", title: "页码", type: "page" }
      ] },
    { id: "aiComic", title: "AI漫剧", functionName: "loadAIComic", type: "video", cacheDuration: 300,
      params: [
        { name: "sort", title: "排序", type: "enumeration", enumOptions: [
          { title: "当前热播", value: "hot" },
          { title: "最近更新", value: "new" }
        ] },
        { name: "page", title: "页码", type: "page" }
      ] },
    { id: "rankHot", title: "热播榜", functionName: "loadHotRank", type: "video", cacheDuration: 300 },
    { id: "rankRising", title: "飙升榜", functionName: "loadRisingRank", type: "video", cacheDuration: 300 },
    { id: "gossip", title: "吃瓜", functionName: "loadGossip", type: "video", cacheDuration: 300,
      params: [
        { name: "sort", title: "排序", type: "enumeration", enumOptions: [
          { title: "最新", value: "new" },
          { title: "最热", value: "hot" }
        ] },
        { name: "page", title: "页码", type: "page" }
      ] },
    { id: "loadResource", title: "播放线路", functionName: "loadResource", type: "stream", cacheDuration: 0 }
  ],
  search: { id: "search", title: "搜索", functionName: "search",
    params: [{ name: "page", title: "页码", type: "page" }] }
};

var HG = "https://huangguoai.com";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function hgH(referer) {
  return {
    Accept: "application/json, text/plain, */*",
    Referer: referer || HG + "/", Origin: HG, "User-Agent": UA
  };
}

// 明确声明 JSON 实体，避免客户端按表单发送 {} 时服务端判成无参数。
function hgBodyHeaders() {
  var headers = hgH();
  headers["Content-Type"] = "application/json";
  return headers;
}

function hgNum(value, fallback, max) {
  var n = Number(value);
  return isFinite(n) && Math.floor(n) === n && n >= 0 ? Math.min(n, max || 100000) : fallback;
}

function hgPage(params) {
  return Math.max(1, hgNum(params && params.page, 1));
}

async function hgApi(path, query, post) {
  var url = HG + path;
  var keys = Object.keys(query || {});
  if (keys.length) url += "?" + keys.map(function (k) {
    return encodeURIComponent(k) + "=" + encodeURIComponent(String(query[k]));
  }).join("&");

  if (!post) {
    var plain = await hgSend(function () { return Widget.http.get(url, { headers: hgH() }); });
    return hgUnwrap(plain);
  }

  // 播放接口只接受「POST + 无查询参数」。
  // 服务端把缺 Content-Type 的 {} 当表单，直接回「播放参数无效」，资源列表就空了；
  // 而有些客户端又不接受空字符串实体。所以三种发法依次试，谁先拿到 status=1 用谁。
  var attempts = [
    function () { return Widget.http.post(url, {}, { headers: hgBodyHeaders() }); },
    function () { return Widget.http.post(url, "{}", { headers: hgBodyHeaders() }); },
    function () { return Widget.http.post(url, "", { headers: hgH() }); }
  ];
  var lastError = null;
  for (var i = 0; i < attempts.length; i++) {
    var body;
    try { body = (await attempts[i]()).data; }
    catch (error) { lastError = error; continue; }
    var parsed = parseBody(body);
    if (parsed && Number(parsed.status) === 1) return parsed.data || {};
    if (parsed && parsed.status != null) lastError = new Error(String(parsed.msg || "黄果接口返回失败"));
    else lastError = new Error("黄果接口返回的不是 JSON");
  }
  throw new Error("黄果接口请求失败：" + String(lastError && lastError.message || lastError || "未知错误"));
}

async function hgSend(fn) {
  try { return (await fn()).data; }
  catch (error) { throw new Error("黄果接口请求失败：" + String(error && error.message || error)); }
}

function hgUnwrap(body) {
  var parsed = parseBody(body);
  if (!parsed || typeof parsed !== "object" || parsed.status == null) throw new Error("黄果接口结构已变化");
  if (Number(parsed.status) !== 1) throw new Error(String(parsed.msg || "黄果接口返回失败"));
  return parsed.data || {};
}

// Rex 会把详情页列出的资源和真正播放时的 url 逐字比较，两次返回值不同就报
// 「所选资源已变化」。黄果每次调用播放接口都重新签名 auth_key，所以同一集必须复用同一份地址。
var hgMemo = {};
// auth_key 首段是签名时刻（实测 50 分钟仍可播），这里 40 分钟才续签：
// 详情页慢慢看、切集再回来都还是同一条地址；超过窗口说明可能将失效，下次自动重签。
var HG_URL_TTL = 2400;
// 缓存命名空间带版本号：旧版本留下的地址/线路结构不同，混用会让 Rex 判定资源已变化。
var HG_CACHE = "hg2:";

// 只校验「有 url 且是 http(s)」：缓存里既可能是线路 [{name,url}]，也可能是吃瓜 [{index,url}]。
// 判定过严会让缓存永远不命中，于是每次重新签名，最终表现为「所选资源已变化」。
function hgValidStream(list) {
  if (!Array.isArray(list) || !list.length) return false;
  for (var i = 0; i < list.length; i++) {
    var item = list[i];
    if (!item || typeof item.url !== "string" || !/^https?:\/\//i.test(item.url)) return false;
  }
  return true;
}

function hgPlain(hit) {
  if (typeof hit === "string") { try { hit = JSON.parse(hit); } catch (error) { return null; } }
  return hit && hgValidStream(hit.list) ? hit : null;
}

// 播放地址对两次调用必须完全一致；只用本模块 storage，避免别的模块同名缓存串味。
function hgRead(key, aliases) {
  try {
    var hit = hgPlain(Widget.storage.get(HG_CACHE + key));
    if (hit) return hit;
    var keys = aliases || [];
    for (var i = 0; i < keys.length; i++) {
      hit = hgPlain(Widget.storage.get(HG_CACHE + keys[i]));
      if (hit) return hit;
    }
  } catch (error) {}
  return null;
}

function hgRemember(key, list, now, aliases) {
  var entry = { at: now, list: list };
  hgMemo[key] = entry;
  try {
    Widget.storage.set(HG_CACHE + key, entry);
    (aliases || []).forEach(function (alias) { Widget.storage.set(HG_CACHE + alias, entry); });
  } catch (error) {}
  return list;
}

// 缓存跨调用、跨运行环境共享：同一集在窗口内反复打开拿到的都是同一条地址。
function hgCached(keys, now, load) {
  var primary = keys[0];
  var hit = hgRead(primary, keys.slice(1)) || hgMemo[primary];
  for (var i = 1; i < keys.length; i++) { if (!hit && hgMemo[keys[i]]) hit = hgMemo[keys[i]]; }
  if (hit && now - Number(hit.at || 0) < HG_URL_TTL) return hit.list;
  return load(hit && hit.list);
}

// 并发调用（详情页列资源与点击播放）几乎不会同帧发生：先落盘，再读回最终值。
// 不能忙等——运行时时钟不一定前进，忙等会直接把模块卡死成「未加载到相关资源」。
async function hgStable(keys, sign) {
  var now = Math.floor(Date.now() / 1000);
  var list = await sign();
  if (!list.length) return [];
  // 并发时可能另一方已经写好了：先复读，别人先落地就用别人的，避免互相覆盖导致两边地址不同。
  var settled = hgRead(keys[0], keys.slice(1));
  if (settled && now - Number(settled.at || 0) < HG_URL_TTL) return settled.list;
  hgRemember(keys[0], list, now, keys.slice(1));
  return list;
}

function parseBody(body) {
  if (typeof body !== "string") return body;
  try { return JSON.parse(body); } catch (error) { return null; }
}

function hgRows(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  if (data && Array.isArray(data.list)) return data.list;
  return [];
}

function hgImage(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url) ? url : undefined;
}

function hgGenres(tags) {
  return (Array.isArray(tags) ? tags : []).map(function (tag) {
    return typeof tag === "string" ? tag : String(tag && (tag.name || tag.title) || "");
  }).filter(Boolean).slice(0, 20).map(function (tag) { return { id: tag, title: tag }; });
}

// 视频条目：/api/videos、/api/feed/recommend、/api/search、/api/ranks/* 共用。
function hgItem(row) {
  if (!row || typeof row !== "object") return null;
  var id = row.id != null ? row.id : row.video_id;
  var title = String(row.title || "").trim();
  if (id == null || !title) return null;
  var link = "huangguo:video:" + String(id);
  var item = { id: link, type: "url", link: link, title: title,
    description: String(row.description || ""), customHeaders: hgH() };
  var cover = hgImage(row.cover);
  if (cover) { item.posterPath = cover; item.coverUrl = cover; }
  var score = Number(row.score);
  if (isFinite(score) && score > 0) item.rating = score;
  var duration = Number(row.duration);
  if (isFinite(duration) && duration > 0) item.duration = duration;
  var genres = hgGenres(row.tags);
  if (genres.length) item.genreItems = genres;
  if (/^\d{4}-\d{2}-\d{2}/.test(String(row.created_at || ""))) item.releaseDate = String(row.created_at).slice(0, 10);
  var labels = [];
  if (Number(row.rank) > 0) labels.push("#" + Number(row.rank));
  if (row.metric_label && Number(row.metric_value) > 0) labels.push(row.metric_label + " " + Number(row.metric_value));
  if (row.is_original === 1 || row.is_original === true) labels.push("原创");
  else if (row.is_hot === 1 || row.is_hot === true) labels.push("热播");
  if (Number(row.episode_count) > 0) labels.push("更新 " + Number(row.episode_count) + " 集");
  if (Number(row.total_episodes) > 0) labels.push("共 " + Number(row.total_episodes) + " 集");
  if (row.is_finished === true) labels.push("已完结");
  else if (row.is_finished === false) labels.push("连载中");
  item.subtitle = labels.join(" · ");
  if (row.author && row.author.name) {
    item.peoples = [{ id: String(row.author.id || row.author.name), title: String(row.author.name), role: "作者" }];
  }
  return item;
}

// 吃瓜条目：/api/posts 返回。
function hgPostItem(row) {
  if (!row || row.id == null) return null;
  var title = String(row.title || "").trim();
  if (!title) return null;
  var link = "huangguo:post:" + String(row.id);
  var item = { id: link, type: "url", link: link, title: title,
    description: String(row.desc || "").trim(), customHeaders: hgH() };
  var cover = hgImage(row.cover);
  if (cover) { item.posterPath = cover; item.coverUrl = cover; }
  var genres = hgGenres(row.tags);
  if (genres.length) item.genreItems = genres;
  var labels = [];
  if (row.author && row.author.name) labels.push(String(row.author.name));
  if (/^\d{4}-\d{2}-\d{2}/.test(String(row.created_at || ""))) labels.push(String(row.created_at).slice(0, 10));
  if (Number(row.hot) > 0) labels.push("热度 " + Number(row.hot));
  item.subtitle = labels.join(" · ");
  return item;
}

function hgCollect(rows, mapper, limit) {
  var seen = Object.create(null);
  return rows.map(mapper).filter(function (item) {
    if (!item || seen[item.id]) return false;
    seen[item.id] = true;
    return true;
  }).slice(0, limit || 100);
}

async function loadLatest(params) {
  return hgCollect(hgRows(await hgApi("/api/videos", { page: hgPage(params), size: 20, sort: "new" })), hgItem);
}

async function loadFeed(params) {
  return hgCollect(hgRows(await hgApi("/api/feed/recommend", { page: hgPage(params), size: 20 })), hgItem);
}

// 站点 /ai-duanju/hot/（短剧）与 /ai-manju/hot/（漫剧）的第一页按自己的热度算法渲染，
// 接口 sort=hot_window 与它顺序不同，只有前 8 条吻合。
// 所以第一页直接读页面里 data-channel-panel="hot" 的卡片，保证与网页完全一致；
// 第 2 页起页面要 JS 拉取，退回接口排序。
var HG_CHANNEL = { 24: "/ai-duanju/", 25: "/ai-manju/" };

async function hgChannelHTML(cateId, tab, page) {
  var base = HG_CHANNEL[cateId];
  var path = base + (tab === "new" ? "" : tab + "/") + (page > 1 ? page + "/" : "");
  var html;
  try { html = (await Widget.http.get(HG + path, { headers: hgH(HG + path) })).data; }
  catch (error) { return null; }
  if (typeof html !== "string" || html.length < 10000) return null;
  var $ = Widget.html.load(html);
  var panel = tab === "new" ? "latest" : "hot";
  var root = $('[data-channel-panel="' + panel + '"]').first();
  if (!root.length) return null;
  var items = [];
  root.find(".hg-drama-card").each(function (_, node) {
    // 页面一个面板固定 12 张卡片，多出来的是推荐位，截断以保持与网页一致。
    if (items.length >= 12) return;
    var el = $(node);
    var id = el.attr("data-track-item-id");
    var title = el.attr("data-track-item-name") || el.find(".hg-drama-card__title, h2").first().text().trim();
    if (!id || !title) return;
    var cover = el.find("img").first().attr("data-src") || el.find("img").first().attr("src");
    var item = hgItem({ id: Number(id), title: title, cover: cover,
      description: el.find(".hg-drama-card__desc").first().text().trim(),
      score: parseFloat((el.find(".hg-drama-card__score").text() || "").replace(/[^0-9.]/g, "")),
      created_at: "" });
    if (!item) return;
    var ep = (el.find(".hg-drama-card__episode").text() || "").match(/\d+/);
    if (ep) { item.subtitle = "更新 " + ep[0] + " 集"; item.episode_count = Number(ep[0]); }
    item.customHeaders = hgH(HG + path);
    items.push(item);
  });
  return items.length ? items : null;
}

async function hgCategory(params, cateId) {
  params = params || {};
  var tab = params.sort === "new" ? "new" : params.sort === "original" ? "original" : "hot";
  var page = hgPage(params);
  // 页面每页 12 条且顺序与接口不同，热播/最近更新一律读页面，和网页逐条一致；
  // 原创列表走接口（页面没有对应筛选）。
  if (tab === "hot" || tab === "new") {
    var scraped = await hgChannelHTML(cateId, tab, page);
    if (scraped) return scraped;
  }
  var query = { page: page, size: 20, cate_id: cateId, sort: tab === "new" ? "new" : "hot_window" };
  if (tab === "original") query.is_original = 1;
  return hgCollect(hgRows(await hgApi("/api/videos", query)), hgItem);
}

async function loadAIDrama(params) { return hgCategory(params, 24); }
async function loadAIComic(params) { return hgCategory(params, 25); }

// 站点 /ranks/<kind>/ 服务端直接渲染排行，顺序与 /api/ranks/* 不一致
// （实测 hot 榜前 8 条只有第 1 条相同）。为了保证与网页逐条一致，这里读页面。
// 拿不到页面时退回原接口。
var HG_RANKS = { hot: "hot", recommend: "recommend", potential: "potential" };

async function hgRankPage(kind) {
  var path = "/ranks/" + (HG_RANKS[kind] || kind) + "/";
  var html;
  try { html = (await Widget.http.get(HG + path, { headers: hgH(HG + path) })).data; }
  catch (error) { return null; }
  if (typeof html !== "string" || html.length < 10000) return null;
  var $ = Widget.html.load(html);
  var items = [];
  $(".hg-rank-list .hg-rank-item").each(function (_, node) {
    if (items.length >= 30) return;
    var el = $(node);
    var id = el.attr("data-track-id");
    var title = el.attr("data-track-title") || el.find(".hg-rank-item__title").first().text().trim();
    if (!id || !title) return;
    var link = el.find('a[href*="/video/"]').first().attr("href") || "";
    var cover = el.find("img").first().attr("data-src") || el.find("img").first().attr("src");
    var rank = (el.find(".hg-rank-num").first().text() || "").replace(/[^0-9]/g, "");
    var item = hgItem({ id: Number(id), title: title, cover: cover, rank: Number(rank),
      description: el.find(".hg-rank-item__desc").first().text().trim(),
      score: parseFloat((el.find(".hg-rank-item__score").text() || "").replace(/[^0-9.]/g, "")),
      created_at: "" });
    if (!item) return;
    var ep = (el.find(".hg-rank-item__ep").text() || "").match(/\d+/);
    if (ep) item.subtitle = "#" + (rank || items.length + 1) + " · 更新 " + ep[0] + " 集";
    else if (rank) item.subtitle = "#" + rank;
    item.customHeaders = hgH(HG + path);
    items.push(item);
  });
  return items.length ? items : null;
}

async function hgRank(kind) {
  var scraped = await hgRankPage(kind);
  if (scraped) return scraped;
  return hgCollect(hgRows(await hgApi("/api/ranks/" + (HG_RANKS[kind] || kind))), hgItem);
}

async function loadHotRank(params) { return hgRank("hot"); }
async function loadRisingRank(params) { return hgRank("potential"); }

async function search(params) {
  params = params || {};
  var keyword = String(params.keyword || "").trim();
  if (!keyword) return [];
  return hgCollect(hgRows(await hgApi("/api/search", { q: keyword, page: hgPage(params), size: 20 })), hgItem);
}

async function loadGossip(params) {
  params = params || {};
  var query = { page: hgPage(params), size: 20, sort: params.sort === "hot" ? "hot" : "new" };
  return hgCollect(hgRows(await hgApi("/api/posts", query)), hgPostItem);
}

// 图文帖正文里常带一部正式视频的链接：https://huangguoai.com/video/15371/ 或 //域名/video/...
// 优先取同站地址，其次取任意站点的 /video/<id>/。
function hgLinkedVideo(html) {
  var text = String(html || "");
  var own = /(?:https?:)?\/\/(?:www\.)?huangguoai\.com\/video\/(\d+)\//i.exec(text);
  if (own) return own[1];
  var any = /https?:\/\/[^"'\s<>]+\/video\/(\d+)\//i.exec(text);
  return any ? any[1] : null;
}

function hgParse(link) {
  var text = String(link || "");
  var match = /^huangguo:video:(\d+)$/.exec(text);
  if (match) return { video: match[1] };
  match = /^huangguo:episode:(\d+):([1-9]\d*)$/.exec(text);
  if (match) return { video: match[1], episode: Number(match[2]) };
  match = /^huangguo:post:(\d+)(?:#p([1-9]\d*))?$/.exec(text);
  if (match) return { post: match[1], index: match[2] ? Number(match[2]) : undefined };
  match = /^https?:\/\/(?:www\.)?huangguoai\.com\/archives\/(\d+)\/?/i.exec(text);
  if (match) return { post: match[1] };
  match = /^https?:\/\/(?:www\.)?huangguoai\.com\/video\/(\d+)\/?(?:\?(?:[^#]*&)?ep(?:isode)?=([1-9]\d*))?/i.exec(text);
  if (match) return { video: match[1], episode: match[2] ? Number(match[2]) : undefined };
  throw new Error("无法识别的黄果链接");
}

// 黄果的 CDN 要求带签名头，网页播放器给 m3u8 和分片都加这两个头。
// 只保留播放器真正需要的头：自定义头越多，系统播放器建连越容易失败。
function hgCdnHeaders(cdn, referer) {
  var headers = { "User-Agent": UA };
  if (cdn && cdn.authKey && cdn.authValue) {
    headers[cdn.authKey] = String(cdn.authValue);
    if (cdn.app) headers["x-cdn-app"] = String(cdn.app);
  }
  return headers;
}

function hgStream(name, url, referer, cdn) {
  return { name: name, url: url, customHeaders: hgCdnHeaders(cdn, referer) };
}

async function hgSignVideo(id, episode) {
  var data = await hgApi("/api/videos/" + id + "/episodes/" + episode + "/playback", null, true);
  var streams = data.streams;
  if (!streams || typeof streams !== "object") throw new Error("播放结构已变化");
  // 只输出正片一条线路。
  // hevc 是另一张签名、另一套清单，且个别设备不支持，留在列表里会让 Rex 有多条候选，
  // 任何一次重新取址都会让「所选资源」对不上；preview 与 main 同址，重复无意义。
  var main = streams.main;
  var list = typeof main === "string" && /^https?:\/\//i.test(main)
    ? [hgStream("正片", main, null, data.cdn)]
    : [];
  if (!list.length) throw new Error("未取得播放地址，内容可能尚未更新");
  return list;
}

// 详情页一打开就把这一集的播放地址签好写进缓存。
// 这样「列表资源」和「点播放」两次调用都命中同一条缓存，不需要各自再签一次，
// 也就不会出现两次签名不同、被 Rex 判成「所选资源已变化」。
async function hgWarmVideo(id, episode) {
  try { await hgVideoStreams(id, episode); } catch (error) {}
}

async function hgWarmPost(id) {
  try { await hgPostVideos(id); } catch (error) {}
}

async function hgVideoStreams(id, episode) {
  // 传 video 链接没带集数时按第 1 集处理，避免详情页与播放调用算出不同的缓存键。
  episode = Number.isSafeInteger(episode) && episode >= 1 ? episode : 1;
  // 详情页只给 video 链接、播放时给 episode 链接，两种形态必须视为同一份资源。
  var keys = ["v:" + id + ":" + episode, "v:" + id];
  return hgCached(keys, Math.floor(Date.now() / 1000), async function (stale) {
    try { return await hgStable(keys, function () { return hgSignVideo(id, episode); }); }
    catch (error) {
      if (stale && stale.length) return stale;
      throw error;
    }
  });
}

async function hgSignPost(id) {
  var data = await hgApi("/api/posts/" + id + "/playback", null, true);
  var cdn = data.cdn;
  return (Array.isArray(data.videos) ? data.videos : []).filter(function (video) {
    return video && /^https?:\/\//i.test(String(video.url || ""));
  }).map(function (video) { return { index: hgNum(video.index, 0), url: String(video.url), cdn: cdn }; })
    .sort(function (a, b) { return a.index - b.index; });
}

async function hgPostVideos(id) {
  var keys = ["p:" + id];
  return hgCached(keys, Math.floor(Date.now() / 1000), async function (stale) {
    try { return await hgStable(keys, function () { return hgSignPost(id); }); }
    catch (error) {
      if (stale && stale.length) return stale;
      throw error;
    }
  });
}

async function hgVideoDetail(id, episode) {
  var raw = await hgApi("/api/videos/" + id);
  var detail = hgItem(Object.assign({}, raw, { id: raw.id == null ? id : raw.id }));
  if (!detail) throw new Error("详情缺少标题或 ID");
  if (detail.posterPath) detail.detailPoster = detail.posterPath;
  var episodes = (Array.isArray(raw.episodes) ? raw.episodes : []).filter(function (ep) {
    return ep && Number.isSafeInteger(Number(ep.ep_num)) && Number(ep.ep_num) > 0;
  }).slice(0, 5000);
  if (!episodes.length) {
    var count = Math.max(1, hgNum(raw.episode_count, 1, 5000));
    for (var n = 1; n <= count; n++) episodes.push({ ep_num: n });
  }
  detail.episodeItems = hgCollect(episodes.sort(function (a, b) {
    return Number(a.ep_num) - Number(b.ep_num);
  }), function (ep) {
    var number = Number(ep.ep_num);
    var item = { id: "huangguo:episode:" + id + ":" + number, type: "url",
      link: "huangguo:episode:" + id + ":" + number, season: 1, episode: number,
      title: String(ep.title || "第 " + number + " 集") };
    if (Number(ep.duration) > 0) item.duration = Number(ep.duration);
    if (Number(ep.status) === 0) item.subtitle = "暂不可播";
    return item;
  }, 5000);
  var actors = (Array.isArray(raw.actors) ? raw.actors : []).slice(0, 20).map(function (actor) {
    var name = typeof actor === "string" ? actor : actor && (actor.name || actor.actor_name);
    return name ? { id: String(name), title: String(name), role: "演员" } : null;
  }).filter(Boolean);
  if (actors.length) detail.peoples = (detail.peoples || []).concat(actors);
  // 详情里直接把播放地址写进分集（videoUrl 是文档字段）：
  // 播放时 App 不再回头查一次资源接口，也就没有“两次签名不同”的比对机会。
  var prefetched = [];
  try { prefetched = await hgVideoStreams(id, episode || 1); } catch (error) { prefetched = []; }
  if (prefetched.length) {
    detail.episodeItems.forEach(function (item) {
      item.videoUrl = prefetched[0].url;
      item.customHeaders = prefetched[0].customHeaders;
    });
  }
  if (episode) {
    var picked = detail.episodeItems.filter(function (item) { return item.episode === episode; })[0];
    detail.id = detail.link = "huangguo:episode:" + id + ":" + episode;
    detail.title += " · " + (picked ? picked.title : "第 " + episode + " 集");
    detail.season = 1;
    detail.episode = episode;
  }
  return detail;
}

async function hgPostDetail(id) {
  var raw = await hgApi("/api/posts/" + id);
  var text = "";
  var images = [];
  if (raw.content) {
    var $ = Widget.html.load(String(raw.content));
    $("img").each(function (_, node) {
      var img = $(node);
      var src = img.attr("data-src") || img.attr("data-original") || img.attr("src");
      if (hgImage(src) && images.length < 30) images.push(src);
    });
    $("script,style,video,iframe").remove();
    $("br").replaceWith("\n");
    $("p,div,h1,h2,h3,h4,h5,h6,li,blockquote").append("\n");
    text = $.root().text().replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }
  var cover = hgImage(raw.cover) || images[0];
  var base = "huangguo:post:" + String(id);
  var videos = [];
  try { videos = await hgPostVideos(String(id)); } catch (error) { videos = []; }
  // 纯图文帖没有内嵌播放器，但正文往往挂着一部正规视频（/video/<id>/）。
  // 这类帖子的“看片”入口就是那部剧，直接改成视频详情，不要停在图文上。
  if (!videos.length) {
    var linked = hgLinkedVideo(raw.content);
    if (linked) {
      try { return await hgVideoDetail(linked, undefined); }
      catch (error) {}
    }
  }
  var detail = {
    id: base, type: "url", link: base,
    title: String(raw.title || "吃瓜").trim(),
    description: text || String(raw.desc || ""),
    subtitle: videos.length ? "吃瓜 · " + videos.length + " 个视频" : "吃瓜 · 图文",
    customHeaders: hgH(HG + "/archives/" + id + "/")
  };
  if (cover) { detail.posterPath = cover; detail.coverUrl = cover; detail.detailPoster = cover; }
  if (images.length) detail.backdropPaths = images;
  if (raw.author && raw.author.name) {
    detail.peoples = [{ id: String(raw.author.id || raw.author.name), title: String(raw.author.name), role: "作者" }];
  }
  if (videos.length) {
    var postHeaders = hgCdnHeaders(videos[0].cdn, HG + "/archives/" + id + "/");
    detail.episodeItems = videos.map(function (video) {
      var number = video.index + 1;
      return {
        id: base + "#p" + number, type: "url", link: base + "#p" + number, season: 1, episode: number,
        title: videos.length > 1 ? "视频 " + number : "正片",
        videoUrl: video.url,
        customHeaders: hgCdnHeaders(video.cdn, HG + "/archives/" + id + "/")
      };
    });
    // 单视频吃瓜帖：详情本身就能直接播，把第一条也挂到详情上。
    if (videos.length === 1) {
      detail.videoUrl = videos[0].url;
      detail.customHeaders = hgCdnHeaders(videos[0].cdn, HG + "/archives/" + id + "/");
    }
  }
  return detail;
}

async function loadDetail(link) {
  var parsed = hgParse(link);
  if (parsed.post) return hgPostDetail(parsed.post);
  return hgVideoDetail(parsed.video, parsed.episode);
}

// Rex 一般同时给 link 和 id；只给 id 时也能解析，避免链接为空直接报错。
function hgTarget(params) {
  var link = String(params.link || "").trim();
  if (link) return link;
  var id = String(params.id || "").trim();
  if (!id) throw new Error("缺少条目链接");
  // App 可能只给原始 ID（纯数字）或已经带前缀的条目 ID。
  if (/^\d+$/.test(id)) {
    var ep = hgNum(params.episode, 0);
    return ep ? "huangguo:episode:" + id + ":" + ep : "huangguo:video:" + id;
  }
  return id;
}

async function loadResource(params) {
  params = params || {};
  var parsed = hgParse(hgTarget(params));
  if (parsed.post) {
    var videos = await hgPostVideos(parsed.post);
    if (!videos.length) throw new Error("这篇吃瓜只有图文，没有内嵌视频");
    var index = hgNum(params.episode, 0);
    var picked = index ? videos.filter(function (video) { return video.index === index - 1; }) : videos;
    if (!picked.length) throw new Error("视频序号无效");
    var referer = HG + "/archives/" + parsed.post + "/";
    return picked.map(function (video) {
      return hgStream(videos.length > 1 ? "视频 " + (video.index + 1) : "正片", video.url, referer, video.cdn);
    });
  }
  var ep = hgNum(params.episode, 0) || parsed.episode || 1;
  return hgVideoStreams(parsed.video, ep);
}
