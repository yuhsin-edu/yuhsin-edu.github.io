/* Cross-origin Auth uses bearer tokens, so third-party cookies are not required.
   Only a public publishable/anon key is accepted. Passwords are never persisted. */
(function(root) {
  'use strict';
  function publicKeyValid(key) {
    if (typeof key !== 'string') return false;
    if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
    try {
      const encoded = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(encoded)).role === 'anon';
    } catch { return false; }
  }
  const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  // Google 帳號名稱常是「中文名＋英文名」（例如「王小明Ming Wang」）：預填時只留中文；沒有中文就不預填，請學生自己輸入。
  function chineseName(value) {
    const text = String(value || '').trim();
    if (!/[\u3400-\u9fff\uf900-\ufaff]/.test(text)) return '';
    return text.replace(/[A-Za-z][A-Za-z.'\-\s]*/g, '').replace(/[\s()（）,，]+/g, '').slice(0, 50);
  }
  // Google 登入用 PKCE：驗證碼（verifier）只存在發起登入的這個分頁，別人轉傳的登入連結無法用。
  const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function pkceVerifier(cryptoApi) { const bytes = new Uint8Array(48); cryptoApi.getRandomValues(bytes); return base64url(bytes); }
  async function pkceChallenge(cryptoApi, verifier) { return base64url(await cryptoApi.subtle.digest('SHA-256', new TextEncoder().encode(verifier))); }
  function createClient({ config = {}, fetcher, storage, now = () => Date.now(), cryptoApi = globalThis.crypto }) {
    const teacher = config.accountType === 'teacher';
    const url = String(config.supabaseUrl || '').replace(/\/$/, '');
    const enabled = config.enabled === true && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && publicKeyValid(config.publishableKey);
    const key = (teacher ? 'yuhsin-teacher-session:' : 'yuhsin-student-session:') + new URL(enabled ? url : 'https://disabled.invalid').hostname;
    // 學生與教師共用同一個 Google 暫存驗證碼：回到網站時一律由學生端換憑證，是教師就轉交教師端。
    const pkceKey = 'yuhsin-oauth-pkce:' + new URL(enabled ? url : 'https://disabled.invalid').hostname;
    let tokens = null, current = null, refreshPromise = null, pending = null, handoff = null;
    try { const saved = JSON.parse(storage?.getItem(key) || 'null'); if (saved?.access_token && saved?.refresh_token) tokens = saved; } catch {}
    function clear() { tokens = null; current = null; pending = null; try { storage?.removeItem(key); } catch {} }
    // 已連結的 Google 帳號信箱（沒有連結時為空字串）。
    function googleOf(user) {
      const identity = (Array.isArray(user.identities) ? user.identities : []).find(item => item?.provider === 'google');
      if (identity) return String(identity.identity_data?.email || identity.email || user.email || '');
      const providers = [...(Array.isArray(user.app_metadata?.providers) ? user.app_metadata.providers : []), user.app_metadata?.provider];
      return providers.includes('google') ? String(user.email || '') : '';
    }
    function save(data) {
      if (typeof data.access_token !== 'string' || typeof data.refresh_token !== 'string' || !data.access_token || !data.refresh_token) throw new Error('登入服務回覆不完整，請稍後再試。');
      tokens = { access_token: data.access_token, refresh_token: data.refresh_token, expires_at: Number(data.expires_at) || Math.floor(now() / 1000) + Number(data.expires_in || 3600) };
      try { storage?.setItem(key, JSON.stringify(tokens)); } catch {}
    }
    async function request(path, { body, token, method, authCodes = false } = {}) {
      if (!enabled) throw Object.assign(new Error('學生登入尚未開放，仍可直接使用網站。'), { code: 'NOT_ENABLED' });
      let response;
      try {
        response = await fetcher(url + path, { method: method || (body === undefined ? 'GET' : 'POST'), credentials: 'omit', cache: 'no-store', redirect: 'error',
          headers: { apikey: config.publishableKey, Accept: 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : config.publishableKey.startsWith('eyJ') ? { Authorization: 'Bearer ' + config.publishableKey } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(15000) });
      } catch { throw new Error('目前無法連線，請稍後再試。'); }
      const data = response.status === 204 ? null : await response.json().catch(() => null);
      if (!response.ok && authCodes) {
        // 信箱註冊／登入：依 Supabase Auth 的錯誤代碼給明確訊息。
        const code = String(data?.error_code || data?.code || '');
        const text = String(data?.msg || data?.message || data?.error_description || '');
        const message = code === 'email_not_confirmed' || /not confirmed/i.test(text) ? '信箱尚未完成驗證，請先點開驗證信中的連結。'
          : code === 'user_already_exists' || code === 'email_exists' || /already registered/i.test(text) ? '這個信箱已經註冊過，請直接登入。'
          : code === 'weak_password' || /password/i.test(text) && response.status === 422 ? '密碼強度不足，請至少 8 個字元並混合英文與數字。'
          : code === 'email_address_invalid' || code === 'validation_failed' ? '信箱格式不正確，請重新輸入。'
          : code === 'over_email_send_rate_limit' || response.status === 429 ? '操作較頻繁，請稍後再試。'
          : code === 'signup_disabled' ? '目前暫停開放註冊。'
          : code === 'email_address_not_authorized' || /sending (confirmation )?email/i.test(text) ? '目前無法寄出驗證信，請稍後再試或聯絡網站管理者。'
          : [400, 401].includes(response.status) && /invalid login/i.test(text) ? '信箱或密碼不正確，請重新輸入。'
          : /database error/i.test(text) ? '註冊資料不完整，請確認姓名、學校並勾選同意後再試。'
          : null;
        if (message) throw Object.assign(new Error(message), { status: response.status, code });
      }
      if (!response.ok) {
        const invalid = teacher ? '帳號或密碼不正確，請重新輸入。' : '學號或密碼不正確，請重新輸入。';
        const message = { 400: invalid, 401: invalid, 403: '帳號暫時無法使用，請聯絡管理者。', 409: '清單已在其他分頁更新，已重新載入，請再試一次。', 422: '資料尚未完整或版本不同，請確認後再儲存。', 429: '操作較頻繁，請稍後再試。' }[response.status];
        throw Object.assign(new Error(message || '登入服務暫時無法使用，請稍後再試。'), { status: response.status });
      }
      return data;
    }
    async function refresh() {
      if (!tokens?.refresh_token) { clear(); return false; }
      if (refreshPromise) return refreshPromise;
      refreshPromise = (async () => {
        try { save(await request('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: tokens.refresh_token } })); return true; }
        catch (error) { if ([400, 401, 403].includes(error.status)) clear(); throw error; }
        finally { refreshPromise = null; }
      })();
      return refreshPromise;
    }
    async function profile() {
      const user = await request('/auth/v1/user', { token: tokens.access_token });
      if (!user?.id) throw new Error('無法確認帳號，請重新登入。');
      if (teacher) {
        const query = new URLSearchParams({ select: 'id,school_id,name,active,all_groups,teaching_groups,can_manage_accounts,can_export', id: 'eq.' + user.id, limit: '1' });
        const rows = await request('/rest/v1/teacher_access?' + query, { token: tokens.access_token });
        const access = Array.isArray(rows) && rows.length === 1 ? rows[0] : null;
        if (!access?.active || access.id !== user.id) throw Object.assign(new Error('此帳號沒有教師權限，請聯絡管理者。'), { status: 403 });
        const google = googleOf(user);
        // 教師也要連結 Google；連結完成後信箱改為 Google 信箱，教師帳號＋密碼停用。
        const linked = Boolean(google) && !/\.invalid$/i.test(String(user.email || ''));
        current = { id: access.id, name: access.name, role: 'teacher', allGroups: access.all_groups, teachingGroups: access.teaching_groups || [], canManageAccounts: access.can_manage_accounts === true,
          google, email: linked ? String(user.email || '') : '', needsGoogleLink: !linked };
        return current;
      }
      const query = new URLSearchParams({ select: 'id,student_id,name,teaching_group,original_class,original_seat_number,active,account_type,county,school_name,login_email_bound_at', id: 'eq.' + user.id, limit: '1' });
      const rows = await request('/rest/v1/students?' + query, { token: tokens.access_token });
      const student = Array.isArray(rows) && rows.length === 1 ? rows[0] : null;
      // 第一次用 Google 登入：Auth 已建立帳號，但還沒有會員資料，請使用者補填學校並同意蒐集說明。
      const providers = [...(Array.isArray(user.app_metadata?.providers) ? user.app_metadata.providers : []), user.app_metadata?.provider].filter(Boolean);
      // 用 Google 登入的是教師：把憑證交給教師端（student-auth.js 取走後改由教師端保存）。
      if (!student && providers.includes('google')) {
        const access = await request('/rest/v1/teacher_access?' + new URLSearchParams({ select: 'id', id: 'eq.' + user.id, limit: '1' }), { token: tokens.access_token }).catch(() => null);
        if (Array.isArray(access) && access.length === 1) {
          const moving = { ...tokens };
          clear();
          handoff = moving;
          return null;
        }
      }
      if (!student && providers.some(name => name !== 'email')) {
        current = null;
        pending = { email: String(user.email || ''), name: chineseName(user.user_metadata?.full_name || user.user_metadata?.name) };
        return null;
      }
      pending = null;
      if (!student?.active || student.id !== user.id) throw Object.assign(new Error('帳號暫時無法使用，請聯絡老師。'), { status: 403 });
      // 名單學生（學號帳號）尚未綁定登入信箱時，登入後必須先綁定。
      const bound = student.account_type === 'member' || Boolean(student.login_email_bound_at);
      // 已連結的 Google 帳號信箱（沒有連結時為空字串）。
      const google = googleOf(user);
      current = { id: student.id, studentId: student.student_id || '', name: student.name, teachingGroup: student.teaching_group, originalClass: student.original_class, originalSeatNumber: student.original_seat_number,
        accountType: student.account_type === 'member' ? 'member' : 'roster', county: student.county || '', schoolName: student.school_name || '',
        email: bound ? String(user.email || '') : '', needsEmailBinding: !bound, google, role: 'student' };
      return current;
    }
    async function authorized(path,options={},expectedOwner){
      if(!tokens)throw new Error('請先登入帳號。');
      if(tokens.expires_at*1000<now()+30000)await refresh();
      await profile();
      if(!current)throw Object.assign(new Error('請先完成註冊。'),{status:401});
      if(expectedOwner&&current.id!==expectedOwner)throw new Error('帳號已切換，請重新操作。');
      return request(path,{...options,token:tokens.access_token});
    }
    return {
      enabled,
      provider: 'supabase',
      get current() { return current; },
      // 用 Google 第一次登入、還沒補填學校與同意的帳號：{ email, name }；其他情況為 null。
      get pendingSignup() { return pending; },
      // 教師用 Google 登入後由學生端換到的憑證：取一次就清掉。
      takeTeacherHandoff() { const value = handoff; handoff = null; return value; },
      // 教師端接手學生端換到的憑證。
      async adopt(data) {
        if (!teacher) throw new Error('只有教師端可以接手登入。');
        save(data);
        try { return await profile(); } catch (error) { clear(); throw error; }
      },
      async session() {
        if (!enabled || !tokens) return null;
        try {
          if (tokens.expires_at * 1000 < now() + 30000) await refresh();
          try { return await profile(); } catch (error) { if (error.status !== 401) throw error; await refresh(); return await profile(); }
        } catch (error) { current = null; if ([400, 401, 403].includes(error.status)) { clear(); return null; } throw error; }
      },
      async login(studentId, password) {
        if (teacher && !/^[A-Za-z][A-Za-z0-9]{5,31}$/.test(studentId)) throw new Error('帳號或密碼不正確，請重新輸入。');
        const data = teacher
          ? await request('/auth/v1/token?grant_type=password', { body: { email: studentId.toLowerCase() + '@teacher.invalid', password } })
          : await request('/functions/v1/student-access', { body: { studentId, password } });
        save(data);
        try { return await profile(); } catch (error) { clear(); throw error; }
      },
      // 自行註冊的會員：以信箱與密碼登入（名單學生仍用學號，經 student-access 函式）。
      async loginEmail(email, password) {
        if (teacher) throw new Error('教師帳號請用教師帳號登入。');
        const value = String(email || '').trim().toLowerCase();
        if (!EMAIL.test(value)) throw Object.assign(new Error('信箱格式不正確，請重新輸入。'), { status: 400 });
        const data = await request('/auth/v1/token?grant_type=password', { body: { email: value, password }, authCodes: true });
        save(data);
        try { return await profile(); } catch (error) { clear(); throw error; }
      },
      // Google 等外部登入：回傳要前往的登入網址。redirectTo 必須在 Supabase Auth 的 Redirect URLs 名單內。
      async oauthUrl(provider, redirectTo) {
        if (teacher) throw new Error('教師帳號請用教師帳號登入。');
        if (!enabled) throw Object.assign(new Error('學生登入尚未開放，仍可直接使用網站。'), { code: 'NOT_ENABLED' });
        if (!/^[a-z]+$/.test(provider || '')) throw new Error('不支援這種登入方式。');
        if (!cryptoApi?.subtle || !cryptoApi.getRandomValues) throw new Error('這個瀏覽器不支援 Google 登入，請改用信箱登入或更新瀏覽器。');
        const verifier = pkceVerifier(cryptoApi);
        try { storage?.setItem(pkceKey, verifier); } catch {}
        if (storage?.getItem(pkceKey) !== verifier) throw new Error('瀏覽器沒有開放暫存，請關閉無痕模式或改用信箱登入。');
        const query = new URLSearchParams({ provider, redirect_to: redirectTo, code_challenge: await pkceChallenge(cryptoApi, verifier), code_challenge_method: 's256' });
        return url + '/auth/v1/authorize?' + query;
      },
      // 已登入的帳號連結 Google（Supabase 的手動連結，需在 Auth 開啟 Allow manual linking）。
      // 回傳要前往的 Google 網址；回到網站時一樣帶 ?code=，用 finishOAuth 換回同一個帳號的登入憑證。
      async linkUrl(provider, redirectTo) {
        if (!tokens || !current) throw new Error('請先登入帳號。');
        if (!/^[a-z]+$/.test(provider || '')) throw new Error('不支援這種登入方式。');
        if (!cryptoApi?.subtle || !cryptoApi.getRandomValues) throw new Error('這個瀏覽器不支援 Google 登入，請更新瀏覽器。');
        if (tokens.expires_at * 1000 < now() + 30000) await refresh();
        const verifier = pkceVerifier(cryptoApi);
        try { storage?.setItem(pkceKey, verifier); } catch {}
        if (storage?.getItem(pkceKey) !== verifier) throw new Error('瀏覽器沒有開放暫存，請關閉無痕模式再試。');
        const query = new URLSearchParams({ provider, redirect_to: redirectTo, code_challenge: await pkceChallenge(cryptoApi, verifier), code_challenge_method: 's256', skip_http_redirect: 'true' });
        let data;
        try { data = await request('/auth/v1/user/identities/authorize?' + query, { token: tokens.access_token }); }
        catch (error) {
          try { storage?.removeItem(pkceKey); } catch {}
          if (error.status === 404 || error.status === 422 || error.status === 403) throw Object.assign(new Error('Google 連結功能尚未開啟，請聯絡網站管理者。'), { status: error.status });
          throw error;
        }
        if (typeof data?.url !== 'string' || !data.url.startsWith('https://')) throw new Error('目前無法連結 Google，請稍後再試。');
        return data.url;
      },
      // 名單學生連結 Google 後：以 Google 信箱完成綁定（之後用 Google 登入，學號不能再登入）。
      async completeGoogleLink({ wantsUpdates, consentVersion } = {}) {
        if (teacher) {
          if (!current?.needsGoogleLink) throw new Error('這個帳號已經連結 Google。');
          if (!current.google) throw new Error('還沒有連結 Google 帳號，請再按一次「連結 Google 帳號」。');
          try { await authorized('/rest/v1/rpc/teacher_link_google', { body: {} }); }
          catch (error) {
            if (error.status === 409) throw new Error('這個 Google 信箱已經是另一個帳號在用，請換一個 Google 帳號或聯絡網站管理者。');
            if (error.status === 404) throw new Error('Google 連結功能尚未開放，請稍後再試。');
            if (error.status === 400) throw new Error('Google 連結沒有完成，請再按一次「連結 Google 帳號」。');
            throw error;
          }
          await profile();
          return { email: current?.email || '' };
        }
        if (!current?.needsEmailBinding) throw new Error('這個帳號不需要綁定。');
        if (!current.google) throw new Error('還沒有連結 Google 帳號，請再按一次「連結 Google 帳號」。');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(consentVersion || '')) throw Object.assign(new Error('請勾選同意蒐集說明。'), { field: 'consent' });
        let rows;
        try { rows = await authorized('/rest/v1/rpc/student_link_google', { body: { updates_value: Boolean(wantsUpdates), consent_value: consentVersion } }); }
        catch (error) {
          if (error.status === 409) throw new Error('這個 Google 信箱已經是另一個帳號在用，請換一個 Google 帳號或聯絡網站管理者。');
          if (error.status === 404) throw new Error('Google 連結功能尚未開放，請稍後再試。');
          if (error.status === 400) throw new Error('Google 連結沒有完成，請再按一次「連結 Google 帳號」。');
          throw error;
        }
        const row = Array.isArray(rows) ? rows[0] : rows;
        await profile();
        return { email: row?.contact_email || current?.email || '', wantsUpdates: Boolean(row?.wants_updates), consentVersion: row?.consent_version || consentVersion, consentAt: row?.consent_at || null };
      },
      hasOAuthPending() { try { return Boolean(storage?.getItem(pkceKey)); } catch { return false; } },
      // Google 回到網站時帶著 ?code=，用這個分頁保存的 verifier 換成登入憑證。
      async finishOAuth(code) {
        if (teacher) throw new Error('教師帳號請用教師帳號登入。');
        let verifier = null;
        try { verifier = storage?.getItem(pkceKey) || null; storage?.removeItem(pkceKey); } catch {}
        if (!verifier || typeof code !== 'string' || !code) throw new Error('Google 登入沒有完成，請再按一次「用 Google 登入」。');
        let data;
        try { data = await request('/auth/v1/token?grant_type=pkce', { body: { auth_code: code, code_verifier: verifier } }); }
        catch (error) { throw Object.assign(new Error('Google 登入沒有完成，請再按一次「用 Google 登入」。'), { status: error.status }); }
        save(data);
        try { return await profile(); } catch (error) { clear(); throw error; }
      },
      // Google 第一次登入：補填姓名、縣市學校並同意後建立會員資料（和信箱註冊的會員相同）。
      async completeSignup({ name, schoolCode, wantsUpdates, consentVersion }) {
        if (teacher || !pending || !tokens) throw new Error('請先用 Google 登入。');
        const displayName = String(name || '').trim();
        if (!displayName || displayName.length > 50) throw Object.assign(new Error('請填寫姓名（50 字以內）。'), { field: 'name' });
        if (!/^[0-9A-Z]{6}$/.test(schoolCode || '')) throw Object.assign(new Error('請選擇縣市與學校。'), { field: 'school' });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(consentVersion || '')) throw Object.assign(new Error('請勾選同意蒐集說明。'), { field: 'consent' });
        if (tokens.expires_at * 1000 < now() + 30000) await refresh();
        try { await request('/rest/v1/rpc/member_complete_oauth_signup', { token: tokens.access_token, body: { name_value: displayName, school_value: schoolCode, updates_value: Boolean(wantsUpdates), consent_value: consentVersion } }); }
        catch (error) {
          if (error.status === 404) throw new Error('Google 註冊功能尚未開放，請稍後再試。');
          if (error.status === 400 || error.status === 422) throw Object.assign(new Error('註冊資料不完整，請確認姓名、學校並勾選同意後再試。'), { status: error.status });
          throw error;
        }
        const profileNow = await profile();
        if (!profileNow) throw new Error('註冊沒有完成，請稍後再試。');
        return profileNow;
      },
      // 不想用 Google 註冊（例如林口康橋同學要改用學號登入）：刪掉這個還沒有網站資料的 Google 帳號並登出。
      async discardSignup() {
        if (teacher || !pending || !tokens) { clear(); return; }
        try { await request('/rest/v1/rpc/member_discard_oauth_signup', { token: tokens.access_token, body: {} }); }
        finally { clear(); }
      },
      // 會員註冊。資料庫觸發器會依學校代碼建立會員資料；學校代碼必須在教育部名錄中。
      // 專案開啟「信箱驗證」時不會立即登入，回傳 { confirm: true } 請使用者到信箱點驗證連結。
      async signUp({ email, password, name, schoolCode, wantsUpdates, consentVersion, redirectTo }) {
        if (teacher) throw new Error('教師帳號不能註冊會員。');
        const value = String(email || '').trim().toLowerCase();
        const displayName = String(name || '').trim();
        if (!displayName || displayName.length > 50) throw Object.assign(new Error('請填寫姓名（50 字以內）。'), { field: 'name' });
        if (!EMAIL.test(value) || value.length > 254 || /\.invalid$/.test(value)) throw Object.assign(new Error('信箱格式不正確，請重新輸入。'), { field: 'email' });
        if (typeof password !== 'string' || password.length < 8 || password.length > 72) throw Object.assign(new Error('密碼需為 8 到 72 個字元。'), { field: 'password' });
        if (!/^[0-9A-Z]{6}$/.test(schoolCode || '')) throw Object.assign(new Error('請選擇縣市與學校。'), { field: 'school' });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(consentVersion || '')) throw Object.assign(new Error('請勾選同意蒐集說明。'), { field: 'consent' });
        const path = '/auth/v1/signup' + (redirectTo ? '?redirect_to=' + encodeURIComponent(redirectTo) : '');
        const data = await request(path, { authCodes: true, body: { email: value, password, data: { account_type: 'member', name: displayName, school_code: schoolCode, wants_updates: Boolean(wantsUpdates), consent_version: consentVersion } } });
        if (!data?.access_token) return { confirm: true, email: value };
        save(data);
        try { return await profile(); } catch (error) { clear(); throw error; }
      },
      // 名單學生綁定登入信箱（綁定後只能用信箱登入）。可同時設定新密碼（選填）。
      async bindLoginEmail({ email, wantsUpdates, consentVersion, password }) {
        if (teacher || !current?.needsEmailBinding) throw new Error('這個帳號不需要綁定信箱。');
        const value = String(email || '').trim().toLowerCase();
        if (value.length > 254 || !EMAIL.test(value) || /\.invalid$/.test(value)) throw Object.assign(new Error('信箱格式不正確，請重新輸入。'), { field: 'email' });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(consentVersion || '')) throw Object.assign(new Error('請勾選同意蒐集說明。'), { field: 'consent' });
        if (password) {
          if (password.length < 8 || password.length > 72) throw Object.assign(new Error('新密碼需為 8 到 72 個字元；不改密碼請留空。'), { field: 'password' });
          if (password.toUpperCase() === String(current.studentId).toUpperCase()) throw Object.assign(new Error('新密碼不能和學號相同。'), { field: 'password' });
          if (tokens.expires_at * 1000 < now() + 30000) await refresh();
          try { await request('/auth/v1/user', { method: 'PUT', token: tokens.access_token, body: { password }, authCodes: true }); }
          catch (error) { if (error.code === 'same_password') throw Object.assign(new Error('新密碼和目前密碼相同，請換一個或留空。'), { field: 'password' }); throw Object.assign(error, { field: 'password' }); }
        }
        let rows;
        try { rows = await authorized('/rest/v1/rpc/student_bind_login_email', { body: { email_value: value, updates_value: Boolean(wantsUpdates), consent_value: consentVersion } }); }
        catch (error) {
          if (error.status === 409) throw Object.assign(new Error('這個信箱已經被其他帳號使用，請換一個信箱。'), { field: 'email' });
          if (error.status === 400) throw Object.assign(new Error('信箱格式不正確，請重新輸入。'), { field: 'email' });
          if (error.status === 404) throw new Error('信箱綁定功能尚未開放，請稍後再試。');
          throw error;
        }
        const row = Array.isArray(rows) ? rows[0] : rows;
        await profile();
        return { email: row?.contact_email || value, wantsUpdates: Boolean(row?.wants_updates), consentVersion: row?.consent_version || consentVersion, consentAt: row?.consent_at || null };
      },
      async logout() {
        try { if (tokens) await request('/auth/v1/logout?scope=local', { token: tokens.access_token, method: 'POST' }).catch(error => { if (error.status !== 401) throw error; }); }
        finally { clear(); }
      },
      async listStudents() {
        if (!teacher || !tokens) throw new Error('請先登入教師帳號。');
        if (tokens.expires_at * 1000 < now() + 30000) await refresh();
        await profile();
        const students = [];
        for (let offset = 0; ; offset += 200) {
          const query = new URLSearchParams({ select: 'id,student_id,name,teaching_group,original_class,original_seat_number,active,account_type,county,school_name', order: 'teaching_group.asc,original_class.asc,original_seat_number.asc,student_id.asc,created_at.asc', limit: '200', offset: String(offset) });
          const rows = await request('/rest/v1/students?' + query, { token: tokens.access_token });
          if (!Array.isArray(rows)) throw new Error('無法讀取學生名單，請稍後再試。');
          students.push(...rows);
          if (rows.length < 200) break;
        }
        return students;
      },
      async rosterSummary(){
        if(!teacher)throw new Error('請先登入教師帳號。');
        const rows=await authorized('/rest/v1/rpc/teacher_roster_summary',{body:{}});
        if(!Array.isArray(rows))throw new Error('無法讀取名單摘要。');
        return rows;
      },
      async rosterDirections(){
        if(!teacher)throw new Error('請先登入教師帳號。');
        const latest=new Map(),deepUsers=new Set();
        for(let offset=0;;offset+=100){
          const query=new URLSearchParams({select:'user_id,groups:report->groups,deep:report->deep',order:'completed_at.desc,id.desc',limit:'100',offset:String(offset)});
          const rows=await authorized('/rest/v1/assessment_results?'+query);
          if(!Array.isArray(rows))throw new Error('無法讀取學群摘要。');
          // Match roster status: latest deep result when available, otherwise latest completed result.
          for(const row of rows){
            const deep=row.deep===true;
            if(!latest.has(row.user_id)||(deep&&!deepUsers.has(row.user_id)))latest.set(row.user_id,row.groups);
            if(deep)deepUsers.add(row.user_id);
          }
          if(rows.length<100)break;
        }
        return latest;
      },
      async readContact(){
        if(teacher)return null;
        const rows=await authorized('/rest/v1/rpc/student_contact_info',{body:{}});
        const row=Array.isArray(rows)?rows[0]:rows;
        return row?{email:row.contact_email||'',wantsUpdates:Boolean(row.wants_updates),consentVersion:row.consent_version||'',consentAt:row.consent_at||null}:null;
      },
      async saveContact({email,wantsUpdates,consentVersion}){
        if(teacher)throw new Error('教師帳號不需要填寫信箱。');
        const value=String(email||'').trim();
        if(value.length>254||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))throw Object.assign(new Error('信箱格式不正確，請重新輸入。'),{status:400,field:'email'});
        if(!/^\d{4}-\d{2}-\d{2}$/.test(consentVersion||''))throw new Error('請先勾選同意蒐集說明。');
        try{const rows=await authorized('/rest/v1/rpc/student_save_contact',{body:{email_value:value,updates_value:Boolean(wantsUpdates),consent_value:consentVersion}});const row=Array.isArray(rows)?rows[0]:rows;return{email:row?.contact_email||value,wantsUpdates:Boolean(row?.wants_updates),consentVersion:row?.consent_version||consentVersion,consentAt:row?.consent_at||null};}
        catch(error){if(error.status===400)throw Object.assign(new Error('信箱格式不正確，請重新輸入。'),{status:400,field:'email'});if(error.status===404)throw Object.assign(new Error('信箱功能尚未開放，請稍後再試。'),{status:404});throw error;}
      },
      async adminContacts(){
        if(!teacher||!current?.canManageAccounts)return [];
        const rows=await authorized('/rest/v1/rpc/admin_student_contacts',{body:{}});
        return Array.isArray(rows)?rows:[];
      },
      // 網站管理者專用：全站會員統計（只有總數與班群統計，不含個別學生）。非網站管理者或功能未開通時回傳 null。
      async ownerStats(){
        if(!teacher||!current?.canManageAccounts)return null;
        try{const value=await authorized('/rest/v1/rpc/owner_site_stats',{body:{}});return value&&typeof value==='object'?value:null;}
        catch(error){if([401,403,404].includes(error.status)||error.code==='42501')return null;throw error;}
      },
      // 網站管理者專用：匿名使用計數報表（日期區間，YYYY-MM-DD；null 表示不限）。
      async ownerUsageReport(from,to){
        if(!teacher||!current?.canManageAccounts)return null;
        const value=await authorized('/rest/v1/rpc/owner_usage_report',{body:{p_from:from||null,p_to:to||null}});
        return value&&typeof value==='object'?value:null;
      },
      // 網站管理者專用：某個時間點以前加入的追蹤（含之後已移除的），只取校系名稱，用來補計全站統計漏記的部分。
      async adminTrackingAddedBefore(iso){
        if(!teacher||!current?.canManageAccounts)return [];
        const rows=[];
        for(let offset=0;;offset+=1000){
          const query=new URLSearchParams({select:'school_name,department_name',added_at:'lt.'+iso,order:'id.asc',limit:'1000',offset:String(offset)});
          const page=await authorized('/rest/v1/tracking_items?'+query);
          if(!Array.isArray(page))break;rows.push(...page);if(page.length<1000)break;
        }
        return rows;
      },
      // 網站管理者專用：刪除一位學生的全部探索作答與結果，回傳刪除的測驗次數。
      async adminDeleteResults(studentId){
        if(!teacher||!current?.canManageAccounts)throw new Error('只有網站管理者可以刪除探索結果。');
        if(!studentId)throw new Error('找不到這位學生。');
        try{const value=await authorized('/rest/v1/rpc/admin_delete_assessments',{body:{target:studentId}});return Number(value)||0;}
        catch(error){if(error.status===404)throw new Error('刪除功能尚未開放，請稍後再試。');if(error.status===403||error.status===401)throw new Error('沒有刪除這位學生資料的權限。');throw error;}
      },
      async syncRecords(body,expectedOwner){
        if(teacher)throw new Error('教師帳號不能代替學生儲存探索資料。');
        return authorized('/functions/v1/student-records',{body},expectedOwner);
      },
      async readTracking(studentId=current?.id){
        if(!studentId)throw new Error('請先登入帳號。');
        const all=[];
        for(let offset=0;;offset+=200){
          const query=new URLSearchParams({select:'record_id,school_name,department_name,admission_year,admission_channel,added_at,removed_at,revision',user_id:'eq.'+studentId,order:'added_at.asc,record_id.asc',limit:'200',offset:String(offset)});
          const rows=await authorized('/rest/v1/tracking_items?'+query);if(!Array.isArray(rows))throw new Error('無法讀取追蹤清單。');all.push(...rows);if(rows.length<200)break;
        }
        return all;
      },
      async readResults(studentId=current?.id,limit=100,offset=0){
        if(!studentId)throw new Error('請先登入帳號。');
        const query=new URLSearchParams({select:'id,attempt_id,stage,round_number,answers,report,completed_at,attempt:assessment_attempts(source,started_at,bank_version,scoring_version)',user_id:'eq.'+studentId,order:'completed_at.desc,id.desc',limit:String(Math.max(1,Math.min(100,limit))),offset:String(Math.max(0,offset))});
        return authorized('/rest/v1/assessment_results?'+query);
      },
      async readAttempts(studentId=current?.id){
        const all=[];
        for(let offset=0;;offset+=200){
          const query=new URLSearchParams({select:'id,status,started_at,completed_at,source',user_id:'eq.'+studentId,order:'started_at.desc,id.desc',limit:'200',offset:String(offset)});
          const rows=await authorized('/rest/v1/assessment_attempts?'+query);if(!Array.isArray(rows))throw new Error('無法讀取施測次數。');all.push(...rows);if(rows.length<200)break;
        }
        return all;
      },
    };
  }
  const api = { createClient, publicKeyValid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YuhsinSupabaseAuth = api;
})(typeof window !== 'undefined' ? window : globalThis);
