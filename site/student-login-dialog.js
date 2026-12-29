/* 登入視窗：Google 一鍵登入為主；學號／教師／信箱密碼收在「用帳號密碼登入」裡。
   第一次用 Google 登入的人只需補填姓名與學校，就完成註冊。 */
(function () {
  "use strict";
  const auth = window.YuhsinStudentAuth;
  const { client } = auth;
  const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const GOOGLE = auth.GOOGLE_ICON || "";
  const METHOD_KEY = "yuhsin-login-method";
  const dialog = document.createElement("dialog");
  dialog.className = "student-login-dialog";
  dialog.setAttribute("aria-labelledby", "studentDialogTitle");
  dialog.innerHTML = `
    <button class="student-dialog-close" type="button" aria-label="關閉">×</button>
    <section class="student-dialog-login">
      <header class="student-dialog-head"><h2 id="studentDialogTitle" tabindex="-1">登入</h2><p>第一次用 Google 登入會自動建立帳號</p></header>
      <p class="student-dialog-status" role="status" hidden></p>
      <button class="student-dialog-google" type="button">${GOOGLE}<span>用 Google 登入</span></button>
      <button class="student-dialog-guest" type="button" hidden>先以訪客使用</button>
      <button class="student-dialog-more" type="button" aria-expanded="false" aria-controls="studentPasswordForm">學號或帳號密碼登入</button>
      <form class="student-dialog-form" id="studentPasswordForm" method="post" hidden>
        <input name="username" type="text" maxlength="254" autocomplete="username" spellcheck="false" autocapitalize="off" placeholder="學號、信箱或教師帳號" aria-label="帳號" required>
        <span class="student-password-wrap"><input name="password" type="password" maxlength="128" autocomplete="current-password" placeholder="密碼" aria-label="密碼" required><button class="student-password-toggle" type="button" aria-label="顯示密碼" aria-pressed="false">${EYE}</button></span>
        <button class="student-dialog-submit" type="submit">登入</button>
      </form>
      <p class="student-dialog-error" role="alert" hidden></p>
    </section>
    <section class="student-dialog-register" hidden>
      <header class="student-dialog-head"><h2 tabindex="-1">完成註冊</h2><p class="student-google-account"></p></header>
      <form class="student-dialog-form" method="post" novalidate>
        <label>姓名<input name="name" type="text" maxlength="50" autocomplete="name" placeholder="你的姓名" required></label>
        <div class="student-register-school">
          <label>縣市<select name="county" required><option value="">載入中…</option></select></label>
          <label>學校<select name="school" required disabled><option value="">請先選縣市</option></select></label>
        </div>
        <div class="student-dialog-checks">
          <label class="student-contact-check"><input name="updates" type="checkbox"><span>接收升學相關資訊</span></label>
          <label class="student-contact-check"><input name="consent" type="checkbox" required><span>同意<button class="student-contact-notice-toggle" type="button" aria-expanded="false">蒐集說明</button><em>必勾</em></span></label>
        </div>
        <div class="student-contact-notice" hidden></div>
        <p class="student-dialog-error" role="alert" hidden></p>
        <button class="student-dialog-submit" type="submit">完成註冊</button>
      </form>
      <p class="student-dialog-foot">有林口康橋學號帳號？<button class="student-google-cancel" type="button">改用學號登入</button></p>
    </section>
    <section class="student-dialog-account" hidden>
      <header class="student-dialog-head student-dialog-profile"><span class="student-dialog-avatar" aria-hidden="true"></span><div><h2 tabindex="-1" class="student-dialog-name">帳號</h2><p class="student-dialog-role"></p></div></header>
      <dl></dl>
      <p class="student-dialog-error" role="alert" hidden></p>
      <button class="student-dialog-google student-dialog-link" type="button" hidden>${GOOGLE}<span>連結 Google 帳號</span></button>
      <div class="student-dialog-actions">
        <a class="student-dialog-teacher" href="#" hidden>進入後台</a>
        <button class="student-dialog-logout" type="button">登出</button>
      </div>
    </section>`;
  document.body.append(dialog);
  const query = selector => dialog.querySelector(selector);
  const login = query(".student-dialog-login");
  const account = query(".student-dialog-account");
  const form = login.querySelector("form");
  const more = query(".student-dialog-more");
  const username = form.elements.username;
  const password = form.elements.password;
  const submit = form.querySelector(".student-dialog-submit");
  const guest = query(".student-dialog-guest");
  const toggle = form.querySelector(".student-password-toggle");
  const status = query(".student-dialog-status");
  const error = login.querySelector(".student-dialog-error");
  const teacherClient = auth.teacherClient;
  const teacherUrl = new URL("teacher/", auth.baseUrl);
  const onTeacherPage = () => window.location.pathname.startsWith(teacherUrl.pathname);
  let busy = false;
  let opener;
  function message(element, text) { element.textContent = text; element.hidden = !text; }
  function rememberMethod(value) { try { localStorage.setItem(METHOD_KEY, value); } catch {} }
  function lastMethod() { try { return localStorage.getItem(METHOD_KEY) || ""; } catch { return ""; } }

  // ── 帳號密碼（學號、教師、信箱）：預設收起來，上次用密碼登入的人自動展開 ──
  function showPassword(open, focus) {
    form.hidden = !open;
    more.setAttribute("aria-expanded", String(open));
    if (open && focus) username.focus();
  }
  more.addEventListener("click", () => showPassword(form.hidden, true));

  // ── Google 第一次登入：補填姓名、學校與同意，就完成註冊 ──
  const register = query(".student-dialog-register");
  const regForm = register.querySelector("form");
  const regFields = regForm.elements;
  const regSubmit = regForm.querySelector(".student-dialog-submit");
  const regError = regForm.querySelector(".student-dialog-error");
  const regNotice = regForm.querySelector(".student-contact-notice");
  const regNoticeToggle = regForm.querySelector(".student-contact-notice-toggle");
  const googleAccount = register.querySelector(".student-google-account");
  const googleCancel = register.querySelector(".student-google-cancel");
  let schools = null, schoolsLoad = null, contactModule = null, googlePrefilled = "";
  function fillSelect(select, placeholder, options) {
    const first = new Option(placeholder, "");
    select.replaceChildren(first, ...options.map(([value, label]) => new Option(label, value)));
  }
  function loadSchools() {
    if (!schoolsLoad) schoolsLoad = fetch(new URL("data/schools.json?v=115-experimental", auth.baseUrl).href, { cache: "force-cache" })
      .then(response => { if (!response.ok) throw new Error(); return response.json(); })
      .then(data => {
        schools = data;
        fillSelect(regFields.county, "請選擇縣市", data.counties.map(c => [c.name, c.name]));
      })
      .catch(() => { schoolsLoad = null; fillSelect(regFields.county, "學校名單載入失敗，請重新開啟", []); });
    return schoolsLoad;
  }
  regFields.county.addEventListener("change", () => {
    const county = schools?.counties.find(c => c.name === regFields.county.value);
    // 實驗教育（機構、團體、自學）放最上面，不用捲過整份學校名單才找得到。
    fillSelect(regFields.school, county ? "請選擇學校" : "請先選縣市", []);
    for (const [label, options] of county ? [["實驗教育", county.experimental || []], ["高中職", county.schools]] : []) {
      if (!options.length) continue;
      const group = document.createElement("optgroup");
      group.label = label;
      group.append(...options.map(([value, name]) => new Option(name, value)));
      regFields.school.append(group);
    }
    regFields.school.disabled = !county;
  });
  function loadNotice() {
    if (contactModule) return Promise.resolve(contactModule);
    return auth.loadContact().then(module => { contactModule = module; regNotice.innerHTML = module.NOTICE; return module; });
  }
  regNoticeToggle.addEventListener("click", () => {
    regNotice.hidden = !regNotice.hidden;
    regNoticeToggle.setAttribute("aria-expanded", String(!regNotice.hidden));
  });
  regForm.addEventListener("input", event => event.target.removeAttribute?.("aria-invalid"));
  function invalid(field, text) {
    message(regError, text);
    if (field) { field.setAttribute("aria-invalid", "true"); field.focus(); }
  }
  function prepareRegister(pending) {
    googleAccount.textContent = "Google 帳號：" + (pending.email || "—");
    if (googlePrefilled !== pending.email) { googlePrefilled = pending.email; regFields.name.value = pending.name || ""; message(regError, ""); }
    loadSchools(); loadNotice().catch(() => {});
  }
  regForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (regSubmit.disabled || !client.pendingSignup) return;
    message(regError, "");
    const { name, county, school, updates, consent } = regFields;
    if (!name.value.trim()) return invalid(name, "請填寫姓名。");
    if (!county.value) return invalid(county, "請選擇縣市。");
    if (!school.value) return invalid(school, "請選擇學校。");
    if (!consent.checked) return invalid(consent, "請勾選同意蒐集說明，才能完成註冊。");
    regSubmit.disabled = googleCancel.disabled = true; regSubmit.textContent = "處理中…";
    try {
      const module = await loadNotice();
      await client.completeSignup({ name: name.value, schoolCode: school.value, wantsUpdates: updates.checked, consentVersion: module.VERSION });
      regForm.reset(); render();
      if (dialog.open) close();
    } catch (failure) { invalid({ name, school, consent }[failure.field] || null, failure.message); }
    finally { regSubmit.disabled = googleCancel.disabled = false; regSubmit.textContent = "完成註冊"; }
  });
  // 林口康橋同學誤用 Google 建了新帳號：刪掉這個還沒有資料的帳號，改用學號登入後再連結 Google。
  googleCancel.addEventListener("click", async () => {
    if (googleCancel.disabled) return;
    googleCancel.disabled = regSubmit.disabled = true;
    message(regError, "");
    try {
      await client.discardSignup();
      googlePrefilled = ""; regForm.reset(); render();
      showPassword(true);
      message(status, "請用學號和密碼登入，登入後再連結 Google。");
      username.focus();
    }
    catch (failure) { message(regError, failure.message); }
    finally { googleCancel.disabled = regSubmit.disabled = false; }
  });

  // ── Google 按鈕 ──
  const googleButton = login.querySelector(".student-dialog-google");
  googleButton.addEventListener("click", async () => {
    if (busy || googleButton.disabled) return;
    googleButton.disabled = true;
    message(error, "");
    rememberMethod("google");
    try { await auth.startGoogle(); }
    catch (failure) { message(error, failure.message); googleButton.disabled = false; }
  });
  const linkButton = account.querySelector(".student-dialog-link");
  linkButton.addEventListener("click", async () => {
    if (linkButton.disabled) return;
    linkButton.disabled = true;
    message(accountError(), "");
    try { await auth.startGoogleLink(); }
    catch (failure) { message(accountError(), failure.message); linkButton.disabled = false; }
  });
  window.addEventListener("pageshow", event => { if (event.persisted) googleButton.disabled = linkButton.disabled = false; });
  function hidePassword() {
    password.type = "password";
    toggle.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-label", "顯示密碼");
  }
  function setBusy(value) {
    busy = value;
    submit.disabled = busy || !client.enabled;
    submit.textContent = busy ? "正在登入…" : "登入";
    form.setAttribute("aria-busy", String(busy));
    username.readOnly = password.readOnly = busy;
  }
  // 信箱與接收升學資訊：顯示首次登入時填寫的資料，按筆圖示即可修改。
  const PEN = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 3.5l3 3L7 16H4v-3z"/><path d="M11.5 5.5l3 3"/></svg>';
  let contact = null, contactFor = null, contactLoad = null;
  const accountError = () => query(".student-dialog-account .student-dialog-error");
  function contactRow(list, label, key) {
    const row = document.createElement("div");
    row.className = "student-contact-row"; row.dataset.contact = key;
    const term = document.createElement("dt"), value = document.createElement("dd");
    term.textContent = label; row.append(term, value); list.append(row);
    return value;
  }
  function showValue(cell, key) {
    // 已用信箱登入的帳號：信箱就是登入帳號，這裡只顯示、不能改。
    const loginEmail = key === "email" ? client.current?.email : "";
    if (loginEmail) {
      const span = document.createElement("span"); span.className = "student-contact-value"; span.textContent = loginEmail;
      cell.replaceChildren(span);
      return;
    }
    const text = !contact ? "—" : key === "email" ? (contact.email || "—") : (contact.wantsUpdates ? "是" : "否");
    const span = document.createElement("span"); span.className = "student-contact-value"; span.textContent = text;
    const edit = document.createElement("button");
    edit.type = "button"; edit.className = "student-contact-edit"; edit.innerHTML = PEN;
    edit.setAttribute("aria-label", key === "email" ? "修改信箱" : "修改是否接收升學資訊"); edit.title = edit.getAttribute("aria-label");
    edit.hidden = !contact;
    edit.addEventListener("click", () => startEdit(cell, key));
    cell.replaceChildren(span, edit);
  }
  function startEdit(cell, key) {
    message(accountError(), "");
    // 先前略過、還沒同意蒐集說明的學生：開啟信箱設定視窗，一次填好信箱並勾選同意。
    const setup = window.YuhsinStudentContact;
    if (!contact?.consentVersion && setup?.openSetup && window.YuhsinStudentAuth) {
      if (dialog.open) dialog.close();
      setup.openSetup(window.YuhsinStudentAuth, contact);
      return;
    }
    const form = document.createElement("form"); form.className = "student-contact-editor"; form.noValidate = true;
    let input;
    if (key === "email") {
      input = document.createElement("input");
      Object.assign(input, { type: "email", name: "email", maxLength: 254, autocomplete: "email", spellcheck: false, value: contact.email || "" });
      input.setAttribute("aria-label", "信箱"); input.autocapitalize = "off";
      form.append(input);
    } else {
      const label = document.createElement("label"); label.className = "student-contact-toggle";
      input = document.createElement("input"); input.type = "checkbox"; input.checked = contact.wantsUpdates;
      label.append(input, document.createTextNode("接收升學資訊")); form.append(label);
    }
    const save = document.createElement("button"); save.type = "submit"; save.className = "student-contact-save"; save.textContent = "儲存";
    const cancel = document.createElement("button"); cancel.type = "button"; cancel.className = "student-contact-cancel"; cancel.textContent = "取消";
    cancel.addEventListener("click", () => showValue(cell, key));
    form.append(save, cancel);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (save.disabled) return;
      const next = { email: contact.email, wantsUpdates: contact.wantsUpdates, consentVersion: contact.consentVersion };
      if (key === "email") {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.value.trim())) { input.setAttribute("aria-invalid", "true"); input.focus(); return message(accountError(), "請輸入正確的信箱。"); }
        next.email = input.value;
      } else next.wantsUpdates = input.checked;
      save.disabled = cancel.disabled = true; save.textContent = "儲存中…";
      try {
        contact = await client.saveContact(next);
        message(accountError(), "");
        showValue(cell, key);
      } catch (failure) {
        if (key === "email") input.setAttribute("aria-invalid", "true");
        message(accountError(), failure.message);
        save.disabled = cancel.disabled = false; save.textContent = "儲存";
      }
    });
    cell.replaceChildren(form);
    input.focus();
  }
  function renderContact(list, student) {
    const cells = { email: contactRow(list, student.email ? "登入信箱" : "信箱", "email"), wantsUpdates: contactRow(list, "接收升學資訊", "wantsUpdates") };
    const paint = () => { showValue(cells.email, "email"); showValue(cells.wantsUpdates, "wantsUpdates"); };
    if (contactFor === student.id && contact) return paint();
    paint();
    if (typeof client.readContact !== "function") return;
    if (!contactLoad || contactFor !== student.id) {
      contactFor = student.id;
      contactLoad = client.readContact().then(info => { contact = info; }).catch(() => { contact = null; contactLoad = null; });
    }
    contactLoad.then(() => { if (client.current?.id === student.id && cells.email.isConnected) paint(); });
  }
  window.addEventListener("yuhsin-contact-change", event => { contact = event.detail; contactFor = client.current?.id || null; contactLoad = Promise.resolve(); if (dialog.open) render(); });
  window.addEventListener("yuhsin-auth-change", () => { contact = null; contactFor = null; contactLoad = null; });
  function render() {
    const student = client.current;
    const teacher = !student && teacherClient?.current;
    const pending = !student && !teacher ? client.pendingSignup : null;
    if (pending) prepareRegister(pending);
    login.hidden = Boolean(student || teacher || pending);
    register.hidden = !pending;
    account.hidden = !(student || teacher);
    // 提示訊息放在目前畫面的標題下方。
    const visible = [login, register, account].find(section => !section.hidden);
    const head = visible?.querySelector(".student-dialog-head");
    if (head && status.previousElementSibling !== head) head.after(status);
    guest.hidden = !auth.entryPending;
    linkButton.hidden = !student || Boolean(student.google) || student.needsEmailBinding || typeof auth.startGoogleLink !== "function";
    const teacherLink = query(".student-dialog-teacher");
    teacherLink.hidden = !teacher;
    teacherLink.href = teacherUrl.href;
    const person = student || teacher;
    if (person) {
      query(".student-dialog-name").textContent = person.name;
      query(".student-dialog-avatar").textContent = String(person.name || "?").trim().slice(0, 1);
      query(".student-dialog-role").textContent = teacher ? (teacher.canManageAccounts ? "網站管理者" : "教師") : student.schoolName || (student.accountType === "member" ? "會員" : "");
    }
    const list = query("dl");
    const addRow = (label, text) => {
      const row = document.createElement("div");
      const term = document.createElement("dt"), value = document.createElement("dd");
      term.textContent = label; value.textContent = text || "—";
      row.append(term, value); list.append(row);
    };
    if (teacher) {
      list.replaceChildren();
      if (teacher.email) addRow("Google 帳號", teacher.email);
      teacherLink.hidden = onTeacherPage();
    }
    if (student) {
      list.replaceChildren();
      if (student.accountType !== "member") {
        addRow("學號", student.studentId);
        addRow("班級", [student.originalClass, student.originalSeatNumber && student.originalSeatNumber + " 號"].filter(Boolean).join(" "));
      }
      renderContact(list, student);
    }
    auth.renderLinks();
  }
  function close() { dialog.close(); }
  query(".student-dialog-close").addEventListener("click", close);
  dialog.addEventListener("click", event => { if (event.target === dialog) {
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  } });
  dialog.addEventListener("close", () => {
    password.value = ""; hidePassword();
    message(error, ""); message(regError, ""); message(accountError(), "");
    message(status, client.enabled ? "" : "登入尚未開放");
    googleButton.disabled = linkButton.disabled = false;
    document.documentElement.classList.remove("student-dialog-open");
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    auth.settleEntry();
  });
  guest.addEventListener("click", () => {
    if (busy) return;
    auth.setGuestEntry(true);
    close();
  });
  toggle.addEventListener("click", () => {
    if (password.type === "text") return hidePassword();
    password.type = "text";
    toggle.setAttribute("aria-pressed", "true");
    toggle.setAttribute("aria-label", "隱藏密碼");
  });
  const STUDENT_ID = /^[A-Za-z]{2}[0-9]{5}$/;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy || !client.enabled) return;
    message(error, ""); message(status, "");
    username.removeAttribute("aria-invalid"); password.removeAttribute("aria-invalid");
    setBusy(true);
    try {
      const accountId = username.value.trim();
      if (accountId.includes("@")) {
        await client.loginEmail(accountId, password.value);
      } else if (teacherClient && !STUDENT_ID.test(accountId)) {
        // 格式只決定走哪個登入流程；教師權限由 Auth 與 teacher_access 驗證。
        await teacherClient.login(accountId, password.value);
        rememberMethod("password");
        password.value = ""; hidePassword();
        if (onTeacherPage()) { window.location.reload(); return; }
        render();
        if (dialog.open) close();
        return;
      } else {
        await client.login(accountId, password.value);
      }
      rememberMethod("password");
      password.value = ""; hidePassword(); render();
      if (dialog.open) close();
    } catch (failure) {
      password.value = ""; hidePassword();
      message(error, failure.status === 401 && STUDENT_ID.test(username.value.trim()) ? "學號或密碼不正確。已經連結 Google 的同學，請改按「用 Google 登入」。" : failure.message);
      if (failure.status === 401) { username.setAttribute("aria-invalid", "true"); password.setAttribute("aria-invalid", "true"); }
      if (dialog.open) password.focus();
    } finally { setBusy(false); }
  });
  query(".student-dialog-logout").addEventListener("click", async event => {
    event.target.disabled = true;
    message(accountError(), "");
    try {
      if (!client.current && teacherClient?.current) {
        await teacherClient.logout();
        if (onTeacherPage()) { window.location.assign(auth.baseUrl); return; }
      } else await client.logout();
      form.reset(); hidePassword(); message(status, ""); render(); query("#studentDialogTitle").focus();
    }
    catch (failure) { message(accountError(), failure.message); }
    finally { render(); event.target.disabled = false; }
  });
  message(status, client.enabled ? "" : "登入尚未開放");
  setBusy(false);
  auth.openDialog = async () => {
    if (dialog.open) { render(); return; }
    opener = document.activeElement;
    const notice = auth.takeVerifyNotice?.();
    if (notice) message(status, notice);
    showPassword(lastMethod() === "password");
    render();
    document.documentElement.classList.add("student-dialog-open");
    dialog.showModal();
    // 聚焦標題，手機鍵盤不會一打開就蓋住畫面。
    const heading = () => [login, register, account].find(section => !section.hidden)?.querySelector("h2");
    heading()?.focus();
    try { await Promise.all([auth.ready, auth.teacherReady]); render(); if (document.activeElement?.tagName === "H2" || !dialog.contains(document.activeElement)) heading()?.focus(); } catch (failure) { message(error, failure.message); }
  };
})();
