const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const records = require('../site/data/admissions_records.json');
const groups = require('../site/data/group_departments.json');
const source = fs.readFileSync(require.resolve('../site/app.js'), 'utf8');
let renderedYears;
const ctx = { AdmissionRules: require('../site/admission-rules.js'), state: { records, groups, filters: { advanced: {} }, placement: {} }, els: { yearFilter: {} },
  document: { getElementById: () => null },
  placementFilterOptions(select, years, label, selected) { renderedYears = { years, label, selected }; },
  getGroupNeedles: () => new Set(), getCategoryNeedles: () => new Set(),
  recordMatchesAdvancedFilters: () => true, placementChannelHasRequiredScores: () => true,
  placementSelectedNeedles: () => new Set(), renderAdvancedFilterSummary() {}, renderTable() {}, syncUrl() {}, promoteHotTracked() {}, countFilterChanges() {},
  renderPlacementAnalysis() {}, hydratePlacementResultFilters() {}, renderAdvancedFilterDrawer() {},
};
vm.createContext(ctx);
for (const name of ['normalize', 'recordSearchText', 'queryKeywordMatches', 'refreshQueryYears', 'newestYearByChannel', 'recordInWorkbenchYear', 'workbenchYearOptions', 'renderQueryShortcuts', 'showHotTab', 'setSchoolDetailOpen',
  'placementSchoolScopeAllows', 'isInternationalDualDegree', 'hasDualDegreeOption', 'matchesDualDegree', 'quickCategoryNeedles', 'categorySelectionNames', 'cachedGroupNeedles', 'shortcutList', 'schoolScopesAllow', 'regionsAllow', 'quickCategoriesMatch', 'quickButtonRule', 'isApcsProgram', 'isQuantFinanceProgram', 'undeclaredShortcutKind', 'undeclaredKind', 'groupRowsToNeedles', 'stripSchoolCampus', 'groupKey', 'withoutCampus', 'isSameDepartmentTrack', 'recordDepartmentKeys', 'matchesGroup', 'recordMatchesQuickFilters', 'applyFilters', 'moveSchoolIntoScope', 'toggleShortcutValue', 'quickFilterTarget',
  'placementMatchesFilters', 'defaultPlacementState', 'placementProfile', 'placementSubjects', 'resetPlacementFilters', 'defaultAdvancedFilters']) {
  vm.runInContext(source.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}'))[0], ctx);
}
vm.runInContext(source.match(/const WORKBENCH_YEAR_COUNT = [^\n]+/)[0], ctx);
const electric = records.find(r => r.id === '115-personal_application-001572-115_apply');
for (const keyword of ['台大 電機', '臺大，電機', '電機 台大', '台灣大學 電機', '001572 電機', '  台大   電機  ']) {
  assert(ctx.queryKeywordMatches(electric, keyword), keyword);
}
assert(!ctx.queryKeywordMatches(electric, '台大 法律'));
// 不加空白也找得到：拆成「學校＋科系」各自比對（中央資工、資工中央），簡稱只認指定的全名。
const ncuCsie = records.find(r => r.schoolName === '國立中央大學' && r.departmentName === '資訊工程學系');
for (const keyword of ['中央資工', '資工中央', '中央大學資工', '中大資工']) assert(ctx.queryKeywordMatches(ncuCsie, keyword), keyword);
for (const keyword of ['台大電機', '臺大電機', '電機台大']) assert(ctx.queryKeywordMatches(electric, keyword), keyword);
assert(!ctx.queryKeywordMatches(electric, '清大電機'));
assert(!ctx.queryKeywordMatches(ncuCsie, '中央資管'));
const ntnu = records.find(r => r.schoolName === '國立臺灣師範大學');
assert(!ctx.queryKeywordMatches(ntnu, '台大'), '台大不能對到台灣師範大學');
const resources = records.find(r => /資源工程/.test(r.departmentName) && !/資訊工程/.test(r.departmentName));
if (resources) assert(!ctx.queryKeywordMatches(resources, resources.schoolName.replace('國立', '').slice(0, 2) + '資工'), '資工不能對到資源工程');
assert(!ctx.queryKeywordMatches(electric, '清大 電機'));
assert(ctx.queryKeywordMatches({ schoolName: '國立清華大學', departmentName: '資訊工程學系' }, '清大 資工'));
assert(ctx.queryKeywordMatches(electric, ''));
// 校系查詢：年度選單是「最新年度」＋全站最近兩年；不在選單的年度（舊連結的 114、還沒有的 117）改回最新年度。
const allYears = [...new Set(records.map(r => Number(r.year)))].sort((a, b) => b - a).map(String);
const recentYears = allYears.slice(0, 2);
for (const year of ['117', allYears[2]]) {
  const filters = { channel: 'personal_application', year };
  ctx.refreshQueryYears({}, filters);
  assert.equal(renderedYears.selected, 'latest');
  assert.equal(filters.year, 'latest');
}
assert.equal(renderedYears.label, '最新年度');
assert.deepEqual(Array.from(renderedYears.years), recentYears);
// 「最新年度」每個管道各看自己最新一年：分發還沒有新年度時看前一年，不會整個消失。
const newestOf = (key) => Math.max(...records.filter(r => r.channelKey === key).map(r => Number(r.year)));
for (const key of ['personal_application', 'star_recommendation', 'exam_distribution', 'tech_application']) {
  const hits = records.filter(r => r.channelKey === key && ctx.recordInWorkbenchYear(r, 'latest'));
  assert(hits.length > 0 && hits.every(r => Number(r.year) === newestOf(key)), key);
}
// 分發的年度選單只列它有的年度。
ctx.refreshQueryYears({}, { channel: 'exam_distribution', year: 'latest' });
assert(Array.from(renderedYears.years).every(year => records.some(r => r.channelKey === 'exam_distribution' && String(r.year) === year)));
// 落點分析的年度選單不列簡章剛公告、尚無結果的年度。
ctx.els.placementYearFilter = {};
ctx.refreshQueryYears(ctx.els.placementYearFilter, { channel: 'personal_application', year: '116' });
assert.equal(renderedYears.selected, 'all');
assert.deepEqual(Array.from(renderedYears.years), ['115', '114']);
ctx.refreshQueryYears({}, { channel: 'exam_distribution', year: '115' });
assert.equal(renderedYears.selected, '115');
ctx.els.placementYearFilter = {};
// 相同查詢條件在兩頁得到同一批校系；落點評分只發生在篩選之後。
for (const filters of [
  { keyword: '台大 電機' }, { keyword: '清大 資工' },
  { school: '國立臺灣大學' }, { schoolScope: 'ntu', quickCategory: '電機工程學類' },
  { year: '115', keyword: '英文', schoolScope: 'nthu' },
  { dualDegreeOnly: true },
  { quickCategory: '心理學類' }, { quickCategory: '法律學類' },
]) {
  const shared = { year: '115', channel: 'personal_application', school: 'all', schoolScope: 'all', quickCategory: '', keyword: '', ...filters };
  ctx.state.filters = { ...shared, advanced: {} };
  // 落點分析的「申請」預設含四技；和工作台的「個人申請」比對時只看一般大學。
  ctx.state.placement = { ...ctx.defaultPlacementState(), ...shared, applyScope: 'university', stage: 'results' };
  ctx.applyFilters();
  // 校系查詢依最新年度優先排列（同年度維持原順序）。
  const expected = records.filter(r => ctx.placementMatchesFilters(r, ctx.placementProfile()))
    .sort((a, b) => Number(b.year) - Number(a.year)).map(r => r.id);
  assert(expected.length > 0, JSON.stringify(filters));
  // 校系查詢會多列簡章剛公告、尚無結果的年度（落點分析刻意略過），其餘必須一致。
  assert.deepEqual(Array.from(ctx.state.filtered, r => r).filter(r => !r.resultsPending).map(r => r.id), expected);
}
// 四技申請：工作台選「四技申請」與落點分析只看科大，同樣條件得到同一批校系。
for (const filters of [{ school: '國立臺灣科技大學' }, { quickCategory: '電機工程學類' }, { year: '115', keyword: '餐飲' }]) {
  ctx.state.filters = { year: '115', channel: 'tech_application', school: 'all', schoolScope: 'all', quickCategory: '', keyword: '', ...filters, advanced: {} };
  ctx.state.placement = { ...ctx.defaultPlacementState(), year: '115', school: 'all', keyword: '', ...filters, applyScope: 'tech', stage: 'results' };
  ctx.applyFilters();
  const expected = records.filter(r => ctx.placementMatchesFilters(r, ctx.placementProfile()))
    .sort((a, b) => Number(b.year) - Number(a.year)).map(r => r.id);
  assert(expected.length > 0 && expected.every(id => id.includes('tech_application')), JSON.stringify(filters));
  assert.deepEqual(Array.from(ctx.state.filtered, r => r).filter(r => !r.resultsPending).map(r => r.id), expected);
}
ctx.state.placement.scores.國文 = '13';
const scores = ctx.state.placement.scores;
const channel = ctx.state.placement.channel;
ctx.state.placement.quickCategory = '電機工程學類';
ctx.state.placement.keyword = '台大';
ctx.state.placement.dualDegreeOnly = true;
ctx.state.filters.advanced.groups = ['工程學群'];
ctx.resetPlacementFilters();
assert.strictEqual(ctx.state.placement.scores, scores);
assert.equal(ctx.state.placement.channel, channel);
assert.equal(ctx.state.placement.keyword, '');
assert.equal(ctx.state.placement.quickCategory, '');
assert.equal(ctx.state.placement.dualDegreeOnly, false);
assert.equal(ctx.state.filters.advanced.groups.length, 0);
console.log('Shared queries: multi-keyword aliases, channel years, matching result sets, school/category filters and score-preserving reset passed.');
