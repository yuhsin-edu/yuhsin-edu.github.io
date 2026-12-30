'use strict';
// 由 site/data/records/ 合併出 admissions_records.json，再拆成兩部分，讓首頁載入更快：
//   site/data/records_core.json      查詢、篩選、落點分析需要的欄位（首頁一次載入）
//   site/data/records_detail/NN.json 只在「校系詳情」才用到的長文字與來源網址（點開時才載入）
// 合併後的 admissions_records.json 供覆核頁與工具腳本使用。
// 用法：node tools/build_site_data.js        產生拆分檔
//       node tools/build_site_data.js --check 只檢查拆分後能否完整還原
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { dualDegreeOption } = require('../site/admission-rules.js');

const root = path.resolve(__dirname, '..');
const dataDir = path.join(root, 'site/data');
const sourcePath = path.join(dataDir, 'admissions_records.json');
const corePath = path.join(dataDir, 'records_core.json');
const recentPath = path.join(dataDir, 'records_core_recent.json');
const olderPath = path.join(dataDir, 'records_core_older.json');
const latestPath = path.join(dataDir, 'records_core_latest.json');
const restPath = path.join(dataDir, 'records_core_rest.json');
const detailDir = path.join(dataDir, 'records_detail');
const BUCKETS = 64;

// 只在詳情抽屜顯示、或網站完全沒用到的欄位。
// 調整前請確認 site/app.js 與 site/admission-rules.js 的列表、篩選、落點邏輯沒有讀取它們。
const DETAIL_FIELDS = {
  '': ['sourceUrl', 'detailUrl', 'rawFields'],
  cacDetail: [
    'notes', 'reviewItems', 'reviewDescription', 'interviewOrTestDescription', 'overEnrollmentScreening',
    'secondStageItems', 'sameScoreOrder', 'academicPercentage', 'artPercentage',
    'importantDates', 'provenance', 'parserVersion', 'detailUrl', 'academicRankPercentile',
  ],
  starAdmissionResult: ['sourceUrl'],
  starRankStandard: ['sourceUrl', 'pdfPage'],
  applySieveResult: ['verification'],
  admissionAudit: ['detailSourceUrl', 'resultScope'],
  techApplication: ['portfolio', 'interviewNotes', 'notes', 'dates', 'standardUrl', 'minuteUrl', 'secondStageItems'],
};

function bucketOf(id) {
  let hash = 0;
  for (const char of String(id)) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return hash % BUCKETS;
}

function split(record) {
  const core = { ...record };
  const detail = {};
  for (const [group, fields] of Object.entries(DETAIL_FIELDS)) {
    const source = group ? record[group] : record;
    if (!source || typeof source !== 'object') continue;
    const moved = {};
    for (const field of fields) if (field in source) moved[field] = source[field];
    if (!Object.keys(moved).length) continue;
    if (group) {
      core[group] = { ...source };
      for (const field of Object.keys(moved)) delete core[group][field];
      detail[group] = moved;
    } else {
      for (const field of Object.keys(moved)) delete core[field];
      Object.assign(detail, moved);
    }
  }
  // 驗證方式仍是落點判定條件之一，留一個精簡版本在核心資料。
  const method = record.applySieveResult?.verification?.method;
  if (method) core.applySieveResult.verification = { method };
  // 關鍵字搜尋會用到 rawFields 的內容，保留為單一字串。
  if (record.rawFields) core.rawText = Object.values(record.rawFields).join(' ');
  // 精準篩選「身分」用到的名額欄位在 rawFields／詳情裡，先算好放在核心資料（對應 site/app.js 的 identityFlagsOf）。
  const flags = identityFlagsOf(record);
  if (flags.length) core.identityFlags = flags;
  // 「可申請雙聯」要看簡章說明，說明文字在詳情檔，先算好。
  if (dualDegreeOption(record)) core.dualDegreeOption = true;
  if (Object.keys(detail).length) core.detailChunk = bucketOf(record.id);
  return { core, detail };
}

// 個申的原住民、離島、願景計畫外加名額、扶弱措施；簡章提到新住民（新移民）子女。
function identityFlagsOf(record) {
  if (record.channelKey !== 'personal_application') return [];
  const raw = record.rawFields || {};
  const has = key => !['', '無', '--', '0', '否'].includes(String(raw[key] ?? '').trim());
  const flags = [];
  if (has('原住民外加名額')) flags.push('原住民');
  if (has('離島生外加名額')) flags.push('離島');
  if (has('願景計畫外加名額')) flags.push('願景');
  if (raw['是否有扶弱措施'] === '是') flags.push('扶弱');
  if (/新住民|新移民/.test(JSON.stringify([record.selectionNotes, record.cacDetail]))) flags.push('新住民');
  return flags;
}

