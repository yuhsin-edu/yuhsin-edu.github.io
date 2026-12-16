const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../site/app.js'), 'utf8');
const records = require('../site/data/admissions_records.json');
const ctx = { AdmissionRules: require('../site/admission-rules.js'), URLSearchParams, state: { view: 'workbench', filters: { channel: 'all', year: 'all', school: 'all', keyword: '', schoolScope: 'all', quickCategory: '', dualDegreeOnly: false } }, document: { getElementById: id => id.endsWith('View') ? {} : null } };
vm.createContext(ctx);
vm.runInContext(source.match(/const ROUTE_FILTER_KEYS = .*;/)[0], ctx);
for (const name of ['isInternationalDualDegree', 'hasDualDegreeOption', 'matchesDualDegree', 'dualDegreeBadgeHtml', 'specialAdmissionInfo', 'specialAdmissionModeAllows', 'routeHash', 'parseRoute', 'shortcutList', 'toggleShortcutValue', 'toggleQueryShortcut']) {
  vm.runInContext(source.match(new RegExp('function ' + name + '\\([\\s\\S]*?\\n\\}'))[0], ctx);
}
// 筆數以 114–115 為準（新年度簡章匯入後會變多）；標籤判斷則每個年度都要對。
const upTo115 = (list) => list.filter(r => r.year <= 115);
const flying = records.filter(r => /翔飛/.test(r.departmentName));
assert.equal(upTo115(flying).length, 4);
for (const record of flying) {
  assert(ctx.specialAdmissionInfo(record).special, record.id);
  assert.equal(ctx.specialAdmissionModeAllows(record, 'exclude'), false);
  assert(ctx.specialAdmissionModeAllows(record, 'include'));
  assert(ctx.specialAdmissionModeAllows(record, 'only'));
}
assert(!ctx.specialAdmissionInfo({ departmentName: '藥學系' }).special);
for (const [pattern, label] of [[/展翅/, '展翅'], [/揚鷹/, '揚鷹'], [/薪傳組/, '薪傳']]) {
  const group = records.filter(r => pattern.test(r.departmentName));
  assert.equal(upTo115(group).length, 10, label);
  for (const record of group) {
    assert.equal(ctx.specialAdmissionInfo(record).label, label, record.id);
    assert.equal(ctx.specialAdmissionModeAllows(record, 'exclude'), false);
    assert(ctx.specialAdmissionModeAllows(record, 'only'));
  }
}
const fixtures = [
  ['國立成功大學', '機械工程學系(普渡雙聯組)'],
  ['國立陽明交通大學', '材料科學與工程學系-伊利諾雙聯組'],
  ['長庚大學', '工商管理學系(雙聯學位組）'],
  ['長榮大學', '觀光與餐飲管理學系國際雙聯組'],
  ['中華大學', '國際觀光與酒店管理雙學士學位學程'],
  ['中原大學', '中原大學與美國天普大學商學管理雙學士學位學程'],
];
for (const [schoolName, departmentName] of fixtures) {
  const found = records.filter(r => r.schoolName === schoolName && r.departmentName === departmentName);
  assert(found.length, departmentName);
  assert(found.every(ctx.isInternationalDualDegree), departmentName);
}
for (const record of [
  { schoolName: '長庚大學', departmentName: '工商管理學系', cacDetail: { notes: '可申請美國國際雙聯學位' } },
  { departmentName: '國際企業學系' }, { departmentName: '企業管理學系(雙主修組)' },
  { departmentName: '企業管理學系(國內雙聯學位組)' },
  { departmentName: '本校提供國際雙聯學位、雙主修與交換機會。' },
  ...records.filter(r => r.departmentName.length > 80 && /雙聯/.test(r.departmentName)),
]) assert.equal(ctx.isInternationalDualDegree(record), false, record.departmentName);
// 一般科系：簡章說明寫明可申請海外雙聯才算，並加上標籤；雙聯組本身不加。
for (const [notes, expected] of [
  ['本系與美國肯尼索州立大學簽有雙聯學制。', true],
  ['1.提供國際雙\n聯學位', true],
  ['可申請海外修習「2+2」台、美雙學位或報考本系碩士班', true],
  ['最快4年可取得國際雙學位(學士+碩士)', true],
  ['本系甲組、乙組及普渡雙聯組，限擇一組報名。', false],
  ['1.本系一般生組(030222)及雙聯學位組(030232)限擇一組報名。', false],
  ['本學程亦與澳洲UTS等校積極洽談雙聯合作。', false],
  ['可依本校規定修讀輔系、雙學位，或至姊妹校交換。', false],
  ['提供五年一貫學碩士雙學位通道，並串聯海外姊妹校交流計畫', false],
  ['鼓勵赴歐美、日本交換或留學，並有五年雙學位', false],
  ['鼓勵赴歐美交換，並有五\uF98E雙學位', false],
  ['提供雙\uF997學位機會', true],
]) {
  const record = { schoolName: '測試大學', departmentName: '測試學系', cacDetail: { notes } };
  assert.equal(ctx.hasDualDegreeOption(record), expected, notes);
  assert.equal(ctx.matchesDualDegree(record), expected, notes);
  assert.equal(ctx.dualDegreeBadgeHtml(record).includes('可申請雙聯'), expected, notes);
}
for (const [schoolName, departmentName] of fixtures) {
  for (const record of records.filter(r => r.schoolName === schoolName && r.departmentName === departmentName)) {
    assert(ctx.matchesDualDegree(record));
    assert.equal(ctx.dualDegreeBadgeHtml(record), '', departmentName);
  }
}
const optional = records.filter(ctx.hasDualDegreeOption);
assert(new Set(optional.filter(r => r.year === 116).map(r => r.schoolName)).size >= 30);
const matches = records.filter(ctx.isInternationalDualDegree);
assert(matches.length > 50);
ctx.state.filters.dualDegreeOnly = true;
ctx.state.filters.quickCategory = '電機工程學類';
const hash = ctx.routeHash();
assert(hash.includes('dual=1'));
const route = ctx.parseRoute(hash);
assert.equal(route.filters.dualDegreeOnly, '1');
assert.equal(route.filters.quickCategory, '電機工程學類');
ctx.state.filters.dualDegreeOnly = false;
assert(!ctx.routeHash().includes('dual='));
for (const filters of [{ quickCategory: '', dualDegreeOnly: false }, { quickCategory: '法律學類', dualDegreeOnly: false }]) {
  const initial = filters.quickCategory;
  ctx.toggleQueryShortcut(filters);
  assert.equal(filters.quickCategory, initial);
  assert.equal(filters.dualDegreeOnly, true);
  ctx.toggleQueryShortcut(filters, '心理學類');
  assert(filters.quickCategory.split(',').includes('心理學類'));
  assert.equal(filters.dualDegreeOnly, true);
  ctx.toggleQueryShortcut(filters, '心理學類');
  assert.equal(filters.quickCategory, initial);
  ctx.toggleQueryShortcut(filters);
  assert.equal(filters.dualDegreeOnly, false);
}
console.log('Dual-degree/special groups: ' + matches.length + ' explicit overseas program records, ordinary/prose/domestic exclusions, 4 翔飛 groups and share-link state passed.');
