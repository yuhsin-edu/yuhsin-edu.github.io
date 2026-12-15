const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../site/app.js'), 'utf8');
const records = require('../site/data/admissions_records.json');
const groups = require('../site/data/group_departments.json');
const ctx = { state: { records, groups } };
vm.createContext(ctx);
for (const name of ['normalize', 'stripSchoolCampus', 'categorySelectionNames', 'cachedGroupNeedles', 'getGroupNeedles', 'getCategoryNeedles',
  'groupRowsToNeedles', 'groupKey', 'withoutCampus', 'isSameDepartmentTrack', 'recordDepartmentKeys', 'matchesGroup', 'explorerCategoryRecords', 'explorerChannelSummaries']) {
  vm.runInContext(source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))[0], ctx);
}
vm.runInContext(source.match(/const EXPLORER_CHANNELS = \[[\s\S]*?\n\];/)[0], ctx);

// 學類的校系清單和校系查詢用同一套比對（matchesGroup）。舊的逐列比對只認學群資料裡的完整名稱，會漏掉以下幾種：
const names = (group, category, pattern) => ctx.explorerCategoryRecords(group, category)
  .filter(r => pattern.test(r.schoolName + r.departmentName)).map(r => `${r.year} ${r.channelKey} ${r.schoolName}${r.departmentName}`);
// 招生資料的分組寫法和學群資料不同（括號有無）。
const asia = names('社會心理學群', '心理學類', /亞洲大學心理學系/);
assert.ok(asia.includes('115 personal_application 亞洲大學心理學系心理師研修組'), '個申分組（無括號）要對到學群資料的分組');
assert.ok(asia.includes('115 exam_distribution 亞洲大學心理學系(心理師研修組)'));
// 同一系的各組都要列出。
const nccu = names('資訊學群', '資訊工程學類', /政治大學資訊科學系/);
for (const track of ['資訊科學系', '資訊科學系(APCS組)', '資訊科學系(資安組)', '資訊科學系(跨領域組)']) {
  assert.ok(nccu.includes(`115 personal_application 國立政治大學${track}`), track);
}
// 同一學群／學類第二次取用直接用快取，不再重掃全部資料。
assert.strictEqual(ctx.explorerCategoryRecords('資訊學群', '資訊工程學類'), ctx.explorerCategoryRecords('資訊學群', '資訊工程學類'));
assert.deepEqual(Array.from(ctx.explorerCategoryRecords('資訊學群', '')), [], '沒有學類就沒有清單');

// 特選的寫法：校區寫在校名、學群資料分組或寫校區，仍要對得上；相近系名不能誤對。
const specialRecord = (schoolName, departmentName) => ({ schoolName, departmentName });
const needles = (...rows) => ctx.groupRowsToNeedles(rows.map(schoolDepartmentName => ({ schoolDepartmentName })));
assert.ok(ctx.matchesGroup(specialRecord('國立政治大學', '統計學系'), needles('國立政治大學統計學系(A組)')), '學群分組、特選不分組');
assert.ok(ctx.matchesGroup(specialRecord('中原大學', '商業設計學系產品設計組'), needles('中原大學商業設計學系')), '特選分組、學群不分組');
assert.ok(ctx.matchesGroup(specialRecord('銘傳大學(桃園)', '資訊工程學系'), needles('銘傳大學資訊工程學系(桃園校區)')), '校區寫在校名');
assert.ok(ctx.matchesGroup(specialRecord('銘傳大學(臺北)', '財金法律學系'), needles('銘傳大學財金法律學系（台北校區）')), '全形括號、台／臺');
assert.ok(!ctx.matchesGroup(specialRecord('國立政治大學', '應用統計學系'), needles('國立政治大學統計學系(A組)')), '應用統計不是統計');
assert.ok(!ctx.matchesGroup(specialRecord('國立臺灣師範大學', '特殊教育學系'), needles('國立臺灣師範大學教育學系')), '特殊教育不是教育');
assert.equal(ctx.stripSchoolCampus('實踐大學(高雄)'), '實踐大學');
assert.equal(ctx.stripSchoolCampus('國立臺灣大學'), '國立臺灣大學');

