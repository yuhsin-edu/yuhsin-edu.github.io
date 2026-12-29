'use strict';
// 註冊用學校名單：schools.json 與資料庫 SQL 要由同一份資料產生，每個縣市都有三種實驗教育選項。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { build, toSql, toExperimentalSql, EXPERIMENTAL } = require('./build_school_list.js');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');

const data = build(read('site/data/sources/moe_high_schools_115.csv'));
const json = JSON.parse(read('site/data/schools.json'));
assert.deepEqual(json.counties, data.counties, 'schools.json 和名錄不一致，請重跑 tools/build_school_list.js');
assert.equal(json.total, 506, '實驗教育選項不算進學校數');
assert.equal(read('supabase/migrations/20261123100000_school_directory.sql'), toSql(data));
assert.equal(read('supabase/migrations/20261229100000_experimental_education.sql'), toExperimentalSql(data));

const codes = json.counties.flatMap((c) => [...c.experimental, ...c.schools].map(([code]) => code));
assert.equal(new Set(codes).size, codes.length, '代碼不可重複');
assert(codes.every((code) => /^[0-9A-Z]{6}$/.test(code)), '代碼要符合註冊與資料庫的格式');
assert.equal(json.counties.length, 22);
for (const county of json.counties) assert.deepEqual(county.experimental.map(([, name]) => name), EXPERIMENTAL, county.name);
// 代碼會存在會員資料裡，不能因為調整名單而改變。
assert.deepEqual(json.counties[0].experimental[0], ['EX0101', '機構實驗教育']);
assert.deepEqual(json.counties[21].experimental[2], ['EX2203', '自學（個人實驗教育）']);
console.log('school list test passed');
