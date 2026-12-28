'use strict';
// 每個校系一個靜態網頁，讓學生用 Google 搜「中央資工 個申」也找得到（部署時產生，不進 Git）。
//   site/dept/                         全部校系入口
//   site/dept/apply/                   個人申請：學校清單
//   site/dept/apply/school-016/        某校的個人申請校系
//   site/dept/apply/016242/            校系頁（網址用最新年度的校系代碼，見 app.js 的 deptPageKey）
//   site/dept/star/、dist/、tech/、special/  繁星推薦、分發入學、四技申請、特殊選才，同上
// 校系頁的表格直接用 site/app.js 詳情頁的同一組函式產生，數字和網站一模一樣。
// 代碼每年可能重編：往年代碼的網址留一頁轉址到現在的校系頁，Google 和學生存的連結不會失效。
// 用法：node tools/build_dept_pages.js                 產生 site/dept/
//       node tools/build_dept_pages.js --update-sitemap 另把校系頁加進 site/sitemap.xml（部署時用）
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const siteDir = path.join(root, 'site');
const dataDir = path.join(siteDir, 'data');
const outDir = path.join(siteDir, 'dept');
const SITE_URL = 'https://yuhsin-edu.github.io/';
// 校系頁標題與說明依管道寫出學生會搜的字（篩選標準、最低錄取分數…）。
const CHANNELS = [
  { key: 'personal_application', slug: 'apply', name: '個人申請', short: '個申', topic: '篩選標準與近三年一階門檻',
    about: '招生名額、學測檢定、一階篩選倍率與近三年最低通過級分、第二階段指定項目與比例', pendingNote: '名額與倍率',
    blurb: '學測檢定與篩選倍率、第二階段指定項目' },
  { key: 'star_recommendation', slug: 'star', name: '繁星推薦', short: '繁星', topic: '錄取標準與近三年校排',
    about: '招生名額、學測檢定、比序項目、近三年在校排名與錄取標準', pendingNote: '名額',
    blurb: '學測檢定、比序項目與近三年在校排名' },
  { key: 'exam_distribution', slug: 'dist', name: '分發入學', short: '分發', topic: '採計科目與最低錄取分數',
    about: '分科測驗與學測採計科目、加權、近三年最低錄取分數與錄取人數', pendingNote: '名額',
    blurb: '採計科目與加權、近三年最低錄取分數' },
  { key: 'tech_application', slug: 'tech', name: '四技申請', short: '四技', topic: '統測篩選與甄選比例',
    about: '招生名額、統測採計與篩選、指定項目甄試比例與近年結果', pendingNote: '名額',
    blurb: '統測採計與篩選、指定項目甄試比例' },
  { key: 'special_selection', slug: 'special', name: '特殊選才', short: '特選', topic: '招生對象與甄選方式',
    about: '招生名額、招生對象、甄選方式與重要日期', pendingNote: '',
    blurb: '招生對象、甄選方式與重要日期' },
];
// 改了 dept-page.css / dept-page.js 或頁首頁尾，要換這個版本號，訪客才不會拿到舊檔。
const ASSET_VERSION = '20261228-dept9';

// ── 載入網站詳情頁的函式 ──
// 取出 app.js 所有最上層的 function，在獨立環境執行；用到的最上層常數在第一次被用到時才取出來。
// 依這個專案的寫法：最上層 function 以第 0 欄的「}」結束（tools/ 的測試也這樣取）；常數取到下一個第 0 欄的敘述為止。
function topLevelBlock(source, start) {
  const firstLineEnd = source.indexOf('\n', start);
  const firstLine = source.slice(start, firstLineEnd);
  if (/^(?:async )?function /.test(firstLine)) {
    const close = source.indexOf('\n}', start);
    return source.slice(start, close + 2);
  }
  if (/;\s*(\/\/.*)?$/.test(firstLine)) return firstLine;
  // 多行常數：一直取到下一個從第 0 欄開始的敘述（縮排的續行與「};」「];」都屬於它）。
  const next = /\n(?=[A-Za-z_$\/])/g;
  next.lastIndex = firstLineEnd;
  const match = next.exec(source);
  return source.slice(start, match ? match.index : source.length);
}

function loadDetailRenderer(records) {
  const source = fs.readFileSync(path.join(siteDir, 'app.js'), 'utf8');
  const state = { records, trendIndexes: {}, results: {} };
  const context = {
    state, els: {}, console, Intl, Map, Set,
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
    window: {},
  };
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(siteDir, 'admission-rules.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(siteDir, 'admission-catalog.js'), 'utf8'), context);
  context.AdmissionCatalog = context.window.AdmissionCatalog;
  for (const match of source.matchAll(/^(?:async )?function [\w$]+\(/gm)) vm.runInContext(topLevelBlock(source, match.index), context);
  const constants = new Set();
  const call = (fn) => {
    for (;;) {
      try { return fn(); } catch (error) {
        const name = /^([\w$]+) is not defined$/.exec(error?.message || '')?.[1];
        const match = name && !constants.has(name) && new RegExp(`^(?:const|let) ${name}\\b`, 'm').exec(source);
        if (!match) throw error;
        constants.add(name);
        vm.runInContext(topLevelBlock(source, match.index).replace(/^(const|let) /, 'var '), context);
      }
    }
  };
  return { context, state, call };
}

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));
}

