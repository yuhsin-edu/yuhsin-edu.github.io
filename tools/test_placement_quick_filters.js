const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const records = require('../site/data/admissions_records.json');
const groups = require('../site/data/group_departments.json');
const special = ['114', '115', '116'].flatMap(year => require(`../site/data/special_admissions_${year}.json`).records);
const source = fs.readFileSync(require.resolve('../site/app.js'), 'utf8');
const context = { AdmissionRules: require('../site/admission-rules.js'), window: {}, state: { groups, filters: { advanced: {} }, placement: { year: 'all', keyword: '' } },
  placementChannelHasRequiredScores: () => true, placementSelectedNeedles: () => new Set(), recordMatchesAdvancedFilters: () => true };
vm.createContext(context);
vm.runInContext(fs.readFileSync(require.resolve('../site/admission-catalog.js'), 'utf8'), context);
context.AdmissionCatalog = context.window.AdmissionCatalog;
context.AdmissionCatalog.initialize(records, special);
for (const name of ['normalize', 'recordSearchText', 'queryKeywordMatches', 'placementSchoolScopeAllows', 'placementMatchesFilters', 'isInternationalDualDegree', 'hasDualDegreeOption', 'matchesDualDegree', 'quickCategoryNeedles', 'categorySelectionNames', 'cachedGroupNeedles', 'shortcutList', 'schoolScopesAllow', 'regionsAllow', 'quickCategoriesMatch', 'quickButtonRule', 'isApcsProgram', 'isQuantFinanceProgram', 'undeclaredShortcutKind', 'undeclaredKind', 'groupRowsToNeedles', 'stripSchoolCampus', 'groupKey', 'withoutCampus', 'isSameDepartmentTrack', 'recordDepartmentKeys', 'matchesGroup']) {
  vm.runInContext(source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))[0], context);
}
for (const [school, region] of [['國立臺灣大學', 'area-north'], ['國立中興大學', 'area-central'], ['國立成功大學', 'area-south'], ['國立東華大學', 'area-east']]) {
  const record = records.find(r => r.schoolName === school);
  assert(context.placementSchoolScopeAllows(record, region), school);
  for (const other of ['area-north', 'area-central', 'area-south', 'area-east'].filter(r => r !== region)) assert.equal(context.placementSchoolScopeAllows(record, other), false, school + other);
}
const profile = { channels: ['personal_application'], schoolScope: 'all', schoolOwnership: 'all', topUniversityOnly: false, quickCategory: '電機工程學類' };
const electric = records.find(r => r.id === '115-personal_application-001572-115_apply');
const literature = records.find(r => r.id === '115-personal_application-001012-115_apply');
assert(context.placementMatchesFilters(electric, profile));
assert.equal(context.placementMatchesFilters(literature, profile), false);
assert.equal(context.placementMatchesFilters(electric, { ...profile, quickCategory: '不存在學類' }), false);
assert(context.placementMatchesFilters(literature, { ...profile, quickCategory: '' }));
const architecture = records.find(r => r.year === 115 && r.channelKey === 'personal_application' && r.departmentName === '建築學系');
assert(architecture);
assert(context.placementMatchesFilters(architecture, { ...profile, quickCategory: '建築學類' }));
assert.equal(context.placementMatchesFilters(literature, { ...profile, quickCategory: '建築學類' }), false);
// 簡章剛公告、尚無結果的年度（resultsPending）一律不進落點分析。
const pendingRecord = records.find(r => r.resultsPending && r.channelKey === 'personal_application');
if (pendingRecord) assert.equal(context.placementMatchesFilters(pendingRecord, { ...profile, quickCategory: '' }), false, pendingRecord.id);
const crimeRecords = records.filter(r => !r.resultsPending && r.channelKey === 'personal_application' && /犯罪防治/.test(r.departmentName));
assert(crimeRecords.length > 0);
// 犯罪防治有自己的按鈕，不再併在心理、法律底下。
for (const record of crimeRecords) {
  assert(context.placementMatchesFilters(record, { ...profile, quickCategory: '犯罪防治' }), record.id);
  assert.equal(context.placementMatchesFilters(record, { ...profile, quickCategory: '心理學類' }), false, record.id);
}
const html = fs.readFileSync(require.resolve('../site/index.html'), 'utf8');
const finance = { ...profile, quickCategory: '財務金融學類' };
const mathematics = records.filter(r => !r.resultsPending && r.channelKey === 'personal_application' && r.departmentName === '數學系');
assert(mathematics.length > 0);
for (const record of mathematics) assert.equal(context.placementMatchesFilters(record, finance), false, record.id);
for (const departmentName of ['財務金融學系', '財務工程與精算數學系']) {
  const record = records.find(r => r.channelKey === 'personal_application' && r.departmentName === departmentName);
  assert(record);
  assert(context.placementMatchesFilters(record, finance), record.id);
}
const categories = [...html.matchAll(/data-placement-popular-category="([^"]+)"/g)].map(match => match[1]);
// 學類分頁每個學類只放一處（資管在商管、醫務管理在醫技）；跨系招生組移到精準篩選「招生類型」（app.js 的 SPECIAL_PROGRAM_CATEGORIES），不在 HTML 裡。
assert.equal(new Set(categories).size, 93);
const tabsTemplate = html.slice(html.indexOf('id="categoryTabsTemplate"'), html.indexOf('</template>', html.indexOf('id="categoryTabsTemplate"')));
const tabCategories = [...tabsTemplate.matchAll(/data-placement-popular-category="([^"]+)"/g)].map(match => match[1]);
assert.equal(tabCategories.length, new Set(tabCategories).size, 'no duplicate category buttons');
assert(!tabCategories.includes('APCS') && !tabCategories.includes('跨系招生組') && !tabCategories.includes('全校不分系'), 'admission programs live in 特殊條件');
assert(!categories.includes('APCS'), 'APCS only in 特殊條件');
assert(!tabCategories.includes('財經理組') && tabCategories.includes('財經採計社會') && tabCategories.includes('財經不採社會'), 'finance split by 社會');
// 不分系依可選系範圍細分；單一系的特殊招生（晨光招生(生命科學系)）不算跨系招生組。
const undeclared = (category) => records.filter(r => context.placementMatchesFilters(r, { ...profile, quickCategory: category })).map(r => r.schoolName + r.departmentName);
assert(undeclared('全校不分系').some(n => n.includes('成功大學全校不分系')), 'school-wide undeclared');
assert(undeclared('學院不分系').some(n => n.includes('清華大學理學院學士班')) && !undeclared('學院不分系').some(n => /主修|大數據/.test(n)), 'college undeclared');
assert(undeclared('跨系招生組').some(n => n.includes('希望組')) && !undeclared('跨系招生組').some(n => /晨光招生\(生命科學系\)|醫學系（展翅A組）/.test(n)), 'cross-department recruitment');
// 中文、設計、化學、半導體直接比對系名。
function byNameUndeclaredCheck() {
  const all = byName('不分系');
  return ['全校不分系', '學院不分系', '跨系招生組'].every(key => byName(key).every(d => all.includes(d)))
    && byName('不分系,電機工程學類').length === all.length + byName('電機工程學類').filter(d => !all.includes(d)).length;
}
const byName = (category) => records.filter(r => context.placementMatchesFilters(r, { ...profile, quickCategory: category })).map(r => r.departmentName);
const chinese = byName('中文');
assert(chinese.some(d => /中國文學/.test(d)) && !chinese.some(d => /外國語文|日本語文|英/.test(d)), 'chinese');
const chemistry = byName('化學');
assert(chemistry.some(d => /^化學系/.test(d)) && !chemistry.some(d => /文化學系|化學工程/.test(d)), chemistry.filter(d => /文化學系|化學工程/.test(d)).join());
const design = byName('設計');
assert(design.some(d => /視覺傳達設計/.test(d)) && !design.some(d => /晶片設計/.test(d)), 'design');
// 法律、政治分開；財經含經濟系；企管不含資管、餐旅等其他管理。
assert(byName('法律學類').some(d => /^法律學系/.test(d)) && !byName('法律學類').some(d => /^政治學系/.test(d)), 'law');
assert(byName('政治學類').some(d => /^政治學系/.test(d)), 'politics');
// 特教、幼教、社會用系名比對，不能混入整批教育系。
assert(byName('特殊教育').every(d => /特殊教育/.test(d)) && byName('特殊教育').length > 0, 'special-education');
assert(byName('幼兒教育').some(d => /幼兒教育/.test(d)) && !byName('幼兒教育').some(d => /^特殊教育|^教育學系/.test(d)), 'early-childhood');
assert(byName('社會學').some(d => /^社會學系/.test(d)) && !byName('社會學').some(d => /^社會工作/.test(d)), 'sociology');
// 合併按鈕：地科含大氣，觀光餐旅含餐旅，農園含園藝。
assert(byName('地球科學學類').some(d => /大氣/.test(d)), 'earth-atmosphere');
assert(byName('餐旅管理學類').some(d => /^餐旅管理/.test(d)) && !byName('觀光事業學類').some(d => /^餐旅管理學系/.test(d)), 'hospitality split');
assert(byName('農藝學類').some(d => /^園藝/.test(d)), 'agronomy-horticulture');
assert(byName('經濟學類').some(d => /^經濟學系/.test(d)) && !byName('財務金融學類').some(d => /^經濟學系/.test(d)) && byName('財務金融學類').some(d => /^財務金融學系/.test(d)), 'finance-economics split');
assert(!byName('企業管理學類').some(d => /教育心理與諮商|諮商心理組/.test(d)), 'business excludes counseling');
assert(!byName('英語文學類').some(d => /全英語學士班|英語組\)/.test(d) && !/英|外國語文|外語/.test(d.replace(/全英語學士班|英語組/g, ''))), 'english excludes English-taught programs');
assert(byName('人工智慧').length > 0 && byName('資訊安全').length > 0, 'ai-security');
assert(!byName('教育學類').some(d => /^特殊教育學系|^幼兒教育學系/.test(d)), 'education excludes special/early');
for (const [merged, parts] of [['航太船舶', ['航空工程學類', '航運造船']], ['土木水利', ['土木工程學類', '水利工程學類']], ['政治外交', ['政治學類', '外交']], ['農藝植醫', ['農藝學類', '植物病理']], ['社會民族', ['社會學', '民族']], ['新聞廣告', ['新聞學類', '廣告公關學類']]]) {
  const all = new Set(byName(merged));
  for (const part of parts) assert(byName(part).every(d => all.has(d)) && byName(part).length > 0, merged + part);
}
// 獸醫寵物：寵物服務科系都在四技，不收動物科學、畜產。
{
  const tech = (category) => records.filter(r => context.placementMatchesFilters(r, { ...profile, channels: ['tech_application'], quickCategory: category })).map(r => r.departmentName);
  const pet = tech('獸醫寵物');
  assert(pet.some(d => /寵物照護/.test(d)) && pet.some(d => /獸醫/.test(d)) && !pet.some(d => /動物科學|畜產/.test(d)), 'vet-pet');
}
const business = byName('企業管理學類');
assert(business.some(d => /^企業管理學系/.test(d)) && !business.some(d => /資訊管理|餐旅|醫務管理|工業工程/.test(d)), business.filter(d => /資訊管理|餐旅|醫務管理|工業工程/.test(d)).join());
// 統計只收系名含統計／資料科學，不含一般應用數學系。
const statistics = byName('統計');
assert(statistics.some(d => /^統計學系/.test(d)) && !statistics.includes('應用數學系'), 'statistics');
// 英文只放英語相關，日文、歐語各有按鈕。
const english = byName('英語文學類');
assert(english.some(d => /英/.test(d)) && !english.some(d => /^日本語文學系|^歐洲語文學系/.test(d)), 'english');
assert(byName('歐語').some(d => /西班牙|法國語文|法文/.test(d)), 'european');
assert(byName('日語文學類').some(d => /^日本語文學系/.test(d)), 'japanese');
// 光電補上物理系、材料系的光電組；APCS 含有採計 APCS 的資安組。
assert(byName('光電工程學類').some(d => /物理學系光電/.test(d)), 'photonics-physics');
assert(byName('APCS').some(d => /資安組/.test(d)) && byName('APCS').some(d => /APCS組/.test(d)), 'apcs');
// 財經（理組）：清大計量財金在內；只採計社會的財金組別不在內。
const quant = records.filter(r => context.placementMatchesFilters(r, { ...profile, quickCategory: '財經理組' }));
assert(quant.some(r => /計量財務金融/.test(r.departmentName)), 'quant-finance');
assert(quant.every(r => !(r.cacDetail?.screeningSubjects || []).some(s => /社/.test(s.subject) && [s.standard, s.screening_multiplier, s.score_weight].some(v => v && v !== '--'))), 'quant-finance excludes 社會');
// 重疊：學科教育系同時在該學科與教育；兒童美語同時在幼教與英文；生死學在宗教。
assert(byName('數學學類').some(d => /數學教育/.test(d)) && byName('教育學類').some(d => /數學教育/.test(d)), 'math-education overlap');
assert(byName('宗教').some(d => /生死/.test(d)), 'religion-life-death');
// 中文不能因「外國語文」含「國語文」而收入外文系；文創不收「語文創作」「人文創新」。
assert(!byName('中文').some(d => /外國語文|英國語文/.test(d)), 'chinese excludes foreign languages');
assert(!byName('文創').some(d => /語文創作|人文創新|藝文創作/.test(d)), 'cultural-creative');
// 室內設計、都市計畫只看系名，不混入產品設計組與地政系。
assert(!byName('空間設計學類').some(d => /產品設計組|視覺設計組/.test(d)), 'interior');
assert(!byName('都市計畫學類').some(d => /地政/.test(d)), 'urban-planning');
// 醫學只收醫學系（西醫）；中醫、牙醫、獸醫等有自己的按鈕。多選時仍各自比對。
const medicine = { ...profile, channels: ['personal_application', 'star_recommendation', 'exam_distribution'], quickCategory: '醫學學類' };
const medicineDepts = records.filter(r => context.placementMatchesFilters(r, medicine)).map(r => r.departmentName);
assert(medicineDepts.some(d => /^醫學系/.test(d)) && !medicineDepts.some(d => /中醫學系/.test(d)));
assert(records.some(r => /中醫學系/.test(r.departmentName) && context.placementMatchesFilters(r, { ...medicine, quickCategory: '中醫' })), 'chinese-medicine');
assert(!medicineDepts.some(d => /牙醫|獸醫|生物醫學|運動醫學|植物醫學/.test(d)), medicineDepts.filter(d => /牙醫|獸醫|生物醫學|運動醫學|植物醫學/.test(d)).join());
const dentalRecord = records.find(r => r.channelKey === 'personal_application' && r.departmentName === '牙醫學系');
assert(context.placementMatchesFilters(dentalRecord, { ...profile, quickCategory: '醫學學類,牙醫學類' }));
// 醫大：六所醫學大學（含舊名馬偕醫學院）。
const medicalSchools = new Set(records.filter(r => context.placementSchoolScopeAllows(r, 'medical')).map(r => r.schoolName));
for (const school of ['臺北醫學大學', '中山醫學大學', '中國醫藥大學', '高雄醫學大學', '馬偕醫學大學', '國防醫學大學']) assert(medicalSchools.has(school), school);
assert(!medicalSchools.has('國立臺灣大學'));
// 細項學校：台科、北科、軍校。
const scopeSchools = (scope) => new Set(records.filter(r => context.placementSchoolScopeAllows(r, scope)).map(r => r.schoolName));
assert.deepEqual([...scopeSchools('ntust')], ['國立臺灣科技大學']);
assert.deepEqual([...scopeSchools('ntut')], ['國立臺北科技大學']);
assert(scopeSchools('military').has('國防大學') && !scopeSchools('military').has('國立臺灣大學'));
assert.deepEqual([...scopeSchools('fju')], ['輔仁大學']);
for (const scope of ['ntu', 'nthu', 'nycu', 'ncku', 'nccu', 'ntnu', 'central', 'ntpu', 'scu', 'fju', 'ntust', 'ntut', 'medical', 'teacher', 'military']) {
  assert(html.includes(`data-placement-school-scope="${scope}"`), scope);
  assert(scopeSchools(scope).size > 0, scope);
}
const byNameCategories = ['半導體', '中文', '設計', '化學', '企業管理學類', '統計', '公共衛生', '特殊教育', '幼兒教育', '社會學', '人工智慧', '中醫', '公共行政', '外交', '全校不分系', '學院不分系', '跨系招生組',
  'APCS', '財經理組', '財經採計社會', '財經不採社會', '中東語', '其他外語', '財經', '航運造船', '能源', '呼吸治療', '植物病理', '保險財稅', '地政', '犯罪防治', '兒家', '宗教', '民族', '社教', '華語',
  '韓文', '歐語', '東南亞', '台文', '圖資', '數位媒體', '動畫', '視光', '化妝品', '文創', '資訊安全', '經濟學類', '航太船舶', '土木水利', '政治外交', '農藝植醫', '社會民族', '新聞廣告', '獸醫寵物'];
