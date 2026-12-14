/* Student login API. Identity is verified by the server; never by browser storage. */
(function(root) {
  "use strict";
  function safeReturnUrl(value, base) {
    const fallback = new URL("./", base);
    try {
      const url = new URL(value || "./", fallback);
      if (url.origin !== fallback.origin || !url.pathname.startsWith(fallback.pathname) || url.username || url.password || url.pathname.startsWith(new URL("login/", fallback).pathname)) return fallback.href;
      return url.href;
    } catch { return fallback.href; }
  }
  function createClient({ config = {}, fetcher, origin, storage }) {
    if (config.provider === "supabase") {
      const provider = typeof module !== "undefined" && module.exports ? require('./student-supabase') : root.YuhsinSupabaseAuth;
      if (!provider) throw new Error("登入模組未載入，請重新整理網頁。");
      return provider.createClient({ config, fetcher, storage });
    }
    const enabled = config.enabled === true && /^\/api\/[a-z0-9/-]+$/.test(config.apiBasePath || "");
    let current = null;
    async function request(path, body) {
      if (!enabled) throw Object.assign(new Error("學生登入尚未開放，仍可直接使用網站。"), { code: "NOT_ENABLED" });
      let response;
      try {
        response = await fetcher(new URL(config.apiBasePath + path, origin).href, {
          method: body === undefined ? "GET" : "POST", credentials: "same-origin", cache: "no-store",
          headers: { "Accept": "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          signal: AbortSignal.timeout(12000),
        });
      } catch { throw new Error("目前無法連線，請稍後再試。你可以先繼續使用網站。"); }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages = { 401: "學號或密碼不正確，請重新輸入。", 403: "目前無法使用這個帳號，請聯絡授課老師。", 429: "登入嘗試較頻繁，請稍後再試。" };
        throw Object.assign(new Error(messages[response.status] || "登入服務暫時無法使用，請稍後再試。"), { status: response.status });
      }
      return data;
    }
    return {
      enabled,
      get current() { return current; },
      async session() {
        if (!enabled) return null;
        try { const data = await request("/session"); current = data.student || null; return current; }
        catch (error) { current = null; if (error.status === 401) return null; throw error; }
      },
      async login(studentId, password) {
        const data = await request("/login", { studentId, password });
        if (!data.student?.id || !data.student?.name) throw new Error("無法讀取帳號資料，請稍後再試。");
        current = data.student;
        return current;
      },
      async logout() { await request("/logout", {}); current = null; },
    };
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { createClient, safeReturnUrl }; return; }
  const script = root.document.currentScript;
  const base = new URL("./", script.src);
  // 會員點開註冊驗證信後會回到「?login=1&verified=1#access_token=…」或「#error=…」。
  // 在網站讀取 # 路由之前先移除這段，不採用網址帶來的登入憑證（避免被他人連結登入成別的帳號），改請會員自行登入。
  let verifyNotice = "";
  // Google 登入回到首頁時帶 ?code=（PKCE）。先從網址移除，再用這個分頁保存的 verifier 換成登入憑證。
  let oauthCode = "";
  try {
    const landing = new URL(root.location.href);
    const code = landing.searchParams.get("code");
    const failed = landing.searchParams.has("error") && (landing.searchParams.has("error_description") || landing.searchParams.has("error_code"));
    if (code || failed) {
      const reason = (landing.searchParams.get("error_code") || "") + " " + (landing.searchParams.get("error_description") || "");
      if (code) oauthCode = code;
      else verifyNotice = /identity_already_exists|already linked|identity is already/i.test(reason)
        ? "這個 Google 帳號已經是另一個帳號在用，請換一個 Google 帳號，或聯絡網站管理者。"
        : "Google 登入沒有完成，請再試一次。";
      for (const name of ["code", "error", "error_code", "error_description", "state"]) landing.searchParams.delete(name);
      if (failed) landing.searchParams.set("login", "1");
      root.history.replaceState(root.history.state, "", landing.pathname + landing.search + landing.hash);
    }
  } catch {}
  try {
    const landing = new URL(root.location.href);
    const fragment = new URLSearchParams(landing.hash.slice(1));
    const fromVerify = landing.searchParams.get("verified") === "1";
    if (fromVerify || fragment.has("access_token") || fragment.has("error_code")) {
      if (verifyNotice) { /* Google 登入的訊息優先 */ } else if (fragment.has("error_code") || fragment.has("error")) verifyNotice = fragment.get("error_code") === "otp_expired" ? "驗證連結已失效，請重新註冊或聯絡管理者。" : "信箱驗證沒有完成，請重新點開驗證信或稍後再試。";
      else if (fromVerify || fragment.get("type") === "signup") verifyNotice = "信箱驗證完成，請用註冊信箱與密碼登入。";
      if (fragment.has("access_token") || fragment.has("error_code") || fragment.has("error")) landing.hash = "";
      landing.searchParams.delete("verified");
      if (verifyNotice) landing.searchParams.set("login", "1");
      root.history.replaceState(root.history.state, "", landing.pathname + landing.search + landing.hash);
    }
  } catch {}
  let sessionStorage; try { sessionStorage = root.sessionStorage; } catch {}
  const client = createClient({ config: root.YUHSIN_STUDENT_AUTH_CONFIG, fetcher: root.fetch.bind(root), origin: root.location.origin, storage: sessionStorage });
  // 教師帳號與學生共用右上角「帳號」入口；教師的登入狀態另外保存。
  let teacherClient = null;
  if (root.YUHSIN_STUDENT_AUTH_CONFIG?.provider === "supabase" && root.YuhsinSupabaseAuth) {
    try { teacherClient = root.YuhsinSupabaseAuth.createClient({ config: { ...root.YUHSIN_STUDENT_AUTH_CONFIG, accountType: "teacher" }, fetcher: root.fetch.bind(root), storage: sessionStorage }); } catch {}
  }
  const teacherReady = teacherClient ? teacherClient.session().catch(() => null) : Promise.resolve(null);
  const OAUTH_RETURN_KEY = "yuhsin-oauth-return";
  const LINK_KEY = "yuhsin-google-link";
  const NOTICE_KEY = "yuhsin-auth-notice";
  // 換頁前留下的提示（例如「已連結 Google」），回到原頁面後在帳號視窗顯示。
  let carriedNotice = "";
  try { carriedNotice = sessionStorage?.getItem(NOTICE_KEY) || ""; sessionStorage?.removeItem(NOTICE_KEY); } catch {}
  if (carriedNotice && !verifyNotice) verifyNotice = carriedNotice;
  function takeLink() {
    let record = null;
    try { record = JSON.parse(sessionStorage?.getItem(LINK_KEY) || "null"); sessionStorage?.removeItem(LINK_KEY); } catch {}
    return record && typeof record === "object" ? record : null;
  }
  // 用 Google 登入的是教師：學生端換到的憑證交給教師端。
  async function adoptTeacher(student) {
    const moving = student ? null : client.takeTeacherHandoff?.();
    if (moving && teacherClient) await teacherClient.adopt(moving);
    return student;
  }
  // 連結 Google 回來後：名單學生用 Google 信箱完成綁定；教師完成連結（之後帳號密碼停用）；
  // 已綁定的帳號只是多一種登入方式。
  async function finishLink(student) {
    const record = takeLink();
    if (record?.teacher && teacherClient?.current) {
      if (teacherClient.current.needsGoogleLink) await teacherClient.completeGoogleLink();
      verifyNotice = teacherClient.current?.needsGoogleLink ? "Google 連結沒有完成，請再試一次。" : "已連結 Google 帳號，之後按「用 Google 登入」就能進來。";
      return student;
    }
    if (!record || !student) return student;
    if (student.needsEmailBinding) {
      const info = await client.completeGoogleLink({ wantsUpdates: record.wantsUpdates, consentVersion: record.consentVersion });
      root.dispatchEvent(new CustomEvent("yuhsin-contact-change", { detail: info }));
    }
    verifyNotice = client.current?.google ? "已連結 Google 帳號，之後按「用 Google 登入」就能進來。" : "Google 連結沒有完成，請再試一次。";
    return client.current;
  }
  // 換到登入憑證後回到按下 Google 登入前的頁面（Supabase 只允許導回首頁）。
  function returnAfterOAuth() {
    let target = "";
    try { target = sessionStorage?.getItem(OAUTH_RETURN_KEY) || ""; sessionStorage?.removeItem(OAUTH_RETURN_KEY); } catch {}
    if (!target) return false;
    const next = new URL(safeReturnUrl(target, base));
    const here = new URL(root.location.href);
    if (next.pathname + next.search === here.pathname + here.search) {
      if (next.hash !== here.hash) root.history.replaceState(root.history.state, "", next.pathname + next.search + next.hash);
      return false;
    }
    if (verifyNotice) { try { sessionStorage?.setItem(NOTICE_KEY, verifyNotice); } catch {} }
    root.location.replace(next.href);
    return true;
  }
  const ready = oauthCode && client.finishOAuth
    ? client.finishOAuth(oauthCode)
      .then(adoptTeacher)
      .then(finishLink)
      .then(student => { if (returnAfterOAuth()) return new Promise(() => {}); return student; })
      .catch(error => { takeLink(); verifyNotice = error.message; return client.session(); })
    : client.session();
  const openForNotice = Boolean(verifyNotice && (oauthCode || carriedNotice));
  // 按「用 Google 登入」：記住目前頁面，前往 Google。
  async function startGoogle() {
    if (!client.oauthUrl) throw new Error("目前無法使用 Google 登入，請稍後再試。");
    const href = await client.oauthUrl("google", new URL("./", base).href);
    const here = new URL(root.location.href);
    here.searchParams.delete("login");
    try { sessionStorage?.setItem(OAUTH_RETURN_KEY, here.pathname + here.search + here.hash); sessionStorage?.removeItem(LINK_KEY); } catch {}
    root.location.assign(href);
  }
  // 已登入的帳號按「連結 Google 帳號」：先記住同意選項（名單學生綁定時要用），再前往 Google。
  async function startGoogleLink(options = {}) {
    const linker = options.teacher ? teacherClient : client;
    if (!linker?.linkUrl) throw new Error("目前無法連結 Google，請稍後再試。");
    const here = new URL(root.location.href);
    here.searchParams.delete("login");
    try {
      sessionStorage?.setItem(LINK_KEY, JSON.stringify({ teacher: Boolean(options.teacher), wantsUpdates: Boolean(options.wantsUpdates), consentVersion: options.consentVersion || "" }));
      sessionStorage?.setItem(OAUTH_RETURN_KEY, here.pathname + here.search + here.hash);
    } catch {}
    try { root.location.assign(await linker.linkUrl("google", new URL("./", base).href)); }
    catch (error) { takeLink(); throw error; }
  }
  // Google 標誌（依 Google 登入按鈕規範使用原色），登入視窗與連結視窗共用。
  const GOOGLE_ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  // 需要保存資料的動作（加入追蹤）：未登入時先跳出登入視窗。
  // 選擇訪客後，同一個瀏覽器分頁在關閉前都不再詢問（存在 sessionStorage）。
  const GUEST_ENTRY_KEY = "yuhsin-guest-entry";
  const readGuest = () => { try { return sessionStorage?.getItem(GUEST_ENTRY_KEY) === "1"; } catch { return false; } };
  let guestEntry = readGuest();
  function setGuestEntry(value) {
    guestEntry = Boolean(value);
    try { if (guestEntry) sessionStorage?.setItem(GUEST_ENTRY_KEY, "1"); else sessionStorage?.removeItem(GUEST_ENTRY_KEY); } catch {}
  }
  // 舊介面：換頁前帶走訪客選擇。現在選擇已存在 sessionStorage，換頁也會記得。
  function carryGuestEntry() { setGuestEntry(guestEntry); }
  const takeCarriedGuestEntry = readGuest;
  const entryAllowed = () => !client.enabled || guestEntry || Boolean(client.current || teacherClient?.current);
  let entryGate = null;
  function settleEntry() {
    const gate = entryGate;
    entryGate = null;
    if (gate) (entryAllowed() ? gate.onPass : gate.onCancel)?.();
  }
  // 同時有多個請求時只保留最新一個，頁面載入時重複套用路由也只會開一次視窗。
  function requireEntry(onPass, onCancel) {
    const waiting = Boolean(entryGate);
    entryGate = { onPass, onCancel };
    if (waiting) return;
    Promise.allSettled([ready, teacherReady])
      .then(() => { if (entryAllowed()) settleEntry(); else return openDialog(); })
      .catch(() => { setGuestEntry(true); settleEntry(); }); // 登入視窗載入失敗時不擋住功能。
  }
  let previousStudentId;
  function renderLinks() {
    root.document.querySelectorAll("[data-student-account]").forEach(link => {
      const target = new URL("login/", base);
      const current = new URL(root.location.href);
      if (!current.pathname.startsWith(target.pathname)) target.searchParams.set("return", current.pathname + current.search + current.hash);
      link.href = target.href;
      const label = link.querySelector("[data-student-account-label]");
      if (label) label.textContent = client.current || teacherClient?.current ? "帳號" : "登入";
    });
    const id=client.current?.id||null;
    if(id!==previousStudentId){previousStudentId=id;root.dispatchEvent(new CustomEvent('yuhsin-auth-change',{detail:{id}}));checkContact();}
    // 教師還沒連結 Google：登入後請他連結（之後教師帳號＋密碼不能再登入）。
    const teacher = teacherClient?.current;
    const teacherKey = teacher ? teacher.id + (teacher.needsGoogleLink ? ":link" : "") : null;
    if (teacherKey !== previousTeacherKey) {
      previousTeacherKey = teacherKey;
      if (teacher?.needsGoogleLink) loadContact().then(contact => contact.openTeacherLink?.(root.YuhsinStudentAuth)).catch(() => {});
    }
  }
  let previousTeacherKey;
  let contactLoading;
  // 信箱同意說明（student-contact.js）：登入後檢查，註冊表單也要用到同一份說明與版本。
  function loadContact() {
    if (root.YuhsinStudentContact) return Promise.resolve(root.YuhsinStudentContact);
    if (!contactLoading) contactLoading = new Promise((resolve, reject) => {
      const entry = root.document.createElement("script");
      entry.src = new URL("student-contact.js?v=20261215-google-link", base).href;
      entry.onload = resolve;
      entry.onerror = () => { entry.remove(); contactLoading = null; reject(new Error("contact module")); };
      root.document.body.append(entry);
    });
    return contactLoading.then(() => root.YuhsinStudentContact);
  }
  function checkContact() {
    if (!client.current) { root.YuhsinStudentContact?.check(root.YuhsinStudentAuth); return; }
    if (client.current.role === "teacher") return;
    loadContact().then(contact => contact.check(root.YuhsinStudentAuth)).catch(() => {});
  }
  root.YuhsinStudentAuth = { client, ready, startGoogle, startGoogleLink, GOOGLE_ICON, teacherClient, teacherReady, baseUrl: base.href, safeReturnUrl, renderLinks, entryAllowed, requireEntry, settleEntry, setGuestEntry, carryGuestEntry, loadContact, takeVerifyNotice() { const text = verifyNotice; verifyNotice = ""; return text; }, get entryPending() { return Boolean(entryGate); } };
  let dialogLoading;
  function openDialog() {
    if (!dialogLoading) dialogLoading = new Promise((resolve, reject) => {
      const entry = root.document.createElement("script");
      entry.src = new URL("student-login-dialog.js?v=20261215-simple", base).href;
      entry.onload = resolve;
      entry.onerror = () => { entry.remove(); dialogLoading = null; reject(new Error("無法載入登入視窗，請稍後再試。")); };
      root.document.body.append(entry);
    });
    return dialogLoading.then(() => root.YuhsinStudentAuth.openDialog());
  }
  const boot = () => {
    renderLinks(); ready.then(renderLinks).catch(() => {}); teacherReady.then(renderLinks);
    // Google 第一次登入、還沒補填學校：打開登入視窗請他完成註冊；Google 登入失敗也打開視窗說明。
    ready.then(() => { if (client.pendingSignup || ((openForNotice || (oauthCode && verifyNotice)) && !client.current?.needsEmailBinding && !teacherClient?.current?.needsGoogleLink)) openDialog().catch(() => {}); }).catch(() => {});
    root.document.addEventListener("click", event => {
      const link = event.target.closest("[data-student-account]");
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openDialog().catch(error => root.alert(error.message));
    });
    const url = new URL(root.location.href);
    if (url.searchParams.get("login") === "1") {
      url.searchParams.delete("login");
      root.history.replaceState(root.history.state, "", url);
      openDialog().catch(error => root.alert(error.message));
    }
    // 直接開啟需要登入入口的頁面（學群探索）：取消時回到首頁。
    if (root.document.body.hasAttribute("data-login-gate") && !takeCarriedGuestEntry()) requireEntry(null, () => root.location.assign(base.href));
  };
  if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : globalThis);
