/* 使用次數統計：只記錄「哪個功能被用了幾次」，不記錄作答內容、成績、名字或任何可以辨識學生的資料。
   送到 GoatCounter（不用 cookie、不建立個人識別碼）；沒有設定代碼時什麼都不送。
   用法：YuhsinUsage.page('workbench','查詢工作台')  YuhsinUsage.event('curiosity-start','開始學群探索',{once:true}) */
(function (root) {
  "use strict";
  const config = root.YUHSIN_USAGE_CONFIG || {};
  const code = /^[a-z0-9-]{2,50}$/.test(config.goatcounterCode || "") ? config.goatcounterCode : "";
  const local = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test((root.location && root.location.hostname) || "");
  const enabled = Boolean(code) && !local;
  const queue = [];
  const sent = new Set();
  // 事件名稱只能是英文小寫、數字、連字號與斜線後的學群名稱，避免不小心把作答或名字當成事件送出。
  const NAME = /^[a-z0-9-]+(\/[一-鿿A-Za-z0-9-]{1,20})?$/;
  const VISITOR_PATH = "/site-visit";
  const counterStart = /^\d{4}-\d{2}-\d{2}$/.test(config.visitorStartDate || "") ? `?start=${config.visitorStartDate}` : "";

  async function refreshVisitorCount() {
    const element = root.document?.getElementById?.("siteVisitorCount");
    if (!element) return;
    if (!code) { element.textContent = "尚未啟用"; return; }
    if (local) { element.textContent = "本機預覽不計入"; return; }
    element.textContent = "載入中";
    try {
      const response = await root.fetch(`https://${code}.goatcounter.com/counter/${encodeURIComponent(VISITOR_PATH)}.json${counterStart}`, { credentials: "omit" });
      if (!response.ok) throw new Error("Counter unavailable");
      const data = await response.json();
      if (typeof data.count !== "string" && typeof data.count !== "number") throw new Error("Invalid visitor count");
      const count = Number(String(data.count).replace(/[,\s]/g, ""));
      if (String(data.count).trim() === "" || !Number.isSafeInteger(count) || count < 0) throw new Error("Invalid visitor count");
      element.textContent = new Intl.NumberFormat("zh-Hant-TW").format(count) + " 人次";
    } catch {
      element.textContent = "統計更新中";
    }
  }

  function deliver(item) {
    const gc = root.goatcounter;
    if (gc && typeof gc.count === "function") gc.count(item);
    else queue.push(item);
  }
  function record(item) {
    if (config.debug) console.info("[usage]", item.event ? "event" : "page", item.path, item.title || "");
    if (enabled) deliver(item);
  }
  function load() {
    if (!enabled || !root.document) return;
    root.goatcounter = Object.assign(root.goatcounter || {}, { no_onload: true });
    const script = root.document.createElement("script");
    script.async = true;
    script.src = "https://gc.zgo.at/count.js";
    script.dataset.goatcounter = `https://${code}.goatcounter.com/count`;
    script.addEventListener("load", () => {
      while (queue.length) deliver(queue.shift());
      root.setTimeout?.(refreshVisitorCount, 2000);
    });
    root.document.head.appendChild(script);
  }

  // 校系、篩選按鈕的匿名計數：送到自家 Supabase 的 record_usage()，只存「哪天、哪類、哪一項、幾次」。
  // 先排隊，4 秒送一批；關閉分頁時用 keepalive 把剩下的送出。本機預覽不送。
  const auth = root.YUHSIN_STUDENT_AUTH_CONFIG || {};
  const rpcBase = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(auth.supabaseUrl || "") && auth.publishableKey ? `${auth.supabaseUrl}/rest/v1/rpc/` : "";
  // 搜尋引擎等自動程式會執行網頁，不計入。
  const robot = /bot|crawl|spider|slurp|preview|lighthouse/i.test(root.navigator?.userAgent || "") || Boolean(root.navigator?.webdriver);
  const countsEnabled = Boolean(rpcBase) && !local && !robot;
  const KINDS = new Set(["view", "detail-open", "track-add", "track-remove", "filter", "placement-filter", "feature"]);
  const pending = [];
  let flushTimer = null;
  function rpc(name, body, keepalive = false) {
    return root.fetch(rpcBase + name, {
      method: "POST", keepalive, credentials: "omit",
      headers: { apikey: auth.publishableKey, Authorization: "Bearer " + auth.publishableKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  function flush(keepalive = false) {
    if (flushTimer) { root.clearTimeout?.(flushTimer); flushTimer = null; }
    if (!pending.length || !countsEnabled) { pending.length = 0; return; }
    const batch = pending.splice(0, 40);
    rpc("record_usage", { p_events: batch }, keepalive).catch(() => {});
    if (pending.length) flush(keepalive);
  }
  function count(kind, key) {
    const value = String(key ?? "").replace(/[<>"\\\u0000-\u001f]/g, "").trim().slice(0, 120);
    if (!KINDS.has(kind) || !value) return false;
    if (config.debug) console.info("[usage-count]", kind, value);
    if (!countsEnabled) return false;
    pending.push([kind, value]);
    if (pending.length >= 40) flush();
    else if (!flushTimer) flushTimer = root.setTimeout?.(() => flush(), 4000);
    return true;
  }
  if (countsEnabled) {
    root.addEventListener?.("pagehide", () => flush(true));
    root.document?.addEventListener?.("visibilitychange", () => { if (root.document.visibilityState === "hidden") flush(true); });
  }
  // 公開的熱門追蹤排名（學校|學系 與次數）；本機預覽也可讀，只讀不寫。
  async function topTracked(limit = 20) {
    if (!rpcBase) return [];
    try {
      const response = await rpc("top_tracked", { p_limit: limit });
      if (!response.ok) return [];
      const rows = await response.json();
      return Array.isArray(rows) ? rows.filter((row) => typeof row?.key === "string" && Number.isFinite(row?.n)) : [];
    } catch { return []; }
  }

  const api = {
    enabled,
    count,
    topTracked,
    // 頁面瀏覽：同一次開啟同一頁只算一次（切回來不重算）。
    page(name, title = "") {
      if (!NAME.test(name) || sent.has("page:" + name)) return false;
      sent.add("page:" + name);
      record({ path: "/" + name, title });
      count("view", name);
      return true;
    },
    // 事件：once 為 true 時，同一次開啟只算一次（例如重複按「複製連結」）。
    event(name, title = "", options = {}) {
      if (!NAME.test(name)) return false;
      if (options.once) { if (sent.has(name)) return false; sent.add(name); }
      record({ path: name, title, event: true, ...(options.total ? { no_session: true } : {}) });
      return true;
    },
    _queue: queue,
    refreshVisitorCount,
  };
  // 以固定路徑計算全站造訪，避免把同一人切換不同功能的次數加總成人數。
  if (enabled) {
    sent.add("page:site-visit");
    record({ path: VISITOR_PATH, title: "網站造訪" });
  }
  // 從本站其他頁面（校系頁、學群探索）點過來的不算新的造訪。
  let internal = false;
  try { internal = Boolean(root.document?.referrer) && new URL(root.document.referrer).origin === root.location.origin; } catch {}
  if (!internal) count("view", "site-visit");
  // 宣傳來源：連結帶 ?from=qr、share、teacher、parent、student 時記一次，只收這幾種。
  const source = /[?&]from=(qr|share|teacher|parent|student)(?:&|$)/.exec((root.location && root.location.search) || "");
  if (source) count("feature", "source/" + source[1]);
  load();
  refreshVisitorCount();
  root.YuhsinUsage = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