function trendFileName(channelKey) {
  const manifest = fs.existsSync(path.join(dataDir, 'data_years.json')) ? readJson('data_years.json') : {};
  const fallback = { personal_application: 'apply_trends_113_115.json', star_recommendation: 'star_trends_113_115.json', exam_distribution: 'distribution_trends_113_115.json' };
  return manifest.trendFiles?.[channelKey] || fallback[channelKey];
}

// ── 小工具 ──
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
// 去掉「國立」等字頭；剩下太短（臺北市立大學 → 大學）就用全名。
const shortSchool = (name) => {
  const short = String(name).replace(/^(國立|私立|市立|臺北市立)/, '');
  return short.length > 2 ? short : String(name);
};
const write = (relative, html) => {
  const file = path.join(outDir, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
};

// 頁首與主站子頁（explore/curiosity、teacher）同一套 site-header.css；頁尾同主站 .site-foot。
function siteHeader(up) {
  const account = `<a class="student-account-entry" href="${up}login/"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10" cy="6" r="3"/><path d="M4 17v-2a6 6 0 0 1 12 0v2"/></svg><span>登入</span></a>`;
  return `<header class="site-header">
   <div class="site-header-inner">
    <a class="brand" href="${up}"><span class="brand-mark"><svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><path d="M18 34v10c0 7 28 7 28 0V34l-14 7z" fill="#fff"/><path d="M32 12l25 12.500L32 37 7 24.500z" fill="#fff"/><path d="M52 28v11M52 40.500c-.3 3-1.200 5-3 7.500M52 40.500c.3 3 1.200 5 3 7.500" fill="none" stroke="#FAC775" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><circle cx="52" cy="40" r="2.700" fill="#FAC775"/></svg></span><span class="brand-text"><strong>YUHSIN</strong><small>祐馨升學網</small></span></a>
    <button class="site-menu" id="siteMenu" type="button" aria-expanded="false" aria-controls="siteNav"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>選單</span></button>
    <nav class="site-nav" id="siteNav" aria-label="主選單"><div class="nav-group"><a class="is-current" href="${up}#workbench">校系查詢</a><a href="${up}#placement">落點分析</a><a href="${up}#explorer">十八學群</a><a class="nav-primary" href="${up}explore/curiosity/">學群探索</a><a href="${up}#compare">追蹤清單</a></div>${account}</nav>
   </div>
  </header>`;
}

function siteFooter(up) {
  return `<footer class="site-foot">
    <div class="site-foot-inner">
      <div>
        <strong>YUHSIN 祐馨升學網</strong>
        <span>內容與題庫 © 2026 李祐馨，版權所有</span>
      </div>
      <div>
        <span>資料整理自各招生委員會公告</span>
        <span>實際以各校官方簡章為準</span>
        <a href="${up}privacy/">隱私權政策</a>
      </div>
    </div>
  </footer>`;
}

// 入學管道分頁：hrefFor 回傳該管道的連結，回傳 null 表示這個學校在該管道沒有校系。
function channelTabs(currentSlug, hrefFor) {
  return `<nav class="dept-tabs" aria-label="入學管道">${CHANNELS.map((channel) => {
    const href = hrefFor(channel);
    if (channel.slug === currentSlug) return `<a href="${escapeHtml(href)}" aria-current="page">${channel.name}</a>`;
    if (!href) return `<span class="is-missing" title="這個管道沒有這所學校的校系">${channel.name}</span>`;
    return `<a href="${escapeHtml(href)}">${channel.name}</a>`;
  }).join('')}</nav>`;
}

function filterBox(placeholder, label, emptyText) {
  return `<div class="dept-filter"><input type="search" data-dept-filter placeholder="${escapeHtml(placeholder)}" aria-label="${escapeHtml(label)}" autocomplete="off"></div>
    <p class="dept-empty" data-dept-empty hidden>${escapeHtml(emptyText)}</p>`;
}

// 搜尋用的字串：小寫、「台」統一成「臺」（dept-page.js 也這樣處理輸入）。
const searchKey = (...parts) => parts.filter(Boolean).join(' ').toLowerCase().replace(/台/g, '臺');
const isPublicSchool = (name) => /^(國立|國防|中央警察|.{0,3}市立)/.test(String(name));
// 和 app.js 的 deptPageKey 同一種雜湊：找學校頁的網址用它，同一個名稱每次產生的網址都一樣。
const hashText = (text) => { let hash = 0; for (const char of String(text)) hash = (hash * 31 + char.codePointAt(0)) >>> 0; return hash.toString(36); };
// 同一個學系在各管道的名稱可能只差空白或全半形括號。
const normDept = (name) => String(name || '').replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')');
// 同一個學系的不同組（經濟學系A組、醫學系(公費生)、觀光學系（桃園校區））合併成一個學系：
// 系名最後的「…組」或括號拿掉，剩下的就是學系名，拿掉的部分是組名。組名裡不能有「系」，避免把別的系合進來。
const splitDept = (name) => {
  let base = String(name || '').trim();
  const groups = [];
  for (let i = 0; i < 3; i++) {
    const m = base.match(/^(.*(?:系|學程|學士班))([^系()（）]+組|[(（]([^()（）]*)[)）])$/);
    if (!m) break;
    groups.unshift(m[3] ?? m[2]);
    base = m[1];
  }
  return { base, group: groups.join('・') };
};
const planLabel = (record) => (record.specialSelection?.plan && record.specialSelection.plan !== '特殊選才' ? `（${record.specialSelection.plan}）` : '');
const ARROW = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// 統計只記「看了哪一種頁面」，不逐校記錄。
function usagePage(canonical) {
  const parts = canonical.replace(`${SITE_URL}dept/`, '').split('/').filter(Boolean);
  if (!parts.length) return 'dept/index';
  if (parts[0] === 'school') return ['', 'dept/schools', 'dept/school', 'dept/program'][parts.length];
  if (parts.length === 1) return 'dept/channel';
  return parts[1].startsWith('school-') ? 'dept/school' : 'dept/program';
}

