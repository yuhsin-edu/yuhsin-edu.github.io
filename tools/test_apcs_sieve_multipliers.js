'use strict';
// 官方篩選原表把 APCS 倍率放在學測倍率的下一列，圖檔辨識漏掉時，後面科目的倍率會整排往前錯一位。
// 這裡逐筆核對：學測科目＝同年簡章倍率；APCS＝簡章（115 起）或官方原表（114，簡章已下架）。
const assert = require('node:assert/strict');
const records = require('../site/data/admissions_records.json');

// 114 官方篩選原表的 APCS 倍率 [識讀（觀念題）, 實作]，2026-12-16 逐圖核對。
const OFFICIAL_114 = {
  '001602': ['', '5'], '011382': ['', '20'], '013082': ['', '9'], '013092': ['', '9'],
  '014482': ['8', '8'], '014492': ['10', '10'], '014502': ['10', '10'], '014512': ['15', '15'],
  '016252': ['', '10'], '018232': ['20', ''], '018262': ['20', ''], '018292': ['20', ''],
  '026242': ['10', '10'], '040172': ['12', '10'], '040242': ['12', '12'], '041272': ['9', '9'],
  '042102': ['20', ''], '045052': ['10', ''], '046452': ['10', '10'], '050362': ['20', ''],
  '099372': ['6', '6'], '134232': ['20', ''], '150172': ['10', '10'], '153052': ['12', ''],
};
const SHORT = { 國: '國文', 英: '英文', 社: '社會', 自: '自然' };
const subjects = (value) => (String(value).replace(/\s/g, '').replace(/數學/g, '數').replace(/程式(識讀|實作)/g, 'APCS$1')
  .match(/APCS識讀|APCS實作|數[AB]|國文|英文|社會|自然|[國英社自]/g) || []).map((name) => SHORT[name] || name);
const keyOf = (names) => [...names].sort().join('+');

function expectedMultiplier(record, item) {
  const cac = record.cacDetail || {};
  const table = new Map([...(cac.screeningSubjects || []), ...(cac.apcsSubjects || [])]
    .map((row) => [keyOf(subjects(row.subject)), String(row.screening_multiplier)]));
  const official = record.year === 114 && OFFICIAL_114[record.programCode];
  if (official) ['APCS識讀', 'APCS實作'].forEach((name, index) => table.set(name, official[index]));
  const names = item.subjects.flatMap(subjects);
  const values = table.has(keyOf(names)) ? [table.get(keyOf(names))] : [...new Set(names.map((name) => table.get(name)))];
  return values.length === 1 && /^\d+(\.\d+)?$/.test(values[0] || '') ? values[0] : '';
}

const isApcsSieve = (record) => record.channelKey === 'personal_application' && record.year >= 114
  && (record.applySieveResult?.rankedItems || []).some((item) => item.subjects.some((name) => name.startsWith('APCS')));

function check() {
  const list = records.filter(isApcsSieve);
  const wrong = [];
  for (const record of list) {
    const items = record.applySieveResult.rankedItems;
    items.forEach((item, index) => {
      const expected = expectedMultiplier(record, item);
      if (!expected || item.multiplier !== expected) wrong.push(`${record.id} ${item.label}：${item.multiplier || '空'}，官方 ${expected || '查無'}`);
      // 一階依倍率由大到小篩選，順位在後的倍率不會比較大。
      if (index && Number(expected) > Number(expectedMultiplier(record, items[index - 1]))) wrong.push(`${record.id} ${item.label}：倍率順序不對`);
    });
  }
  assert.deepEqual(wrong, []);
  assert.equal(list.filter((record) => record.year === 114).length, Object.keys(OFFICIAL_114).length);
  const of = (id) => records.find((record) => record.id === id).applySieveResult.rankedItems.map((item) => item.multiplier);
  assert.deepEqual(of('115-personal_application-016262-115_apply'), ['20', '10', '8', '7']);
  assert.deepEqual(of('114-personal_application-016252-114_apply'), ['10', '9', '8', '7']);
  console.log(`APCS sieve multipliers: ${list.length} programs match the official tables.`);
}

if (require.main === module) check();
module.exports = { expectedMultiplier, isApcsSieve };
