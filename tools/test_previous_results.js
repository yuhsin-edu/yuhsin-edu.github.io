'use strict';
// 今年還沒有結果的校系，列表顯示去年同校系的結果：
// 逐校系確認數字和去年那一筆資料相同、有標年份，特殊選才不顯示名額。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { previousResultOf } = require('./build_site_data.js');

const root = path.resolve(__dirname, '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'site/data', name), 'utf8'));
const stub = () => new Proxy(function () {}, { get: (target, key) => (key === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub(), set: () => true });
const context = vm.createContext({
  AdmissionRules: require('../site/admission-rules.js'), console, Intl, URLSearchParams,
  window: { location: { search: '', hash: '' }, GroupIntroductions: require('../site/group-introductions.js') },
  location: { search: '', hash: '' }, history: { replaceState() {}, pushState() {} }, setTimeout() {}, clearTimeout() {},
  document: { body: stub(), getElementById: stub, querySelector: stub, querySelectorAll: () => [], addEventListener() {} },
  __gsat: read('ceec_gsat_five_standard_scores.json'),
});
vm.runInContext(fs.readFileSync(path.join(root, 'site/app.js'), 'utf8'), context);
vm.runInContext('state.gsatStandards = __gsat;', context);

const records = read('admissions_records.json');
const byId = new Map(records.map((record) => [record.id, record]));
const pending = records.filter((record) => record.resultsPending);
pending.forEach((record) => {
  const previous = previousResultOf(record, byId);
  if (previous) record.previousResult = previous;
});
context.applySieveCorrections(records);

const numbers = (html) => [...html.matchAll(/<b>([^<]*)<\/b>/g)].map((match) => match[1].split(' ').pop());
const shown = {};
for (const record of pending) {
  const key = context.recordSummary(record).key;
  if (!key?.html.includes('rec-year')) continue;
  const previous = byId.get(record.ruleChanges.previousId);
  assert.equal(previous.schoolName, record.schoolName, record.id);
  assert.ok(key.html.includes(`<span class="rec-year">${previous.year} 年</span>`), record.id);
  if (record.channelKey === 'tech_application') {
    const tech = previous.techApplication;
    assert.deepEqual(numbers(key.html), [tech.screeningStandard === 0 ? '未篩除申請者' : String(tech.screeningLevel)], record.id);
  } else {
    const summary = context.recordSummary(previous);
    const same = [summary.key, summary.secondKey].filter(Boolean).map((item) => numbers(item.html)).find((list) => list.length);
    assert.deepEqual(numbers(key.html), same, record.id);
  }
  shown[record.channelKey] = (shown[record.channelKey] || 0) + 1;
}
for (const channel of ['personal_application', 'star_recommendation', 'tech_application']) {
  if (pending.some((record) => record.channelKey === channel)) assert.ok(shown[channel] > 100, `${channel} 應顯示去年結果`);
}

// 結果公布後（沒有 resultsPending）不再顯示去年的數字。
const sample = pending.find((record) => record.previousResult);
if (sample) assert.equal(context.previousResultKey({ ...sample, resultsPending: false }), null);

const year = read('data_years.json').specialAdmissionYears[0];
const special = read(`special_admissions_${year}.json`).records[0];
assert.ok(!JSON.stringify(context.recordSummary({ specialSelection: special, quota: '3' })).includes('名額'), '特殊選才列表不顯示名額');
console.log(`Previous results: ${JSON.stringify(shown)} rows match last year's records.`);