// 簡章剛公告、還沒有結果的年度：附上前一年同校系的結果（只留列表會顯示的欄位），
// 校系查詢第一次開啟就能顯示去年的數字，不必等舊年度載入。對應 site/app.js 的 previousResultKey。
function previousResultOf(record, byId) {
  const previous = record.resultsPending && byId.get(record.ruleChanges?.previousId);
  if (!previous) return null;
  const pick = (items, fields) => (items || []).map(item => Object.fromEntries(fields.filter(field => field in item).map(field => [field, item[field]])));
  const base = { id: previous.id, year: previous.year };
  if (record.channelKey === 'personal_application') {
    const result = previous.applySieveResult;
    if (!result) return null;
    const ranked = pick(result.rankedItems, ['rank', 'subjects', 'score']);
    return {
      ...base,
      ...(previous.admissionAudit ? { admissionAudit: { resultStatus: previous.admissionAudit.resultStatus } } : {}),
      applySieveResult: { rankedItems: ranked, ...(ranked.length ? {} : { sieveResultItems: pick(result.sieveResultItems, ['subjects', 'score']) }) },
    };
  }
  if (record.channelKey === 'star_recommendation') {
    const standards = pick((previous.starAdmissionResult?.distributionStandards || []).filter(item => item.firstRoundStandard || item.secondRoundStandard), ['item', 'firstRoundStandard', 'secondRoundStandard']);
    return standards.length ? { ...base, starAdmissionResult: { distributionStandards: standards } } : null;
  }
  if (record.channelKey === 'tech_application') {
    const { screeningStandard, screeningLevel } = previous.techApplication || {};
    return screeningStandard == null && screeningLevel == null ? null : { ...base, techApplication: { screeningStandard, screeningLevel } };
  }
  return null;
}

// 與 site/app.js 的 mergeRecordDetail 相同：把詳情欄位併回核心資料。
function merge(core, detail) {
  const merged = { ...core };
  for (const [key, value] of Object.entries(detail || {})) {
    merged[key] = value && typeof value === 'object' && !Array.isArray(value) && merged[key] && typeof merged[key] === 'object'
      ? { ...merged[key], ...value }
      : value;
  }
  delete merged.detailChunk;
  delete merged.rawText;
  delete merged.identityFlags;
  delete merged.dualDegreeOption;
  return merged;
}

function build({ check = false } = {}) {
  const records = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const cores = [];
  const chunks = Array.from({ length: BUCKETS }, () => ({}));
  for (const record of records) {
    const { core, detail } = split(record);
    cores.push(core);
    if (core.detailChunk !== undefined) chunks[core.detailChunk][record.id] = detail;
  }
  records.forEach((record, index) => {
    const restored = merge(cores[index], chunks[cores[index].detailChunk]?.[record.id]);
    if (JSON.stringify(sortKeys(restored)) !== JSON.stringify(sortKeys(record))) {
      throw new Error(`拆分後無法還原：${record.id}`);
    }
  });
  if (check) return { records: records.length };
  const byId = new Map(records.map(record => [record.id, record]));
  records.forEach((record, index) => {
    const previousResult = previousResultOf(record, byId);
    if (previousResult) cores[index].previousResult = previousResult;
  });
  fs.writeFileSync(corePath, JSON.stringify(cores));
  // 首頁只先載入「各管道最新一年」（校系查詢預設看的資料），其餘年度在背景載入（對應 site/app.js 的 fetchRecords）。
  // 和 site/app.js 的 newestYearByChannel 相同：依 channelKey 算最新年度（軍校 115 屬個申，個申最新是 116，放在背景載入）。
  const newest = new Map();
  for (const core of cores) newest.set(core.channelKey, Math.max(newest.get(core.channelKey) || 0, Number(core.year) || 0));
  const isLatest = core => Number(core.year) === newest.get(core.channelKey);
  fs.writeFileSync(latestPath, JSON.stringify(cores.filter(isLatest)));
  fs.writeFileSync(restPath, JSON.stringify(cores.filter(core => !isLatest(core))));
  // 舊版 app.js（瀏覽器快取裡可能還有）讀的是 recent／older，保留一段時間。
  const latest = Math.max(...cores.map(core => Number(core.year) || 0));
  const isRecent = core => Number(core.year) >= latest - 1;
  fs.writeFileSync(recentPath, JSON.stringify(cores.filter(isRecent)));
  fs.writeFileSync(olderPath, JSON.stringify(cores.filter(core => !isRecent(core))));
  fs.rmSync(detailDir, { recursive: true, force: true });
  fs.mkdirSync(detailDir, { recursive: true });
  chunks.forEach((chunk, index) => fs.writeFileSync(path.join(detailDir, `${index}.json`), JSON.stringify(chunk)));
  writeDataYears();
  return { records: records.length, coreBytes: fs.statSync(corePath).size, sourceBytes: fs.statSync(sourcePath).size };
}