function pageHtml({ depth, title, description, canonical, body, jsonLd, bodyClass = '' }) {
  const up = '../'.repeat(depth);
  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="zh_TW">
  <meta property="og:site_name" content="祐馨升學網">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${SITE_URL}media/og-image.jpg">
  <meta name="theme-color" content="#102033">
  <link rel="icon" href="${up}favicon.ico" sizes="any">
  <link rel="stylesheet" href="${up}styles.css?v=${ASSET_VERSION}">
  <link rel="stylesheet" href="${up}special.css?v=${ASSET_VERSION}">
  <link rel="stylesheet" href="${up}site-header.css?v=${ASSET_VERSION}">
  <link rel="stylesheet" href="${up}student-account.css?v=${ASSET_VERSION}">
  <link rel="stylesheet" href="${up}dept-page.css?v=${ASSET_VERSION}">
  <script defer src="${up}usage-config.js?v=${ASSET_VERSION}"></script>
  <script defer src="${up}student-auth-config.js?v=${ASSET_VERSION}"></script>
  <script defer src="${up}usage.js?v=${ASSET_VERSION}"></script>
  <script defer src="${up}dept-page.js?v=${ASSET_VERSION}"></script>
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body class="dept-page${bodyClass ? ` ${bodyClass}` : ''}" data-usage-page="${usagePage(canonical)}">
  ${siteHeader(up)}
  <main class="dept-main">
${body}
  </main>
  ${siteFooter(up)}
</body>
</html>
`;
}

function breadcrumb(items) {
  return `<nav class="dept-crumb" aria-label="導覽路徑">${items.map(([label, href]) => (href ? `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>` : `<span>${escapeHtml(label)}</span>`)).join('<span aria-hidden="true">›</span>')}</nav>`;
}

function crumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, url], index) => ({ '@type': 'ListItem', position: index + 1, name, ...(url ? { item: url } : {}) })),
  };
}

// ── 主程式 ──
function build({ updateSitemap = false } = {}) {
  require('./records_store').merge();
  const base = readJson('admissions_records.json');
  // 和網站一樣：一般校系加上特殊選才（最新一年），特選報名門檻併進特選資料。
  // 往年特選也要載入：校系頁的「近三年名額」用得到。
  const specialYears = fs.readdirSync(dataDir).map((name) => Number(/^special_admissions_(\d{3})\.json$/.exec(name)?.[1] || 0)).filter(Boolean).sort((x, y) => y - x);
  const specialYear = specialYears[0];
  const specialItems = specialYears.flatMap((year) => readJson(`special_admissions_${year}.json`).records);
  const requirements = fs.existsSync(path.join(dataDir, `special_requirements_${specialYear}.json`)) ? readJson(`special_requirements_${specialYear}.json`) : null;
  if (requirements) specialItems.forEach((item) => {
    const requirement = item.year === requirements.year && requirements.records[`${item.school}|${item.department}|${item.plan}`];
    if (requirement) item.requirements = { ...requirement, verifiedAt: requirements.verifiedAt };
  });
  const { context, state, call } = loadDetailRenderer(base);
  call(() => context.applySieveCorrections(base));
  const records = [...base, ...call(() => context.AdmissionCatalog.initialize(base, specialItems))];
  state.records = records;
  state.baseRecords = base;
  state.specialItems = specialItems;
  state.specialRequirements = requirements;
  state.gsatStandards = readJson('ceec_gsat_five_standard_scores.json');
  state.results = readJson('distribution_results.json');
  call(() => context.buildRecordIndexes());
  for (const { key } of CHANNELS) {
    if (!trendFileName(key)) continue;
    const index = new Map();
    for (const program of readJson(trendFileName(key)).programs || []) {
      for (const [year, row] of Object.entries(program.years || {})) if (row?.programCode) index.set(`${year}-${row.programCode}`, program);
    }
    state.trendIndexes[key] = index;
  }

  fs.rmSync(outDir, { recursive: true, force: true });
  const urls = [];
  const today = new Date().toISOString().slice(0, 10);
  const channelSummaries = [];
  let pages = 0;
  let redirects = 0;
  const pageKey = (record) => call(() => context.deptPageKey(record));

  // 第一輪：整理每個管道的校系與學校；第二輪才寫頁面，學校頁才能連到同校其他管道。
  const prepared = [];
  for (const channel of CHANNELS) {
    const all = records.filter((record) => record.channelKey === channel.key && !record.militaryAdmission && pageKey(record));
    const year = Math.max(...all.map((record) => Number(record.year)));
    const current = all.filter((record) => Number(record.year) === year)
      .sort((a, b) => pageKey(a).localeCompare(pageKey(b)));
    const keys = new Map(current.map((record) => [record, pageKey(record)]));
    if (new Set(keys.values()).size !== current.length) throw new Error(`${channel.name}有兩個校系的網址相同`);
    const currentCodes = new Set(keys.values());
    const schools = new Map();
    const redirectTargets = new Map();
    // 學校頁網址用學校代碼；特殊選才裡沒有代碼的學校用校名雜湊。
    const schoolSlug = (record) => record.schoolCode || `x${call(() => context.deptPageKey({ schoolName: record.schoolFilterName || record.schoolName, departmentName: '', specialSelection: {} })).split('-')[1]}`;

    for (const record of current) {
      const slug = schoolSlug(record);
      const school = schools.get(slug) || { code: record.schoolCode, slug, name: record.schoolFilterName || record.schoolName, records: [] };
      school.records.push(record);
      schools.set(slug, school);
      // 往年代碼：前一年連結與趨勢檔記錄的各年代碼；今年已給別的校系用的代碼不轉址。
      if (!record.programCode || !state.trendIndexes[channel.key]) continue;
      const program = state.trendIndexes[channel.key].get(`${record.year}-${record.programCode}`)
        || (record.ruleChanges?.previousProgramCode && state.trendIndexes[channel.key].get(`${record.ruleChanges.previousYear}-${record.ruleChanges.previousProgramCode}`));
      const oldCodes = new Set([record.ruleChanges?.previousProgramCode, ...Object.values(program?.years || {}).map((row) => row?.programCode)].filter(Boolean));
      for (const code of oldCodes) {
        if (currentCodes.has(code)) continue;
        if (redirectTargets.has(code) && redirectTargets.get(code) !== record.programCode) redirectTargets.set(code, null);
        else redirectTargets.set(code, record.programCode);
      }
    }
    prepared.push({ channel, year, current, keys, schools, redirectTargets, schoolSlug });
  }

  // 校名 → 各管道學校頁的 slug（四技的學校代碼和大學不同，所以用校名對）。
  const schoolSlugByName = new Map(prepared.map(({ channel, schools }) => [channel.slug, new Map([...schools.values()].map((school) => [school.name, school.slug]))]));
  const schoolTabs = (schoolName, currentSlug, up) => channelTabs(currentSlug, (channel) => {
    const slug = schoolSlugByName.get(channel.slug)?.get(schoolName);
    return slug ? `${up}${channel.slug}/school-${slug}/` : null;
  });

  // 找學校：學校 → 校系 → 各管道。每個管道用自己最新公布的學年度（例如分發還是 115、個申已是 116）。
  // 學校用校名合併（四技的學校代碼和大學不同）；學系用名稱合併。
  const allSchools = new Map();
  const deptOfRecord = new Map();
  for (const { channel, year, current, keys } of prepared) {
    for (const record of current) {
      const name = record.schoolFilterName || record.schoolName;
      const school = allSchools.get(name) || { name, codes: {}, depts: new Map() };
      if (record.schoolCode && !school.codes[channel.slug]) school.codes[channel.slug] = record.schoolCode;
      const { base, group } = splitDept(record.departmentName);
      const deptKey = normDept(base);
      const dept = school.depts.get(deptKey) || { name: base, slug: hashText(deptKey), entries: [] };
      dept.entries.push({ channel, year, record, key: keys.get(record), group });
      school.depts.set(deptKey, dept);
      allSchools.set(name, school);
      deptOfRecord.set(record, { school, dept });
    }
  }
  const channelOrder = (slug) => CHANNELS.findIndex((channel) => channel.slug === slug);
  const usedSchoolSlugs = new Set();
  for (const school of allSchools.values()) {
    school.slug = school.codes.apply || school.codes.star || school.codes.dist || (school.codes.tech ? `t${school.codes.tech}` : `x${hashText(school.name)}`);
    if (usedSchoolSlugs.has(school.slug)) throw new Error(`找學校：${school.name} 的網址和別校相同`);
    usedSchoolSlugs.add(school.slug);
    const deptSlugs = new Set();
    for (const dept of school.depts.values()) {
      if (deptSlugs.has(dept.slug)) throw new Error(`找學校：${school.name} 有兩個學系的網址相同`);
      deptSlugs.add(dept.slug);
      dept.entries.sort((a, b) => channelOrder(a.channel.slug) - channelOrder(b.channel.slug) || (a.key || '').localeCompare(b.key || ''));
      dept.channels = [...new Set(dept.entries.map((entry) => entry.channel.slug))].map((slug) => CHANNELS[channelOrder(slug)]);
      dept.groups = new Set(dept.entries.map((entry) => normDept(entry.group)).filter(Boolean)).size;
      // 每個管道只有一筆 → 一行管道卡片；有管道分好幾組 → 依管道分段列出各組。
      dept.grouped = dept.channels.some((channel) => dept.entries.filter((entry) => entry.channel === channel).length > 1);
    }
    // 依最前面管道的校系代碼排（個申 > 繁星 > 分發 > 四技，同學院的系會排在一起）；只有特選、沒有代碼的排最後。
    const deptOrder = (dept) => {
      const entry = dept.entries.find((item) => item.record.programCode && item.channel.slug !== 'special');
      return entry ? [channelOrder(entry.channel.slug), entry.record.programCode] : [CHANNELS.length, ''];
    };
    school.deptList = [...school.depts.values()].sort((a, b) => {
      const [x, y] = [deptOrder(a), deptOrder(b)];
      return x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0) || a.name.localeCompare(b.name, 'zh-Hant');
    });
    school.channels = CHANNELS.filter((channel) => [...school.depts.values()].some((dept) => dept.channels.includes(channel)));
  }

  for (const { channel, year, current, keys, schools, redirectTargets, schoolSlug } of prepared) {
    // 校系頁
    for (const record of current) {
      const key = keys.get(record);
      const school = schools.get(schoolSlug(record));
      const url = `${SITE_URL}dept/${channel.slug}/${key}/`;
      const plan = record.specialSelection?.plan && record.specialSelection.plan !== '特殊選才' ? `（${record.specialSelection.plan}）` : '';
      const name = `${shortSchool(record.schoolName)} ${record.departmentName}${plan}`;
      const detail = call(() => context.detailHtml(record, call(() => context.distributionResult(record))));
      const pending = record.resultsPending;
      const changes = (record.ruleChanges?.changes || []).filter((item) => item.item);
      const siblings = school.records.filter((item) => item !== record);
      const description = `${record.schoolName}${record.departmentName}${plan} ${year} 學年度${channel.name}：${channel.about}。`;
      const crumbs = [['祐馨升學網', SITE_URL], ['校系一覽', `${SITE_URL}dept/`], [channel.name, `${SITE_URL}dept/${channel.slug}/`], [shortSchool(school.name), `${SITE_URL}dept/${channel.slug}/school-${school.slug}/`], [`${record.departmentName}${plan}`, '']];
      const { school: whole, dept: sameDept } = deptOfRecord.get(record);
      const otherEntries = sameDept.entries.filter((entry) => entry.record !== record);
      const sameDeptSection = otherEntries.length ? `<section class="dept-siblings"><h2>${escapeHtml(sameDept.name)}的其他${sameDept.groups ? '管道與組別' : '入學管道'}</h2><ul>${otherEntries.map((entry) => `<li><a href="../../${entry.channel.slug}/${escapeHtml(entry.key)}/">${entry.year} ${entry.channel.name}${entry.group ? ` ${escapeHtml(entry.group)}` : ''}${escapeHtml(planLabel(entry.record))}</a></li>`).join('')}<li><a href="../../school/${escapeHtml(whole.slug)}/${escapeHtml(sameDept.slug)}/">比較全部${sameDept.groups ? '管道與組別' : '管道'}</a></li></ul></section>` : '';
      const otherChannels = CHANNELS.some((item) => item.slug !== channel.slug && schoolSlugByName.get(item.slug)?.has(school.name));
      const body = `    ${breadcrumb([['祐馨升學網', '../../../'], ['校系一覽', '../../'], [channel.name, '../'], [shortSchool(school.name), `../school-${school.slug}/`], [`${record.departmentName}${plan}`, '']])}
    <header class="dept-head">
      <p class="dept-meta">${year} 學年度 ${channel.name}${record.programCode ? `｜校系代碼 ${escapeHtml(record.programCode)}` : ''}${record.starGroup ? `｜${escapeHtml(record.starGroup)}` : ''}</p>
      <h1>${escapeHtml(record.schoolName)} <span>${escapeHtml(record.departmentName)}${escapeHtml(plan)}</span></h1>
      <div class="dept-actions">
        <a class="dept-cta is-primary" href="../../../#workbench?record=${encodeURIComponent(record.id)}" title="在網站看完整詳情，並加入追蹤清單">看詳情・追蹤</a>
        ${channel.key === 'special_selection' ? '' : `<a class="dept-cta" href="../../../#placement" title="輸入${channel.key === 'tech_application' ? '統測' : channel.key === 'exam_distribution' ? '分科' : '學測'}成績算落點">算落點</a>`}
      </div>
      ${pending ? `<p class="dept-note">${year} 年的${channel.key === 'personal_application' ? '篩選' : '錄取'}結果還沒公布，下方近三年表格先列出往年結果；${year} 欄是今年簡章的${channel.pendingNote}。</p>` : ''}
    </header>
    ${changes.length ? `<section class="dept-changes"><h2>${year} 和前一年的不同</h2><ul>${changes.map((item) => `<li><b>${escapeHtml(item.item)}</b>${escapeHtml(item.from ?? '')} → ${escapeHtml(item.to ?? '')}</li>`).join('')}</ul></section>` : ''}
    <div class="detail-body dept-detail">
${detail}
    </div>
    ${siblings.length ? `<section class="dept-siblings"><h2>${escapeHtml(shortSchool(record.schoolName))}其他${channel.name}校系</h2><ul>${siblings.map((item) => `<li><a href="../${escapeHtml(keys.get(item))}/">${escapeHtml(item.departmentName)}${item.specialSelection?.plan && item.specialSelection.plan !== '特殊選才' ? `（${escapeHtml(item.specialSelection.plan)}）` : ''}</a></li>`).join('')}</ul></section>` : ''}
    ${sameDeptSection}
    ${otherChannels ? `<section class="dept-siblings"><h2>${escapeHtml(shortSchool(school.name))}的其他入學管道</h2>${schoolTabs(school.name, channel.slug, '../../')}</section>` : ''}
    <p class="dept-updated">資料更新：${today}</p>`;
      write(`${channel.slug}/${key}/index.html`, pageHtml({
        depth: 3,
        bodyClass: 'is-detail',
        title: `${name}｜${year} ${channel.short}${channel.topic}｜祐馨升學網`,
        description,
        canonical: url,
        body,
        jsonLd: crumbLd(crumbs),
      }));
      urls.push(url);
      pages += 1;
    }

    // 往年代碼轉址
    for (const [code, target] of redirectTargets) {
      if (!target) continue;
      const url = `${SITE_URL}dept/${channel.slug}/${target}/`;
      write(`${channel.slug}/${code}/index.html`, `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>校系代碼已更新</title><link rel="canonical" href="${url}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=../${target}/"></head><body><p>這個校系的代碼已更新，<a href="../${target}/">前往新的校系頁</a>。</p></body></html>\n`);
      redirects += 1;
    }

    // 學校頁
    const schoolList = [...schools.values()].sort((a, b) => (a.code || '~').localeCompare(b.code || '~') || a.name.localeCompare(b.name, 'zh-Hant'));
    for (const school of schoolList) {
      const url = `${SITE_URL}dept/${channel.slug}/school-${school.slug}/`;
      const crumbs = [['祐馨升學網', SITE_URL], ['校系一覽', `${SITE_URL}dept/`], [channel.name, `${SITE_URL}dept/${channel.slug}/`], [shortSchool(school.name), '']];
      const planOf = (record) => (record.specialSelection?.plan && record.specialSelection.plan !== '特殊選才' ? `（${record.specialSelection.plan}）` : '');
      const quotaTotal = school.records.reduce((sum, record) => sum + (Number(record.quota) || 0), 0);
      write(`${channel.slug}/school-${school.slug}/index.html`, pageHtml({
        depth: 3,
        title: `${school.name} ${year} ${channel.name}校系一覽｜祐馨升學網`,
        description: `${school.name} ${year} 學年度${channel.name}共 ${school.records.length} 個校系：${channel.about}。`,
        canonical: url,
        jsonLd: crumbLd(crumbs),
        body: `    ${breadcrumb([['祐馨升學網', '../../../'], ['校系一覽', '../../'], [channel.name, '../'], [shortSchool(school.name), '']])}
    <header class="dept-head">
      <p class="dept-meta">${year} 學年度 ${channel.name}${school.code ? `｜學校代碼 ${escapeHtml(school.code)}` : ''}</p>
      <h1>${escapeHtml(school.name)}</h1>
      <p class="dept-stats"><span><strong>${school.records.length}</strong> 個校系</span>${quotaTotal ? `<span><strong>${quotaTotal}</strong> 個名額</span>` : ''}</p>
    </header>
    ${schoolTabs(school.name, channel.slug, '../../')}
    ${school.records.length > 8 ? filterBox('搜尋科系', '搜尋這所學校的科系', '這所學校沒有符合的科系。') : ''}
    <ul class="dept-list">${school.records.map((record) => `<li data-dept-item="${escapeHtml(searchKey(record.departmentName, planOf(record), record.programCode))}"><a href="../${escapeHtml(keys.get(record))}/"><b>${escapeHtml(record.departmentName)}${escapeHtml(planOf(record))}</b><small>名額 ${escapeHtml(record.quota || '—')}${record.programCode ? `<span aria-hidden="true">・</span>代碼 ${escapeHtml(record.programCode)}` : ''}</small></a></li>`).join('')}</ul>`,
      }));
      urls.push(url);
    }

    // 管道頁：學校清單
    const channelUrl = `${SITE_URL}dept/${channel.slug}/`;
    write(`${channel.slug}/index.html`, pageHtml({
      depth: 2,
      title: `${year} ${channel.name}校系一覽（依學校）｜祐馨升學網`,
      description: `${year} 學年度${channel.name}全部 ${current.length} 個校系，依學校列出：${channel.about}。`,
      canonical: channelUrl,
      jsonLd: crumbLd([['祐馨升學網', SITE_URL], ['校系一覽', `${SITE_URL}dept/`], [channel.name, '']]),
      body: `    ${breadcrumb([['祐馨升學網', '../../'], ['校系一覽', '../'], [channel.name, '']])}
    <header class="dept-head">
      <div class="dept-bar"><h1>${channel.name}校系一覽</h1><p class="dept-stats"><span><strong>${schoolList.length}</strong> 所學校</span><span><strong>${current.length}</strong> 個校系</span></p></div>
      <p class="dept-years">${year} 學年度</p>
    </header>
    ${channelTabs(channel.slug, (item) => `../${item.slug}/`)}
    ${filterBox('搜尋學校', '搜尋學校', '找不到符合的學校。')}
    ${[['公立學校', schoolList.filter((school) => isPublicSchool(school.name))], ['私立學校', schoolList.filter((school) => !isPublicSchool(school.name))]].filter(([, list]) => list.length).map(([label, list]) => `<section class="dept-group" data-dept-group>
      <h2>${label}<small>${list.length} 所</small></h2>
      <ul class="dept-list is-schools">${list.map((school) => `<li data-dept-item="${escapeHtml(searchKey(school.name, shortSchool(school.name), school.code))}"><a href="school-${escapeHtml(school.slug)}/"><b>${escapeHtml(shortSchool(school.name))}</b><small>${school.records.length} 個校系</small></a></li>`).join('')}</ul>
    </section>`).join('\n    ')}`,
    }));
    urls.push(channelUrl);
    channelSummaries.push({ channel, year, schools: schoolList.length, count: current.length });
  }

  // ── 找學校 ──
  let schoolPages = 0;
  // 大學依學校代碼排在前，科大（只有四技代碼）在後，最後是只有特選的學校。
  const schoolOrder = (school) => (school.codes.apply || school.codes.star || school.codes.dist ? [0, school.codes.apply || school.codes.star || school.codes.dist] : school.codes.tech ? [1, school.codes.tech] : [2, '']);
  const schoolIndex = [...allSchools.values()].sort((a, b) => {
    const [x, y] = [schoolOrder(a), schoolOrder(b)];
    return x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0) || a.name.localeCompare(b.name, 'zh-Hant');
  });
  const deptTotal = schoolIndex.reduce((sum, school) => sum + school.depts.size, 0);
  write('school/index.html', pageHtml({
    depth: 2,
    title: '找學校：大學、科大全部校系與入學管道｜祐馨升學網',
    description: `依學校查詢 ${schoolIndex.length} 所大學、科大的 ${deptTotal} 個校系，每個校系整理個人申請、繁星推薦、分發入學、四技申請與特殊選才的名額與標準。`,
    canonical: `${SITE_URL}dept/school/`,
    jsonLd: crumbLd([['祐馨升學網', SITE_URL], ['校系一覽', `${SITE_URL}dept/`], ['找學校', '']]),
    body: `    ${breadcrumb([['祐馨升學網', '../../'], ['校系一覽', '../'], ['找學校', '']])}
    <header class="dept-head has-search">
      <div class="dept-bar"><h1>找學校</h1><p class="dept-stats"><span><strong>${schoolIndex.length}</strong> 所學校</span><span><strong>${deptTotal}</strong> 個校系</span></p></div>
      ${filterBox('搜尋學校', '搜尋學校', '找不到符合的學校。')}
    </header>
    ${[['公立學校', schoolIndex.filter((school) => isPublicSchool(school.name))], ['私立學校', schoolIndex.filter((school) => !isPublicSchool(school.name))]].filter(([, list]) => list.length).map(([label, list]) => `<section class="dept-group" data-dept-group>
      <h2>${label}<small>${list.length} 所</small></h2>
      <ul class="dept-list is-schools">${list.map((school) => `<li data-dept-item="${escapeHtml(searchKey(school.name, shortSchool(school.name), ...Object.values(school.codes)))}"><a href="${escapeHtml(school.slug)}/"><b>${escapeHtml(shortSchool(school.name))}</b><small>${school.depts.size} 個校系</small></a></li>`).join('')}</ul>
    </section>`).join('\n    ')}`,
  }));
  urls.push(`${SITE_URL}dept/school/`);

  for (const school of schoolIndex) {
    const schoolUrl = `${SITE_URL}dept/school/${school.slug}/`;
    const short = shortSchool(school.name);
    write(`school/${school.slug}/index.html`, pageHtml({
      depth: 3,
      title: `${school.name}全部校系與入學管道｜祐馨升學網`,
      description: `${school.name}共 ${school.depts.size} 個校系，可看${school.channels.map((channel) => channel.name).join('、')}的名額、檢定與近年結果。`,
      canonical: schoolUrl,
      jsonLd: crumbLd([['祐馨升學網', SITE_URL], ['校系一覽', `${SITE_URL}dept/`], ['找學校', `${SITE_URL}dept/school/`], [short, '']]),
      body: `    ${breadcrumb([['祐馨升學網', '../../../'], ['校系一覽', '../../'], ['找學校', '../'], [short, '']])}
    <header class="dept-head${school.depts.size > 8 ? ' has-search' : ''}">
      <div><div class="dept-bar"><h1>${escapeHtml(school.name)}</h1><p class="dept-stats"><span><strong>${school.depts.size}</strong> 個校系</span></p></div>
      <p class="dept-years">${school.channels.map((channel) => channel.name).join('・')}</p></div>
      ${school.depts.size > 8 ? filterBox('搜尋科系', '搜尋這所學校的科系', '這所學校沒有符合的科系。') : ''}
    </header>
    <ul class="dept-list">${school.deptList.map((dept) => `<li data-dept-item="${escapeHtml(searchKey(dept.name, ...dept.entries.map((entry) => entry.record.departmentName), ...dept.entries.map((entry) => entry.record.programCode)))}"><a href="${escapeHtml(dept.slug)}/"><b>${escapeHtml(dept.name)}</b><small>${dept.channels.map((channel) => channel.short).join('・')}${dept.groups > 1 ? `｜${dept.groups} 組` : ''}</small></a></li>`).join('')}</ul>`,
    }));
    urls.push(schoolUrl);
    schoolPages += 1;

    for (const dept of school.deptList) {
      const deptUrl = `${schoolUrl}${dept.slug}/`;
      const stats = (record) => `<span class="dept-channel-stats"><span><strong>${Number(record.quota) || '—'}</strong> 個名額</span>${record.programCode ? `<span>代碼 ${escapeHtml(record.programCode)}</span>` : ''}</span>`;
      const card = ({ channel, year, record, key, group }) => `<li><a class="dept-channel" href="../../../${channel.slug}/${escapeHtml(key)}/"><span class="dept-channel-year">${year} 學年度</span><b>${channel.name}${group ? ` <small>${escapeHtml(group)}</small>` : ''}${escapeHtml(planLabel(record))}</b><span class="dept-channel-about">${escapeHtml(channel.blurb)}</span>${stats(record)}<span class="dept-channel-go">看${channel.short}詳細資料${ARROW}</span></a></li>`;
      // 有分組：每個管道一段，段內列出各組。
      const groupedBody = () => dept.channels.map((channel) => {
        const list = dept.entries.filter((entry) => entry.channel === channel);
        return `<section class="dept-route">
      <div class="dept-route-head"><h2>${channel.name}</h2><span>${list[0].year} 學年度・${escapeHtml(channel.blurb)}</span></div>
      <ul class="dept-groups">${list.map(({ record, key, group }) => `<li><a class="dept-channel is-group" href="../../../${channel.slug}/${escapeHtml(key)}/"><b>${escapeHtml(group || '不分組')}${escapeHtml(planLabel(record))}</b>${stats(record)}<span class="dept-channel-go">看詳細資料${ARROW}</span></a></li>`).join('')}</ul>
    </section>`;
      }).join('\n    ');
      write(`school/${school.slug}/${dept.slug}/index.html`, pageHtml({
        depth: 4,
        title: `${short} ${dept.name}｜各入學管道名額與標準｜祐馨升學網`,
        description: `${school.name}${dept.name}：${dept.entries.map(({ channel, year }) => `${year} ${channel.name}`).join('、')}的名額、檢定與近年結果。`,
        canonical: deptUrl,
        jsonLd: crumbLd([['祐馨升學網', SITE_URL], ['校系一覽', `${SITE_URL}dept/`], ['找學校', `${SITE_URL}dept/school/`], [short, schoolUrl], [dept.name, '']]),
        body: `    ${breadcrumb([['祐馨升學網', '../../../../'], ['校系一覽', '../../../'], ['找學校', '../../'], [short, '../'], [dept.name, '']])}
    <header class="dept-head">
      <p class="dept-meta">${dept.channels.length} 個入學管道${dept.groups > 1 ? `・${dept.groups} 組` : ''}</p>
      <h1>${escapeHtml(school.name)} <span>${escapeHtml(dept.name)}</span></h1>
    </header>
    ${dept.grouped ? groupedBody() : `<h2 class="dept-section-title">選一個入學管道</h2>
    <ul class="dept-channels is-row" style="--cols:${dept.entries.length}">${dept.entries.map(card).join('')}</ul>`}
    <p class="dept-updated">各管道都用最新公布的學年度。資料更新：${today}</p>`,
      }));
      urls.push(deptUrl);
      schoolPages += 1;
    }
  }

  // 入口頁
  write('index.html', pageHtml({
    depth: 1,
    title: '大學校系一覽：個人申請、繁星推薦、分發入學、四技申請、特殊選才｜祐馨升學網',
    description: '依學校查詢個人申請、繁星推薦、分發入學、四技申請與特殊選才的每個校系：名額、檢定、篩選倍率、比序項目、最低錄取分數與近三年結果。',
    canonical: `${SITE_URL}dept/`,
    jsonLd: crumbLd([['祐馨升學網', SITE_URL], ['校系一覽', '']]),
    body: `    ${breadcrumb([['祐馨升學網', '../'], ['校系一覽', '']])}
    <section class="dept-hero">
      <p class="dept-eyebrow">校系一覽</p>
      <h1>依入學管道、學校<br>瀏覽每一個校系</h1>
      <p class="dept-lead">每個校系都有自己的網頁，整理名額、檢定、篩選倍率、比序項目與近三年結果，也可以直接分享給同學。</p>
      <div class="dept-hero-actions">
        <a class="dept-cta is-primary" href="school/">找學校</a>
        <a class="dept-cta" href="../#placement">算落點</a>
      </div>
    </section>
    <h2 class="dept-section-title" id="channels">選一個入學管道</h2>
    <ul class="dept-channels">${channelSummaries.map(({ channel, year, schools, count }) => `<li><a class="dept-channel" href="${channel.slug}/"><span class="dept-channel-year">${year} 學年度</span><b>${channel.name}</b><span class="dept-channel-about">${escapeHtml(channel.blurb)}</span><span class="dept-channel-stats"><span><strong>${schools}</strong> 所學校</span><span><strong>${count}</strong> 個校系</span></span><span class="dept-channel-go">看學校清單<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></a></li>`).join('')}</ul>`,
  }));
  urls.push(`${SITE_URL}dept/`);

  if (updateSitemap) {
    const sitemapPath = path.join(siteDir, 'sitemap.xml');
    const sitemap = fs.readFileSync(sitemapPath, 'utf8');
    const entries = urls.map((url) => `  <url>\n    <loc>${url}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${/\/\d+\/$/.test(url) ? '0.6' : '0.7'}</priority>\n  </url>\n`).join('');
    fs.writeFileSync(sitemapPath, sitemap.replace('</urlset>', `${entries}</urlset>`));
  }
  return { pages, redirects, schoolPages, urls: urls.length };
}

if (require.main === module) {
  const result = build({ updateSitemap: process.argv.includes('--update-sitemap') });
  console.log(`Department pages: ${result.pages} pages, ${result.schoolPages} 找學校 pages, ${result.redirects} redirects, ${result.urls} URLs.`);
}

module.exports = { build, loadDetailRenderer, topLevelBlock };
