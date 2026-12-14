/* 登入後的帳號設定視窗（三種情況）：
   - bind：名單學生（學號帳號）尚未綁定，請他「連結 Google 帳號」，不能略過；連結後用 Google 登入，學號不能再登入。
           沒有 Google 帳號的同學可改綁一般信箱（之後用信箱＋密碼登入）。
   - teacher：教師尚未連結 Google，不能略過；連結後用 Google 登入，教師帳號＋密碼不能再登入。
   - contact：其他帳號缺信箱或同意版本，邀請填寫，可以略過，之後在「帳號」補填。
   說明文字有修改時，請把 VERSION 改成修改當天的日期，學生下次登入會重新確認。 */
(function (root) {
  "use strict";
  const VERSION = "2026-10-30";
  const CONTACT = "yuhsinlee@kcislk.ntpc.edu.tw";
  const NOTICE = `<p class="student-contact-notice-text">本網站蒐集你的信箱，將用於帳號聯絡與服務通知；若經勾選也會寄送升學相關資訊。資料僅由本網站管理者使用，存放於雲端資料庫，不公開、不提供給第三方，保存至你要求刪除或帳號停用為止。你可隨時在「帳號」修改信箱或取消接收；如需查詢、更正或刪除，請來信 <a href="mailto:${CONTACT}">${CONTACT}</a>。</p>`;
  const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const LEADS = {
    google: "連結後按「用 Google 登入」就能進來，學號將不能再登入。",
    email: "之後用這個信箱和密碼登入，學號將不能再登入。",
    teacher: "連結後按「用 Google 登入」進入教師後台，教師帳號和密碼將不能再登入。",
  };
  let dialog, checking = null, mode = "contact", useEmail = false, current = null;
  const forced = () => mode === "bind" || mode === "teacher";

  // 略過的紀錄存在這台電腦，同一版說明不再跳出；說明改版（VERSION 改變）才會再詢問一次。
  const skipKey = id => "yuhsin-contact-skip:" + id;
  function skipped(id) { try { return root.localStorage.getItem(skipKey(id)) === VERSION; } catch { return false; } }
  function remember(id) { try { root.localStorage.setItem(skipKey(id), VERSION); } catch {} }
  function needsSetup(info) { return !info || !info.email || info.consentVersion !== VERSION; }

  function build(auth) {
    dialog = root.document.createElement("dialog");
    dialog.className = "student-login-dialog student-contact-dialog";
    dialog.setAttribute("aria-labelledby", "studentContactTitle");
    dialog.innerHTML = `
      <header class="student-dialog-head"><h2 id="studentContactTitle" tabindex="-1">帳號設定</h2><p class="student-contact-lead"></p></header>
      <form class="student-dialog-form" novalidate>
        <label class="student-email-field">信箱<input name="email" type="email" maxlength="254" autocomplete="email" spellcheck="false" autocapitalize="off" placeholder="name@example.com" required></label>
        <label class="student-new-password">新密碼（選填，目前是學號）<span class="student-password-wrap"><input name="password" type="password" maxlength="72" autocomplete="new-password" placeholder="至少 8 個字元，不改請留空"><button class="student-password-toggle" type="button" aria-label="顯示密碼" aria-pressed="false">${EYE}</button></span></label>
        <div class="student-dialog-checks">
          <label class="student-contact-check"><input name="updates" type="checkbox"><span>接收升學相關資訊</span></label>
          <label class="student-contact-check"><input name="consent" type="checkbox" required><span>同意<button class="student-contact-notice-toggle" type="button" aria-expanded="false">蒐集說明</button><em>必勾</em></span></label>
        </div>
        <div class="student-contact-notice" hidden>${NOTICE}</div>
        <p class="student-dialog-error" role="alert" hidden></p>
        <button class="student-dialog-google student-link-google" type="button">${root.YuhsinStudentAuth?.GOOGLE_ICON || ""}<span>連結 Google 帳號</span></button>
        <button class="student-dialog-submit" type="submit">送出</button>
      </form>
      <p class="student-dialog-foot student-contact-foot">
        <button class="student-contact-switch" type="button">沒有 Google 帳號？改綁信箱</button>
        <button class="student-contact-skip" type="button">略過</button>
      </p>
      <div class="student-bind-done" hidden>
        <p></p>
        <button class="student-dialog-submit" type="button">好</button>
      </div>`;
    root.document.body.append(dialog);
    const form = dialog.querySelector("form");
    const { email, consent, updates, password } = form.elements;
    const submit = form.querySelector(".student-dialog-submit");
    const google = dialog.querySelector(".student-link-google");
    const error = dialog.querySelector(".student-dialog-error");
    const toggle = dialog.querySelector(".student-contact-notice-toggle");
    const notice = dialog.querySelector(".student-contact-notice");
    const skipButton = dialog.querySelector(".student-contact-skip");
    const eye = dialog.querySelector(".student-password-toggle");
    const done = dialog.querySelector(".student-bind-done");
    const show = text => { error.textContent = text; error.hidden = !text; };
    function finish(text) {
      mode = "contact";
      done.querySelector("p").textContent = text;
      form.hidden = true; done.hidden = false;
      dialog.querySelector(".student-contact-foot").hidden = true;
      dialog.querySelector(".student-contact-lead").hidden = true;
      dialog.querySelector("h2").textContent = "完成";
      dialog.querySelector("h2").focus();
    }
    // 一般信箱設定可以略過；必須連結時改成「先登出」。
    skipButton.addEventListener("click", async () => {
      if (!forced()) { const id = auth.client.current?.id; if (id) remember(id); return close(); }
      skipButton.disabled = true;
      const teacher = mode === "teacher";
      try { await (teacher ? auth.teacherClient : auth.client).logout(); } catch {}
      close();
      if (teacher && root.location.pathname.startsWith(new URL("teacher/", auth.baseUrl).pathname)) { root.location.assign(auth.baseUrl); return; }
      auth.renderLinks();
    });
    dialog.addEventListener("cancel", event => { event.preventDefault(); if (!forced()) skipButton.click(); });
    toggle.addEventListener("click", () => {
      notice.hidden = !notice.hidden;
      toggle.setAttribute("aria-expanded", String(!notice.hidden));
    });
    eye.addEventListener("click", () => {
      const reveal = password.type === "password";
      password.type = reveal ? "text" : "password";
      eye.setAttribute("aria-pressed", String(reveal));
      eye.setAttribute("aria-label", reveal ? "隱藏密碼" : "顯示密碼");
    });
    form.addEventListener("input", event => event.target.removeAttribute?.("aria-invalid"));
    done.querySelector("button").addEventListener("click", () => { close(); auth.renderLinks(); });
    dialog.querySelector(".student-contact-switch").addEventListener("click", () => { useEmail = !useEmail; show(""); layout(); (useEmail ? email : consent).focus(); });
    // 連結 Google：前往 Google；已經連過（例如上次沒走完）就直接完成。
    google.addEventListener("click", async () => {
      if (google.disabled) return;
      show("");
      const teacher = mode === "teacher";
      if (!teacher && !consent.checked) { consent.focus(); return show("請勾選同意蒐集說明，才能繼續使用。"); }
      google.disabled = true;
      const target = teacher ? auth.teacherClient : auth.client;
      const choice = teacher ? { teacher: true } : { wantsUpdates: updates.checked, consentVersion: VERSION };
      try {
        if (target?.current?.google) {
          const info = await target.completeGoogleLink(choice);
          if (!teacher) root.dispatchEvent(new CustomEvent("yuhsin-contact-change", { detail: info }));
          finish("連結完成！之後按「用 Google 登入」就能進來。");
        } else await auth.startGoogleLink(choice);
      } catch (failure) { show(failure.message); }
      finally { google.disabled = false; }
    });
    root.addEventListener("pageshow", event => { if (event.persisted) google.disabled = false; });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (submit.disabled) return;
      if (mode === "teacher" || (mode === "bind" && !useEmail)) return google.click();
      show(""); email.removeAttribute("aria-invalid");
      if (!EMAIL_PATTERN.test(email.value.trim())) { email.setAttribute("aria-invalid", "true"); email.focus(); return show("請輸入正確的信箱。"); }
      if (mode === "bind" && password.value && password.value.length < 8) { password.setAttribute("aria-invalid", "true"); password.focus(); return show("新密碼至少 8 個字元；不改密碼請留空。"); }
      if (!consent.checked) { consent.focus(); return show("請勾選同意蒐集說明，才能繼續使用。"); }
      submit.disabled = true; submit.textContent = "送出中…";
      try {
        const values = { email: email.value, wantsUpdates: updates.checked, consentVersion: VERSION };
        const info = mode === "bind"
          ? await auth.client.bindLoginEmail({ ...values, password: password.value })
          : await auth.client.saveContact(values);
        password.value = "";
        root.dispatchEvent(new CustomEvent("yuhsin-contact-change", { detail: info }));
        if (mode === "bind") return finish("綁定完成！之後請用 " + info.email + " 登入。");
        close();
      } catch (failure) {
        const field = { email, password, consent }[failure.field];
        if (field && field !== consent) field.setAttribute("aria-invalid", "true");
        show(failure.message);
        field?.focus();
      } finally { submit.disabled = false; submit.textContent = "送出"; }
    });
  }

  // 依情況顯示需要的欄位：連結 Google 只要勾同意（教師連同意都不用）；改綁信箱才要信箱與新密碼。
  function layout() {
    const viaGoogle = mode === "teacher" || (mode === "bind" && !useEmail);
    const set = (selector, visible) => dialog.querySelectorAll(selector).forEach(element => { element.hidden = !visible; });
    set(".student-email-field", !viaGoogle);
    set(".student-new-password", mode === "bind" && useEmail);
    set(".student-dialog-checks", mode !== "teacher");
    set(".student-link-google", viaGoogle);
    set(".student-dialog-form .student-dialog-submit", !viaGoogle);
    set(".student-contact-switch", mode === "bind");
    dialog.querySelector(".student-contact-notice").hidden = true;
    dialog.querySelector(".student-contact-switch").textContent = useEmail ? "改用 Google 連結" : "沒有 Google 帳號？改綁信箱";
    dialog.querySelector(".student-contact-skip").textContent = forced() ? "先登出" : "略過";
    dialog.querySelector("h2").textContent = mode === "contact" ? "帳號設定" : useEmail ? "綁定登入信箱" : "連結 Google 帳號";
    const lead = dialog.querySelector(".student-contact-lead");
    lead.hidden = false;
    lead.textContent = mode === "teacher" ? LEADS.teacher : mode === "bind" ? (useEmail ? LEADS.email : LEADS.google)
      : current?.email ? "蒐集說明已更新，請確認信箱並重新勾選同意。" : "留下信箱可以收到帳號通知，也可以先略過。";
  }

  function close() {
    if (dialog?.open) dialog.close();
    root.document.documentElement.classList.remove("student-contact-open");
  }

  function open(auth, info, next) {
    if (!dialog) build(auth);
    mode = next === "bind" || next === "teacher" ? next : "contact";
    useEmail = false; current = info;
    const form = dialog.querySelector("form");
    form.reset(); form.hidden = false;
    form.querySelectorAll("[aria-invalid]").forEach(element => element.removeAttribute("aria-invalid"));
    dialog.querySelector(".student-bind-done").hidden = true;
    dialog.querySelector(".student-contact-foot").hidden = false;
    dialog.querySelector(".student-contact-skip").disabled = false;
    if (info?.email) form.elements.email.value = info.email;
    if (info?.wantsUpdates) form.elements.updates.checked = true;
    layout();
    // Google 連結沒走完（例如按了取消）回到網站時，把原因顯示在這裡。
    const notice = forced() ? auth.takeVerifyNotice?.() : "";
    const error = dialog.querySelector(".student-dialog-error");
    error.textContent = notice || ""; error.hidden = !notice;
    if (!dialog.open) { root.document.documentElement.classList.add("student-contact-open"); dialog.showModal(); }
    dialog.querySelector("h2").focus();
  }

  // 登入狀態改變時呼叫。資料庫尚未設定或暫時連不上時不擋人，下次載入再檢查。
  function check(auth) {
    const student = auth.client.current;
    if (!student || student.role === "teacher" || typeof auth.client.readContact !== "function") { if (mode !== "teacher") close(); return Promise.resolve(); }
    if (checking) return checking;
    checking = auth.client.readContact()
      .then(info => {
        if (auth.client.current?.id !== student.id) return;
        if (student.needsEmailBinding && typeof auth.client.bindLoginEmail === "function") open(auth, info, "bind");
        else if (needsSetup(info) && !skipped(student.id)) open(auth, info);
      })
      .catch(() => { if (student.needsEmailBinding && auth.client.current?.id === student.id) open(auth, null, "bind"); })
      .finally(() => { checking = null; });
    return checking;
  }

  // 帳號視窗補填信箱時使用：還沒同意蒐集說明的學生，改開這個視窗一起勾選。
  function openSetup(auth, info) { open(auth, info, auth.client.current?.needsEmailBinding ? "bind" : undefined); }
  // 教師還沒連結 Google：開啟連結視窗（不能略過，只能先登出）。
  function openTeacherLink(auth) { if (auth.teacherClient?.current?.needsGoogleLink) open(auth, null, "teacher"); }

  root.YuhsinStudentContact = { VERSION, NOTICE, EMAIL_PATTERN, check, needsSetup, openSetup, openTeacherLink };
})(window);