// 網站要載入哪些年度的特殊選才檔、哪一年的特選報名門檻，由 site/data 裡實際有的檔案決定，
// 新增 special_admissions_117.json、special_requirements_117.json 後不必改 site/app.js。
const dataYearsPath = path.join(dataDir, 'data_years.json');
function yearsOfFiles(pattern) {
  return fs.readdirSync(dataDir).map(name => pattern.exec(name)?.[1]).filter(Boolean).map(Number).sort((a, b) => b - a);
}
// files：每個資料檔依內容算出的版本號。網站用它當下載網址的 ?v=，檔案內容改了瀏覽器才重新下載，
// 沒改的檔案繼續用快取；更新資料時不必再手動改 site/app.js 的 DATA_VERSION。
function fileVersions() {
  const files = {};
  const add = (name) => {
    files[name] = crypto.createHash('sha1').update(fs.readFileSync(path.join(dataDir, name))).digest('hex').slice(0, 12);
  };
  fs.readdirSync(dataDir).filter(name => name.endsWith('.json') && name !== 'data_years.json').sort().forEach(add);
  if (fs.existsSync(detailDir)) fs.readdirSync(detailDir).filter(name => name.endsWith('.json')).sort().forEach(name => add(`records_detail/${name}`));
  return files;
}

function latestTrendFile(prefix) {
  const pattern = new RegExp(`^${prefix}_trends_(\\d{3})_(\\d{3})\\.json$`);
  return fs.readdirSync(dataDir).filter(name => pattern.test(name))
    .sort((a, b) => Number(pattern.exec(b)[2]) - Number(pattern.exec(a)[2]) || Number(pattern.exec(b)[1]) - Number(pattern.exec(a)[1]))[0] || null;
}

// 頁尾「資料收錄」的總筆數：招生資料＋特殊選才＋趨勢檔裡更早年度（招生資料沒有的年度，例如 113）的歷年結果。
function countCollectedRecords(trendFiles) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));
  const records = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const years = new Set(records.map((record) => String(record.year)));
  const special = yearsOfFiles(/^special_admissions_(\d{3})\.json$/)
    .reduce((sum, year) => sum + read(`special_admissions_${year}.json`).records.length, 0);
  const earlier = Object.values(trendFiles).reduce((sum, name) => sum + read(name).programs
    .reduce((count, program) => count + Object.keys(program.years || {}).filter((year) => !years.has(year)).length, 0), 0);
  return records.length + special + earlier;
}

function writeDataYears() {
  const specialRequirementsYears = yearsOfFiles(/^special_requirements_(\d{3})\.json$/);
  const trendFiles = Object.fromEntries(Object.entries({ personal_application: 'apply', star_recommendation: 'star', exam_distribution: 'distribution' })
    .map(([channel, prefix]) => [channel, latestTrendFile(prefix)]).filter(([, name]) => name));
  const manifest = {
    totalRecords: countCollectedRecords(trendFiles),
    specialAdmissionYears: yearsOfFiles(/^special_admissions_(\d{3})\.json$/),
    specialRequirementsYear: specialRequirementsYears[0] || null,
    // 趨勢檔取每個管道年份最新的一份（例如之後新增 apply_trends_114_116.json 就自動改用它）。
    trendFiles,
    files: fileVersions(),
  };
  fs.writeFileSync(dataYearsPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, sortKeys(value[key])]));
}

if (require.main === module) {
  require('./records_store').merge();
  const check = process.argv.includes('--check');
  const result = build({ check });
  if (check) console.log(`Site data split verified: ${result.records} records.`);
  else console.log(`Site data split: ${result.records} records, core ${(result.coreBytes / 1e6).toFixed(1)} MB (原始 ${(result.sourceBytes / 1e6).toFixed(1)} MB).`);
}

module.exports = { build, previousResultOf, split, merge, bucketOf, BUCKETS, DETAIL_FIELDS };
