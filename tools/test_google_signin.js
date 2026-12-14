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
const googleUser = { id: 'google-fixture', email: 'fixture@gmail.example', app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: { full_name: '  虛構同學  ' } };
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
  const verifier = saved.getItem('yuhsin-student-session:abcdefghijklmnopqrst.supabase.co:pkce');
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
  assert.deepEqual(client.pendingSignup, { email: 'fixture@gmail.example', name: '虛構同學' });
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
  assert.equal(saved.data.size, 0, 'tokens are cleared');

  // 5. 別人轉傳的 ?code=（這個分頁沒有 verifier）不能登入；教師帳號不能用 Google。
  const stranger = createClient({ config, storage: storage(), fetcher: async () => { throw Error('Must not call'); } });
  await assert.rejects(stranger.finishOAuth('code-fixture'), /Google 登入沒有完成/);
  const teacher = createClient({ config: { ...config, accountType: 'teacher' }, storage: storage(), fetcher });
  await assert.rejects(teacher.oauthUrl('google', 'https://yuhsin-edu.github.io/'), /教師帳號/);

  // 6. 密碼帳號沒有會員資料時仍視為停用，不會被當成 Google 補填。
  const password = createClient({ config, storage: storage(), fetcher: async target => target.includes('/functions/') ? result(token) : target.endsWith('/auth/v1/user') ? result({ id: 'x', app_metadata: { provider: 'email', providers: ['email'] } }) : result([]) });
  await assert.rejects(password.login('ZZ00001', 'x'), /帳號暫時無法使用/);

  // 7. 網頁：首頁有 Google 回來的處理；登入視窗有按鈕；Supabase 只允許導回首頁，所以 redirect 固定在網站根目錄。
  const auth = fs.readFileSync(path.join(__dirname, '../site/student-auth.js'), 'utf8');
  assert.match(auth, /searchParams\.get\("code"\)/);
  assert.match(auth, /oauthUrl\("google", new URL\("\.\/", base\)\.href\)/);
  const dialog = fs.readFileSync(path.join(__dirname, '../site/student-login-dialog.js'), 'utf8');
  assert.match(dialog, /用 Google 登入/);
  assert.match(dialog, /完成 Google 註冊/);
  const version = auth.match(/student-login-dialog\.js\?v=([^"]+)"/)[1];
  assert.notEqual(version, '20261211-guest-session', 'dialog script version was bumped so browsers load the new dialog');
  const migration = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261214150000_google_signin.sql'), 'utf8');
  assert.match(migration, /member_complete_oauth_signup/);
  assert.match(migration, /revoke all on function public\.member_discard_oauth_signup\(\) from public, anon;/);
  console.log('Google sign-in: PKCE URL and single-use verifier, code exchange, first-login sign-up completion, cancel, forwarded-code rejection and teacher exclusion passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
