'use strict';
// Google 登入：PKCE 網址、換憑證、第一次登入補填會員資料、取消時刪掉未完成帳號。
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { createClient } = require('../site/student-supabase');
const url = 'https://abcdefghijklmnopqrst.supabase.co';
const config = { enabled: true, supabaseUrl: url, publishableKey: 'sb_publishable_fixture' };
const result = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });
const token = { access_token: 'access-fixture', refresh_token: 'refresh-fixture', expires_in: 3600 };
function storage() { const data = new Map(); return { getItem: k => data.get(k), setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k), data }; }
const googleUser = { id: 'google-fixture', email: 'fixture@gmail.example', app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: { full_name: '  虛構同學Ming-Hsu Lin  ' } };
const member = { id: 'google-fixture', student_id: null, name: '虛構同學', teaching_group: '會員', original_class: '', original_seat_number: '', active: true, account_type: 'member', county: '新北市', school_name: '虛構高中', login_email_bound_at: '2026-12-14T00:00:00Z' };

async function main() {
  // 1. 登入網址：s256 challenge，verifier 只存在這個分頁的 sessionStorage。
  const saved = storage();
  let rows = [], calls = [];
  const fetcher = async (target, options) => {
    calls.push({ target, options });
    assert.equal(options.credentials, 'omit');
    if (target.includes('grant_type=pkce')) return result(token);
    if (target.endsWith('/auth/v1/user')) return result(googleUser);
    if (target.includes('/rest/v1/students?')) return result(rows);
    if (target.endsWith('/rpc/member_complete_oauth_signup')) { rows = [member]; return result(null, 204); }
    if (target.endsWith('/rpc/member_discard_oauth_signup')) return result(null, 204);
    throw Error('Unexpected endpoint ' + target);
  };
  const client = createClient({ config, storage: saved, fetcher });
  const href = new URL(await client.oauthUrl('google', 'https://yuhsin-edu.github.io/'));
  assert.equal(href.origin + href.pathname, url + '/auth/v1/authorize');
  assert.equal(href.searchParams.get('provider'), 'google');
  assert.equal(href.searchParams.get('redirect_to'), 'https://yuhsin-edu.github.io/');
  assert.equal(href.searchParams.get('code_challenge_method'), 's256');
  const verifier = saved.getItem('yuhsin-oauth-pkce:abcdefghijklmnopqrst.supabase.co');
  assert.ok(verifier && verifier.length >= 43, 'verifier is stored for this tab');
  assert.equal(href.searchParams.get('code_challenge'), crypto.createHash('sha256').update(verifier).digest('base64url'));
  assert.ok(!href.href.includes(verifier), 'the verifier never leaves the browser');
  assert.equal(client.hasOAuthPending(), true);

  // 2. 回到網站：用 code + verifier 換憑證；沒有會員資料時進入「補填」狀態，不算登入完成。
  assert.equal(await client.finishOAuth('code-fixture'), null);
  const exchange = calls.find(call => call.target.includes('grant_type=pkce'));
  assert.deepEqual(JSON.parse(exchange.options.body), { auth_code: 'code-fixture', code_verifier: verifier });
  assert.equal(client.hasOAuthPending(), false, 'verifier is single use');
  assert.equal(client.current, null);
  assert.deepEqual(client.pendingSignup, { email: 'fixture@gmail.example', name: '虛構同學' }, 'the English part of the Google name is not prefilled');
  await assert.rejects(client.readTracking('google-fixture'), /完成註冊/);
  // 重新整理頁面後仍記得要補填。
  const reload = createClient({ config, storage: saved, fetcher });
  assert.equal(await reload.session(), null);
  assert.equal(reload.pendingSignup.email, 'fixture@gmail.example');

  // 3. 補填：檢查欄位後呼叫資料庫函式，完成後就是一般會員。
  await assert.rejects(reload.completeSignup({ name: '', schoolCode: '011330', consentVersion: '2026-10-30' }), error => error.field === 'name');
  await assert.rejects(reload.completeSignup({ name: '虛構同學', schoolCode: '', consentVersion: '2026-10-30' }), error => error.field === 'school');
  await assert.rejects(reload.completeSignup({ name: '虛構同學', schoolCode: '011330', consentVersion: '' }), error => error.field === 'consent');
  calls = [];
  const done = await reload.completeSignup({ name: ' 虛構同學 ', schoolCode: '011330', wantsUpdates: true, consentVersion: '2026-10-30' });
  const rpc = calls.find(call => call.target.endsWith('/rpc/member_complete_oauth_signup'));
  assert.equal(rpc.options.headers.Authorization, 'Bearer access-fixture');
  assert.deepEqual(JSON.parse(rpc.options.body), { name_value: '虛構同學', school_value: '011330', updates_value: true, consent_value: '2026-10-30' });
  assert.equal(done.accountType, 'member'); assert.equal(done.email, 'fixture@gmail.example');
  assert.equal(reload.pendingSignup, null);

  // 4. 取消：刪掉未完成的 Google 帳號並清掉憑證。
  rows = [];
  const cancel = createClient({ config, storage: saved, fetcher });
  await cancel.session();
  assert.ok(cancel.pendingSignup);
  calls = [];
  await cancel.discardSignup();
  assert.ok(calls.some(call => call.target.endsWith('/rpc/member_discard_oauth_signup')));
  assert.equal(cancel.pendingSignup, null);
  assert.ok(![...saved.data.keys()].some(name => name.startsWith('yuhsin-student-session:')), 'tokens are cleared');

  // 5. 別人轉傳的 ?code=（這個分頁沒有 verifier）不能登入；教師帳號不能用 Google。
  const stranger = createClient({ config, storage: storage(), fetcher: async () => { throw Error('Must not call'); } });
  await assert.rejects(stranger.finishOAuth('code-fixture'), /Google 登入沒有完成/);
  const teacher = createClient({ config: { ...config, accountType: 'teacher' }, storage: storage(), fetcher });
  await assert.rejects(teacher.oauthUrl('google', 'https://yuhsin-edu.github.io/'), /教師帳號/);

  // 6. 密碼帳號沒有會員資料時仍視為停用，不會被當成 Google 補填。
  const password = createClient({ config, storage: storage(), fetcher: async target => target.includes('/functions/') ? result(token) : target.endsWith('/auth/v1/user') ? result({ id: 'x', app_metadata: { provider: 'email', providers: ['email'] } }) : result([]) });
  await assert.rejects(password.login('ZZ00001', 'x'), /帳號暫時無法使用/);

  // 7. 名單學生連結 Google：帶登入憑證取得 Google 網址，回來後以 Google 信箱完成綁定。
  const linkStore = storage();
  let linked = false, linkCalls = [];
  const roster = () => ({ id: 'roster-fixture', student_id: 'ZZ00001', name: '虛構學生', teaching_group: 'A', original_class: '101', original_seat_number: '01', active: true, account_type: 'roster', county: '新北市', school_name: '虛構高中', login_email_bound_at: linked ? '2026-12-15T00:00:00Z' : null });
  const rosterUser = () => ({ id: 'roster-fixture', email: linked ? 'link@gmail.example' : 'zz00001@student.invalid', app_metadata: { provider: 'email', providers: linked ? ['email', 'google'] : ['email'] },
    identities: [{ provider: 'email', identity_data: { email: 'zz00001@student.invalid' } }, ...(linked ? [{ provider: 'google', identity_data: { email: 'link@gmail.example' } }] : [])] });
  let googleAdded = false;
  const linkFetcher = async (target, options) => {
    linkCalls.push({ target, options });
    if (target.includes('/functions/v1/student-access')) return result(token);
    if (target.includes('/auth/v1/user/identities/authorize?')) return result({ url: 'https://accounts.google.example/o/oauth2/auth?x=1' });
    if (target.includes('grant_type=pkce')) { googleAdded = true; return result(token); }
    if (target.endsWith('/auth/v1/user')) { const user = rosterUser(); if (googleAdded && !linked) { user.app_metadata.providers.push('google'); user.identities.push({ provider: 'google', identity_data: { email: 'link@gmail.example' } }); } return result(user); }
    if (target.includes('/rest/v1/students?')) return result([roster()]);
    if (target.endsWith('/rpc/student_link_google')) { linked = true; return result([{ contact_email: 'link@gmail.example', wants_updates: true, consent_version: '2026-10-30', consent_at: '2026-12-15T00:00:00Z' }]); }
    throw Error('Unexpected endpoint ' + target);
  };
  const student = createClient({ config, storage: linkStore, fetcher: linkFetcher });
  const before = await student.login('ZZ00001', 'ZZ00001');
  assert.equal(before.needsEmailBinding, true);
  assert.equal(before.google, '');
  await assert.rejects(student.completeGoogleLink({ consentVersion: '2026-10-30' }), /還沒有連結 Google/);
  const linkHref = await student.linkUrl('google', 'https://yuhsin-edu.github.io/');
  assert.equal(linkHref, 'https://accounts.google.example/o/oauth2/auth?x=1');
  const authorize = new URL(linkCalls.find(call => call.target.includes('/identities/authorize')).target);
  assert.equal(authorize.searchParams.get('provider'), 'google');
  assert.equal(authorize.searchParams.get('skip_http_redirect'), 'true');
  assert.equal(authorize.searchParams.get('code_challenge_method'), 's256');
  assert.equal(linkCalls.find(call => call.target.includes('/identities/authorize')).options.headers.Authorization, 'Bearer access-fixture', 'linking needs the signed-in token');
  const linkVerifier = linkStore.getItem('yuhsin-oauth-pkce:abcdefghijklmnopqrst.supabase.co');
  assert.equal(authorize.searchParams.get('code_challenge'), crypto.createHash('sha256').update(linkVerifier).digest('base64url'));
  const back = await student.finishOAuth('code-fixture');
  assert.equal(back.id, 'roster-fixture', 'linking returns to the same roster account');
  assert.equal(back.google, 'link@gmail.example');
  assert.equal(back.needsEmailBinding, true);
  await assert.rejects(student.completeGoogleLink({ consentVersion: '' }), error => error.field === 'consent');
  const info = await student.completeGoogleLink({ wantsUpdates: true, consentVersion: '2026-10-30' });
  assert.deepEqual(JSON.parse(linkCalls.find(call => call.target.endsWith('/rpc/student_link_google')).options.body), { updates_value: true, consent_value: '2026-10-30' });
  assert.equal(info.email, 'link@gmail.example');
  assert.equal(student.current.needsEmailBinding, false);
  assert.equal(student.current.email, 'link@gmail.example');
  // 連結功能沒開（Supabase 未開啟 manual linking）時給明確訊息，不留下 verifier。
  const off = createClient({ config, storage: storage(), fetcher: async target => target.includes('/identities/authorize') ? result({ error_code: 'manual_linking_disabled' }, 404) : linkFetcher(target, {}) });
  linked = false; googleAdded = false;
  await off.login('ZZ00001', 'ZZ00001');
  await assert.rejects(off.linkUrl('google', 'https://yuhsin-edu.github.io/'), /尚未開啟/);
  assert.equal(off.hasOAuthPending(), false);

  // 8. 教師：登入後連結 Google；連結完成後才算完成（之後教師帳號＋密碼停用）。用 Google 登入的教師由學生端轉交教師端。
  const shared = storage();
  let teacherLinked = false, teacherGoogle = false, teacherCalls = [];
  const teacherUser = () => ({ id: 'teacher-fixture', email: teacherLinked ? 'teach@gmail.example' : 'tt00001@teacher.invalid', app_metadata: { provider: 'email', providers: teacherGoogle ? ['email', 'google'] : ['email'] },
    identities: [{ provider: 'email', identity_data: {} }, ...(teacherGoogle ? [{ provider: 'google', identity_data: { email: 'teach@gmail.example' } }] : [])] });
  const teacherFetcher = async (target, options) => {
    teacherCalls.push({ target, options });
    if (target.includes('grant_type=password')) return result(token);
    if (target.includes('/identities/authorize?')) return result({ url: 'https://accounts.google.example/link' });
    if (target.includes('grant_type=pkce')) { teacherGoogle = true; return result(token); }
    if (target.endsWith('/auth/v1/user')) return result(teacherUser());
    if (target.includes('/rest/v1/teacher_access?')) return result([{ id: 'teacher-fixture', name: '虛構老師', active: true, all_groups: true, teaching_groups: [], can_manage_accounts: false }]);
    if (target.includes('/rest/v1/students?')) return result([]);
    if (target.endsWith('/rpc/teacher_link_google')) { teacherLinked = true; return result('teach@gmail.example'); }
    throw Error('Unexpected endpoint ' + target);
  };
  const teacherSide = createClient({ config: { ...config, accountType: 'teacher' }, storage: shared, fetcher: teacherFetcher });
  const signedIn = await teacherSide.login('TT00001', 'secret');
  assert.equal(signedIn.needsGoogleLink, true, 'teachers are asked to link Google');
  assert.equal(await teacherSide.linkUrl('google', 'https://yuhsin-edu.github.io/'), 'https://accounts.google.example/link');
  assert.ok(shared.getItem('yuhsin-oauth-pkce:abcdefghijklmnopqrst.supabase.co'), 'teacher link uses the shared verifier');
  // 回到網站：一律由學生端換憑證；是教師就轉交。
  const studentSide = createClient({ config, storage: shared, fetcher: teacherFetcher });
  assert.equal(await studentSide.finishOAuth('code-fixture'), null);
  assert.equal(studentSide.pendingSignup, null, 'a teacher is never treated as a new member');
  const moving = studentSide.takeTeacherHandoff();
  assert.equal(moving.access_token, 'access-fixture');
  assert.equal(studentSide.takeTeacherHandoff(), null, 'handoff is single use');
  assert.ok(![...shared.data.keys()].some(name => name.startsWith('yuhsin-student-session:')), 'student side keeps no teacher tokens');
  const adopted = await teacherSide.adopt(moving);
  assert.equal(adopted.google, 'teach@gmail.example');
  assert.equal(adopted.needsGoogleLink, true, 'linking is not finished until the database step runs');
  const finished = await teacherSide.completeGoogleLink();
  assert.ok(teacherCalls.some(call => call.target.endsWith('/rpc/teacher_link_google')));
  assert.equal(finished.email, 'teach@gmail.example');
  assert.equal(teacherSide.current.needsGoogleLink, false);
  await assert.rejects(teacherSide.completeGoogleLink(), /已經連結/);
  await assert.rejects(createClient({ config, storage: storage(), fetcher }).adopt(token), /只有教師端/);

  // 9. 網頁：首頁有 Google 回來的處理；登入視窗有按鈕；Supabase 只允許導回首頁，所以 redirect 固定在網站根目錄。
  const auth = fs.readFileSync(path.join(__dirname, '../site/student-auth.js'), 'utf8');
  assert.match(auth, /searchParams\.get\("code"\)/);
  assert.match(auth, /oauthUrl\("google", new URL\("\.\/", base\)\.href\)/);
  const dialog = fs.readFileSync(path.join(__dirname, '../site/student-login-dialog.js'), 'utf8');
  assert.match(dialog, /用 Google 登入/);
  assert.match(dialog, /完成註冊/);
  assert.match(dialog, /學號或帳號密碼登入/);
  assert.doesNotMatch(dialog, /client\.signUp\(/, 'email-and-password sign-up is no longer offered');
  assert.match(auth, /linker\.linkUrl\("google"/);
  const contact = fs.readFileSync(path.join(__dirname, '../site/student-contact.js'), 'utf8');
  assert.match(contact, /連結 Google 帳號/);
  assert.match(contact, /completeGoogleLink/);
  assert.match(contact, /openTeacherLink/);
  assert.match(auth, /takeTeacherHandoff/);
  const version = auth.match(/student-login-dialog\.js\?v=([^"]+)"/)[1];
  assert.notEqual(version, '20261214-google', 'dialog script version was bumped so browsers load the new dialog');
  // 每個載入登入模組的頁面都用同一版，避免瀏覽器混用新舊檔案。
  for (const page of ['index.html', 'login/index.html', 'teacher/index.html', 'explore/curiosity/index.html']) {
    const html = fs.readFileSync(path.join(__dirname, '../site', page), 'utf8');
    for (const name of ['student-auth.js', 'student-supabase.js']) assert.match(html, new RegExp(name.replace('.', '\\.') + '\\?v=20261221-chinese-name'), page + ' ' + name);
  }
  const link = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261215100000_link_google.sql'), 'utf8');
  assert.match(link, /revoke all on function public\.student_link_google\(boolean, text\) from public, anon;/);
  assert.match(link, /revoke all on function public\.teacher_link_google\(\) from public, anon;/);
  assert.equal((link.match(/encrypted_password = null/g) || []).length, 2, 'linking clears the old password for students and teachers');
  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261214150000_google_signin.sql'), 'utf8');
  assert.match(migration, /member_complete_oauth_signup/);
  assert.match(migration, /revoke all on function public\.member_discard_oauth_signup\(\) from public, anon;/);
  console.log('Google sign-in: PKCE URL and single-use verifier, code exchange, first-login sign-up completion, cancel, roster and teacher Google linking, teacher handoff, forwarded-code rejection and teacher exclusion passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
