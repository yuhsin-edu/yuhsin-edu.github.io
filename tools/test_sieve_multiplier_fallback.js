'use strict';
// 篩選結果沒有存倍率時，用同一筆校系分則補上；已有的倍率不改，合計科目各科倍率不同時留空。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../site/app.js'), 'utf8');
const records = require('../site/data/admissions_records.json');
const stub = () => new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => '' : stub()), apply: () => stub(), set: () => true });
const context = vm.createContext({ AdmissionRules: require('../site/admission-rules.js'), console, Intl, URLSearchParams,
  window: { location: { search: '', hash: '' }, GroupIntroductions: require('../site/group-introductions.js') },
  location: { search: '', hash: '' }, history: { replaceState() {}, pushState() {} }, setTimeout() {}, clearTimeout() {},
  document: { body: stub(), getElementById: stub, querySelector: stub, querySelectorAll: () => [], addEventListener() {} } });
vm.runInContext(source, context);
const multiplier = (subjects, rows, own = '') => context.sieveItemMultiplier(
  { cacDetail: { screeningSubjects: rows.map(([subject, value]) => ({ subject, screening_multiplier: value })) } }, { subjects, multiplier: own });
assert.equal(multiplier(['英文'], [['英文', '8'], ['自然', '3']]), '8');
assert.equal(multiplier(['數A'], [['數學A', '5']]), '5');
assert.equal(multiplier(['英文'], [['英文', '8']], '7'), '7', '已有的倍率不改');
assert.equal(multiplier(['英文', '數A'], [['英文', '3'], ['數A', '3']]), '3');
assert.equal(multiplier(['英文', '數A'], [['英文', '3'], ['數A', '5']]), '');
assert.equal(multiplier(['英文', '數A'], [['英文', '3']]), '');
assert.equal(multiplier(['英文'], [['英文', '--']]), '');
assert.equal(multiplier(['英文'], [['英文', '◎']]), '');
const therapy = records.find(r => r.id === '114-personal_application-012092-114_apply');
assert.deepEqual(Array.from(context.trendSieveItems(therapy), item => [item.label, item.multiplier, item.score]), [['英文', '8', 12], ['自然', '3', 13]]);
const scored = records.filter(r => r.year === 114 && r.channelKey === 'personal_application')
  .flatMap(r => Array.from(context.trendSieveItems(r))).filter(item => item.score != null);
const blank = scored.filter(item => !item.multiplier).length;
assert(blank < 30, `114 仍缺倍率 ${blank} 格`);
console.log(`Sieve multipliers: 114 has ${scored.length - blank}/${scored.length} multipliers after brochure fallback.`);
