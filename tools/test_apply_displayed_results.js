'use strict';
// 逐筆檢查「學生實際看到的」一階篩選結果：科目組合必須出現在當年度簡章的倍率設定裡。
// 2026-12-28 資料校正時加入：曾有修正表把正確分數改成錯的科目、以及把鄰列分數帶進官方未公布（--）的校系。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (name) => JSON.parse(fs.readFileSync(path.join(root, 'site/data', name), 'utf8'));
const records = read('admissions_records.json');
const element = () => ({ dataset: {}, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, getAttribute: () => null, appendChild() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} });
const sandbox = {
  AdmissionRules: require('../site/admission-rules.js'), console, URLSearchParams, setTimeout() {}, clearTimeout() {},
  window: { location: { search: '' }, GroupIntroductions: require('../site/group-introductions.js') }, location: { search: '' }, history: { replaceState() {} },
  fetch: async () => ({ json: async () => ({}) }),
  document: { body: element(), getElementById: element, querySelector: element, querySelectorAll: () => [], addEventListener() {} },
  __records: records, __gsat: read('ceec_gsat_five_standard_scores.json'),
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'site/app.js'), 'utf8'), sandbox);
vm.runInContext('state.records = __records; state.gsatStandards = __gsat; applySieveCorrections(__records);', sandbox);

const FULL = { 國: '國文', 英: '英文', 社: '社會', 自: '自然' };
const ACADEMIC = new Set(['國文', '英文', '數A', '數B', '社會', '自然']);
const expand = (name) => {
  const text = name.replace(/數學/g, '數');
  if (ACADEMIC.has(text)) return [text];
  const parts = text.match(/數[AB]|國|英|社|自/g) || [];
  return parts.join('') === text ? parts.map((part) => FULL[part] || part) : [text];
};
const key = (subjects) => [...new Set(subjects)].sort().join('+');

let checked = 0;
const wrong = [];
for (const record of records) {
  if (record.channelKey !== 'personal_application' || record.militaryAdmission || record.resultsPending) continue;
  const groups = new Map();
  for (const item of record.cacDetail?.screeningSubjects || []) {
    if (!(Number(item.screening_multiplier) > 0)) continue;
    groups.set(item.screening_multiplier, [...(groups.get(item.screening_multiplier) || []), ...expand(item.subject)]);
  }
  const allowed = new Set([...groups.values()].map(key));
  for (const row of sandbox.personalApplicationDisplayResults(record)) {
    const subjects = row.subjects.map((name) => name.replace(/數學/g, '數'));
    if (!subjects.every((name) => ACADEMIC.has(name))) continue;
    checked += 1;
    if (!allowed.has(key(subjects))) wrong.push(`${record.id} ${record.schoolName}${record.departmentName}：${row.label}`);
  }
}
assert.deepEqual(wrong, [], '一階篩選結果的科目與簡章倍率不一致');
assert.ok(checked > 6000);

// 依官方原圖逐列核對的結果，網站要照樣顯示；官方未公布的不得顯示分數。
const reviews = JSON.parse(fs.readFileSync(path.join(__dirname, 'official_sieve_reviews_20261228.json'), 'utf8'));
for (const [id, review] of Object.entries(reviews)) {
  const record = records.find((item) => item.id === id);
  const shown = sandbox.personalApplicationDisplayResults(record).map((row) => `${row.subjects.join('+')}${row.score}`);
  assert.deepEqual(JSON.parse(JSON.stringify(shown)), review.rankedItems.map((row) => row.label), id);
}
console.log(`Displayed application results: ${checked} rows match brochure subjects; ${Object.keys(reviews).length} reviewed records shown as published.`);