// 管道選項的數量看最新年度，同一筆招生資料重複出現時只算一次。
const rec = (id, year, channelKey) => ({ id, year, channelKey });
const summaries = ctx.explorerChannelSummaries([
  rec('a', 115, 'personal_application'), rec('b', 114, 'personal_application'), rec('s', 116, 'special_selection'),
  rec('a', 115, 'personal_application'), rec('t', 115, 'tech_application'),
]);
assert.deepEqual(Array.from(summaries, item => [item.key, item.count]), [['personal_application', 1], ['tech_application', 1], ['special_selection', 1]]);
assert.deepEqual(Array.from(summaries[0].years), [115, 114]);

// 清單不再於資料層截斷，科大（代碼排在最後）才看得到。
assert.doesNotMatch(source.match(/function getExplorerDepartmentRows\([\s\S]*?\n\}/)[0], /\.slice\(/);
const list = source.match(/function explorerDepartmentListHtml\([\s\S]*?\n\}/)[0];
assert.match(list, /data-explorer-load-more/);
assert.match(list, /workbenchRecordRowHtml\(record\)/, '和校系查詢共用同一種列');
// 第四層和校系查詢共用篩選規則（學校、地區、雙聯、關鍵字），筆數顯示在頁首。
const model = source.match(/function explorerListModel\([\s\S]*?\n\}/)[0];
assert.match(model, /recordMatchesQuickFilters\(record, state\.explorerFilters\)/);
// 學類的招生資料和校系查詢帶入學群／學類時用同一套比對，兩頁是同一批校系。
assert.match(model, /explorerCategoryRecords\(state\.selectedGroup, state\.selectedCategory\)/);
const categoryRecords = source.match(/function explorerCategoryRecords\([\s\S]*?\n\}/)[0];
assert.match(categoryRecords, /getGroupNeedles\(groupName\)/);
assert.match(categoryRecords, /getCategoryNeedles\(groupName, categoryName\)/);
assert.match(categoryRecords, /matchesGroup\(record, categoryNeedles\) && matchesGroup\(record, groupNeedles\)/);
const render = source.match(/function renderExplorerDepartments\([\s\S]*?\n\}/)[0];
assert.match(render, /explorerResultCount\.textContent = fmt\.format\(model\.allRows\.length\)/, '頁首顯示篩選後筆數');
assert.match(render, /renderQueryShortcuts\("explorerQuickFilters"/);
assert.match(source.match(/function applyFilters\([\s\S]*?\n\}/)[0], /recordMatchesQuickFilters\(record, state\.filters\)/, '校系查詢用同一套規則');
// 路徑導覽取代各層的「返回」；只有一個學類的學群（不分系）沒有學群頁，路徑跳過學群。
assert.doesNotMatch(source, /explorer-back-link|data-explorer-back-/, '各層不再有獨立的返回按鈕');
vm.runInContext(source.match(/function explorerBreadcrumbItems\([\s\S]*?\n\}/)[0], ctx);
Object.assign(ctx, { dataPending: () => false, displayCategoryName: name => name, explorerCategoriesForGroup: group => group === '不分系學群' ? [{}] : [{}, {}] });
const crumbs = () => Array.from(ctx.explorerBreadcrumbItems(), item => `${item.target}:${item.label}${item.current ? '*' : ''}`).join(' > ');
Object.assign(ctx.state, { selectedExplorerStage: 'overview', selectedGroup: '', selectedCategory: '' });
assert.equal(crumbs(), '', '總覽不顯示路徑');
Object.assign(ctx.state, { selectedExplorerStage: 'group', selectedGroup: '工程學群', selectedCategory: '' });
assert.equal(crumbs(), 'overview:十八學群 > group:工程學群*');
Object.assign(ctx.state, { selectedExplorerStage: 'category', selectedCategory: '電機工程學類' });
assert.equal(crumbs(), 'overview:十八學群 > group:工程學群 > category:電機工程學類*');
ctx.state.selectedExplorerStage = 'departments';
assert.equal(crumbs(), 'overview:十八學群 > group:工程學群 > category:電機工程學類 > departments:相關校系*');
Object.assign(ctx.state, { selectedExplorerStage: 'category', selectedGroup: '不分系學群', selectedCategory: '不分系學類' });
assert.equal(crumbs(), 'overview:十八學群 > category:不分系學類*');

// 「到校系查詢」帶學類與目前的管道、年度、學校、地區、關鍵字；精準篩選重設為「含特殊組」，和清單同一批校系。
const carry = source.match(/function carryExplorerListToWorkbench\([\s\S]*?\n\}/)[0];
for (const key of ['channel:', 'year:', 'school:', 'schoolScope:', 'region:', 'keyword:', 'specialAdmissionMode: "include"']) assert.ok(carry.includes(key), key);
assert.match(source.match(/function renderAdvancedFilterSummary\([\s\S]*?\n\}/)[0], /data-clear-linked-group/, '校系查詢看得到帶過來的學群條件');
// 程式整理：學類清單每個學群只算一次；十八學群的點擊在 explorerRoot 上綁一次，重畫時不重綁。
const categoriesFn = source.match(/function explorerCategoriesForGroup\([\s\S]*?\n\}/)[0];
assert.match(categoriesFn, /cache\.has\(groupName\)/);
assert.match(categoriesFn, /buildExplorerCategories\(groupName\)/);
assert.doesNotMatch(source, /function bindExplorerEvents\(/, '舊的每次重畫都重綁事件已移除');
assert.match(source.match(/function setupExplorerEvents\([\s\S]*?\n\}/)[0], /els\.explorerRoot\?\.addEventListener\("click"/);
assert.doesNotMatch(source.match(/function renderExplorer\([\s\S]*?\n\}/)[0], /addEventListener|querySelectorAll/, '重畫時不綁事件');
// 舊的逐列比對與它的索引已不再使用。
for (const name of ['findRecordsForGroupRow', 'directRecordsForGroupRow', 'specialRecordsForGroupRow', 'recordIndexByFullName', 'recordIndexBySchoolDept', 'specialRecordsBySchool', 'groupRowRecords']) {
  assert.ok(!source.includes(name), `${name} 應已移除`);
}
// 前三層小改：總覽卡片一行「N 學類・M 校系」；學類頁不重複學群小字，底部有同學群其他學類與第二個校系入口。
assert.match(source.match(/function explorerOverviewHtml\([\s\S]*?\n\}/)[0], /學類・\$\{fmt\.format\(group\.departments\.size\)\} 校系/);
const categoryIntro = source.match(/function explorerCategoryIntroHtml\([\s\S]*?\n\}/)[0];
assert.doesNotMatch(categoryIntro, /explorer-stage-meta/, '學群名稱已在路徑導覽');
assert.equal((categoryIntro.match(/explorer-category-cta/g) || []).length, 1, '只有學類名稱旁一個「看校系」，頁底不放');
assert.match(categoryIntro, /explorer-category-title-row">\s*<h3>[\s\S]*?explorer-category-cta[^>]*>看校系 →</, '「看校系」和學類名稱同一排');
assert.match(categoryIntro, /explorerSiblingCategoriesHtml\(insight\)/);
// 學類頁只留一句介紹（含課程表看不出來的重點）、差別、課程、代表校系；課程不再用文字重複一次。
assert.doesNotMatch(categoryIntro, /focusDescription/, '課程說明不和課程表重複');
assert.ok(categoryIntro.indexOf('insight.compareTitle') < categoryIntro.indexOf('renderCategoryCourseHighlights'), '「和…的差別」在課程之前');
// 總覽的學群順序來自 group-introductions.js，資料裡每個學群都要排得到。
const introOrder = Object.keys(require('../site/group-introductions').summaries);
for (const name of new Set(groups.map(row => row.groupName))) assert.ok(name === '跨領域' || introOrder.includes(name), `${name} 沒有排序`);
const siblingsFn =source.match(/function explorerSiblingCategoriesHtml\([\s\S]*?\n\}/)[0];
assert.match(siblingsFn, /data-open-category=/);
assert.doesNotMatch(siblingsFn, /explorer-category-cta/);
console.log('Explorer department rows: shared matching on real data, special/campus cases, channel summaries, list, breadcrumb, hand-off and cleanup passed.');