for (const category of byNameCategories) assert(byName(category).length > 0, category);
// 不分系＝全校、學院不分系加跨系招生組，單獨篩選：和學類是「或」。
assert(byNameUndeclaredCheck(), 'undeclared stands alone');
// 其他條件要全部符合：APCS＋全英語只剩兩者皆是的校系。
assert(byName('APCS,全英語授課').every(d => byName('APCS').includes(d) && byName('全英語授課').includes(d)), 'programs AND each other');
// APCS 與跨系招生組是招生方式，和學類同時選時取交集。
assert(byName('財經採計社會').length > 0 && byName('財經不採社會').length > 0, 'finance groups');
assert(byName('資訊工程學類,APCS').length > 0 && byName('資訊工程學類,APCS').length < byName('APCS').length, 'program AND category');
for (const category of categories.filter(item => !byNameCategories.includes(item))) assert(groups.some(g => g.categoryName === category), category);
assert(!html.includes('id="changePlacementChannel"'));
console.log('Placement quick filters: four regions, real electrical category membership, clearing/unknown category and ten mapped presets passed.');

// Psychology shortcuts also include counseling departments across admission years.
for (const school of ["國立臺灣師範大學", "國立嘉義大學", "國立臺北教育大學"]) {
  const rows = records.filter(r => !r.resultsPending && r.schoolName === school && /輔導|諮商/.test(r.departmentName) && r.channelKey === "personal_application");
  assert(rows.length, school);
  for (const row of rows) assert(context.placementMatchesFilters(row, { ...profile, quickCategory: "心理學類" }), row.id);
}
