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
    about: '招生名額、學測檢定、一階篩選倍率與近三年最低通過級分、第二階段指定項目與比例', pendingNote: '名額與倍率' },
  { key: 'star_recommendation', slug: 'star', name: '繁星推薦', short: '繁星', topic: '錄取標準與近三年校排',
    about: '招生名額、學測檢定、比序項目、近三年在校排名與錄取標準', pendingNote: '名額' },
  { key: 'exam_distribution', slug: 'dist', name: '分發入學', short: '分發', topic: '採計科目與最低錄取分數',
    about: '分科測驗與學測採計科目、加權、近三年最低錄取分數與錄取人數', pendingNote: '名額' },
  { key: 'tech_application', slug: 'tech', name: '四技申請', short: '四技', topic: '統測篩選與甄選比例',
    about: '招生名額、統測採計與篩選、指定項目甄試比例與近年結果', pendingNote: '名額' },
  { key: 'special_selection', slug: 'special', name: '特殊選才', short: '特選', topic: '招生對象與甄選方式',
    about: '招生名額、招生對象、甄選方式與重要日期', pendingNote: '' },
];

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
const shortSchool = (name) => String(name).replace(/^(國立|私立|市立|臺北市立)/, '');
const write = (relative, html) => {
  const file = path.join(outDir, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
};

function pageHtml({ depth, title, description, canonical, body, jsonLd }) {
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
  <meta property="og:site_name" content="YUHSIN 祐馨升學網">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${SITE_URL}media/og-image.jpg">
  <meta name="theme-color" content="#102033">
  <link rel="icon" href="${up}favicon.ico" sizes="any">
  <link rel="stylesheet" href="${up}styles.css?v=dept">
  <link rel="stylesheet" href="${up}special.css?v=dept">
  <link rel="stylesheet" href="${up}dept-page.css?v=dept">
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body class="dept-page">
  <header class="dept-top"><a class="dept-brand" href="${up}">YUHSIN 祐馨升學網</a><nav><a href="${up}#workbench">校系查詢</a><a href="${up}#placement">落點分析</a><a href="${up}dept/">校系一覽</a></nav></header>
  <main class="dept-main">
${body}
  </main>
  <footer class="dept-foot">資料整理自大學甄選入學委員會公告，實際以官方簡章為準。｜<a href="${up}">YUHSIN 祐馨升學網</a></footer>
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

  for (const channel of CHANNELS) {
    const pageKey = (record) => call(() => context.deptPageKey(record));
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
      const crumbs = [['祐馨升學網', SITE_URL], [channel.name, `${SITE_URL}dept/${channel.slug}/`], [shortSchool(school.name), `${SITE_URL}dept/${channel.slug}/school-${school.slug}/`], [`${record.departmentName}${plan}`, '']];
      const body = `    ${breadcrumb([['祐馨升學網', '../../../'], [channel.name, '../'], [shortSchool(school.name), `../school-${school.slug}/`], [`${record.departmentName}${plan}`, '']])}
    <header class="dept-head">
      <p class="dept-meta">${year} 學年度 ${channel.name}${record.programCode ? `｜校系代碼 ${escapeHtml(record.programCode)}` : ''}${record.starGroup ? `｜${escapeHtml(record.starGroup)}` : ''}</p>
      <h1>${escapeHtml(record.schoolName)} <span>${escapeHtml(record.departmentName)}${escapeHtml(plan)}</span></h1>
      <div class="dept-actions">
        <a class="dept-cta is-primary" href="../../../#workbench?record=${encodeURIComponent(record.id)}">在網站看詳情、加入追蹤</a>
        ${channel.key === 'special_selection' ? '' : `<a class="dept-cta" href="../../../#placement">輸入${channel.key === 'tech_application' ? '統測' : channel.key === 'exam_distribution' ? '分科' : '學測'}成績算落點</a>`}
      </div>
      ${pending ? `<p class="dept-note">${year} 年的${channel.key === 'personal_application' ? '篩選' : '錄取'}結果還沒公布，下方近三年表格先列出往年結果；${year} 欄是今年簡章的${channel.pendingNote}。</p>` : ''}
    </header>
    ${changes.length ? `<section class="dept-changes"><h2>${year} 和前一年的不同</h2><ul>${changes.map((item) => `<li><b>${escapeHtml(item.item)}</b>${escapeHtml(item.from ?? '')} → ${escapeHtml(item.to ?? '')}</li>`).join('')}</ul></section>` : ''}
    <div class="detail-body dept-detail">
${detail}
    </div>
    ${siblings.length ? `<section class="dept-siblings"><h2>${escapeHtml(shortSchool(record.schoolName))}其他${channel.name}校系</h2><ul>${siblings.map((item) => `<li><a href="../${escapeHtml(keys.get(item))}/">${escapeHtml(item.departmentName)}${item.specialSelection?.plan && item.specialSelection.plan !== '特殊選才' ? `（${escapeHtml(item.specialSelection.plan)}）` : ''}</a></li>`).join('')}</ul></section>` : ''}
    <p class="dept-updated">資料更新：${today}</p>`;
      write(`${channel.slug}/${key}/index.html`, pageHtml({
        depth: 3,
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
      const crumbs = [['祐馨升學網', SITE_URL], [channel.name, `${SITE_URL}dept/${channel.slug}/`], [shortSchool(school.name), '']];
      write(`${channel.slug}/school-${school.slug}/index.html`, pageHtml({
        depth: 3,
        title: `${school.name} ${year} ${channel.name}校系一覽｜祐馨升學網`,
        description: `${school.name} ${year} 學年度${channel.name}共 ${school.records.length} 個校系：${channel.about}。`,
        canonical: url,
        jsonLd: crumbLd(crumbs),
        body: `    ${breadcrumb([['祐馨升學網', '../../../'], [channel.name, '../'], [shortSchool(school.name), '']])}
    <header class="dept-head"><p class="dept-meta">${year} 學年度 ${channel.name}${school.code ? `｜學校代碼 ${escapeHtml(school.code)}` : ''}</p><h1>${escapeHtml(school.name)} <span>${channel.name}校系</span></h1></header>
    <ul class="dept-list">${school.records.map((record) => `<li><a href="../${escapeHtml(keys.get(record))}/"><b>${escapeHtml(record.departmentName)}${record.specialSelection?.plan && record.specialSelection.plan !== '特殊選才' ? `（${escapeHtml(record.specialSelection.plan)}）` : ''}</b><small>名額 ${escapeHtml(record.quota || '—')}</small></a></li>`).join('')}</ul>`,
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
      jsonLd: crumbLd([['祐馨升學網', SITE_URL], [channel.name, '']]),
      body: `    ${breadcrumb([['祐馨升學網', '../../'], [channel.name, '']])}
    <header class="dept-head"><p class="dept-meta">${year} 學年度｜${schoolList.length} 所學校、${current.length} 個校系</p><h1>${channel.name}校系一覽</h1></header>
    <ul class="dept-list is-schools">${schoolList.map((school) => `<li><a href="school-${escapeHtml(school.slug)}/"><b>${escapeHtml(shortSchool(school.name))}</b><small>${school.records.length} 個校系</small></a></li>`).join('')}</ul>`,
    }));
    urls.push(channelUrl);
    channelSummaries.push({ channel, year, schools: schoolList.length, count: current.length });
  }

  // 入口頁
  write('index.html', pageHtml({
    depth: 1,
    title: '大學校系一覽：個人申請、繁星推薦、分發入學、四技申請、特殊選才｜祐馨升學網',
    description: '依學校查詢個人申請、繁星推薦、分發入學、四技申請與特殊選才的每個校系：名額、檢定、篩選倍率、比序項目、最低錄取分數與近三年結果。',
    canonical: `${SITE_URL}dept/`,
    body: `    ${breadcrumb([['祐馨升學網', '../'], ['校系一覽', '']])}
    <header class="dept-head"><h1>校系一覽</h1></header>
    <ul class="dept-list is-channels">${channelSummaries.map(({ channel, year, schools, count }) => `<li><a href="${channel.slug}/"><b>${channel.name}</b><small>${year} 學年度｜${schools} 所學校、${count} 個校系</small></a></li>`).join('')}</ul>`,
  }));
  urls.push(`${SITE_URL}dept/`);

  if (updateSitemap) {
    const sitemapPath = path.join(siteDir, 'sitemap.xml');
    const sitemap = fs.readFileSync(sitemapPath, 'utf8');
    const entries = urls.map((url) => `  <url>\n    <loc>${url}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${/\/\d+\/$/.test(url) ? '0.6' : '0.7'}</priority>\n  </url>\n`).join('');
    fs.writeFileSync(sitemapPath, sitemap.replace('</urlset>', `${entries}</urlset>`));
  }
  return { pages, redirects, urls: urls.length };
}

if (require.main === module) {
  const result = build({ updateSitemap: process.argv.includes('--update-sitemap') });
  console.log(`Department pages: ${result.pages} pages, ${result.redirects} redirects, ${result.urls} URLs.`);
}

module.exports = { build, loadDetailRenderer, topLevelBlock };
