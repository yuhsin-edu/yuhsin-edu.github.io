'use strict';
// 校系靜態頁（tools/build_dept_pages.js）：最新年度的個申、繁星每個校系都有一頁，表格與網站詳情頁同一組函式產生，
// 往年代碼轉址到現在的校系頁，網站詳情的「校系頁」連結指向實際存在的頁面。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { build, loadDetailRenderer } = require('./build_dept_pages');

const root = path.resolve(__dirname, '..');
const dept = path.join(root, 'site/dept');
const result = build();
const base = require('../site/data/admissions_records.json');
const read = (relative) => fs.readFileSync(path.join(dept, relative), 'utf8');
// 特殊選才和網站一樣由 AdmissionCatalog 從 special_admissions_年度.json 組出來。
const { context } = loadDetailRenderer(base);
const specialYear = Math.max(...fs.readdirSync(path.join(root, 'site/data')).map((name) => Number(/^special_admissions_(\d{3})\.json$/.exec(name)?.[1] || 0)));
const special = context.AdmissionCatalog.initialize(base, fs.readdirSync(path.join(root, 'site/data')).filter((name) => /^special_admissions_\d{3}\.json$/.test(name))
  .flatMap((name) => require(`../site/data/${name}`).records));
const records = [...base, ...special];
let total = 0;

for (const [key, slug] of [['personal_application', 'apply'], ['star_recommendation', 'star'], ['exam_distribution', 'dist'], ['tech_application', 'tech'], ['special_selection', 'special']]) {
  const own = records.filter((r) => r.channelKey === key && !r.militaryAdmission);
  const year = Math.max(...own.map((r) => r.year));
  const current = own.filter((r) => r.year === year);
  assert(current.length > 0, key);
  total += current.length;
  const keys = new Map(current.map((r) => [r, context.deptPageKey(r)]));
  assert.equal(new Set(keys.values()).size, current.length, `${key} 網址重複`);
  for (const record of current) {
    const html = read(`${slug}/${keys.get(record)}/index.html`);
    assert(html.includes(`<link rel="canonical" href="https://yuhsin-edu.github.io/dept/${slug}/${keys.get(record)}/">`), record.id);
    assert(html.includes('<h1>') && html.includes('class="detail-body dept-detail"'), record.id);
    assert(html.includes(`#workbench?record=${encodeURIComponent(record.id)}`), record.id);
    assert(!/undefined|NaN|\[object Object\]|載入中/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), `${record.id} 有未處理的值`);
  }
  // 每個學校頁列出該校全部校系。
  for (const entry of fs.readdirSync(path.join(dept, slug)).filter((name) => name.startsWith('school-'))) {
    const html = read(`${slug}/${entry}/index.html`);
    const links = [...html.matchAll(/<li[^>]*><a href="\.\.\/([^/]+)\//g)].map((m) => m[1]);
    links.forEach((link) => assert(fs.existsSync(path.join(dept, slug, link, 'index.html')), `${slug}/${entry} → ${link}`));
  }
  const listed = fs.readdirSync(path.join(dept, slug)).filter((name) => name.startsWith('school-'))
    .reduce((sum, entry) => sum + [...read(`${slug}/${entry}/index.html`).matchAll(/<li[^>]*><a href="\.\.\//g)].length, 0);
  assert.equal(listed, current.length, `${key} 學校頁沒有列出全部校系`);
  // 轉址頁指向存在的校系頁，且不會蓋掉今年的校系頁。
  const codes = new Set(keys.values());
  for (const entry of fs.readdirSync(path.join(dept, slug))) {
    if (entry.startsWith('school-') || entry === 'index.html' || codes.has(entry)) continue;
    const html = read(`${slug}/${entry}/index.html`);
    const target = /url=\.\.\/([^/]+)\//.exec(html)?.[1];
    assert(target && codes.has(target), `${slug}/${entry} 轉址到不存在的頁面`);
    assert(html.includes('noindex'));
  }
}

// 網站詳情的「校系頁」連結：只給最新年度的個申、繁星，且頁面存在。
const source = fs.readFileSync(path.join(root, 'site/app.js'), 'utf8');
const ctx = { state: { records } };
vm.createContext(ctx);
for (const name of ['newestYearByChannel', 'deptPageKey', 'detailPagePath']) vm.runInContext(source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))[0], ctx);
let linked = 0;
for (const record of records) {
  const page = ctx.detailPagePath(record);
  if (!page) continue;
  linked += 1;
  assert(fs.existsSync(path.join(root, 'site', page, 'index.html')), page);
}
assert.equal(result.pages, total);
assert.equal(linked, result.pages);

// 找學校（學校 → 學系 → 各管道）：連結都存在，而且每個管道的每個校系都收進某所學校的某個學系。
const schoolLinks = [...read('school/index.html').matchAll(/<li[^>]*><a href="([^"/.]+)\//g)].map((m) => m[1]);
assert(schoolLinks.length > 100, '找學校的學校太少');
let covered = 0;
let deptPages = 0;
for (const slug of schoolLinks) {
  const depts = [...read(`school/${slug}/index.html`).matchAll(/<li[^>]*><a href="([^"/.]+)\//g)].map((m) => m[1]);
  assert(depts.length > 0, `school/${slug} 沒有校系`);
  for (const deptSlug of depts) {
    const page = read(`school/${slug}/${deptSlug}/index.html`);
    const targets = [...page.matchAll(/class="dept-channel(?: is-group)?" href="\.\.\/\.\.\/\.\.\/([^/]+)\/([^/]+)\//g)];
    assert(targets.length > 0, `school/${slug}/${deptSlug} 沒有管道`);
    targets.forEach(([, channel, key]) => assert(fs.existsSync(path.join(dept, channel, key, 'index.html')), `school/${slug}/${deptSlug} → ${channel}/${key}`));
    covered += targets.length;
    deptPages += 1;
  }
}
assert.equal(covered, total, '找學校沒有收進全部校系');
assert.equal(schoolLinks.length + deptPages, result.schoolPages);
console.log(`Department pages: ${result.pages} pages, ${result.redirects} redirects, canonical/breadcrumb/school lists/redirects and drawer links passed.`);
