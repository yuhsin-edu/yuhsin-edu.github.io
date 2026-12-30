const state = {
  records: [],
  filtered: [],
  results: {},
  groups: [],
  gsatStandards: {},
  techSchoolKeys: new Set(),
  manifest: null,
  view: "overview",
  selectedExplorerStage: "overview",
  selectedGroup: "",
  selectedCategory: "",
  linkedGroup: "",
  linkedCategory: "",
  explorerChannel: "personal_application",
  explorerYear: "",
  explorerListKey: "",
  explorerVisibleCount: 0,
  explorerListFilter: "",
  // 學類校系清單的學校、地區、關鍵字篩選；換學類時保留，方便同一組條件連續比較幾個學類。
  explorerFilters: { school: "all", schoolScope: "all", region: "", quickCategory: "", dualDegreeOnly: false, keyword: "" },
  categoryInsights: {},
  categoryRepresentatives: {},
  qualityReport: null,
  compare: [],
  compareStorageStatus: "",
  compareFilters: { year: "all", channel: "all" },
  placement: null,
  filters: {
    year: "latest",
    channel: "all",
    school: "all",
    schoolScope: "all",
    region: "",
    quickCategory: "",
    dualDegreeOnly: false,
    keyword: "",
    advanced: {
      excludedSubjects: [],
      specialAdmissionMode: "exclude",
      groups: [],
      schools: [],
    },
  },
};

const els = {};
let advancedFilterDraft = null;

const fmt = new Intl.NumberFormat("zh-Hant-TW");
// 資料檔沒有在 data/data_years.json 列出版本號時才用這個（見 fetchJson）。
const DATA_VERSION = "20261228-star-rank";
let DATA_FILE_VERSIONS = {};
// 十八學群對應（group_departments.json）另有版本號：只改學群資料時更新這裡，不必讓整份校系資料重新下載。
const GROUP_VERSION = "20261203-strict-match";
const COMPARE_STORAGE_KEY = "admitpath-tw:compare:v1";
const accountRecords=window.YuhsinStudentRecords;
let compareCloudRows=[],compareCloudBusy=false,compareCloudPending=new Map(),compareCloudFlush=null,compareGeneration=0;
accountRecords?.onChange(async()=>{
  compareGeneration++;state.compare=[];compareCloudRows=[];
  if(state.dataStatus!=='ready')return;
  renderCompare();renderTable();
  await restoreCompare();renderCompare();renderTable();
});

const APPLY_SIEVE_SCORE_OVERRIDES = {
  "115-personal_application-008342-115_apply": {
    scores: {
      1: "11",
      2: "21",
    },
  },
  "114-personal_application-001062-114_apply": {
    scores: {
      1: "40",
      2: "14",
    },
  },
  "114-personal_application-001022-114_apply": {
    additions: [
      { rank: 1, multiplier: "2.5", subjects: ["英文"], score: "15", label: "英文15" },
    ],
  },
  "114-personal_application-001132-114_apply": {
    additions: [
      { rank: 1, multiplier: "2.5", subjects: ["英文", "數A", "自然"], score: "41", label: "英文+數A+自然41" },
    ],
  },
  "114-personal_application-001122-114_apply": {
    scores: {
      1: "47",
      3: "13",
    },
  },
  "114-personal_application-006032-114_apply": {
    scores: {
      1: "46",
    },
  },
  "114-personal_application-006132-114_apply": {
    scores: {
      1: "40",
    },
  },
  "114-personal_application-006152-114_apply": {
    scores: {
      1: "43",
    },
  },
  "114-personal_application-006182-114_apply": {
    scores: {
      1: "9",
    },
  },
  "114-personal_application-001142-114_apply": {
    scores: {
      1: "33",
    },
  },
  "114-personal_application-001222-114_apply": {
    additions: [
      { rank: 1, multiplier: "5", subjects: ["數B"], score: "10", label: "數B10" },
      { rank: 2, multiplier: "3", subjects: ["國文", "英文", "社會"], score: "42", label: "國文+英文+社會42" },
    ],
  },
  "114-personal_application-001242-114_apply": {
    additions: [
      { rank: 1, multiplier: "4", subjects: ["國文"], score: "14", label: "國文14" },
      { rank: 2, multiplier: "3", subjects: ["國文", "英文", "數A", "自然"], score: "58", label: "國文+英文+數A+自然58" },
      { rank: 3, multiplier: "2", subjects: ["英文", "數A", "自然"], score: "44", label: "英文+數A+自然44" },
    ],
  },
  "114-personal_application-001262-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A", "自然"], score: "59", label: "國文+英文+數A+自然59" },
      { rank: 2, multiplier: "2.5", subjects: ["英文", "數A", "自然"], score: "45", label: "英文+數A+自然45" },
    ],
  },
  "114-personal_application-001272-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["數A", "自然"], score: "28", label: "數A+自然28" },
      { rank: 2, multiplier: "2.5", subjects: ["國文", "英文"], score: "27", label: "國文+英文27" },
    ],
  },
  "114-personal_application-001282-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["自然"], score: "14", label: "自然14" },
    ],
  },
  "114-personal_application-001292-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["英文"], score: "12", label: "英文12" },
      { rank: 2, multiplier: "3", subjects: ["自然"], score: "13", label: "自然13" },
    ],
  },
  "114-personal_application-001302-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "41", label: "英文+數A+自然41" },
    ],
  },
  "114-personal_application-001322-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A", "自然"], score: "51", label: "國文+英文+數A+自然51" },
    ],
  },
  "114-personal_application-001332-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "41", label: "英文+數A+自然41" },
    ],
  },
  "114-personal_application-001372-114_apply": {
    additions: [
      { rank: 1, multiplier: "4", subjects: ["英文", "數A", "自然"], score: "41", label: "英文+數A+自然41" },
      { rank: 2, multiplier: "3", subjects: ["國文"], score: "14", label: "國文14" },
    ],
  },
  "114-personal_application-001402-114_apply": {
    scores: {
      1: "40",
      3: "14",
    },
  },
  "114-personal_application-001412-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["自然"], score: "14", label: "自然14" },
    ],
  },
  "114-personal_application-001422-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["國文", "英文", "數A"], score: "33", label: "國文+英文+數A33" },
      { rank: 2, multiplier: "3", subjects: ["自然"], score: "14", label: "自然14" },
    ],
  },
  "114-personal_application-001442-114_apply": {
    additions: [
      { rank: 1, multiplier: "5", subjects: ["英文"], score: "13", label: "英文13" },
      { rank: 2, multiplier: "2.5", subjects: ["自然"], score: "13", label: "自然13" },
    ],
  },
  "114-personal_application-001462-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A", "社會"], score: "44", label: "國文+英文+數A+社會44" },
    ],
  },
  "114-personal_application-001482-114_apply": {
    additions: [
      { rank: 1, multiplier: "4.5", subjects: ["英文", "數A", "自然"], score: "32", label: "英文+數A+自然32" },
      { rank: 2, multiplier: "3", subjects: ["自然"], score: "13", label: "自然13" },
    ],
  },
  "114-personal_application-001492-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["英文"], score: "14", label: "英文14" },
      { rank: 2, multiplier: "3", subjects: ["自然"], score: "13", label: "自然13" },
    ],
  },
  "114-personal_application-001532-114_apply": { scores: { 1: "40", 2: "13", 3: "14" } },
  "114-personal_application-001572-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "38", label: "英文+數A+自然38" },
    ],
  },
  "114-personal_application-001582-114_apply": {
    additions: [
      { rank: 1, multiplier: "2.5", subjects: ["英文", "數A", "自然"], score: "44", label: "英文+數A+自然44" },
    ],
  },
  "114-personal_application-001602-114_apply": {
    additions: [
      { rank: 1, multiplier: "10", subjects: ["數A"], score: "12", label: "數A12" },
      { rank: 2, multiplier: "5", subjects: ["APCS實作題"], score: "5", label: "APCS實作題5" },
    ],
  },
  "114-personal_application-001622-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文"], score: "30", label: "國文+英文30" },
    ],
  },
  "114-personal_application-001632-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文"], score: "30", label: "國文+英文30" },
    ],
  },
  "114-personal_application-001642-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文"], score: "30", label: "國文+英文30" },
    ],
  },
  "114-personal_application-001682-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["國文", "英文", "數B", "社會"], score: "43", label: "國文+英文+數B+社會43" },
      { rank: 2, multiplier: "3.5", subjects: ["國文", "英文", "社會"], score: "35", label: "國文+英文+社會35" },
    ],
  },
  "114-personal_application-001692-114_apply": {
    additions: [
      { rank: 1, multiplier: "4", subjects: ["英文", "數A", "社會"], score: "34", label: "英文+數A+社會34" },
    ],
  },
  "114-personal_application-001702-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["國文", "英文", "數A", "自然"], score: "41", label: "國文+英文+數A+自然41" },
      { rank: 2, multiplier: "4", subjects: ["英文", "數A", "自然"], score: "31", label: "英文+數A+自然31" },
    ],
  },
  "114-personal_application-001712-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["國文", "英文", "數A", "自然"], score: "45", label: "國文+英文+數A+自然45" },
      { rank: 2, multiplier: "4", subjects: ["英文", "數A", "自然"], score: "32", label: "英文+數A+自然32" },
    ],
  },
  "114-personal_application-001722-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["國文", "英文", "數A", "自然"], score: "45", label: "國文+英文+數A+自然45" },
      { rank: 2, multiplier: "3.5", subjects: ["英文", "數A", "自然"], score: "33", label: "英文+數A+自然33" },
    ],
  },
  "114-personal_application-001742-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["國文", "英文", "數A", "自然"], score: "38", label: "國文+英文+數A+自然38" },
      { rank: 2, multiplier: "4", subjects: ["英文", "數A", "自然"], score: "30", label: "英文+數A+自然30" },
    ],
  },
  "114-personal_application-001752-114_apply": {
    additions: [
      { rank: 1, multiplier: "4", subjects: ["國文"], score: "13", label: "國文13" },
      { rank: 2, multiplier: "3", subjects: ["國文", "英文", "數A", "自然"], score: "56", label: "國文+英文+數A+自然56" },
      { rank: 3, multiplier: "2", subjects: ["英文", "數A", "自然"], score: "42", label: "英文+數A+自然42" },
    ],
  },
  "114-personal_application-002102-114_apply": {
    scores: {
      1: "25",
      2: "12",
      3: "13",
    },
  },
  "114-personal_application-002112-114_apply": {
    scores: {
      1: "19",
      2: "9",
      3: "10",
    },
  },
  "114-personal_application-002172-114_apply": {
    scores: {
      1: "36",
      2: "12",
      3: "11",
      4: "14",
    },
  },
  "114-personal_application-041302-114_apply": {
    scores: {
      1: "12",
      2: "26",
      3: "49",
    },
  },
  "114-personal_application-041362-114_apply": {
    scores: {
      1: "4",
      2: "19",
      3: "35",
    },
  },
  "114-personal_application-041402-114_apply": {
    scores: {
      1: "9",
      2: "19",
      3: "36",
    },
  },
  "114-personal_application-004022-114_apply": {
    scores: {
      1: "39",
    },
  },
  "114-personal_application-004012-114_apply": {
    additions: [
      { rank: 1, multiplier: "10", subjects: ["英文", "社會"], score: "22", label: "英文+社會22" },
      { rank: 2, multiplier: "6", subjects: ["國文"], score: "14", label: "國文14" },
    ],
  },
  "114-personal_application-004072-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["自然"], score: "14", label: "自然14" },
    ],
  },
  "114-personal_application-004092-114_apply": {
    additions: [
      { rank: 1, multiplier: "15", subjects: ["國文", "英文", "數A", "自然"], score: "43", label: "國文+英文+數A+自然43" },
      { rank: 2, multiplier: "3", subjects: ["數A", "自然"], score: "28", label: "數A+自然28" },
    ],
  },
  "114-personal_application-004102-114_apply": {
    additions: [
      { rank: 1, multiplier: "5", subjects: ["英文", "數A", "自然"], score: "36", label: "英文+數A+自然36" },
      { rank: 2, multiplier: "3", subjects: ["國文", "英文", "數A", "自然"], score: "50", label: "國文+英文+數A+自然50" },
    ],
  },
  "114-personal_application-004112-114_apply": {
    additions: [
      { rank: 1, multiplier: "5", subjects: ["英文", "數A", "自然"], score: "38", label: "英文+數A+自然38" },
      { rank: 2, multiplier: "4.5", subjects: ["國文", "英文", "數A", "自然"], score: "51", label: "國文+英文+數A+自然51" },
    ],
  },
  "114-personal_application-004122-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "39", label: "英文+數A+自然39" },
    ],
  },
  "114-personal_application-004132-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "40", label: "英文+數A+自然40" },
    ],
  },
  "114-personal_application-004162-114_apply": {
    additions: [
      { rank: 1, multiplier: "8", subjects: ["英文"], score: "8", label: "英文8" },
      { rank: 2, multiplier: "6", subjects: ["國文"], score: "11", label: "國文11" },
      { rank: 3, multiplier: "4", subjects: ["自然"], score: "12", label: "自然12" },
      { rank: 4, multiplier: "3", subjects: ["數A"], score: "11", label: "數A11" },
    ],
  },
  "114-personal_application-004182-114_apply": {
    additions: [
      { rank: 1, multiplier: "5", subjects: ["數A"], score: "10", label: "數A10" },
      { rank: 2, multiplier: "4", subjects: ["自然"], score: "13", label: "自然13" },
      { rank: 3, multiplier: "3", subjects: ["國文", "英文", "自然"], score: "38", label: "國文+英文+自然38" },
    ],
  },
  "114-personal_application-004212-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["國文", "英文", "數A", "自然"], score: "47", label: "國文+英文+數A+自然47" },
      { rank: 2, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "36", label: "英文+數A+自然36" },
    ],
  },
  "114-personal_application-004222-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A", "自然"], score: "48", label: "國文+英文+數A+自然48" },
    ],
  },
  "114-personal_application-004232-114_apply": {
    additions: [
      { rank: 1, multiplier: "3.5", subjects: ["英文", "數A", "自然"], score: "39", label: "英文+數A+自然39" },
    ],
  },
  "114-personal_application-004172-114_apply": {
    scores: {
      1: "43",
      3: "14",
    },
  },
  "114-personal_application-004262-114_apply": {
    scores: {
      1: "22",
    },
  },
  "114-personal_application-004292-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數B"], score: "27", label: "英文+數B27" },
    ],
  },
  "114-personal_application-004282-114_apply": {
    scores: {
      1: "45",
    },
  },
  "114-personal_application-004302-114_apply": {
    scores: {
      4: "58",
    },
  },
  "114-personal_application-004332-114_apply": {
    scores: {
      1: "46",
      3: "13",
    },
  },
  "114-personal_application-004362-114_apply": {
    scores: {
      1: "49",
      2: "13",
    },
  },
  "114-personal_application-004352-114_apply": {
    additions: [
      { rank: 1, multiplier: "7", subjects: ["英文"], score: "14", label: "英文14" },
      { rank: 2, multiplier: "3.5", subjects: ["國文", "英文", "數A", "自然"], score: "52", label: "國文+英文+數A+自然52" },
    ],
  },
  "114-personal_application-004412-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "39", label: "英文+數A+自然39" },
    ],
  },
  "114-personal_application-004422-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "42", label: "英文+數A+自然42" },
    ],
  },
  "114-personal_application-004432-114_apply": {
    additions: [
      { rank: 1, multiplier: "8", subjects: ["英文", "數A", "自然"], score: "42", label: "英文+數A+自然42" },
    ],
  },
  "114-personal_application-004442-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "42", label: "英文+數A+自然42" },
    ],
  },
  "114-personal_application-004452-114_apply": {
    additions: [
      { rank: 1, multiplier: "5", subjects: ["英文", "數A"], score: "27", label: "英文+數A27" },
    ],
  },
  "114-personal_application-004462-114_apply": {
    additions: [
      { rank: 1, multiplier: "8", subjects: ["英文", "數A", "自然"], score: "40", label: "英文+數A+自然40" },
    ],
  },
  "114-personal_application-004472-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A", "自然"], score: "50", label: "國文+英文+數A+自然50" },
    ],
  },
  "114-personal_application-004482-114_apply": {
    additions: [
      { rank: 1, multiplier: "5", subjects: ["國文", "英文"], score: "23", label: "國文+英文23" },
      { rank: 2, multiplier: "3", subjects: ["數A"], score: "11", label: "數A11" },
    ],
  },
  "114-personal_application-004492-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A", "自然"], score: "49", label: "國文+英文+數A+自然49" },
    ],
  },
  "114-personal_application-006032-114_apply": {
    scores: {
      1: "46",
    },
  },
  "114-personal_application-006042-114_apply": {
    scores: {
      1: "50",
    },
  },
  "114-personal_application-006052-114_apply": {
    scores: {
      1: "25",
    },
  },
  "114-personal_application-006062-114_apply": {
    scores: {
      1: "9",
    },
  },
  "114-personal_application-006132-114_apply": {
    scores: {
      1: "40",
    },
  },
  "114-personal_application-006152-114_apply": {
    scores: {
      1: "43",
    },
  },
  "114-personal_application-006072-114_apply": {
    scores: {
      1: "32",
    },
  },
  "114-personal_application-006092-114_apply": {
    additions: [
      { rank: 1, multiplier: "4", subjects: ["國文"], score: "12", label: "國文12" },
      { rank: 2, multiplier: "3.5", subjects: ["英文", "數A"], score: "20", label: "英文+數A20" },
      { rank: 3, multiplier: "3", subjects: ["國文", "英文", "數A", "社會"], score: "47", label: "國文+英文+數A+社會47" },
    ],
  },
  "114-personal_application-006142-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "社會"], score: "43", label: "國文+英文+社會43" },
    ],
  },
  "114-personal_application-006182-114_apply": {
    scores: {
      1: "9",
    },
  },
  "114-personal_application-006252-114_apply": {
    additions: [
      { rank: 1, multiplier: "4", subjects: ["英文", "數A"], score: "23", label: "英文+數A23" },
      { rank: 2, multiplier: "3.5", subjects: ["國文", "英文", "數A", "自然"], score: "47", label: "國文+英文+數A+自然47" },
    ],
  },
  "114-personal_application-006382-114_apply": {
    additions: [
      { rank: 1, multiplier: "5", subjects: ["國文"], score: "14", label: "國文14" },
      { rank: 2, multiplier: "3.5", subjects: ["英文", "社會"], score: "28", label: "英文+社會28" },
      { rank: 3, multiplier: "3", subjects: ["國文", "英文", "數B", "社會"], score: "54", label: "國文+英文+數B+社會54" },
    ],
  },
  "114-personal_application-006392-114_apply": {
    additions: [
      { rank: 1, multiplier: "8", subjects: ["數A"], score: "11", label: "數A11" },
      { rank: 2, multiplier: "3", subjects: ["數A", "自然"], score: "25", label: "數A+自然25" },
    ],
  },
  "114-personal_application-006412-114_apply": {
    additions: [
      { rank: 1, multiplier: "10", subjects: ["數A"], score: "11", label: "數A11" },
      { rank: 2, multiplier: "4", subjects: ["國文", "英文", "數A", "自然"], score: "50", label: "國文+英文+數A+自然50" },
    ],
  },
  "114-personal_application-006442-114_apply": {
    additions: [
      { rank: 1, multiplier: "4.5", subjects: ["數B", "社會"], score: "24", label: "數B+社會24" },
    ],
  },
  "114-personal_application-006452-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "社會"], score: "30", label: "國文+英文+社會30" },
    ],
  },
  "114-personal_application-006462-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A"], score: "26", label: "國文+英文+數A26" },
    ],
  },
  "114-personal_application-023202-114_apply": {
    scores: {
      1: "32",
      2: "11",
      3: "12",
    },
  },
  "114-personal_application-023212-114_apply": {
    scores: {
      1: "30",
      2: "9",
      3: "11",
    },
  },
  "114-personal_application-023222-114_apply": {
    scores: {
      1: "32",
      2: "9",
      3: "13",
    },
  },
  "114-personal_application-023272-114_apply": {
    scores: {
      1: "22",
      2: "9",
      3: "6",
    },
  },
  "114-personal_application-023282-114_apply": {
    scores: {
      1: "19",
      2: "8",
      3: "6",
    },
  },
  "114-personal_application-003052-114_apply": {
    scores: {
      1: "45",
      2: "8",
      3: "14",
    },
  },
  "114-personal_application-003092-114_apply": {
    scores: {
      1: "43",
      2: "13",
      3: "12",
    },
  },
  "114-personal_application-003112-114_apply": {
    scores: {
      1: "31",
      2: "9",
      3: "12",
    },
  },
  "114-personal_application-003332-114_apply": {
    scores: {
      1: "28",
      2: "11",
      3: "12",
    },
  },
  "114-personal_application-099012-114_apply": {
    scores: {
      1: "49",
      2: "10",
      3: "12",
      4: "13",
    },
  },
  "114-personal_application-099022-114_apply": {
    scores: {
      1: "46",
      2: "7",
      3: "11",
      4: "13",
    },
  },
  "114-personal_application-099032-114_apply": {
    scores: {
      1: "51",
      2: "10",
      3: "12",
      4: "13",
    },
  },
  "114-personal_application-099042-114_apply": {
    scores: {
      1: "47",
      2: "7",
      3: "12",
      4: "13",
    },
  },
  "114-personal_application-099052-114_apply": {
    scores: {
      1: "52",
      2: "11",
      3: "13",
      4: "13",
    },
  },
  "114-personal_application-099062-114_apply": {
    scores: {
      1: "44",
      2: "6",
      3: "11",
      4: "14",
    },
  },
  "114-personal_application-099072-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A", "社會"], score: "47", label: "國文+英文+數A+社會47" },
    ],
  },
  "114-personal_application-099082-114_apply": {
    additions: [
      { rank: 1, multiplier: "10", subjects: ["英文"], score: "8", label: "英文8" },
      { rank: 2, multiplier: "5", subjects: ["國文", "英文", "數A"], score: "26", label: "國文+英文+數A26" },
    ],
  },
  "114-personal_application-099092-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A", "社會"], score: "49", label: "國文+英文+數A+社會49" },
    ],
  },
  "114-personal_application-099102-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A", "社會"], score: "41", label: "國文+英文+數A+社會41" },
    ],
  },
  "114-personal_application-099112-114_apply": {
    scores: {
      1: "43",
      2: "8",
      3: "12",
    },
  },
  "114-personal_application-099132-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A"], score: "34", label: "國文+英文+數A34" },
    ],
  },
  "114-personal_application-099122-114_apply": {
    scores: {
      1: "40",
      2: "6",
      3: "10",
    },
  },
  "114-personal_application-099192-114_apply": {
    scores: {
      1: "42",
      2: "8",
      3: "12",
    },
  },
  "114-personal_application-099202-114_apply": {
    scores: {
      1: "42",
      2: "6",
      3: "12",
    },
  },
  "114-personal_application-099212-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文", "數A"], score: "32", label: "國文+英文+數A32" },
    ],
  },
  "114-personal_application-099222-114_apply": {
    additions: [
      { rank: 1, multiplier: "2.5", subjects: ["英文", "數B", "社會"], score: "36", label: "英文+數B+社會36" },
    ],
  },
  "114-personal_application-099282-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["國文", "英文"], score: "23", label: "國文+英文23" },
    ],
  },
  "114-personal_application-099292-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["國文", "英文", "數B"], score: "27", label: "國文+英文+數B27" },
    ],
  },
  "114-personal_application-099342-114_apply": {
    additions: [
      { rank: 1, multiplier: "3.5", subjects: ["國文", "社會"], score: "27", label: "國文+社會27" },
    ],
  },
  "114-personal_application-099322-114_apply": {
    scores: {
      1: "42",
      2: "13",
      3: "13",
    },
  },
  "114-personal_application-099372-114_apply": {
    additions: [
      { rank: 1, multiplier: "10", subjects: ["英文", "數A"], score: "17", label: "英文+數A17" },
      { rank: 2, multiplier: "6", subjects: ["APCS觀念題", "APCS實作題"], score: "7", label: "APCS觀念題+APCS實作題7" },
    ],
  },
  "114-personal_application-099382-114_apply": {
    additions: [
      { rank: 1, multiplier: "6", subjects: ["英文", "數A"], score: "19", label: "英文+數A19" },
    ],
  },
  "114-personal_application-099412-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "37", label: "英文+數A+自然37" },
    ],
  },
  "114-personal_application-099422-114_apply": {
    additions: [
      { rank: 1, multiplier: "3", subjects: ["英文", "數A", "自然"], score: "30", label: "英文+數A+自然30" },
    ],
  },
  // 2026-11 逐筆對照 114 學年度官方篩選標準原表。
  "114-personal_application-100052-114_apply": { scores: { 1: "9" } },
  "114-personal_application-100072-114_apply": { scores: { 1: "20" } },
  "114-personal_application-100162-114_apply": { scores: { 1: "4" } },
  "114-personal_application-100402-114_apply": { scores: { 1: "50", 3: "13" } },
  "114-personal_application-101072-114_apply": { scores: { 1: "32" } },
  "114-personal_application-101162-114_apply": { scores: { 1: "7" } },
  "114-personal_application-109052-114_apply": { scores: { 1: "17" } },
  "114-personal_application-109072-114_apply": { scores: { 1: "24" } },
  "114-personal_application-109092-114_apply": { scores: { 1: "9" } },
  "114-personal_application-109102-114_apply": { scores: { 1: "11" } },
  "114-personal_application-109172-114_apply": { scores: { 1: "4" } },
  "114-personal_application-109202-114_apply": { scores: { 1: "19" } },
  "114-personal_application-151132-114_apply": { scores: { 1: "23" } },
  "114-personal_application-001562-114_apply": { scores: { 1: "49" } },
  "114-personal_application-001652-114_apply": { scores: { 1: "49" } },
  "114-personal_application-001732-114_apply": { scores: { 1: "44" } },
  "114-personal_application-002132-114_apply": { scores: { 1: "21" } },
  "114-personal_application-002152-114_apply": { scores: { 1: "37" } },
  "114-personal_application-002182-114_apply": { scores: { 1: "11" } },
  "114-personal_application-002202-114_apply": { scores: { 1: "31" } },
  "114-personal_application-002212-114_apply": { scores: { 1: "37" } },
  "114-personal_application-002302-114_apply": { scores: { 2: "13" } },
  "114-personal_application-002332-114_apply": { scores: { 1: "25", 3: "49" } },
  "114-personal_application-004042-114_apply": { scores: { 1: "12" } },
  "114-personal_application-004202-114_apply": { scores: { 1: "11", 3: "49" } },
  "114-personal_application-004322-114_apply": { scores: { 1: "30", 3: "59" } },
  "114-personal_application-004372-114_apply": { scores: { 1: "15", 2: "55", 3: "14" } },
  "114-personal_application-006432-114_apply": { scores: { 1: "35" } },
  "114-personal_application-011072-114_apply": { scores: { 1: "38" } },
  "114-personal_application-011422-114_apply": { scores: { 1: "51" } },
  "114-personal_application-011432-114_apply": { scores: { 1: "24" } },
  "114-personal_application-011482-114_apply": { scores: { 1: "34" } },
  "114-personal_application-011492-114_apply": { scores: { 1: "12" } },
  "114-personal_application-013452-114_apply": { scores: { 2: "55" } },
  "114-personal_application-016172-114_apply": { scores: { 1: "33" } },
  "114-personal_application-016212-114_apply": { scores: { 1: "23", 3: "27" } },
  "114-personal_application-016232-114_apply": { scores: { 1: "23", 3: "39" } },
  "114-personal_application-016292-114_apply": { scores: { 1: "23", 2: "37" } },
  "114-personal_application-016302-114_apply": { scores: { 1: "32" } },
  "114-personal_application-016312-114_apply": { scores: { 1: "31" } },
  "114-personal_application-016352-114_apply": { scores: { 1: "13" } },
  "114-personal_application-016362-114_apply": { scores: { 1: "47" } },
  "114-personal_application-016372-114_apply": { scores: { 1: "44" } },
  "114-personal_application-016382-114_apply": { scores: { 1: "39" } },
  "114-personal_application-016392-114_apply": { scores: { 1: "41" } },
  "114-personal_application-016402-114_apply": { scores: { 1: "28" } },
  "114-personal_application-017032-114_apply": { scores: { 1: "9", 2: "20" } },
  "114-personal_application-018132-114_apply": { scores: { 1: "19" } },
  "114-personal_application-018322-114_apply": { scores: { 1: "8" } },
  "114-personal_application-020092-114_apply": { scores: { 1: "10" } },
  "114-personal_application-020382-114_apply": { scores: { 1: "9", 2: "12" } },
  "114-personal_application-020422-114_apply": { scores: { 1: "16" } },
  "114-personal_application-020432-114_apply": { scores: { 1: "27" } },
  "114-personal_application-020492-114_apply": { scores: { 1: "36" } },
  "114-personal_application-020512-114_apply": { scores: { 1: "7" } },
  "114-personal_application-020532-114_apply": { scores: { 1: "11" } },
  "114-personal_application-020562-114_apply": { scores: { 1: "11" } },
  "114-personal_application-021022-114_apply": { scores: { 1: "32" } },
  "114-personal_application-021142-114_apply": { scores: { 1: "34" } },
  "114-personal_application-021192-114_apply": { scores: { 1: "8", 2: "9", 3: "35" } },
  "114-personal_application-021202-114_apply": { scores: { 1: "32", 2: "9" } },
  "114-personal_application-021272-114_apply": { scores: { 1: "18", 2: "11" } },
  "114-personal_application-026062-114_apply": { scores: { 1: "43" } },
  "114-personal_application-030052-114_apply": { scores: { 1: "30" } },
  "114-personal_application-030092-114_apply": { scores: { 1: "28" } },
  "114-personal_application-030112-114_apply": { scores: { 1: "31" } },
  "114-personal_application-030132-114_apply": { scores: { 1: "30" } },
  "114-personal_application-031182-114_apply": { scores: { 1: "24", 2: "11" } },
  "114-personal_application-031192-114_apply": { scores: { 1: "5" } },
  "114-personal_application-032152-114_apply": { scores: { 1: "37" } },
  "114-personal_application-032162-114_apply": { scores: { 1: "33" } },
  "114-personal_application-032262-114_apply": { scores: { 1: "31" } },
  "114-personal_application-033032-114_apply": { scores: { 1: "28" } },
  "114-personal_application-033072-114_apply": { scores: { 1: "24" } },
  "114-personal_application-033132-114_apply": { scores: { 1: "8" } },
  "114-personal_application-035142-114_apply": { scores: { 1: "29" } },
  "114-personal_application-036022-114_apply": { scores: { 1: "6" } },
  "114-personal_application-036052-114_apply": { scores: { 1: "42" } },
  "114-personal_application-036182-114_apply": { scores: { 1: "38" } },
  "114-personal_application-036282-114_apply": { scores: { 1: "11" } },
  "114-personal_application-040132-114_apply": { scores: { 1: "10" } },
  "114-personal_application-040152-114_apply": { scores: { 1: "7" } },
  "114-personal_application-040162-114_apply": { scores: { 1: "8", 2: "24" } },
  "114-personal_application-040202-114_apply": { scores: { 1: "22" } },
  "114-personal_application-042262-114_apply": { scores: { 1: "7", 3: "11" } },
  "114-personal_application-046032-114_apply": { scores: { 1: "24" } },
  "114-personal_application-046062-114_apply": { scores: { 1: "8" } },
  "114-personal_application-046242-114_apply": { scores: { 1: "16" } },
  "114-personal_application-046262-114_apply": { scores: { 1: "9" } },
  "114-personal_application-046332-114_apply": { scores: { 1: "7" } },
  "114-personal_application-046352-114_apply": { scores: { 1: "9" } },
  "114-personal_application-046402-114_apply": { scores: { 1: "14" } },
  "114-personal_application-046412-114_apply": { scores: { 1: "13" } },
  "114-personal_application-046472-114_apply": { scores: { 1: "15" } },
  "114-personal_application-046512-114_apply": { scores: { 1: "17", 2: "8" } },
  "114-personal_application-046522-114_apply": { scores: { 1: "14" } },
  "114-personal_application-050092-114_apply": { scores: { 1: "13" } },
  "114-personal_application-050142-114_apply": { scores: { 1: "10" } },
  "114-personal_application-059242-114_apply": { scores: { 1: "10" } },
  "114-personal_application-079012-114_apply": { scores: { 1: "14" } },
  "114-personal_application-079022-114_apply": { scores: { 1: "11" } },
  "114-personal_application-020682-114_apply": { scores: { 1: "17" } },
  "114-personal_application-022242-114_apply": { scores: { 1: "19" } },
  "114-personal_application-023292-114_apply": { scores: { 1: "25" } },
  "114-personal_application-027402-114_apply": { clear: true },
  "114-personal_application-027432-114_apply": { clear: true },
  "114-personal_application-032062-114_apply": { clear: true },
  "114-personal_application-099142-114_apply": { clear: true },
  "115-personal_application-060072-115_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文", "英文"], score: "3", label: "國文+英文3" }] },
  // 2026-11 補上官方原表有列、資料缺漏的校系；科目與倍率取自校系分則。
  "114-personal_application-002092-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文","英文","數B","社會"], score: "47", label: "國文+英文+數B+社會47" }, { rank: 2, multiplier: "3", subjects: ["社會"], score: "14", label: "社會14" }] },
  "114-personal_application-002252-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文","英文","數A","自然"], score: "42", label: "國文+英文+數A+自然42" }, { rank: 2, multiplier: "3", subjects: ["自然"], score: "14", label: "自然14" }] },
  "114-personal_application-002312-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["自然"], score: "12", label: "自然12" }, { rank: 2, multiplier: "4", subjects: ["數A"], score: "7", label: "數A7" }, { rank: 3, multiplier: "3", subjects: ["英文"], score: "10", label: "英文10" }] },
  "114-personal_application-002352-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["英文","數A"], score: "22", label: "英文+數A22" }, { rank: 2, multiplier: "3.5", subjects: ["自然"], score: "13", label: "自然13" }] },
  "114-personal_application-002392-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","英文","數B"], score: "36", label: "國文+英文+數B36" }] },
  "114-personal_application-002462-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["國文","英文"], score: "22", label: "國文+英文22" }] },
  "114-personal_application-002502-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會","自然"], score: "30", label: "國文+英文+社會+自然30" }] },
  "114-personal_application-002512-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","英文","社會","自然"], score: "37", label: "國文+英文+社會+自然37" }] },
  "114-personal_application-002522-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會","自然"], score: "43", label: "國文+英文+社會+自然43" }] },
  "114-personal_application-005212-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "20", label: "國文+英文20" }] },
  "114-personal_application-005232-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數B"], score: "17", label: "英文+數B17" }] },
  "114-personal_application-007072-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數A","自然"], score: "38", label: "國文+英文+數A+自然38" }] },
  "114-personal_application-007122-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "26", label: "國文+英文26" }] },
  "114-personal_application-007142-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "22", label: "國文+英文22" }] },
  "114-personal_application-007192-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","自然"], score: "22", label: "英文+自然22" }] },
  "114-personal_application-007262-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","自然"], score: "23", label: "國文+自然23" }] },
  "114-personal_application-011392-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["英文","數A"], score: "25", label: "英文+數A25" }, { rank: 2, multiplier: "3", subjects: ["自然"], score: "15", label: "自然15" }] },
  "114-personal_application-011452-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "32", label: "國文+英文+社會32" }] },
  "114-personal_application-011462-114_apply": { additions: [{ rank: 1, multiplier: "4.5", subjects: ["國文","英文"], score: "23", label: "國文+英文23" }] },
  "114-personal_application-011472-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "29", label: "英文+數A+自然29" }] },
  "114-personal_application-014442-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["數A","自然"], score: "19", label: "數A+自然19" }] },
  "114-personal_application-014462-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文"], score: "7", label: "國文7" }, { rank: 2, multiplier: "3", subjects: ["國文","數A","自然"], score: "23", label: "國文+數A+自然23" }] },
  "114-personal_application-014472-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文"], score: "5", label: "國文5" }, { rank: 2, multiplier: "3", subjects: ["國文","英文","自然"], score: "25", label: "國文+英文+自然25" }] },
  "114-personal_application-015272-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["數A"], score: "5", label: "數A5" }, { rank: 2, multiplier: "5", subjects: ["國文","英文","數A"], score: "26", label: "國文+英文+數A26" }] },
  "114-personal_application-016222-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "40", label: "英文+數A+自然40" }] },
  "114-personal_application-016272-114_apply": { additions: [{ rank: 1, multiplier: "12", subjects: ["國文"], score: "12", label: "國文12" }, { rank: 2, multiplier: "5", subjects: ["英文","數A","自然"], score: "39", label: "英文+數A+自然39" }] },
  "114-personal_application-016322-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文","社會"], score: "24", label: "國文+社會24" }] },
  "114-personal_application-017142-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["社會"], score: "9", label: "社會9" }, { rank: 2, multiplier: "3", subjects: ["國文"], score: "10", label: "國文10" }] },
  "114-personal_application-017152-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文","社會"], score: "20", label: "國文+社會20" }] },
  "114-personal_application-017232-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "13", label: "國文+英文13" }] },
  "114-personal_application-017252-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","自然"], score: "18", label: "國文+自然18" }] },
  "114-personal_application-017492-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "27", label: "國文+英文+社會27" }] },
  "114-personal_application-018092-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "16", label: "國文+英文16" }] },
  "114-personal_application-018122-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","自然"], score: "22", label: "國文+英文+自然22" }] },
  "114-personal_application-018142-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","數B"], score: "9", label: "國文+數B9" }] },
  "114-personal_application-018312-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["數A"], score: "5", label: "數A5" }] },
  "114-personal_application-019092-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "16", label: "國文+英文16" }] },
  "114-personal_application-020292-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "30", label: "英文+數A+自然30" }] },
  "114-personal_application-020312-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A"], score: "15", label: "英文+數A15" }] },
  "114-personal_application-020342-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["英文","數A"], score: "14", label: "英文+數A14" }] },
  "114-personal_application-020522-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","數B"], score: "21", label: "國文+數B21" }] },
  "114-personal_application-020552-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數B"], score: "12", label: "英文+數B12" }] },
  "114-personal_application-020572-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","社會"], score: "22", label: "英文+社會22" }] },
  "114-personal_application-020602-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "18", label: "國文+社會18" }] },
  "114-personal_application-020612-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "33", label: "國文+英文+數B33" }] },
  "114-personal_application-020632-114_apply": { additions: [{ rank: 1, multiplier: "15", subjects: ["國文","英文"], score: "16", label: "國文+英文16" }] },
  "114-personal_application-020652-114_apply": { additions: [{ rank: 1, multiplier: "15", subjects: ["國文","英文"], score: "8", label: "國文+英文8" }] },
  "114-personal_application-020672-114_apply": { additions: [{ rank: 1, multiplier: "4.5", subjects: ["國文","英文"], score: "16", label: "國文+英文16" }] },
  "114-personal_application-021082-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["國文","英文","自然"], score: "20", label: "國文+英文+自然20" }, { rank: 2, multiplier: "3", subjects: ["自然"], score: "12", label: "自然12" }] },
  "114-personal_application-021162-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["數A"], score: "8", label: "數A8" }, { rank: 2, multiplier: "3", subjects: ["英文","數A","自然"], score: "33", label: "英文+數A+自然33" }] },
  "114-personal_application-022202-114_apply": { additions: [{ rank: 1, multiplier: "20", subjects: ["國文","英文","數A"], score: "29", label: "國文+英文+數A29" }] },
  "114-personal_application-023102-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["社會"], score: "11", label: "社會11" }, { rank: 2, multiplier: "3", subjects: ["國文"], score: "13", label: "國文13" }] },
  "114-personal_application-023122-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["數A"], score: "10", label: "數A10" }, { rank: 2, multiplier: "3", subjects: ["自然"], score: "12", label: "自然12" }] },
  "114-personal_application-023142-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","英文","數A","自然"], score: "45", label: "國文+英文+數A+自然45" }, { rank: 2, multiplier: "3", subjects: ["英文","數A","自然"], score: "34", label: "英文+數A+自然34" }] },
  "114-personal_application-023172-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文","英文","數A","自然"], score: "38", label: "國文+英文+數A+自然38" }] },
  "114-personal_application-023312-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文","英文"], score: "4", label: "國文+英文4" }] },
  "114-personal_application-026052-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數A","自然"], score: "47", label: "國文+英文+數A+自然47" }] },
  "114-personal_application-026072-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文","英文"], score: "18", label: "國文+英文18" }, { rank: 2, multiplier: "3", subjects: ["自然"], score: "12", label: "自然12" }] },
  "114-personal_application-026102-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "25", label: "國文+英文25" }] },
  "114-personal_application-026122-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "34", label: "國文+英文+社會34" }] },
  "114-personal_application-026132-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","自然"], score: "29", label: "國文+英文+自然29" }] },
  "114-personal_application-026142-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文","自然"], score: "23", label: "國文+自然23" }] },
  "114-personal_application-026152-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","數A","自然"], score: "32", label: "國文+數A+自然32" }] },
  "114-personal_application-026172-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","自然"], score: "31", label: "國文+英文+自然31" }] },
  "114-personal_application-026202-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","自然"], score: "23", label: "國文+自然23" }] },
  "114-personal_application-026222-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "22", label: "國文+社會22" }] },
  "114-personal_application-030022-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數A","自然"], score: "57", label: "國文+英文+數A+自然57" }] },
  "114-personal_application-030032-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["英文","數A"], score: "27", label: "英文+數A27" }, { rank: 2, multiplier: "3", subjects: ["自然"], score: "15", label: "自然15" }] },
  "114-personal_application-030062-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "34", label: "英文+數A+自然34" }] },
  "114-personal_application-030102-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","自然"], score: "23", label: "英文+自然23" }] },
  "114-personal_application-030162-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "31", label: "英文+數A+自然31" }] },
  "114-personal_application-030262-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["英文","數A"], score: "15", label: "英文+數A15" }] },
  "114-personal_application-031122-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "36", label: "國文+英文+社會36" }] },
  "114-personal_application-031142-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數A","自然"], score: "37", label: "國文+英文+數A+自然37" }] },
  "114-personal_application-031152-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數A"], score: "30", label: "國文+英文+數A30" }] },
  "114-personal_application-031162-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","英文","數A"], score: "20", label: "國文+英文+數A20" }] },
  "114-personal_application-031172-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "14", label: "國文+英文+數B14" }] },
  "114-personal_application-032072-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "32", label: "國文+英文+數B32" }] },
  "114-personal_application-032082-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "21", label: "國文+英文+數B21" }] },
  "114-personal_application-032122-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","社會"], score: "24", label: "英文+社會24" }] },
  "114-personal_application-032172-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "34", label: "國文+英文+社會34" }] },
  "114-personal_application-032242-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["數A","自然"], score: "17", label: "數A+自然17" }] },
  "114-personal_application-032252-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "30", label: "英文+數A+自然30" }] },
  "114-personal_application-032282-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "32", label: "國文+英文+數B32" }] },
  "114-personal_application-032322-114_apply": { additions: [{ rank: 2, multiplier: "5", subjects: ["國文","英文","數B","自然"], score: "20", label: "國文+英文+數B+自然20" }] },
  "114-personal_application-033022-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "31", label: "國文+英文+數B31" }] },
  "114-personal_application-033052-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文","英文"], score: "18", label: "國文+英文18" }, { rank: 2, multiplier: "3", subjects: ["國文"], score: "11", label: "國文11" }] },
  "114-personal_application-033062-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "28", label: "國文+英文+社會28" }] },
  "114-personal_application-033122-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "33", label: "英文+數A+自然33" }] },
  "114-personal_application-033192-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "21", label: "國文+英文21" }] },
  "114-personal_application-033212-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B","社會"], score: "41", label: "國文+英文+數B+社會41" }] },
  "114-personal_application-033222-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["國文","英文","數B"], score: "28", label: "國文+英文+數B28" }, { rank: 2, multiplier: "3", subjects: ["英文"], score: "11", label: "英文11" }] },
  "114-personal_application-033242-114_apply": { additions: [{ rank: 1, multiplier: "7", subjects: ["國文","英文"], score: "11", label: "國文+英文11" }] },
  "114-personal_application-033252-114_apply": { additions: [{ rank: 1, multiplier: "12", subjects: ["國文","英文"], score: "10", label: "國文+英文10" }] },
  "114-personal_application-034512-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文"], score: "4", label: "國文4" }] },
  "114-personal_application-034532-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文"], score: "8", label: "國文8" }] },
  "114-personal_application-035162-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["英文","數A"], score: "19", label: "英文+數A19" }, { rank: 2, multiplier: "7", subjects: ["數A"], score: "8", label: "數A8" }] },
  "114-personal_application-035222-114_apply": { additions: [{ rank: 1, multiplier: "20", subjects: ["國文","英文"], score: "9", label: "國文+英文9" }] },
  "114-personal_application-035242-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文","英文","自然"], score: "23", label: "國文+英文+自然23" }] },
  "114-personal_application-036042-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B","社會"], score: "41", label: "國文+英文+數B+社會41" }] },
  "114-personal_application-036062-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文"], score: "11", label: "國文11" }, { rank: 2, multiplier: "3", subjects: ["國文","英文","社會"], score: "29", label: "國文+英文+社會29" }] },
  "114-personal_application-036082-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "22", label: "國文+英文+社會22" }] },
  "114-personal_application-036132-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "25", label: "國文+英文+數B25" }] },
  "114-personal_application-036152-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B","社會"], score: "35", label: "國文+英文+數B+社會35" }] },
  "114-personal_application-036162-114_apply": { additions: [{ rank: 1, multiplier: "4.5", subjects: ["英文","數B"], score: "12", label: "英文+數B12" }] },
  "114-personal_application-036322-114_apply": { additions: [{ rank: 1, multiplier: "15", subjects: ["國文","英文"], score: "5", label: "國文+英文5" }] },
  "114-personal_application-036352-114_apply": { additions: [{ rank: 1, multiplier: "7", subjects: ["國文","英文","數B","自然"], score: "21", label: "國文+英文+數B+自然21" }] },
  "114-personal_application-038062-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文"], score: "9", label: "國文9" }] },
  "114-personal_application-039022-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "28", label: "國文+英文+社會28" }] },
  "114-personal_application-039032-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","自然"], score: "30", label: "國文+英文+自然30" }] },
  "114-personal_application-039042-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["國文","英文","自然"], score: "21", label: "國文+英文+自然21" }] },
  "114-personal_application-039062-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["國文","英文","社會"], score: "4", label: "國文+英文+社會4" }] },
  "114-personal_application-040102-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文","英文"], score: "15", label: "國文+英文15" }] },
  "114-personal_application-040112-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "28", label: "國文+英文+數B28" }] },
  "114-personal_application-040122-114_apply": { additions: [{ rank: 1, multiplier: "7", subjects: ["英文","數B"], score: "14", label: "英文+數B14" }] },
  "114-personal_application-040182-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數A"], score: "25", label: "國文+英文+數A25" }] },
  "114-personal_application-040192-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","自然"], score: "21", label: "國文+自然21" }] },
  "114-personal_application-040222-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","自然"], score: "18", label: "英文+自然18" }] },
  "114-personal_application-040232-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "31", label: "英文+數A+自然31" }] },
  "114-personal_application-040252-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","自然"], score: "23", label: "國文+自然23" }] },
  "114-personal_application-040262-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數A"], score: "29", label: "國文+英文+數A29" }] },
  "114-personal_application-040272-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","自然"], score: "20", label: "英文+自然20" }] },
  "114-personal_application-042272-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["國文","社會"], score: "11", label: "國文+社會11" }] },
  "114-personal_application-042422-114_apply": { additions: [{ rank: 2, multiplier: "10", subjects: ["國文"], score: "2", label: "國文2" }] },
  "114-personal_application-043222-114_apply": { additions: [{ rank: 1, multiplier: "16.5", subjects: ["國文","社會"], score: "7", label: "國文+社會7" }] },
  "114-personal_application-046052-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "20", label: "國文+社會20" }] },
  "114-personal_application-046092-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文"], score: "3", label: "國文3" }, { rank: 2, multiplier: "3", subjects: ["社會"], score: "10", label: "社會10" }] },
  "114-personal_application-046102-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文","英文","社會"], score: "14", label: "國文+英文+社會14" }, { rank: 2, multiplier: "3", subjects: ["社會"], score: "10", label: "社會10" }] },
  "114-personal_application-046342-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "19", label: "國文+社會19" }] },
  "114-personal_application-046362-114_apply": { additions: [{ rank: 1, multiplier: "7", subjects: ["國文"], score: "9", label: "國文9" }, { rank: 2, multiplier: "3", subjects: ["國文","社會"], score: "21", label: "國文+社會21" }] },
  "114-personal_application-046372-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "17", label: "國文+英文17" }] },
  "114-personal_application-046392-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "18", label: "國文+社會18" }] },
  "114-personal_application-046422-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","社會"], score: "18", label: "國文+社會18" }, { rank: 2, multiplier: "3", subjects: ["社會"], score: "10", label: "社會10" }] },
  "114-personal_application-046442-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","數B"], score: "16", label: "國文+數B16" }] },
  "114-personal_application-046462-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","數A"], score: "13", label: "國文+數A13" }] },
  "114-personal_application-046482-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["英文","社會"], score: "11", label: "英文+社會11" }, { rank: 2, multiplier: "3", subjects: ["社會"], score: "9", label: "社會9" }] },
  "114-personal_application-046492-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["國文","社會"], score: "13", label: "國文+社會13" }, { rank: 2, multiplier: "3", subjects: ["社會"], score: "10", label: "社會10" }] },
  "114-personal_application-046502-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","英文","自然"], score: "24", label: "國文+英文+自然24" }, { rank: 2, multiplier: "3", subjects: ["自然"], score: "9", label: "自然9" }] },
  "114-personal_application-046532-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["國文","自然"], score: "17", label: "國文+自然17" }, { rank: 2, multiplier: "3", subjects: ["自然"], score: "9", label: "自然9" }] },
  "114-personal_application-047212-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "23", label: "國文+社會23" }] },
  "114-personal_application-047232-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "22", label: "國文+社會22" }] },
  "114-personal_application-050042-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","社會"], score: "19", label: "國文+社會19" }] },
  "114-personal_application-050082-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","英文"], score: "16", label: "國文+英文16" }] },
  "114-personal_application-050112-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "24", label: "國文+英文+社會24" }] },
  "114-personal_application-050152-114_apply": { additions: [{ rank: 1, multiplier: "4.5", subjects: ["國文","英文","社會"], score: "27", label: "國文+英文+社會27" }] },
  "114-personal_application-050162-114_apply": { additions: [{ rank: 1, multiplier: "9", subjects: ["國文","英文","自然"], score: "19", label: "國文+英文+自然19" }, { rank: 2, multiplier: "4.5", subjects: ["自然"], score: "8", label: "自然8" }] },
  "114-personal_application-050192-114_apply": { additions: [{ rank: 1, multiplier: "3.5", subjects: ["國文","社會"], score: "18", label: "國文+社會18" }] },
  "114-personal_application-050242-114_apply": { additions: [{ rank: 1, multiplier: "3.5", subjects: ["國文","社會"], score: "20", label: "國文+社會20" }] },
  "114-personal_application-050282-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "20", label: "國文+社會20" }] },
  "114-personal_application-050332-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","自然"], score: "16", label: "國文+自然16" }] },
  "114-personal_application-050352-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","社會"], score: "18", label: "國文+社會18" }] },
  "114-personal_application-050782-114_apply": { additions: [{ rank: 1, multiplier: "15", subjects: ["自然"], score: "4", label: "自然4" }] },
  "114-personal_application-051082-114_apply": { additions: [{ rank: 1, multiplier: "9", subjects: ["國文"], score: "7", label: "國文7" }, { rank: 2, multiplier: "8", subjects: ["社會"], score: "6", label: "社會6" }] },
  "114-personal_application-056142-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","英文"], score: "15", label: "國文+英文15" }] },
  "114-personal_application-056192-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "20", label: "國文+英文20" }] },
  "114-personal_application-056202-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "20", label: "國文+英文20" }] },
  "114-personal_application-059082-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文","社會"], score: "12", label: "國文+社會12" }] },
  "114-personal_application-059142-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["國文","英文"], score: "9", label: "國文+英文9" }] },
  "114-personal_application-059152-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["國文","英文"], score: "9", label: "國文+英文9" }] },
  "114-personal_application-059202-114_apply": { additions: [{ rank: 1, multiplier: "3.5", subjects: ["國文","社會"], score: "17", label: "國文+社會17" }] },
  "114-personal_application-059262-114_apply": { additions: [{ rank: 1, multiplier: "7", subjects: ["國文","社會"], score: "8", label: "國文+社會8" }] },
  "114-personal_application-059282-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["國文","社會"], score: "12", label: "國文+社會12" }] },
  "114-personal_application-059322-114_apply": { additions: [{ rank: 1, multiplier: "4.5", subjects: ["國文","社會"], score: "15", label: "國文+社會15" }] },
  "114-personal_application-059382-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["國文"], score: "7", label: "國文7" }] },
  "114-personal_application-059402-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文","社會"], score: "16", label: "國文+社會16" }] },
  "114-personal_application-059412-114_apply": { additions: [{ rank: 1, multiplier: "4", subjects: ["國文","自然"], score: "15", label: "國文+自然15" }] },
  "114-personal_application-059462-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","自然"], score: "7", label: "國文+自然7" }] },
  "114-personal_application-059472-114_apply": { additions: [{ rank: 1, multiplier: "3.5", subjects: ["國文","英文"], score: "10", label: "國文+英文10" }] },
  "114-personal_application-079282-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文"], score: "7", label: "國文7" }] },
  "114-personal_application-100122-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "23", label: "國文+英文+數B23" }] },
  "114-personal_application-100222-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "29", label: "英文+數A+自然29" }] },
  "114-personal_application-100232-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["自然"], score: "5", label: "自然5" }, { rank: 2, multiplier: "3", subjects: ["國文","英文"], score: "13", label: "國文+英文13" }] },
  "114-personal_application-100242-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會","自然"], score: "35", label: "國文+英文+社會+自然35" }] },
  "114-personal_application-100292-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數A"], score: "31", label: "國文+英文+數A31" }] },
  "114-personal_application-100332-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "32", label: "英文+數A+自然32" }] },
  "114-personal_application-100342-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["數A","自然"], score: "21", label: "數A+自然21" }] },
  "114-personal_application-100422-114_apply": { additions: [{ rank: 1, multiplier: "14", subjects: ["國文","英文"], score: "4", label: "國文+英文4" }] },
  "114-personal_application-101172-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["數A","自然"], score: "22", label: "數A+自然22" }] },
  "114-personal_application-101202-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","數A","自然"], score: "34", label: "英文+數A+自然34" }] },
  "114-personal_application-109122-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["英文","自然"], score: "22", label: "英文+自然22" }, { rank: 2, multiplier: "3", subjects: ["國文"], score: "13", label: "國文13" }] },
  "114-personal_application-109192-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["英文","自然"], score: "27", label: "英文+自然27" }, { rank: 2, multiplier: "3", subjects: ["國文","英文","數A","自然"], score: "52", label: "國文+英文+數A+自然52" }] },
  "114-personal_application-130162-114_apply": { additions: [{ rank: 1, multiplier: "5", subjects: ["國文","社會"], score: "12", label: "國文+社會12" }] },
  "114-personal_application-130172-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "12", label: "國文+英文12" }] },
  "114-personal_application-130202-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["國文","社會"], score: "13", label: "國文+社會13" }] },
  "114-personal_application-130212-114_apply": { additions: [{ rank: 1, multiplier: "10", subjects: ["國文","社會"], score: "11", label: "國文+社會11" }] },
  "114-personal_application-134102-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["英文","社會"], score: "17", label: "英文+社會17" }] },
  "114-personal_application-134112-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "17", label: "國文+英文17" }] },
  "114-personal_application-134252-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "14", label: "國文+社會14" }] },
  "114-personal_application-134332-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "19", label: "國文+社會19" }] },
  "114-personal_application-134342-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文"], score: "12", label: "國文+英文12" }] },
  "114-personal_application-134352-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "16", label: "國文+社會16" }] },
  "114-personal_application-134362-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","社會"], score: "20", label: "國文+社會20" }] },
  "114-personal_application-151102-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","數A"], score: "17", label: "國文+數A17" }] },
  "114-personal_application-151112-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["數A","自然"], score: "15", label: "數A+自然15" }] },
  "114-personal_application-151152-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","數B"], score: "14", label: "國文+英文+數B14" }] },
  "114-personal_application-151212-114_apply": { additions: [{ rank: 1, multiplier: "8", subjects: ["國文"], score: "8", label: "國文8" }, { rank: 2, multiplier: "3", subjects: ["社會"], score: "11", label: "社會11" }] },
  "114-personal_application-153032-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","英文","社會"], score: "25", label: "國文+英文+社會25" }] },
  "114-personal_application-153072-114_apply": { additions: [{ rank: 1, multiplier: "3", subjects: ["國文","自然"], score: "18", label: "國文+自然18" }] },
  "114-personal_application-153182-114_apply": { additions: [{ rank: 1, multiplier: "6", subjects: ["國文","社會"], score: "18", label: "國文+社會18" }] },
};

const CATEGORY_NAME_ALIASES = window.GroupIntroductions.aliases;

// 精準篩選「不採計項目」：先選管道，每個管道各自設定，只套用在該管道的校系。
// 存成「管道:項目」（例如 個申:數A、分發:數甲、特選:面試）；沒有前綴的舊設定套用全部管道。
const ADVANCED_EXCLUDE_TABS = [
  { key: "個申", channel: "personal_application", hint: "排除用這科篩選或加權的校系", rows: [["學測", ["國文", "英文", "數A", "數B", "社會", "自然"]], ["其他", ["英聽", "術科"]]] },
  { key: "繁星", channel: "star_recommendation", hint: "排除用這科比序或檢定的校系", rows: [["學測", ["國文", "英文", "數A", "數B", "社會", "自然"]], ["其他", ["術科"]]] },
  { key: "分發", channel: "exam_distribution", hint: "排除採計這科的校系", rows: [["學測", ["國文", "英文", "數A", "數B", "社會", "自然"]], ["分科", ["數甲", "物理", "化學", "生物", "歷史", "地理", "公民"]], ["其他", ["術科"]]] },
  { key: "特選", channel: "special_selection", hint: "排除需要這項的校系", rows: [["甄選", ["面試", "筆試", "實作"]]] },
];


document.addEventListener("DOMContentLoaded", init);

async function init() {
  state.placement = defaultPlacementState();
  bindElements();
  mountQueryShortcuts();
  bindEvents();
  state.dataStatus = "loading";
  // 從分享連結進來時，先切到該頁面並顯示載入中。
  applyRoute({ ...parseRoute(window.location?.hash), record: "" });
  trackPage(state.view);
  renderTable();
  try {
    await loadData();
  } catch (error) {
    console.error(error);
    showLoadError();
    return;
  }
  state.dataStatus = "ready";
  // 追蹤清單要等全部年度到齊才還原，否則較舊年度的校系會被當成「已不存在」而從清單移除。
  state.compareReady = false;
  const route = parseRoute(window.location?.hash);
  // 一般情況先把畫面畫出來，再於背景載入其餘年度，避免解析大檔時拖慢第一次顯示。
  const needsOlderNow = routeNeedsOlderYears(route);
  const olderYears = needsOlderNow
    ? loadOlderYears().catch(error => console.error(error))
    : afterFirstPaint().then(() => loadOlderYears()).catch(error => console.error(error));
  if (needsOlderNow) await olderYears;
  hydrateSchoolFilter();
  hydratePlacementFilters();
  if (state.pendingHomeEntry) {
    // 載入期間點過的入口，現在套用它的篩選。
    const entry = state.pendingHomeEntry;
    state.pendingHomeEntry = "";
    state.applyingRoute = true;
    try { activateHomeEntry(entry); } finally { state.applyingRoute = false; }
    syncUrl();
  } else {
    applyRoute(route);
  }
  applyFilters();
  renderPlacementAnalysis();
  renderExplorer();
  renderQualityReport();
  olderYears.then(async () => {
    // 網路不穩時再試兩次，盡量讓追蹤清單在資料完整時才還原。
    for (let attempt = 0; state.olderYears !== "ready" && attempt < 2; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      await loadOlderYears().catch(error => console.error(error));
    }
    await accountRecords?.ready;
    await restoreCompare();
    state.compareReady = true;
    renderCompare();
    syncCompareButtons();
    if (state.olderYears === "ready") refreshAfterOlderYears();
    state.pendingCompareToggles?.splice(0).forEach(id => toggleCompare(id));
  });
  const explorerLink = window.ExplorerLink?.parse(window.location.search, [...new Set(state.groups.map(row => row.groupName))]);
  if (explorerLink) {
    const categoryInGroup = explorerLink.category && state.groups.some((row) => row.groupName === explorerLink.group && row.categoryName === explorerLink.category);
    state.selectedGroup = explorerLink.group;
    state.selectedExplorerStage = categoryInGroup ? "category" : "group";
    state.selectedCategory = categoryInGroup ? explorerLink.category : "";
    const backLink = document.getElementById("curiosityBackLink");
    if (backLink && explorerLink.fromCuriosity) backLink.hidden = false;
    if (explorerLink.fromCuriosity) trackEvent("from-curiosity", "從學群探索結果進入", { once: true });
    state.applyingRoute = true;
    try { setView("explorer"); } finally { state.applyingRoute = false; }
    syncUrl();
  }
}

// 首次載入資料期間或載入失敗時，列表與落點結果顯示狀態，而不是「0 筆符合」。
function dataPending() {
  return state.dataStatus === "loading" || state.dataStatus === "error" || olderYearsPending();
}

function loadStatusHtml() {
  if (state.dataStatus === "error") {
    return `
      <div class="empty-state load-error" role="alert">
        <p>招生資料載入失敗，可能是網路不穩。</p>
        <button class="solid-button" type="button" data-reload-page>重新載入</button>
      </div>
    `;
  }
  return `<div class="empty-state data-loading" role="status"><span class="loading-dot" aria-hidden="true"></span>招生資料載入中，第一次開啟約需數秒…</div>`;
}

function showLoadError() {
  state.dataStatus = "error";
  if (els.sideRecordCount) els.sideRecordCount.textContent = "載入失敗";
  const banner = document.getElementById("loadBanner");
  if (banner) banner.hidden = false;
  renderTable();
  renderPlacementAnalysis();
}

function bindElements() {
  [
    "sideRecordCount",
    "yearFilter",
    "channelFilter",
    "schoolFilter",
    "keywordInput",
    "recordTableBody",
    "resultCount",
    "explorerRoot",
    "compareGrid",
    "compareYearFilter",
    "compareChannelFilter",
    "qualityReportRoot",
    "detailDrawer",
    "detailMeta",
    "detailTitle",
    "detailCompareButton",
    "detailBody",
    "detailNav",
    "detailNavPos",
    "detailPrevButton",
    "detailNextButton",
    "detailOfficialLink",
    "detailPageLink",
    "advancedFilterDrawer",
    "advancedFilterBody",
    "advancedFilterSummary",
    "placementAdvancedFilterSummary",
    "placementResultCount",
    "placementResultCountLabel",
    "placementResults",
    "placementYearFilter",
    "placementChannelFilter",
    "placementSchoolFilter",
    "placementKeywordInput",
    "explorerDepartmentStage",
    "explorerListTitle",
    "explorerListScope",
    "explorerBreadcrumb",
    "explorerResultCount",
    "explorerResults",
    "explorerYearFilter",
    "explorerChannelFilter",
    "explorerSchoolFilter",
    "explorerKeywordInput",
    "explorerOpenOnlyButton",
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function bindEvents() {
  // 上方導覽列：手機版用「選單」按鈕展開，點了任何項目就收起。
  const menuButton = document.getElementById("topbarMenu");
  const primaryNav = document.getElementById("primaryNav");
  const setMenu = (open) => {
    menuButton?.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("menu-open", open);
  };
  menuButton?.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
  primaryNav?.addEventListener("click", (event) => { if (event.target.closest("a, button")) setMenu(false); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && document.body.classList.contains("menu-open")) { setMenu(false); menuButton?.focus(); } });
  document.addEventListener("click", (event) => { if (document.body.classList.contains("menu-open") && !event.target.closest(".topbar")) setMenu(false); });
  document.querySelectorAll("[data-curiosity-entry]").forEach((link) => {
    link.addEventListener("click", (event) => {
      trackEvent("home-entry/curiosity", "前往學群探索");
    });
  });
  setupContactLinks();
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.view === "explorer") resetExplorerState("overview");
      setView(button.dataset.view);
    });
  });
  document.querySelectorAll("[data-view-jump]").forEach((button) => {
    button.addEventListener("click", () => setView(button.dataset.viewJump));
  });
  document.querySelectorAll("[data-home-entry]").forEach((button) => {
    button.addEventListener("click", () => activateHomeEntry(button.dataset.homeEntry));
  });
  // 首頁「找學校／找管道」直接連到校系頁；離開前記一次點擊（usage.js 在離開頁面時送出）。
  document.querySelectorAll("[data-home-link]").forEach((link) => {
    link.addEventListener("click", () => trackEvent(`home-entry/${link.dataset.homeLink}`, "首頁入口"));
  });
  document.getElementById("homeScoreForm")?.addEventListener("submit", runHomePlacement);
  document.getElementById("homeShare")?.addEventListener("click", shareCuriosity);
  document.querySelectorAll("[data-channel-pick]").forEach((button) => {
    button.addEventListener("click", () => {
      setWorkbenchChannel(button.dataset.channelPick);
      setView("workbench");
      applyFilters();
    });
  });

  setupWorkbenchSegments();
  setupExplorerEvents();
  setupExplorerListControls();
  els.yearFilter.addEventListener("change", updateFilter);
  els.channelFilter.addEventListener("change", updateFilter);
  els.schoolFilter.addEventListener("change", updateFilter);
  els.keywordInput.addEventListener("input", debounce(updateFilter, 120));

  document.getElementById("resetFiltersButton").addEventListener("click", resetFilters);
  els.advancedFilterSummary?.addEventListener("click", (event) => {
    if (!event.target.closest("[data-clear-linked-group]")) return;
    state.linkedGroup = "";
    state.linkedCategory = "";
    applyFilters();
  });
  document.getElementById("openAdvancedFiltersButton").addEventListener("click", openAdvancedFilters);
  document.getElementById("clearCompareButton").addEventListener("click", clearCompare);
  els.compareYearFilter.addEventListener("change", () => {
    state.compareFilters.year = els.compareYearFilter.value;
    renderCompare();
  });
  els.compareChannelFilter.addEventListener("change", () => {
    state.compareFilters.channel = els.compareChannelFilter.value;
    renderCompare();
  });
  document.getElementById("closeDrawerButton").addEventListener("click", closeDrawer);
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-reload-page]")) window.location.reload();
  });
  els.detailBody.addEventListener("click", (event) => {
    const retry = event.target.closest("[data-retry-detail]");
    if (retry) openDetail(retry.dataset.retryDetail);
  });
  document.querySelectorAll("[data-drawer-compare]").forEach((button) => button.addEventListener("click", () => {
    const id = els.detailCompareButton.dataset.recordId;
    if (id) toggleCompare(id);
  }));
  els.detailOfficialLink?.addEventListener("click", () => {
    const record = state.records.find((item) => item.id === els.detailCompareButton.dataset.recordId);
    countUsage("feature", "official-link");
    if (record) countUsage("feature", `official-link|${programUsageKey(record)}`);
  });
  // 上一筆／下一筆：順序取自使用者點進來的那個清單（校系查詢、落點分析、追蹤清單各自的排序）。
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-detail], [data-detail-card], [data-placement-detail]");
    if (!trigger || els.detailDrawer.contains(trigger)) return;
    state.detailSequence = detailSequenceFrom(trigger);
  }, true);
  // 整列都能點開詳情（不只校系名稱）；詳情開著時點左邊另一列，直接換成那一筆。
  document.addEventListener("click", (event) => {
    const row = event.target.closest(".rec-row");
    if (!row || event.target.closest("button, a, input, select, label")) return;
    const trigger = row.querySelector("[data-detail]");
    if (!trigger) return;
    state.detailSequence = detailSequenceFrom(trigger);
    openDetail(trigger.dataset.detail);
  });
  els.detailPrevButton?.addEventListener("click", () => stepDetail(-1));
  els.detailNextButton?.addEventListener("click", () => stepDetail(1));
  document.addEventListener("keydown", (event) => {
    if (!state.openDetailId || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest?.("input, select, textarea, [contenteditable]")) return;
    if (event.key === "ArrowLeft") stepDetail(-1);
    else if (event.key === "ArrowRight") stepDetail(1);
    else if (event.key === "Escape") closeDrawer();
  });
  document.getElementById("closeAdvancedFiltersButton").addEventListener("click", closeAdvancedFilters);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && els.advancedFilterDrawer?.classList.contains("open")) closeAdvancedFilters();
  });
  document.addEventListener("pointerdown", (event) => {
    const advancedDrawer = els.advancedFilterDrawer;
    if (advancedDrawer?.classList.contains("open") && !advancedDrawer.contains(event.target)) closeAdvancedFilters();
    const detailDrawer = els.detailDrawer;
    // 點清單上的校系是要換一筆，不先關閉（否則會關了又開，瀏覽紀錄也會亂）。
    const switching = event.target.closest(`.rec-row, ${DETAIL_TRIGGER_SELECTOR}`);
    if (detailDrawer?.classList.contains("open") && !detailDrawer.contains(event.target) && !switching) closeDrawer();
  });
  bindPlacementEvents();
  window.addEventListener("popstate", () => {
    if (!state.pendingBack && els.advancedFilterDrawer?.classList.contains("open")) {
      // 精準篩選開啟時按「上一頁」：只關閉抽屜，不套用草稿。
      state.advancedInHistory = false;
      closeAdvancedFilters();
      return;
    }
    state.advancedInHistory = false;
    state.detailInHistory = false;
    if (state.pendingBack) {
      // 這次是關閉詳情造成的返回：畫面已是正確狀態，只補上期間延後的網址更新。
      const deferred = state.deferredSync;
      state.pendingBack = false;
      state.deferredSync = "";
      if (deferred) syncUrl({ push: deferred === "push" });
      return;
    }
    applyRoute(parseRoute(window.location?.hash));
  });
}

// 首頁直接填級分：帶進落點分析的「申請」並顯示結果。分數只留在這個頁面，不送出、不統計。
function runHomePlacement(event) {
  event.preventDefault();
  const inputs = [...document.querySelectorAll("[data-home-score]")];
  const invalid = inputs.find((input) => !input.checkValidity());
  if (invalid) { invalid.reportValidity(); return; }
  const scores = Object.fromEntries(inputs.map((input) => [input.dataset.homeScore, input.value.trim()]).filter(([, value]) => value));
  const note = document.getElementById("homeScoreNote");
  const empty = !Object.keys(scores).some((subject) => subject !== "英聽");
  if (note) { note.hidden = !empty; note.textContent = empty ? "請先填至少一科級分" : ""; }
  if (empty) { inputs[0]?.focus(); return; }
  trackEvent("home-entry/score", "首頁直接算落點");
  selectPlacementChannel("personal_application");
  state.placement.scores = scores;
  renderPlacementControls();
  setView("placement");
  showPlacementResults();
}

// 分享 18 題測驗：手機叫出系統分享選單（可選 LINE），電腦複製連結。
async function shareCuriosity(event) {
  const button = event.currentTarget;
  const url = "https://yuhsin-edu.github.io/explore/curiosity/?from=share";
  trackEvent("home-entry/share", "分享測驗");
  if (navigator.share && window.matchMedia?.("(pointer: coarse)").matches) {
    try { await navigator.share({ title: "從 18 個問題開始探索｜祐馨升學網", url }); return; }
    catch (error) { if (error?.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); }
  catch { window.prompt("複製這個連結", url); return; }
  button.textContent = "已複製";
  setTimeout(() => { button.textContent = "分享"; }, 2000);
}

function activateHomeEntry(entry) {
  trackEvent(`home-entry/${entry}`, "首頁入口");
  if (!entry) return;
  if (dataPending() && entry !== "group-explorer" && entry !== "compare-list") {
    // 資料還沒到，先切到查詢頁顯示載入中，載入完成後再套用這個入口的篩選。
    state.pendingHomeEntry = entry;
    setView(entry === "placement-entry" ? "placement" : "workbench");
    return;
  }
  if (entry === "group-explorer") {
    resetExplorerState("overview");
    setView("explorer");
    renderExplorer();
    return;
  }
  if (entry === "compare-list") {
    setView("compare");
    return;
  }
  if (entry === "quality-review") {
    setView("quality");
    return;
  }
  if (entry === "all-query") {
    state.filters.channel = "all";
    state.filters.keyword = "";
    state.linkedGroup = "";
    state.linkedCategory = "";
    els.channelFilter.value = "all";
    els.keywordInput.value = "";
    setView("workbench");
    applyFilters();
    return;
  }
  const channelMap = {
    "special-entry": "special_selection",
    "personal-apply": "personal_application",
    "tech-entry": "tech_application",
    "star-entry": "star_recommendation",
    "distribution-entry": "exam_distribution",
    "placement-entry": "placement",
  };
  const channel = channelMap[entry];
  if (entry === "placement-entry") {
    setView("placement");
    return;
  }
  if (!channel) return;
  state.filters.channel = channel;
  // 首頁入口一律從最新年度開始看。
  state.filters.year = "latest";
  state.filters.keyword = "";
  state.linkedGroup = "";
  state.linkedCategory = "";
  els.channelFilter.value = channel;
  els.keywordInput.value = "";
  setView("workbench");

  applyFilters();
}

// 首頁只先載入各管道最新一年（校系查詢預設看的），其餘年度在背景接著載入，讓第一次開啟更快。
// 特殊選才有哪些年度、特選報名門檻是哪一年，讀 data/data_years.json（tools/build_site_data.js 依實際檔案產生）；
// 讀不到時才用下面的預設值。
let SPECIAL_ADMISSION_YEARS = [116, 115, 114];
let SPECIAL_REQUIREMENTS_YEAR = 116;
let collectedRecordCount = 0;

async function loadDataYears() {
  // 這個小檔每次都向伺服器確認，其他資料檔才知道有沒有更新。
  const manifest = await fetch("./data/data_years.json", { cache: "no-cache" }).then(response => response.ok ? response.json() : null).catch(() => null);
  if (manifest?.files && typeof manifest.files === "object") DATA_FILE_VERSIONS = manifest.files;
  // 頁尾顯示全站收錄總數（tools/build_site_data.js 依資料檔計算）；讀不到時由 rebuildRecords 改用已載入的筆數。
  collectedRecordCount = Number(manifest?.totalRecords) || 0;
  Object.entries(manifest?.trendFiles || {}).forEach(([channel, name]) => {
    if (channel in TREND_FILES && /^[\w-]+\.json$/.test(name)) TREND_FILES[channel] = `./data/${name}`;
  });
  if (Array.isArray(manifest?.specialAdmissionYears) && manifest.specialAdmissionYears.length) {
    SPECIAL_ADMISSION_YEARS = manifest.specialAdmissionYears.map(Number).filter(Boolean).sort((a, b) => b - a);
  }
  if (manifest && "specialRequirementsYear" in manifest) SPECIAL_REQUIREMENTS_YEAR = Number(manifest.specialRequirementsYear) || null;
}

async function loadData() {
  await loadDataYears();
  const [records, results, groups, gsatStandards, categoryInsights, categoryRepresentatives] = await Promise.all([
    fetchRecords("latest"),
    fetchJson("./data/distribution_results.json"),
    fetchJson(`./data/group_departments.json?g=${GROUP_VERSION}`),
    fetchJson("./data/ceec_gsat_five_standard_scores.json"),
    fetchJson("./data/category_insights.json"),
    fetchJson("./data/category_representatives.json"),
  ]);
  applySieveCorrections(records);
  state.baseRecords = records;
  state.loadedYears = new Set(records.map(record => Number(record.year)));
  // 特殊選才報名門檻（依簡章人工整理）；檔案缺漏時不影響其他資料。
  state.specialRequirements = SPECIAL_REQUIREMENTS_YEAR
    ? await fetchJson(`./data/special_requirements_${SPECIAL_REQUIREMENTS_YEAR}.json`).catch(() => null)
    : null;
  // 特殊選才先載入最新一年（校系查詢預設看的），往年在背景載入。
  state.loadedSpecialYears = new Set(SPECIAL_ADMISSION_YEARS.slice(0, 1));
  state.specialItems = await fetchSpecialAdmissions([...state.loadedSpecialYears]);
  state.results = results;
  state.groups = groups;
  state.gsatStandards = gsatStandards;
  state.categoryInsights = categoryInsights;
  state.categoryRepresentatives = categoryRepresentatives;
  rebuildRecords();
}

async function fetchSpecialAdmissions(years) {
  const data = await Promise.all(years.map(year => fetchJson(`./data/special_admissions_${year}.json`)));
  const items = data.flatMap(dataset => dataset.records);
  const requirements = state.specialRequirements;
  if (requirements) items.forEach((item) => {
    const requirement = item.year === requirements.year && requirements.records[`${item.school}|${item.department}|${item.plan}`];
    if (requirement) item.requirements = { ...requirement, verifiedAt: requirements.verifiedAt };
  });
  return items;
}

// 一般校系＋特殊選才合成 state.records；已存在的特殊選才物件沿用，避免追蹤清單裡的物件失效。
function rebuildRecords() {
  const previous = new Map((state.records || []).map(record => [record.id, record]));
  const special = AdmissionCatalog.initialize(state.baseRecords, state.specialItems).map(record => previous.get(record.id) || record);
  state.records = [...state.baseRecords, ...special];
  buildRecordIndexes();
  if (els.sideRecordCount) els.sideRecordCount.textContent = `${fmt.format(collectedRecordCount || state.records.length)} 筆資料`;
}

// 等瀏覽器把目前畫面畫出來之後再繼續（背景工作不要卡住第一次顯示）。
function afterFirstPaint() {
  return new Promise(resolve => {
    if (typeof requestAnimationFrame !== "function" || typeof setTimeout !== "function") return resolve();
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });
}

// 背景載入較舊的年度；失敗時下次需要再重試。
function loadOlderYears() {
  if (state.olderYearsLoad) return state.olderYearsLoad;
  state.olderYears = "loading";
  state.olderYearsLoad = (async () => {
    const years = SPECIAL_ADMISSION_YEARS.filter(year => !state.loadedSpecialYears?.has(year));
    const [records, special, qualityReport] = await Promise.all([
      fetchRecords("rest"),
      fetchSpecialAdmissions(years),
      fetchJson("./data/apply114_quality_report.json").catch(() => null),
    ]);
    applySieveCorrections(records);
    state.baseRecords = [...state.baseRecords, ...records];
    records.forEach(record => state.loadedYears.add(Number(record.year)));
    years.forEach(year => state.loadedSpecialYears?.add(year));
    state.specialItems = [...state.specialItems, ...special];
    state.qualityReport = qualityReport;
    rebuildRecords();
    state.olderYears = "ready";
  })().catch((error) => {
    state.olderYears = "error";
    state.olderYearsLoad = null;
    throw error;
  });
  return state.olderYearsLoad;
}

// 篩選指定了還沒載入的年度（例如 114）時，先顯示載入中。
// 首頁只先載入各管道最新一年：選了較舊的年度，或落點分析要看的管道還沒有「有結果」的年度時，先顯示載入中。
function olderYearsPending() {
  if (state.olderYears === "ready" || !state.loadedYears) return false;
  if (yearNeedsOlderData(state.filters?.year, state.filters?.channel)) return true;
  const channel = state.placement?.channel;
  if (state.view === "placement" && channel && !state.records.some(record => record.channelKey === channel && !record.resultsPending)) return true;
  return yearNeedsOlderData(state.placement?.year, channel);
}

// 指定年度比某個管道（全部管道時看每個管道）的最新年度舊，那一年的資料還在背景載入。
function yearNeedsOlderData(year, channel) {
  if (!year || year === "all" || year === "latest" || !/^\d+$/.test(String(year))) return false;
  const newest = newestYearByChannel();
  const years = !channel || channel === "all" ? [...newest.values()] : [newest.get(channel) || 0];
  return years.some(latest => Number(year) < latest);
}

// 分享連結指到較舊年度的校系或年度時，先等舊年度載入完成再套用。
function routeNeedsOlderYears(route) {
  if (!state.loadedYears || state.olderYears === "ready") return false;
  if (yearNeedsOlderData(route?.filters?.year, route?.filters?.channel)) return true;
  return Boolean(route?.record) && !state.records.some(record => record.id === route.record);
}

// 舊年度到了之後，重畫用到全部資料的畫面，並保留使用者目前的選擇。
function refreshAfterOlderYears() {
  hydrateSchoolFilter();
  hydratePlacementFilters();
  applyFilters();
  renderPlacementAnalysis();
  renderExplorer();
  renderQualityReport();
  // 詳情已打開：重畫內容，讓近三年表格補上舊年度（不重新計次、保留捲動位置）。
  const record = state.openDetailId && state.records.find(item => item.id === state.openDetailId);
  if (record && (record.detailChunk === undefined || record.detailLoaded)) {
    const top = els.detailBody.scrollTop;
    els.detailBody.innerHTML = detailHtml(record, record.channelKey === "exam_distribution" ? distributionResult(record) : null);
    els.detailBody.scrollTop = top;
  }
}

function resetExplorerState(stage = "overview") {
  state.selectedExplorerStage = stage;
  state.selectedGroup = "";
  state.selectedCategory = "";
  state.linkedGroup = "";
  state.linkedCategory = "";
  state.explorerChannel = "personal_application";
  state.explorerYear = "";
  state.explorerListFilter = "";
}

function buildRecordIndexes() {
  state.techSchoolKeys = new Set();
  // 詳情頁近三年趨勢：同管道、同志願代碼的各年度資料。
  state.recordsByChannelProgram = new Map();
  state.latestYearByChannel = new Map();
  state.techRecordsByName = new Map();
  state.recordsById = null;
  state.records.forEach((record) => {
    if (record.channelKey === "tech_application") {
      const key = techNameKey(record);
      if (!state.techRecordsByName.has(key)) state.techRecordsByName.set(key, []);
      state.techRecordsByName.get(key).push(record);
    }
    // 簡章剛公告、還沒有結果的年度（resultsPending）不算「最新有結果的年度」，近三年趨勢照舊看有結果的三年。
    if (!record.resultsPending && Number(record.year) > (state.latestYearByChannel.get(record.channelKey) || 0)) state.latestYearByChannel.set(record.channelKey, Number(record.year));
    if (record.programCode && !record.specialSelection) {
      const key = `${record.channelKey}|${record.programCode}`;
      if (!state.recordsByChannelProgram.has(key)) state.recordsByChannelProgram.set(key, []);
      state.recordsByChannelProgram.get(key).push(record);
    }
    // 學群頁的「一般／科大」統計：有四技申請資料的學校算科大。
    if (record.channelKey === "tech_application") state.techSchoolKeys.add(schoolMatchKey(record.schoolName));
  });
}

// 下載網址帶版本號：data_years.json 裡有這個檔案依內容算出的版本號就用它（檔案改了才重新下載），
// 沒有時用 DATA_VERSION。其餘時間沿用瀏覽器快取，第二次開啟不必再下載整份資料。
async function fetchJson(path) {
  const separator = path.includes("?") ? "&" : "?";
  const name = path.replace(/^\.\/data\//, "").split("?")[0];
  const response = await fetch(`${path}${separator}v=${DATA_FILE_VERSIONS[name] || DATA_VERSION}`);
  if (!response.ok) {
    const error = new Error(`Cannot load ${path}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

// 部署時由 tools/build_site_data.js 產生精簡版資料，拆成
// records_core_latest.json（各管道最新一年）與 records_core_rest.json（其餘年度）。
// 本機預覽若尚未拆分，就讀完整檔，再依同樣規則切開。
let allRecordsRequest;
async function fetchRecords(part = "latest") {
  try {
    return await fetchJson(`./data/records_core_${part}.json`);
  } catch (error) {
    if (error.status !== 404) throw error;
    allRecordsRequest ||= fetchJson("./data/records_core.json").catch((failure) => {
      if (failure.status !== 404) throw failure;
      return fetchJson("./data/admissions_records.json");
    });
    const all = await allRecordsRequest;
    const newest = new Map();
    all.forEach(record => newest.set(record.channelKey, Math.max(newest.get(record.channelKey) || 0, Number(record.year) || 0)));
    return all.filter(record => (Number(record.year) === newest.get(record.channelKey)) === (part === "latest"));
  }
}

const recordDetailChunks = new Map();

function loadRecordDetail(record) {
  if (record.detailChunk === undefined || record.detailLoaded) return Promise.resolve(record);
  const chunk = record.detailChunk;
  if (!recordDetailChunks.has(chunk)) {
    const request = fetchJson(`./data/records_detail/${chunk}.json`).catch((error) => {
      recordDetailChunks.delete(chunk);
      throw error;
    });
    recordDetailChunks.set(chunk, request);
  }
  return recordDetailChunks.get(chunk).then((details) => {
    mergeRecordDetail(record, details[record.id]);
    return record;
  });
}

// 與 tools/build_site_data.js 的 merge 對應：把詳情欄位併回原本的校系物件。
function mergeRecordDetail(record, detail) {
  Object.entries(detail || {}).forEach(([key, value]) => {
    const current = record[key];
    record[key] = value && typeof value === "object" && !Array.isArray(value) && current && typeof current === "object"
      ? { ...current, ...value }
      : value;
  });
  record.detailLoaded = true;
}

// 換管道：年度照舊；選的年度這個管道沒有時，applyFilters 會改回「最新年度」。
function setWorkbenchChannel(channel) {
  state.filters.channel = channel;
  if (els.channelFilter) els.channelFilter.value = channel;
}

function updateFilter() {
  state.filters.year = els.yearFilter.value;
  setWorkbenchChannel(els.channelFilter.value);
  if (state.filters.school !== els.schoolFilter.value) state.filters.schoolScope = "all";
  state.filters.school = els.schoolFilter.value;
  state.filters.keyword = els.keywordInput.value.trim();
  renderAdvancedFilterDrawer();
  applyFilters();
}

function resetFilters() {
  state.filters = { year: "latest", channel: "all", school: "all", schoolScope: "all", region: "", quickCategory: "", dualDegreeOnly: false, keyword: "", advanced: defaultAdvancedFilters() };
  advancedFilterDraft = null;
  resetExplorerState("overview");
  els.yearFilter.value = "latest";
  els.channelFilter.value = "all";
  els.schoolFilter.value = "all";
  els.keywordInput.value = "";
  renderExplorer();
  renderAdvancedFilterDrawer();
  applyFilters();
}

function defaultAdvancedFilters() {
  return {
    excludedSubjects: [],
    subjectGroupsOpen: {},
    specialAdmissionMode: "exclude",
    identities: [],
    groups: [],
    schools: [],
  };
}

function cloneAdvancedFilters(filters = defaultAdvancedFilters()) {
  return {
    excludedSubjects: [...(filters.excludedSubjects || [])],
    subjectGroupsOpen: { ...(filters.subjectGroupsOpen || {}) },
    specialAdmissionMode: filters.specialAdmissionMode || "exclude",
    identities: [...(filters.identities || [])],
    groups: [...(filters.groups || [])],
    schools: [...(filters.schools || [])],
  };
}

function currentAdvancedFilters() {
  if (!state.filters.advanced) state.filters.advanced = defaultAdvancedFilters();
  state.filters.advanced.excludedSubjects ||= [];
  state.filters.advanced.subjectGroupsOpen ||= {};
  state.filters.advanced.specialAdmissionMode ||= "exclude";
  state.filters.advanced.identities ||= [];
  state.filters.advanced.groups ||= [];
  state.filters.advanced.schools ||= [];
  return state.filters.advanced;
}

function openAdvancedFilters() {
  advancedFilterDraft = cloneAdvancedFilters(currentAdvancedFilters());
  advancedSubjectTab = ""; // 每次打開都從外面選的管道開始
  // 學類、學校細項與雙聯存在外面的快速篩選欄位（網址也帶得到），精準篩選先拿一份草稿來改，按套用才寫回。
  const target = quickFilterTarget();
  state.quickDraft = {
    schoolScope: target.schoolScope || "all",
    quickCategory: target.quickCategory || "",
    dualDegreeOnly: Boolean(target.dualDegreeOnly),
    tab: state.quickDraft?.tab || "",
    // 入學管道以精準篩選裡選的為主（落點分析用自己的管道，不在這裡選）。
    channel: state.view === "placement" ? "" : (state.filters.channel || "all"),
  };
  // 舊版精準篩選選的學校，改成學校清單裡的一項。
  for (const name of advancedFilterDraft.schools || []) {
    if (!shortcutList(state.quickDraft.schoolScope).includes(`school:${name}`)) {
      state.quickDraft.schoolScope = toggleShortcutValue(state.quickDraft.schoolScope, `school:${name}`, "all");
    }
  }
  advancedFilterDraft.schools = [];
  renderAdvancedFilterDrawer();
  const wasOpen = Boolean(els.advancedFilterDrawer?.classList?.contains?.("open"));
  els.advancedFilterDrawer?.classList.add("open");
  els.advancedFilterDrawer?.setAttribute("aria-hidden", "false");
  // 新增一筆瀏覽紀錄，手機按「上一頁」先關閉精準篩選，不會離開頁面。
  const win = globalThis.window;
  if (!wasOpen && !state.advancedInHistory && !state.pendingBack && win?.history?.pushState && win.location) {
    win.history.pushState(null, "", win.location.href);
    state.advancedInHistory = true;
  }
}

function quickFilterTarget() {
  return state.view === "placement" ? state.placement : state.filters;
}

// 已套用的管道：落點分析看自己的管道，查詢校系看外面下拉（和精準篩選同步）。
function appliedChannel() {
  return state.view === "placement" ? state.placement?.channel : state.filters?.channel;
}

// 精準篩選裡正在選的管道（還沒按套用）。
function draftChannel() {
  if (state.view === "placement") return state.placement?.channel;
  return state.quickDraft?.channel || state.filters?.channel || "all";
}

const ADVANCED_CHANNEL_OPTIONS = [
  ["all", "全部"],
  ["personal_application", "個申"],
  ["star_recommendation", "繁星"],
  ["exam_distribution", "分發"],
  ["special_selection", "特選"],
  ["tech_application", "四技"],
];

// 外面只留公立、私立、頂大；其餘學校細項在精準篩選裡。
// 身分只看個申：外面選了繁星、分發、四技、特選時，精準篩選不顯示身分這排，已選的身分也先不套用。
function identityApplies(channel = appliedChannel()) {
  return !channel || channel === "all" || channel === "personal_application";
}

// 其他條件「身分」：選自己的身分，列出這個身分可用的個人申請機會（只看個申：只有個申資料寫明名額種類）。多選是「或」。
const IDENTITY_OPTIONS = [
  ["經濟弱勢", "低收入戶、中低收入戶、特殊境遇家庭：弱勢專屬組（希望組、成星等）、願景計畫外加名額、扶弱措施（只看個人申請）"],
  ["原住民", "有原住民外加名額的校系（只看個人申請）"],
  ["離島", "有離島生外加名額的校系（只看個人申請）"],
  // 116 年簡章：臺大希望、陽明交大屯蒙、中央向日葵另有家庭所得上限（弱勢新住民）；臺師大晨光、政大政星、高醫薪火、馬偕薪傳沒有所得限制。
  ["新住民", "簡章寫明收新住民子女的弱勢專屬組（只看個人申請）。臺大希望組、陽明交大屯蒙、中央向日葵另有家庭所得上限；臺師大晨光限父或母原籍為開發中國家"],
];

// 精準篩選「學校」分兩區：學校類型（一群學校）放上面，其餘是個別學校。
const SCHOOL_GROUP_SCOPES = ["top", "central", "medical", "teacher", "tech", "military"];

// 不是學類、而是招生方式的按鈕：放在精準篩選「其他條件」（雙聯另由 dualDegreeOnly 判斷），和學類是「且」的關係（見 quickCategoriesMatch）。
// 唯一例外是「不分系」：本身就代表入學後再選系，單獨篩選，和學類是「或」。
const SPECIAL_PROGRAM_CATEGORIES = [
  ["APCS", "APCS", "APCS 組，或篩選、檢定有採計 APCS 的校系"],
  ["全英語授課", "全英語", "全英語學士班、英語專班、國際學士學位學程"],
  ["公費生", "公費生", "公費生招生組別：醫學系公費、師資培育公費、連江公費等"],
  ["不分系", "不分系", "全校不分系、學院不分系，以及臺大希望組、成大成星等跨系招生組：入學後再選系。這顆單獨篩選，不和學類同時成立"],
];

// 精準篩選「學類」兩層：先選領域，下面依序列出領域內全部學類（不分組）；分組鍵對應 index.html 的 data-hot-tab／data-hot-panel。
const CATEGORY_DOMAINS = [
  ["stem", "理工", ["electrical-cs", "engineering", "science"]],
  ["bio-med", "醫藥生科", ["medicine", "medical-tech", "life-science"]],
  ["business", "商管", ["business"]],
  ["humanities", "人文社會", ["law-politics", "social", "education", "humanities"]],
  ["arts", "藝術傳播", ["communication", "arts"]],
];

function schoolDetailScopes() {
  return [
    ["top", "頂大", "台大、清大、交大、成大、政大（和外面的頂大是同一個條件）"],
    ["ntu", "台大"], ["nthu", "清大"], ["nycu", "交大"], ["ncku", "成大"], ["nccu", "政大"],
    ["ntnu", "師大"], ["ntpu", "北大"], ["ncu", "中央"], ["nchu", "中興"], ["nsysu", "中山"], ["ccu", "中正"],
    ["ntust", "台科"], ["ntut", "北科"], ["scu", "東吳"], ["fju", "輔大"], ["tku", "淡江"], ["fcu", "逢甲"], ["thu", "東海"],
    ["central", "中字輩", "中央、中興、中山、中正"], ["medical", "醫大", "北醫、中山醫、中國醫、高醫、馬偕醫、國防醫"],
    ["teacher", "師範", "彰師、高師與教育大學（不含臺師大）"], ["tech", "科大", "四技申請的科技大學與技術學院"], ["military", "軍校", "國防大學、國防醫學大學"],
  ];
}

// 學類按鈕的顯示名稱（取自精準篩選的學類分頁）。
function quickCategoryLabel(value) {
  const template = globalThis.document?.getElementById?.("categoryTabsTemplate");
  const button = [...(template?.content?.querySelectorAll?.("[data-placement-popular-category]") || [])]
    .find((item) => item.dataset.placementPopularCategory === value);
  const special = SPECIAL_PROGRAM_CATEGORIES.find(([key]) => key === value);
  return button?.textContent.trim() || special?.[1] || value;
}

// 精準篩選摘要也列出學類、學校細項與雙聯：這些在外面已經沒有按鈕可看。
function quickFilterSummaryParts(filters) {
  if (!filters) return [];
  const hot = ["資訊工程學類", "電機工程學類", "財經", "企業管理學類", "醫學學類", "物理治療學類", "機械工程學類", "心理學類", "法律學類", "英語文學類"];
  const labels = new Map(schoolDetailScopes().map(([key, label]) => [key, label]));
  const parts = shortcutList(filters.quickCategory).filter((value) => !hot.includes(value)).map(quickCategoryLabel);
  shortcutList(filters.schoolScope).forEach((scope) => {
    if (scope.startsWith("school:")) parts.push(scope.slice(7));
    else if (labels.has(scope) && scope !== "top") parts.push(labels.get(scope)); // 頂大外面就看得到
  });
  if (filters.dualDegreeOnly) parts.push("雙聯");
  return parts;
}

// 學校搜尋：認得「台／臺」與簡稱（成大＝國立成功大學：字依序出現即可），也可以打學校代碼。
function schoolSearchResults(query, exclude = []) {
  const q = String(query || "").replace(/\s+/g, "").replace(/台/g, "臺");
  if (!q) return [];
  const scored = [];
  for (const school of AdmissionCatalog.schoolOptions()) {
    if (exclude.includes(school.name)) continue;
    const name = school.name.replace(/台/g, "臺");
    let score = -1;
    const at = name.indexOf(q);
    if (at >= 0) score = at;
    else if (school.code && String(school.code).startsWith(q)) score = 0;
    else {
      let from = 0;
      let first = -1;
      let last = -1;
      for (const char of q) {
        const index = name.indexOf(char, from);
        if (index < 0) { first = -1; break; }
        if (first < 0) first = index;
        last = index;
        from = index + 1;
      }
      if (first >= 0) score = 100 + (last - first) * 2 + first;
    }
    if (score >= 0) scored.push([score, school]);
  }
  return scored.sort((a, b) => a[0] - b[0] || String(a[1].code).localeCompare(String(b[1].code))).slice(0, 8).map(([, school]) => school);
}

function clearOuterSchoolFilters(advanced) {
  // 套用精準篩選時，只有選了學校或學群，才清掉外部同一維度的捷徑，避免條件交集互相排除；
  // 只排除科目或改招生類型時，外面的地區、學類捷徑照樣保留。
  const clearSchools = advanced.schools.length > 0;
  const clearGroups = advanced.groups.length > 0;
  if (state.view === "placement") {
    if (clearSchools) Object.assign(state.placement, { school: "all", schoolScope: "all", region: "", schoolOwnership: "all", topUniversityOnly: false });
    if (clearGroups) Object.assign(state.placement, { quickCategory: "", dualDegreeOnly: false, groups: [], categories: [] });
    hydratePlacementResultFilters();
  } else {
    if (clearSchools) {
      Object.assign(state.filters, { school: "all", schoolScope: "all", region: "" });
      if (els.schoolFilter) els.schoolFilter.value = "all";
    }
    if (clearGroups) {
      Object.assign(state.filters, { quickCategory: "", dualDegreeOnly: false });
      state.linkedGroup = "";
      state.linkedCategory = "";
    }
  }
}

function closeAdvancedFilters() {
  advancedFilterDraft = null;
  els.advancedFilterDrawer?.classList.remove("open");
  els.advancedFilterDrawer?.setAttribute("aria-hidden", "true");
  const win = globalThis.window;
  if (state.advancedInHistory && win?.history?.back) {
    state.advancedInHistory = false;
    state.pendingBack = true;
    win.history.back();
  }
}

function renderAdvancedFilterSummary() {
  const text = advancedFilterSummaryText();
  // 從十八學群帶過來的學群／學類也是篩選條件，要讓學生看得到、也能單獨移除。
  const linked = [state.linkedGroup, state.linkedCategory && displayCategoryName(state.linkedCategory)].filter(Boolean).join("／");
  for (const summary of [els.advancedFilterSummary, els.placementAdvancedFilterSummary]) {
    if (!summary) continue;
    const linkedHtml = linked && summary === els.advancedFilterSummary
      ? `<span>十八學群</span><strong>${escapeHtml(linked)}</strong><button class="text-link-button" type="button" data-clear-linked-group>移除</button>`
      : "";
    const advancedHtml = text ? `<span>精準篩選</span><strong>${escapeHtml(text)}</strong>` : "";
    summary.classList.toggle("active", Boolean(linkedHtml || advancedHtml));
    summary.innerHTML = linkedHtml + advancedHtml;
  }
}

function advancedFilterSummaryText() {
  const advanced = currentAdvancedFilters();
  const parts = [];
  // 只列出目前管道會用到的不採計設定；其他管道的設定保留但不顯示。
  const active = activeExcludedSubjects(advanced.excludedSubjects, appliedChannel());
  if (active.length) parts.push(`不採計 ${active.map((value) => value.replace(":", "")).join("、")}`);
  if (advanced.specialAdmissionMode === "include") parts.push("含特殊組");
  if (advanced.specialAdmissionMode === "only") parts.push("特殊身分組");
  if (advanced.identities?.length && identityApplies()) parts.push(...advanced.identities);
  if (advanced.groups.length) parts.push(...advanced.groups);
  if (advanced.schools.length) parts.push(...advanced.schools);
  parts.push(...quickFilterSummaryParts(quickFilterTarget()));
  return parts.join("｜");
}

function activeExcludedSubjects(values = [], channel = "all") {
  const tab = ADVANCED_EXCLUDE_TABS.find((item) => item.channel === channel);
  if (!channel || channel === "all") return values;
  if (!tab) return [];
  return values.filter((value) => !/^(個申|繁星|分發|特選):/.test(value) || value.startsWith(`${tab.key}:`));
}

function renderAdvancedFilterDrawer() {
  if (!els.advancedFilterBody) return;
  const advanced = advancedFilterDraft || currentAdvancedFilters();
  const quick = state.quickDraft || { schoolScope: "all", quickCategory: "", dualDegreeOnly: false };
  const scopes = shortcutList(quick.schoolScope);
  const pickedSchools = scopes.filter((scope) => scope.startsWith("school:")).map((scope) => scope.slice(7));
  const chip = (attr, value, label, on, title = "") => `<button type="button" class="advanced-chip ${on ? "active" : ""}" ${attr}="${escapeAttr(value)}" aria-pressed="${on}"${title ? ` title="${escapeAttr(title)}"` : ""}>${escapeHtml(label)}</button>`;
  const scrollTop = els.advancedFilterBody.scrollTop;
  const channel = draftChannel();
  const subjectHtml = advancedSubjectGroupsHtml(advanced, channel);
  els.advancedFilterBody.innerHTML = `
    ${state.view === "placement" ? "" : `<section class="advanced-section">
      <div class="advanced-section-head">
        <h3>入學管道</h3>
      </div>
      <div class="advanced-chip-row advanced-channel-row">
        ${ADVANCED_CHANNEL_OPTIONS.map(([value, label]) => chip("data-advanced-channel", value, label, channel === value)).join("")}
      </div>
    </section>`}
    <section class="advanced-section">
      <div class="advanced-section-head">
        <h3>學類</h3>
        <span>可複選</span>
      </div>
      <div class="advanced-category-tabs" id="advancedCategoryTabs"></div>
    </section>
    <section class="advanced-section">
      <div class="advanced-section-head">
        <h3>學校</h3>
      </div>
      <div class="advanced-chip-row advanced-school-groups">
        ${schoolDetailScopes().filter(([key]) => SCHOOL_GROUP_SCOPES.includes(key)).map(([key, label, title]) => chip("data-advanced-scope", key, label, scopes.includes(key), title)).join("")}
      </div>
      <div class="advanced-chip-row advanced-school-picks">
        ${schoolDetailScopes().filter(([key]) => !SCHOOL_GROUP_SCOPES.includes(key)).map(([key, label, title]) => chip("data-advanced-scope", key, label, scopes.includes(key), title)).join("")}
      </div>
      <div class="advanced-school-search">
        <input id="advancedSchoolSearch" type="search" autocomplete="off" placeholder="搜尋其他學校，例如：長庚、銘傳、001" aria-label="搜尋學校">
        <div class="advanced-school-results" id="advancedSchoolResults" role="listbox" aria-label="學校搜尋結果"></div>
      </div>
      ${pickedSchools.length ? `<div class="advanced-current advanced-school-selection">${pickedSchools.map((name) => `<button type="button" class="advanced-current-chip" data-remove-advanced-school="${escapeAttr(name)}" aria-label="移除 ${escapeAttr(name)}">${escapeHtml(name)} ×</button>`).join("")}</div>` : ""}
    </section>
    ${subjectHtml ? `<section class="advanced-section">
      <div class="advanced-section-head">
        <h3>不採計項目</h3>
      </div>
      ${subjectHtml}
    </section>` : ""}
    <section class="advanced-section">
      <div class="advanced-section-head">
        <h3>其他條件</h3>
      </div>
      <div class="advanced-subject-table">
        <div class="advanced-condition-grid">
          <span class="advanced-row-label">特色</span>
          ${SPECIAL_PROGRAM_CATEGORIES.slice(0, 2).map(([value, label, title]) => chip("data-advanced-program", value, label, shortcutList(quick.quickCategory).includes(value), title)).join("")}
          ${chip("data-advanced-dual", "1", "雙聯", Boolean(quick.dualDegreeOnly), "海外雙聯／雙學士招生學程，以及入學後可申請雙聯的科系")}
          ${SPECIAL_PROGRAM_CATEGORIES.slice(2).map(([value, label, title]) => chip("data-advanced-program", value, label, shortcutList(quick.quickCategory).includes(value), title)).join("")}
        </div>
        ${identityApplies(channel) ? `<div class="advanced-condition-grid">
          <span class="advanced-row-label">身分</span>
          ${IDENTITY_OPTIONS.map(([value, title]) => chip("data-special-identity", value, value, (advanced.identities || []).includes(value), title)).join("")}
        </div>` : ""}
      </div>
    </section>
    <div class="advanced-drawer-actions">
      <button class="ghost-button" id="clearAdvancedFiltersButton">清除篩選</button>
      <button class="solid-button" id="applyAdvancedFiltersButton">套用篩選</button>
    </div>
  `;
  mountAdvancedCategoryTabs(quick);
  els.advancedFilterBody.scrollTop = scrollTop;
  bindAdvancedFilterEvents();
}

// 學類分頁沿用原本快速篩選的分頁與按鈕，一次顯示一個分頁；分頁上的小點表示裡面有已選學類。
function mountAdvancedCategoryTabs(quick) {
  const host = els.advancedFilterBody.querySelector("#advancedCategoryTabs");
  const template = globalThis.document?.getElementById?.("categoryTabsTemplate");
  if (!host || !template) return;
  host.appendChild(template.content.cloneNode(true));
  host.querySelectorAll(".placement-popular-label").forEach((label) => label.remove());
  const selected = shortcutList(quick.quickCategory);
  host.querySelectorAll("[data-placement-popular-category]").forEach((button) => {
    const on = selected.includes(button.dataset.placementPopularCategory);
    button.classList.toggle("active", on);
    button.setAttribute("aria-pressed", String(on));
  });
  // 不顯示分頁列與分組名稱：領域內的學類依序排成一整片，領域旁顯示已選幾項。
  const counts = {};
  host.querySelectorAll("[data-hot-tab]").forEach((tab) => {
    const key = tab.dataset.hotTab;
    counts[key] = host.querySelectorAll(`[data-hot-panel="${key}"] .placement-chip.active`).length;
  });
  host.querySelector(".hot-tab-row")?.remove();
  host.insertAdjacentHTML("afterbegin", `<div class="advanced-domain-row" role="tablist" aria-label="學類領域">${CATEGORY_DOMAINS.map(([key, label, tabs]) => {
    const count = tabs.reduce((sum, tab) => sum + (counts[tab] || 0), 0);
    return `<button type="button" class="advanced-domain" role="tab" data-category-domain="${key}" aria-selected="false">${escapeHtml(label)}${count ? `<b class="advanced-count">${count}</b>` : ""}</button>`;
  }).join("")}</div>`);
  const picked = CATEGORY_DOMAINS.find(([, , tabs]) => tabs.some((tab) => counts[tab]));
  showAdvancedCategoryDomain(host, CATEGORY_DOMAINS.some(([key]) => key === quick.tab) ? quick.tab : (picked || CATEGORY_DOMAINS[0])[0]);
}

// 顯示某個領域裡所有分組的學類。
function showAdvancedCategoryDomain(host, domainKey) {
  if (!host) return;
  const domain = CATEGORY_DOMAINS.find(([key]) => key === domainKey) || CATEGORY_DOMAINS[0];
  host.querySelectorAll("[data-category-domain]").forEach((button) => {
    const current = button.dataset.categoryDomain === domain[0];
    button.classList.toggle("is-current", current);
    button.setAttribute("aria-selected", String(current));
  });
  host.querySelectorAll("[data-hot-panel]").forEach((panel) => { panel.hidden = !domain[2].includes(panel.dataset.hotPanel); });
}

function advancedDraft() {
  return advancedFilterDraft || (advancedFilterDraft = cloneAdvancedFilters(currentAdvancedFilters()));
}

function renderSchoolSearchResults() {
  const input = els.advancedFilterBody.querySelector("#advancedSchoolSearch");
  const box = els.advancedFilterBody.querySelector("#advancedSchoolResults");
  if (!input || !box) return;
  const picked = shortcutList(state.quickDraft?.schoolScope).filter((scope) => scope.startsWith("school:")).map((scope) => scope.slice(7));
  // 上面已有按鈕的個別學校（台大、成大……）不再出現在搜尋結果，避免重複選。
  const chipKeys = schoolDetailScopes().map(([key]) => key).filter((key) => !SCHOOL_GROUP_SCOPES.includes(key));
  const results = schoolSearchResults(input.value, picked)
    .filter((school) => !chipKeys.some((key) => placementSchoolScopeAllows({ schoolName: school.name }, key)));
  box.innerHTML = results.map((school) => `<button type="button" class="advanced-school-option" role="option" data-add-advanced-school="${escapeAttr(school.name)}"><span>${escapeHtml(school.code || "")}</span>${escapeHtml(school.name)}</button>`).join("")
    || (input.value.trim() ? `<p class="advanced-empty">找不到符合的學校</p>` : "");
  box.querySelectorAll("[data-add-advanced-school]").forEach((button) => {
    button.addEventListener("click", () => {
      const draft = state.quickDraft;
      draft.schoolScope = toggleShortcutValue(draft.schoolScope, `school:${button.dataset.addAdvancedSchool}`, "all");
      renderAdvancedFilterDrawer();
      els.advancedFilterBody.querySelector("#advancedSchoolSearch")?.focus();
    });
  });
}

function bindAdvancedFilterEvents() {
  const body = els.advancedFilterBody;
  body.querySelectorAll("[data-advanced-channel]").forEach((button) => {
    button.addEventListener("click", () => {
      state.quickDraft.channel = button.dataset.advancedChannel;
      advancedSubjectTab = "";
      renderAdvancedFilterDrawer();
    });
  });
  body.querySelectorAll("[data-advanced-subject-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      advancedSubjectTab = button.dataset.advancedSubjectTab;
      renderAdvancedFilterDrawer();
    });
  });
  body.querySelectorAll("[data-advanced-subject]").forEach((button) => {
    button.addEventListener("click", () => {
      const advanced = advancedDraft();
      const subject = button.dataset.advancedSubject;
      advanced.excludedSubjects = advanced.excludedSubjects.includes(subject)
        ? advanced.excludedSubjects.filter((item) => item !== subject)
        : [...advanced.excludedSubjects, subject];
      renderAdvancedFilterDrawer();
    });
  });
  body.querySelectorAll("[data-category-domain]").forEach((button) => {
    button.addEventListener("click", () => {
      state.quickDraft.tab = button.dataset.categoryDomain;
      showAdvancedCategoryDomain(body.querySelector("#advancedCategoryTabs"), button.dataset.categoryDomain);
    });
  });
  body.querySelectorAll("[data-advanced-program]").forEach((button) => {
    button.addEventListener("click", () => {
      state.quickDraft.quickCategory = toggleShortcutValue(state.quickDraft.quickCategory, button.dataset.advancedProgram);
      renderAdvancedFilterDrawer();
    });
  });
  body.querySelectorAll("#advancedCategoryTabs [data-placement-popular-category]").forEach((button) => {
    button.addEventListener("click", () => {
      state.quickDraft.quickCategory = toggleShortcutValue(state.quickDraft.quickCategory, button.dataset.placementPopularCategory);
      renderAdvancedFilterDrawer();
    });
  });
  body.querySelectorAll("[data-advanced-scope]").forEach((button) => {
    button.addEventListener("click", () => {
      state.quickDraft.schoolScope = toggleShortcutValue(state.quickDraft.schoolScope, button.dataset.advancedScope, "all");
      renderAdvancedFilterDrawer();
    });
  });
  body.querySelector("[data-advanced-dual]")?.addEventListener("click", () => {
    state.quickDraft.dualDegreeOnly = !state.quickDraft.dualDegreeOnly;
    renderAdvancedFilterDrawer();
  });
  body.querySelector("#advancedSchoolSearch")?.addEventListener("input", renderSchoolSearchResults);
  body.querySelector("#advancedSchoolSearch")?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    body.querySelector("[data-add-advanced-school]")?.click();
  });
  body.querySelectorAll("[data-remove-advanced-school]").forEach((button) => {
    button.addEventListener("click", () => {
      state.quickDraft.schoolScope = toggleShortcutValue(state.quickDraft.schoolScope, `school:${button.dataset.removeAdvancedSchool}`, "all");
      renderAdvancedFilterDrawer();
    });
  });
  // 身分：可複選。
  body.querySelectorAll("[data-special-identity]").forEach((button) => {
    button.addEventListener("click", () => {
      const draft = advancedDraft();
      const value = button.dataset.specialIdentity;
      draft.identities = (draft.identities || []).includes(value) ? draft.identities.filter((item) => item !== value) : [...(draft.identities || []), value];
      renderAdvancedFilterDrawer();
    });
  });
  body.querySelector("#clearAdvancedFiltersButton")?.addEventListener("click", () => {
    advancedFilterDraft = defaultAdvancedFilters();
    // 只清精準篩選裡的條件；外面的公立、私立、地區照樣保留（頂大在精準篩選裡也有，一起清掉）。
    const outer = shortcutList(state.quickDraft?.schoolScope).filter((scope) => ["public", "private"].includes(scope));
    // 管道不算篩選條件，清除時保留目前選的管道。
    state.quickDraft = { schoolScope: outer.join(",") || "all", quickCategory: "", dualDegreeOnly: false, tab: state.quickDraft?.tab || "", channel: state.quickDraft?.channel || "" };
    renderAdvancedFilterDrawer();
  });
  body.querySelector("#applyAdvancedFiltersButton")?.addEventListener("click", () => {
    state.filters.advanced = cloneAdvancedFilters(advancedFilterDraft || currentAdvancedFilters());
    clearOuterSchoolFilters(state.filters.advanced);
    if (state.quickDraft) {
      const { schoolScope, quickCategory, dualDegreeOnly, channel } = state.quickDraft;
      Object.assign(quickFilterTarget(), { schoolScope, quickCategory, dualDegreeOnly, school: "all" });
      // 精準篩選裡選的管道寫回外面的下拉選單（走和外面改下拉一樣的流程，例如特選切到最新年度）。
      if (state.view !== "placement" && channel) setWorkbenchChannel(channel);
    }
    closeAdvancedFilters();
    applyFilters();
    if (state.view === "placement") { renderPlacementControls(); renderPlacementAnalysis(); }
  });
}

// 依目前管道列出可選科目；全部管道時合併成一排。按鈕只寫科目名稱。
// 不採計項目預設開在外面選的管道；全部管道（或四技）時開在個申。
let advancedSubjectTab = "";
function currentAdvancedSubjectTab(channel = draftChannel()) {
  if (ADVANCED_EXCLUDE_TABS.some((tab) => tab.key === advancedSubjectTab)) return advancedSubjectTab;
  return (ADVANCED_EXCLUDE_TABS.find((tab) => tab.channel === channel) || ADVANCED_EXCLUDE_TABS[0]).key;
}

// 管道選「全部」才有四個分頁；選了某個管道就只顯示那個管道；四技沒有可選項目，整區不顯示。
function advancedSubjectGroupsHtml(advanced, channel = draftChannel()) {
  const single = ADVANCED_EXCLUDE_TABS.find((item) => item.channel === channel);
  if (channel && channel !== "all" && !single) return "";
  const current = single ? single.key : currentAdvancedSubjectTab(channel);
  const tab = ADVANCED_EXCLUDE_TABS.find((item) => item.key === current);
  const chosen = advanced.excludedSubjects || [];
  const tabs = ADVANCED_EXCLUDE_TABS.map((item) => {
    const count = chosen.filter((value) => value.startsWith(`${item.key}:`)).length;
    return `<button type="button" class="advanced-domain ${item.key === current ? "is-current" : ""}" role="tab" aria-selected="${item.key === current}" data-advanced-subject-tab="${item.key}" title="${escapeAttr(item.hint)}">${item.key}${count ? `<b class="advanced-count">${count}</b>` : ""}</button>`;
  }).join("");
  // 一列一排、不換行：列名＋最多 7 顆等寬按鈕，排成表格。說明只放在分頁的 title。
  const rows = tab.rows.map(([label, items]) => `
    <div class="advanced-subject-grid">
      <span class="advanced-row-label">${escapeHtml(label)}</span>
      ${items.map((item) => {
        const value = `${tab.key}:${item}`;
        const on = chosen.includes(value);
        return `<button type="button" class="advanced-chip ${on ? "active" : ""}" data-advanced-subject="${escapeAttr(value)}" aria-pressed="${on}">${escapeHtml(item)}</button>`;
      }).join("")}
    </div>`).join("");
  return `${single ? "" : `<div class="advanced-domain-row" role="tablist" aria-label="入學管道">${tabs}</div>`}<div class="advanced-subject-table">${rows}</div>`;
}

function advancedSchoolOptions() {
  return AdmissionCatalog.schoolOptions();
}

function advancedGroupNames() {
  return [...new Set(state.groups.map((row) => row.groupName).filter((name) => name && name !== "跨領域"))]
    .sort((a, b) => {
      if (a === "不分系學群") return 1;
      if (b === "不分系學群") return -1;
      return a.localeCompare(b, "zh-Hant");
    });
}

function advancedCategoryNames(groupName = "") {
  return [...new Set(state.groups
    .filter((row) => !groupName || row.groupName === groupName)
    .map((row) => row.categoryName)
    .filter(Boolean))]
    .sort((a, b) => displayCategoryName(a).localeCompare(displayCategoryName(b), "zh-Hant"));
}

function recordMatchesAdvancedFilters(record) {
  const advanced = state.filters.advanced || {
    excludedSubjects: [],
    specialAdmissionMode: "exclude",
    groups: [],
    schools: [],
  };
  if (advanced.schools?.length && !advanced.schools.includes(record.schoolFilterName || record.schoolName)) return false;
  // 選了快速篩選的「跨系招生組」，就是要看這些特殊招生組：預設的「排除特殊組」改為包含。
  const wantsCrossRecruitment = [state.filters?.quickCategory, state.placement?.quickCategory]
    .some((value) => String(value || "").split(",").some((item) => item === "跨系招生組" || item === "不分系"));
  const specialMode = advanced.specialAdmissionMode || "exclude";
  // 選了身分：只看個申裡這個身分可用的機會；弱勢專屬組由身分決定要不要列出。
  if (advanced.identities?.length && identityApplies()) {
    if (!identityOpportunityMatches(record, advanced.identities)) return false;
  } else if (!specialAdmissionModeAllows(record, wantsCrossRecruitment && specialMode === "exclude" ? "include" : specialMode)) return false;
  // 排除科目＝這科不拿來篩選／比序／採計；只有檢定門檻（例如均標）或二階採計的校系仍保留。
  // 術科、英聽、在校排名本身就是條件，選了就排除有這項要求的校系。
  // 設定存成「管道:項目」，只套用在該管道的校系；沒有前綴的舊設定套用全部管道。特選看甄選方式。
  const channelOf = { 個申: "personal_application", 繁星: "star_recommendation", 分發: "exam_distribution", 特選: "special_selection" };
  const excluded = new Set();
  for (const value of advanced.excludedSubjects || []) {
    const [, prefix = "", item = value] = /^(個申|繁星|分發|特選):(.+)$/.exec(value) || [];
    if (prefix && channelOf[prefix] !== record.channelKey) continue;
    if (prefix === "特選") {
      const method = { 面試: /口試|面試|面談/, 筆試: /筆試|紙筆|學科測驗|能力測驗/, 實作: /實作|術科|實際操作/ }[item];
      if (method?.test(String(record.specialSelection?.exam || ""))) return false;
      continue;
    }
    const subject = advancedSubjectKey(item);
    if (subject) excluded.add(subject);
  }
  if (excluded.size) {
    let ranked = null;
    let required = null;
    for (const subject of excluded) {
      const strict = ["術科", "英聽", "在校"].includes(subject);
      const subjects = strict ? (required ||= recordSubjectKeys(record)) : (ranked ||= recordRankedSubjectKeys(record));
      if (subjects.has(subject)) return false;
    }
  }
  const needles = cachedGroupNeedles(advanced.groups || []);
  if (needles.size && !matchesGroup(record, needles)) return false;
  return true;
}

// 實際拿來篩選、比序或採計分數的科目（不含只有檢定門檻的科目）。
// 個申：有篩選倍率（含合併篩選）；四技：一階加權科目；繁星：分發比序；分發：採計科目。
function recordRankedSubjectKeys(record) {
  const subjects = new Set();
  const addText = (value) => advancedSubjectKeysFromText(value).forEach((subject) => subjects.add(subject));
  const hasNumber = (value) => /\d/.test(String(value ?? ""));
  switch (record.channelKey) {
    case "personal_application":
      (record.cacDetail?.screeningSubjects || []).forEach((item) => { if (hasNumber(item.screening_multiplier)) addText(item.subject); });
      (record.applySieveResult?.rankedItems || []).forEach((item) => (item.subjects || []).forEach(addText));
      (record.applySieveResult?.sieveResultItems || []).forEach((item) => (item.subjects || []).forEach(addText));
      break;
    case "star_recommendation":
      (record.cacDetail?.distributionOrder || []).forEach(addText);
      (record.starAdmissionResult?.distributionStandards || []).forEach((item) => addText(item.item));
      break;
    case "tech_application":
    case "exam_distribution":
      (record.weightedSubjects || []).forEach((item) => { if (!item.weight || hasNumber(item.weight)) addText(item.subject || item.raw); });
      if (!record.weightedSubjects?.length) addText(record.weightedSubjectsText);
      break;
    default:
      return recordSubjectKeys(record);
  }
  return subjects;
}

function recordSubjectKeys(record) {
  const subjects = new Set();
  const add = (value) => {
    const subject = advancedSubjectKey(value);
    if (subject) subjects.add(subject);
  };
  const addText = (value) => {
    advancedSubjectKeysFromText(value).forEach((subject) => subjects.add(subject));
  };
  (record.cacDetail?.screeningSubjects || []).forEach((item) => add(item.subject));
  (record.cacDetail?.testRequirements || []).forEach((item) => add(item.subject));
  (record.starAdmissionResult?.testRequirements || []).forEach((item) => add(item.subject));
  (record.starAdmissionResult?.distributionStandards || []).forEach((item) => addText(item.item));
  (record.cacDetail?.distributionOrder || []).forEach(addText);
  (record.weightedSubjects || []).forEach((item) => add(item.subject || item.raw));
  (record.applySieveResult?.rankedItems || []).forEach((item) => (item.subjects || []).forEach(add));
  (record.applySieveResult?.sieveResultItems || []).forEach((item) => (item.subjects || []).forEach(add));
  addText(record.applySieveResult?.sieveResultStandard);
  addText(record.applySieveResult?.sieveResultRaw);
  addText(record.weightedSubjectsText);
  addText(record.testRequirementStandard);
  if (record.examRequired === "是") subjects.add("術科");
  if (record.starRankStandard?.academicRankPercentileStandard) subjects.add("在校");
  return subjects;
}

function advancedSubjectKeysFromText(value) {
  const text = String(value || "").replace(/\s+/g, "");
  if (!text) return [];
  const subjects = [];
  [
    "國文", "英文", "數學A", "數A", "數學B", "數B", "數學甲", "數甲", "數學乙", "數乙",
    "社會", "自然", "英聽", "歷史", "地理", "公民與社會", "公民", "物理", "化學", "生物",
    "術科", "在校學業", "在校", "國語文學業", "英語文學業", "數學學業", "歷史學業",
    "地理學業", "公民與社會學業", "物理學業", "化學學業", "生物學業",
  ].forEach((subject) => {
    if (text.includes(subject)) {
      const key = advancedSubjectKey(subject);
      if (key && !subjects.includes(key)) subjects.push(key);
    }
  });
  return subjects;
}

function advancedSubjectKey(subject) {
  const text = String(subject || "").replace(/\s+/g, "");
  if (!text || text === "--" || text === "---") return "";
  if (/國文|國語文/.test(text)) return text.includes("學業") ? "在校" : "國文";
  if (/英文|英語文/.test(text)) return text.includes("學業") ? "在校" : "英文";
  if (/數學A|數A/.test(text)) return text.includes("學業") ? "在校" : "數A";
  if (/數學B|數B/.test(text)) return text.includes("學業") ? "在校" : "數B";
  if (/數學甲|數甲/.test(text)) return "數甲";
  if (/數學乙|數乙/.test(text)) return "數乙";
  if (/公民與社會|公民|公社/.test(text)) return text.includes("學業") ? "在校" : "公民";
  if (/社會/.test(text)) return "社會";
  if (/自然/.test(text)) return "自然";
  if (/英聽/.test(text)) return "英聽";
  if (/歷史/.test(text)) return text.includes("學業") ? "在校" : "歷史";
  if (/地理/.test(text)) return text.includes("學業") ? "在校" : "地理";
  if (/物理/.test(text)) return text.includes("學業") ? "在校" : "物理";
  if (/化學/.test(text)) return text.includes("學業") ? "在校" : "化學";
  if (/生物/.test(text)) return text.includes("學業") ? "在校" : "生物";
  if (/在校|學業|全校排名百分比/.test(text)) return "在校";
  if (/術科|音樂|美術|體育/.test(text)) return "術科";
  return "";
}

function schoolOwnership(record) {
  const school = String(record?.schoolName || "");
  return /^(國立|市立|國防大學|國防醫學大學)/.test(school) ? "public" : "private";
}

function isTopUniversity(record) {
  const school = String(record?.schoolName || "").replace(/\s+/g, "");
  return [
    "國立臺灣大學",
    "國立政治大學",
    "國立清華大學",
    "國立陽明交通大學",
    "國立成功大學",
  ].some((name) => school === name || school.includes(name.replace("國立", "")));
}

function specialAdmissionInfo(record) {
  const text = `${record?.departmentName || ""} ${record?.category || ""}`.replace(/\s+/g, "");
  const patterns = [
    { pattern: /希望組/, label: "希望組" },
    { pattern: /翔飛/, label: "翔飛組" },
    { pattern: /晨光招生|晨光組|晨光/, label: "晨光" },
    { pattern: /旭日招生/, label: "旭日" },
    { pattern: /成星招生/, label: "成星" },
    { pattern: /興翼招生|興翼/, label: "興翼" },
    { pattern: /向日葵聯合招生|向日葵/, label: "向日葵" },
    { pattern: /嘉星招生|嘉星/, label: "嘉星" },
    { pattern: /西灣南星/, label: "西灣南星" },
    { pattern: /薪火招生|薪火組/, label: "薪火" },
    { pattern: /政星招生|政星/, label: "政星" },
    { pattern: /飛鳶/, label: "飛鳶" },
    { pattern: /屯蒙/, label: "屯蒙" },
    { pattern: /柳川招生組/, label: "柳川" },
    { pattern: /芝山組|芝山/, label: "芝山" },
    { pattern: /展翅/, label: "展翅" },
    { pattern: /揚鷹/, label: "揚鷹" },
    { pattern: /薪傳組/, label: "薪傳" },
  ];
  const match = patterns.find((item) => item.pattern.test(text));
  return match ? { special: true, label: match.label } : { special: false, label: "" };
}

// 身分可用的個人申請機會。名額旗標由 tools/build_site_data.js 的 identityFlagsOf 先算好放在 identityFlags；
// 完整資料（測試、詳情已載入）沒有這個欄位時，直接從 rawFields 判斷，規則相同。
function identityOpportunityMatches(record, identities) {
  if (record.channelKey !== "personal_application") return false;
  let flags = record.identityFlags;
  if (!flags) {
    const raw = record.rawFields || {};
    const has = (key) => !["", "無", "--", "0", "否"].includes(String(raw[key] ?? "").trim());
    flags = [];
    if (has("原住民外加名額")) flags.push("原住民");
    if (has("離島生外加名額")) flags.push("離島");
    if (has("願景計畫外加名額")) flags.push("願景");
    if (raw["是否有扶弱措施"] === "是") flags.push("扶弱");
    if (/新住民|新移民/.test(JSON.stringify([record.selectionNotes, record.cacDetail]))) flags.push("新住民");
  }
  const special = specialAdmissionInfo(record).special;
  return identities.some((identity) => {
    if (identity === "經濟弱勢") return special || flags.includes("願景") || flags.includes("扶弱");
    if (identity === "原住民") return flags.includes("原住民");
    if (identity === "離島") return flags.includes("離島");
    if (identity === "新住民") return special && flags.includes("新住民");
    return false;
  });
}

function specialAdmissionModeAllows(record, mode = "exclude") {
  // 特選不分一般／特殊身分組；按了「特殊身分組」只看一般管道裡的弱勢組別。
  if (record.channelKey === 'special_selection') return mode !== "only";
  const special = specialAdmissionInfo(record).special;
  if (mode === "include") return true;
  if (mode === "only") return special;
  return !special;
}

function specialAdmissionBadgeHtml(record) {
  if (record.militaryAdmission) return '<span class="special-admission-badge">（軍校）</span>';
  if (record.channelKey === 'special_selection') return '';
  const info = specialAdmissionInfo(record);
  return info.special ? `<span class="special-admission-badge">${escapeHtml(info.label)}</span>` : "";
}

function advancedCategoryNeedles(groupName = "", categoryName = "") {
  if (categoryName) {
    return cachedGroupNeedles(groupName ? [groupName] : [], [categoryName], true);
  }
  if (groupName) return getGroupNeedles(groupName);
  return new Set();
}

// 快速篩選可複選：值以逗號串起（例如 "ntu,nthu"），同一行取聯集、不同行取交集。
function shortcutList(value) {
  return value && value !== "all" ? String(value).split(",").filter(Boolean) : [];
}

function toggleShortcutValue(value, item, empty = "") {
  const list = shortcutList(value);
  const next = list.includes(item) ? list.filter(entry => entry !== item) : [...list, item];
  return next.length ? next.join(",") : empty;
}

// 熱門按鈕的比對規則（鍵為按鈕的 data-placement-popular-category）。
//   only：只看系名（學類資料混入其他系，或沒有對應學類）。
//   also：除了學類，系名符合也算（補回學類資料漏掉的系，例如物理系光電組之於光電）。
//   exclude：系名符合就排除。
// 不在表內的鍵直接用學類比對。舊按鈕的鍵保留，分享出去的網址仍可用。
function quickButtonRule(category) {
  const rules = {
    // —— 只看系名 ——
    // 「外國語文」「英國語文」也含「國語文」，所以國語文只認系名開頭。
    中文: { only: /中國文學|中國語文|中文|^國文|^國語文|語文與創作|華文文學|^文學系|^文學與創作/ },
    // 「文化學系」也含「化學」二字，要排除。
    化學: { only: /(?<!文)化學(?!工程)/ },
    // 管理科學、科技管理、經營管理、勞工與人資也放在企管。
    // 「經營管理」「科技管理」只認系名開頭，避免收入「餐旅經營管理組」「人工智慧科技管理組」這類組名。
    // 「諮商學」也含「商學」二字，要排除。
    企業管理學類: { only: /企業管理|工商管理|^經營管理|^經營與管理|企管|管理科學|^科技管理|企業與創業|勞工|勞動|人力資源|寰宇管理|合作經濟|(?<!諮)商學/, exclude: /諮商心理組/ },
    // 數據統計學類混入整個應用數學系，統計改用系名比對。
    統計: { only: /統計|資料科學|數據科學|商業大數據學系/ },
    // 公共衛生、特教、幼教學類都混入所有教育系；社會學沒有獨立學類。
    // 公衛職安：公共衛生、職業安全衛生、消防、衛生福利、健康促進與衛生教育。
    公共衛生: { only: /公共衛生|職業安全|安全衛生|職安|消防|衛生福利|衛生教育|健康福祉/ },
    特殊教育: { only: /特殊教育/ },
    // 兒童美語、兒童英語也算幼教（同時出現在英文）。
    幼兒教育: { only: /幼兒|幼教|兒童美語|兒童英語/ },
    社會學: { only: /^社會學|社會發展|區域發展|社會暨政策|社會與區域|^人文社會學系|社區創新|醫學社會|生物產業傳播暨發展/ },
    中醫: { only: /中醫/ },
    公共行政: { only: /公共行政|行政管理|公共事務|邊境管理|公共與文化事務|法律與政府|社會暨政策/ },
    外交: { only: /外交|國際事務|大陸事務/ },
    航運造船: { only: /造船|船舶|輪機|航海|商船|航運技術|海洋工程/ },
    能源: { only: /能源|綠能|核子|核工|原子科學|工程與系統科學|資源工程|冷凍空調/ },
    呼吸治療: { only: /呼吸/ },
    植物病理: { only: /植物病理|植物醫學|植物保護|植物與微生物/ },
    保險財稅: { only: /保險|財稅|財政|稅務|風險管理|精算/ },
    地政: { only: /地政|土地|不動產|房地產|測量/ },
    犯罪防治: { only: /犯罪/ },
    兒家: { only: /兒童|家庭|兒少|人類發展|幼兒保育/, exclude: /幼兒教育/ },
    // 宗教含生死學（生命與死亡教育、悲傷輔導、殯葬服務）。
    宗教: { only: /宗教|佛教|天主教|神學|基督|生死/ },
    民族: { only: /民族|人類學|原住民|族群/, exclude: /民族音樂/ },
    視光: { only: /視光/ },
    // 寵物服務：寵物照護、美容、保健、寵物業經營（併入「獸醫寵物」按鈕）；不含動物科學、畜產。
    寵物: { only: /寵物/ },
    化妝品: { only: /化妝品|化粧品|香粧|美容|美髮|彩妝/ },
    // 「人文創新」「語文創作」「藝文創作」也含「文創」二字，要排除。
    文創: { only: /文化創意|(?<![人語藝])文創(?!作)|藝術創意產業|創意產業|文化資產|文教產業|文化資源與休閒|公共與文化事務/ },
    社教: { only: /社會教育|成人教育|終身學習|成人及繼續教育/ },
    華語: { only: /華語/ },
    韓文: { only: /韓/ },
    中東語: { only: /阿拉伯|土耳其/ },
    歐語: { only: /法國語文|法文|德國語文|德國文化|德文|德語|西班牙|歐洲語|歐語|歐美語文|義大利|俄國|俄文|斯拉夫/ },
    東南亞: { only: /東南亞|越南|越語|泰文|泰語|印尼/ },
    台文: { only: /台灣語文|臺灣語文|台灣文學|臺灣文學|台灣語言|臺灣語言|客家|閩南|台文|臺灣文化|台灣文化|台灣人文/ },
    圖資: { only: /圖書|圖資/ },
    數位媒體: { only: /數位媒體|新媒體|資訊傳播|數位內容|多媒體|全媒體|社群|VR與互動媒體|智慧媒體|人文與資訊|互動媒體|傳播與科技|文教產業/ },
    動畫: { only: /動畫|遊戲美術|遊戲設計|視覺特效/, exclude: /資訊工程/ },
    // 舊按鈕（已合併到其他按鈕），保留讓舊網址可用。
    半導體: { only: /半導體/ },
    設計: { only: /(?<!晶片)設計/ },
    // AI、資安從資工分出來；系名同時是資工系的（資工系資安組）兩邊都算。
    人工智慧: { only: /人工智慧|AI|智慧計算|智慧運算/ },
    資訊安全: { only: /資訊安全|資安|網路安全/ },
    // 經濟從財經分出來；合作經濟算企管。
    經濟學類: { only: /經濟/, exclude: /合作經濟/ },
    // 餐旅從觀光休閒分出來。
    餐旅管理學類: { also: /餐旅|餐飲|旅館|觀餐|烘焙|廚藝/ },
    // —— 學類＋系名補充 ——
    電機工程學類: { also: /電機|通訊|電信|電能/ },
    電子工程學類: { also: /電子工程|半導體|晶片|積體電路/, exclude: /電子商務|電子競技/ },
    光電工程學類: { also: /光電/ },
    // 純 AI、資安的系組改放「AI」「資安」按鈕；系名有資工、資科的仍留在資工。
    資訊工程學類: {
      also: /資訊工程|資訊科學|電腦科學|軟體工程|數位科技設計.*資訊應用|智慧科技應用|電機與資訊技術|互動媒體與數位娛樂/,
      exclude: /^(?!.*(?:資訊工程|資訊科學|電腦科學|軟體工程)).*(?:人工智慧|AI|智慧計算|智慧運算|資訊安全|資安)/,
    },
    資訊管理學類: { also: /資訊管理|資管|會計與資訊|事業與資訊經營|經營資訊/ },
    會計學類: { also: /會計/ },
    // 財金：金融與國企、國貿國際金融組、財務工程與精算也算；經濟系改放「經濟」按鈕。
    財務金融學類: { also: /金融與國際企業|國際金融組|財務工程/, exclude: /^(?!.*(?:財務|金融|財金|財管)).*經濟/ },
    機械工程學類: { also: /機械|機電|車輛|^工程科學系|智慧創意工程/ },
    化學工程學類: { also: /化學工程|化工|化材/ },
    材料工程學類: { also: /材料/ },
    土木工程學類: { also: /土木|營建/ },
    航空工程學類: { also: /航空|航太|飛機/, exclude: /服務|運務|空運|航空管理/ },
    水利工程學類: { also: /水利|水土保持|水資源|河海/ },
    環境工程學類: { also: /環境工程|生醫工程與環境科學|永續科學|永續環境/ },
    工業管理學類: { also: /工業工程|工業管理|工業與資訊管理|智慧製造/ },
    // 地科地理：地球科學、大氣、海洋、地質，加上地理。
    地球科學學類: { also: /地球科學|大氣|海洋科學|海洋環境|地質|地理|地球環境|區域發展|區域與社會/ },
    // 學科教育系同時算該學科：數學教育在數學、科學教育在物理。
    數學學類: { also: /數學教育|數學暨資訊教育/ },
    物理學類: { also: /科學教育/ },
    // 教育：系名含「教育」都算（含社教、成人教育、數位學習、科技教育、教育與未來設計）。
    // 特教、幼教各有按鈕，不再算在教育。
    教育學類: { also: /教育|學習科技|學習科學|數位學習|學習與媒材設計|人力資源發展|終身學習/, exclude: /體育|特殊教育|幼兒/ },
    // 體育運動：體育、運動科學、運動健康、運動保健、運動醫學。
    體育學類: { also: /體育|運動科學|運動健康|運動保健|運動醫學|運動與休閒|休閒運動|競技|運動資訊與傳播|運動管理|運動事業|棒球|運動休閒|遊憩運動/ },
    // 觀光休閒：觀光、休閒、遊憩、運動管理；純餐旅、餐飲改放「餐旅」按鈕。
    觀光事業學類: {
      also: /觀光|旅遊|休閒|遊憩|運動管理|運動事業|運動產業/,
      exclude: /^(?!.*(?:觀光|旅遊|休閒|遊憩)).*(?:餐旅|餐飲|旅館|觀餐|烘焙|廚藝)/,
    },
    // 護理長照：護理，加上長期照護、高齡健康照護。
    護理學類: { also: /長期照|長照|高齡健康|高齡照|銀髮|老人/ },
    醫務管理學類: { also: /醫務|醫療管理|健康產業|健康事業|醫療產業|醫院管理|醫學資訊|醫療資訊/ },
    牙醫學類: { also: /口腔衛生/ },
    食品營養學類: { also: /生活保健/ },
    生物科技學類: { also: /生化科技|海洋生物科技|與生物科技|暨應用生物科技|生物技術與動物/ },
    歷史學類: { also: /史學組|應用歷史|歷史與地理/ },
    哲學學類: { also: /哲學組/ },
    法律學類: { also: /財金法律|財經法律|法律與政府|法律與政策|暨法律|行政與法律/ },
    行銷經營學類: { also: /行銷/ },
    語療聽力學類: { also: /語言治療|聽力|聽語/ },
    生醫工程學類: { also: /醫學工程|生醫工程|生物醫學工程/ },
    食品生技學類: { also: /食品|水產|漁業/, exclude: /營養/ },
    動物科學學類: { also: /動物|昆蟲|畜產/, exclude: /動物醫學|獸醫/ },
    // 森林生態：森林、景觀、生態、自然資源、環境資源、永續。
    森林學類: { also: /森林|景觀|自然資源|自然保育|生態|環境資源|永續科學|永續環境|土壤|環境與文化資源/, exclude: /地理/ },
    農藝學類: { also: /農藝|園藝|作物|農學|農企業/ },
    運輸物流學類: { also: /運輸|物流|交通管理|航運管理|空運/ },
    // 臺師大東亞學系研究東亞政經，歸政治；高大東亞語文學系是語言系，不含。
    政治學類: { also: /政治|^東亞學系/ },
    // 「全英語學士班」「(英語組)」只是用英語授課的其他科系，不算英文系。
    英語文學類: {
      also: /英文|英語|英國語文|外國語文|應用外語|翻譯|美語|歐美語文|外語教學|國際溝通/,
      exclude: /^(?!.*(?:英國語文|英文|外國語文|應用外語|應用英語|英語學系|英語教學|英語文|翻譯|美語|英美)).*(?:全英語|英語組|英語學士班|英語授課|英語專班|英語班)/,
    },
    日語文學類: { also: /日文|日語|日本/ },
    新聞學類: { also: /新聞/ },
    廣告公關學類: { also: /廣告|公關|公共關係/ },
    廣電電影學類: { also: /電影|廣播|電視|影視|影音/ },
    // 大眾傳播學類混入遊戲設計、數位媒體設計等系；改看系名，排除只是組名帶「傳播」的資管、行政、語文系。
    大眾傳播學類: { only: /傳播/, exclude: /資訊管理|行政管理|華語|遊戲|(?:英語|語文)(?!暨傳播|與傳播)/ },
    美術學類: { also: /美術|繪畫|書畫|水墨|古蹟藝術|攝影與科技藝術|藝術與.{0,2}設計/, exclude: /造形設計學系設計組/ },
    音樂學類: { also: /音樂|國樂/ },
    表演藝術學類: { also: /戲劇|劇場|表演藝術|舞蹈/ },
    建築學類: { also: /建築/ },
    // 空間設計、都市計畫學類混入產品設計組、建築系、地政系，改用系名比對。
    都市計畫學類: { only: /都市計畫|都市計劃|都市規劃|都市設計|城市發展|區域發展|區域與社會|不動產與城鄉|城鄉規劃/ },
    空間設計學類: { only: /室內設計|空間設計/ },
    // 工設工藝：工業設計、產品設計，加上工藝、材質創作。
    工業設計學類: { also: /工業設計|產品設計|商品設計|工藝|材質創作|汽車設計|創意生活設計|產品與媒體設計|產品與室內設計學系(?!室內設計組)/ },
    // 視覺傳達也收綜合型的「藝術與設計」「設計學系」、媒體傳達設計與圖文傳播。
    商業設計學類: { exclude: /造形設計學系藝術組/, also: /視覺傳達|視覺設計|商業設計|藝術與.{0,2}設計|^設計學系|媒體傳達設計|圖文傳播|應用藝術|數位科技設計.*創意設計|設計雙學士/ },
    服裝設計學類: { also: /服裝|服飾|時尚|織品/ },
  };
  return rules[category] || {};
}

// 熱門學類任一符合即可。
// 醫學只收醫學系與中醫系，不含系名同樣有「醫學系」的牙醫、獸醫、生物醫學、運動醫學、植物醫學。
function quickCategoriesMatch(record, value) {
  // 一顆按鈕涵蓋兩個小類（舊的單一鍵仍保留，讓舊網址可用）。
  const mergedButtons = {
    航太船舶: ["航空工程學類", "航運造船"],
    土木水利: ["土木工程學類", "水利工程學類"],
    政治外交: ["政治學類", "外交"],
    農藝植醫: ["農藝學類", "植物病理"],
    社會民族: ["社會學", "民族"],
    新聞廣告: ["新聞學類", "廣告公關學類"],
    獸醫寵物: ["獸醫學類", "寵物"],
    其他外語: ["日語文學類", "韓文", "歐語", "中東語", "東南亞"],
    // 熱門列的「財經」：財金、經濟兩個學類，加上精準篩選兩顆財經涵蓋的精算、保險等系。
    財經: ["財務金融學類", "經濟學類", "財經採計社會", "財經不採社會"],
  };
  // 學類（含不分系）之間是「或」；其他條件的 APCS、全英語、公費生要全部符合，並和學類是「且」（例如 資工＋APCS ＝ 資工的 APCS 組）。
  const chosen = shortcutList(value);
  const programs = chosen.filter((category) => ["APCS", "全英語授課", "公費生"].includes(category)); // 同 SPECIAL_PROGRAM_CATEGORIES，不含不分系
  if (programs.length && chosen.length > 1) {
    const categories = chosen.filter((category) => !programs.includes(category));
    return programs.every((program) => quickCategoriesMatch(record, program))
      && (!categories.length || quickCategoriesMatch(record, categories.join(",")));
  }
  const department = String(record.departmentName || "").replace(/\s+/g, "");
  return chosen.some((category) => {
    if (mergedButtons[category]) return mergedButtons[category].some((part) => quickCategoriesMatch(record, part));
    if (category === "不分系") return Boolean(undeclaredKind(department));
    if (undeclaredShortcutKind(category)) return undeclaredKind(department) === undeclaredShortcutKind(category);
    if (category === "APCS") return isApcsProgram(record);
    if (category === "財經理組") return isQuantFinanceProgram(record);
    if (category === "全英語授課") return /全英|英語授課|英語專班|國際學士/.test(department);
    if (category === "公費生") return /公費/.test(department);
    if (category === "財經採計社會") return isQuantFinanceProgram(record, "social");
    if (category === "財經不採社會") return isQuantFinanceProgram(record, "no-social");
    const rule = quickButtonRule(category);
    if (rule.exclude?.test(department)) return false;
    if (rule.only) return rule.only.test(department);
    if (rule.also?.test(department)) return true;
    const needles = quickCategoryNeedles(category);
    if (!needles.size || !matchesGroup(record, needles)) return false;
    // 醫學只收西醫；中醫另有按鈕。
    return category !== "醫學學類" || /(?:^|[^牙獸物動生中])醫學系/.test(department);
  });
}

// APCS：APCS 組，或篩選／檢定有採計 APCS（例如資工系資安組）。
function isApcsProgram(record) {
  if (/APCS/i.test(String(record.departmentName || ""))) return true;
  return (record.cacDetail?.apcsSubjects || []).some((item) => /級/.test(item?.standard || "")
    || (item?.screening_multiplier && item.screening_multiplier !== "--"));
}

// 財經：財金、經濟、精算、管理科學等系，依每筆招生資料實際採計的科目分組（同一系常有社會組與自然組）。
// mode："social" 有採計社會（分發：歷史、地理、公民）；"no-social" 沒有採計社會；
// 預設是舊網址的「財經（理組）」：採計數A／數甲且不採計社會。沒有科目資料的不列入任何一組。
function isQuantFinanceProgram(record, mode = "quant") {
  const department = String(record.departmentName || "").replace(/\s+/g, "");
  if (!/金融|財務|財金|經濟|精算|計量|保險|管理科學|風險/.test(department) || /交通|運輸/.test(department)) return false;
  let used = [];
  if (record.channelKey === "exam_distribution" || record.channelKey === "tech_application") {
    const weights = String(record.weightedSubjectsText || (record.weightedSubjects || []).map((item) => item.subject || item.raw).join("、")).replace(/\s+/g, "");
    used = weights ? [weights] : [];
  } else if (record.channelKey === "personal_application") {
    used = (record.cacDetail?.screeningSubjects || [])
      .filter((item) => [item.standard, item.screening_multiplier, item.score_weight].some((v) => v && v !== "--"))
      .map((item) => String(item.subject || "").replace(/\s+/g, ""));
  } else if (record.channelKey === "star_recommendation") {
    const tests = record.starAdmissionResult?.testRequirements?.length ? record.starAdmissionResult.testRequirements : (record.cacDetail?.testRequirements || []);
    used = tests.filter((item) => item.standard && item.standard !== "--").map((item) => String(item.subject || ""));
  }
  if (!used.length) return false;
  const social = used.some((subject) => /社|歷史|地理|公民/.test(subject));
  if (mode === "social") return social;
  if (mode === "no-social") return !social;
  return !social && used.some((subject) => /數學A|數A|數學甲|數甲/.test(subject));
}

// 「不分系」分頁的三個按鈕，依入學後可選系的範圍細分。
function undeclaredShortcutKind(category) {
  return { 全校不分系: "school", 學院不分系: "college", 跨系招生組: "cross" }[category] || "";
}

function undeclaredKind(departmentName) {
  const name = String(departmentName || "").replace(/\s+/g, "");
  // 跨系招生組（按鈕名稱「希望」）：入學後在組內數個系中選系。括號內只有一個系（晨光招生(生命科學系)、醫學系（展翅A組））是單一系的特殊招生，不算。
  const crossRecruitment = /希望組|向日葵聯合招生|西灣南星|嘉星招生|成星招生|旭日招生|興翼招生|揚鷹招生|政星招生|屯蒙-|展翅[A-Z]組|薪火招生|翔飛[A-Z]組|柳川招生/;
  if (crossRecruitment.test(name)) {
    const singleDepartment = /^[^（(]*(?:系|學程)[（(]/.test(name)
      || /[（(][^（）()、，,]*(?:系|學程)[）)]$/.test(name);
    return singleDepartment ? "" : "cross";
  }
  // 全校層級：全校不分系、大一大二不分系（不在某學院下）、書院、博雅、清華學院、紫荊、不分系學士班。
  if (/全校不分系|^學士班大一大二不分系|紫荊不分系|紫荊科際整合|清華學院|書院|博雅|^不分系學士班|高瞻科技不分系|^跨領域全英語學士學位學程|人文暨科技跨領域/.test(name)) return "school";
  // 學院層級：某學院學士班、學院大一（大二）不分系；科大的工程／管理／電資學士班。
  // 有明確專業的國際學士班、大數據學士班，以及入學時已分好主修的（元智管理學院學士班(主修：會計)）不算。
  if ((/學院.*(?:學士班|不分系|科學學士學位學程)/.test(name) || /^(?:工程|管理|電資|機電|工程科技)學士班/.test(name))
    && !/學系|國際學士班|大數據|智慧運算|主修/.test(name)) return "college";
  return "";
}

function schoolScopesAllow(record, value) {
  const scopes = shortcutList(value);
  return !scopes.length || scopes.some(scope => placementSchoolScopeAllows(record, scope));
}

function regionsAllow(record, value) {
  const regions = shortcutList(value);
  return !regions.length || regions.includes(schoolRegion(record));
}

function quickCategoryNeedles(category) {
  const categories = [category];
  // 合併按鈕：電機含通訊；地科含大氣、海洋；農藝園藝。財金與經濟、觀光與餐旅已分開。
  const merged = {
    電機工程學類: ["通訊工程學類"],
    地球科學學類: ["大氣科學學類", "海洋科學學類"],
    農藝學類: ["園藝學類"],
  };
  categories.push(...(merged[category] || []));
  return cachedGroupNeedles([], categories);
}

function isInternationalDualDegree(record) {
  const name = String(record?.departmentName || "").replace(/\s+/g, "");
  // 部分原始資料混入全校介紹，不能把「本校提供雙聯」當成招生學程。
  if (!name || name.length > 80 || /[。；;]|本校|本系/.test(name)) return false;
  if (!/雙[聯聯]|雙學士|雙學位/.test(name)) return false;
  if (/國內雙[聯聯]|國內雙學位/.test(name)) return false;
  if (/國際|海外|國外|跨國|美國|英國|澳洲|加拿大|法國|德國|日本|瑞士|普渡|伊利諾/.test(name)) return true;
  // 長庚工商雙聯組的名稱未寫國別，官方招生說明確認為海外 3+2 學碩雙聯。
  // https://www.cgu.edu.tw/ibm/Contents?nodeId=15377
  return record.schoolName === "長庚大學" && /^工商管理學系[（(]雙聯學位組/.test(name);
}

// 一般科系，但簡章說明寫明入學後可申請海外雙聯。說明文字在詳情檔，列表用的核心資料由 tools/build_site_data.js 先算好 dualDegreeOption。
function hasDualDegreeOption(record) {
  return !isInternationalDualDegree(record) && (record.dualDegreeOption || AdmissionRules.dualDegreeOption(record));
}

// 「雙聯」篩選：獨立招生的海外雙聯組＋入學後可申請雙聯的科系（後者在系名後加標籤）。
function matchesDualDegree(record) {
  return isInternationalDualDegree(record) || hasDualDegreeOption(record);
}

function dualDegreeBadgeHtml(record) {
  return hasDualDegreeOption(record) ? '<span class="rec-hot rec-dual" title="簡章說明提到入學後可申請雙聯，學位類型與條件請看校系詳情">可申請雙聯</span>' : "";
}

// 學校下拉、快速篩選（學校、地區、熱門學類、雙聯）與關鍵字：校系查詢和十八學群的校系清單共用同一套規則。
function recordMatchesQuickFilters(record, filters) {
  if (filters.school && filters.school !== "all" && (record.schoolFilterName || record.schoolName) !== filters.school) return false;
  if (filters.dualDegreeOnly && !matchesDualDegree(record)) return false;
  if (!schoolScopesAllow(record, filters.schoolScope)) return false;
  if (!regionsAllow(record, filters.region)) return false;
  if (filters.quickCategory && !quickCategoriesMatch(record, filters.quickCategory)) return false;
  return queryKeywordMatches(record, filters.keyword);
}

// 沒有任何篩選時，被追蹤最多的校系（全站訪客）各取最新一筆個人申請簡章排在最前面。
// 前 30 名：目前第 30 名仍有 2 人以上追蹤；資料再多一些可調到 50。
const HOT_TRACKED_LIMIT = 30;
function loadHotTracked() {
  if (state.hotTracked !== undefined) return;
  state.hotTracked = null;
  window.YuhsinUsage?.topTracked?.(HOT_TRACKED_LIMIT * 2).then((rows) => {
    state.hotTracked = rows || [];
    if (state.records?.length && !workbenchFiltersActive()) applyFilters();
  }).catch(() => { state.hotTracked = []; });
}

function hotTrackedRecords() {
  if (!state.hotTracked?.length) return [];
  if (state.hotTrackedSource !== state.records) {
    const latest = new Map();
    state.records.forEach((record) => {
      if (record.channelKey !== "personal_application") return;
      const key = programUsageKey(record);
      const current = latest.get(key);
      if (!current || Number(record.year) > Number(current.year)) latest.set(key, record);
    });
    state.hotTrackedLatest = latest;
    state.hotTrackedSource = state.records;
  }
  const picked = [];
  for (const row of state.hotTracked) {
    const record = state.hotTrackedLatest.get(row.key);
    if (record) picked.push(record);
    if (picked.length >= HOT_TRACKED_LIMIT) break;
  }
  return picked;
}

function promoteHotTracked() {
  state.hotRankById = new Map();
  loadHotTracked();
  if (workbenchFiltersActive()) return;
  const hot = hotTrackedRecords();
  if (!hot.length) return;
  hot.forEach((record, index) => state.hotRankById.set(record.id, index + 1));
  state.filtered = [...hot, ...state.filtered.filter((record) => !state.hotRankById.has(record.id))];
}

function hotTrackedBadgeHtml(record) {
  const rank = state.hotRankById?.get(record.id);
  return rank ? `<span class="rec-hot" title="全站訪客追蹤次數第 ${rank} 名">熱門</span>` : "";
}

// 篩選按鈕的使用次數：只在某個條件「新設定或改變」時記一次；關鍵字只記有沒有用，不記內容。
function filterUsageEntries(filters, advanced) {
  const entries = new Set();
  const add = (name, value) => { if (value !== undefined && value !== null && value !== "" && value !== "all" && value !== false) entries.add(`${name}=${value === true ? "on" : value}`); };
  add("channel", filters.channel);
  if (filters.year !== "latest") add("year", filters.year);
  add("school", filters.school);
  String(filters.schoolScope || "").split(",").filter(Boolean).forEach((value) => add("scope", value));
  String(filters.region || "").split(",").filter(Boolean).forEach((value) => add("region", value));
  String(filters.quickCategory || "").split(",").filter(Boolean).forEach((value) => add("category", value));
  add("dual", filters.dualDegreeOnly);
  if (filters.keyword) entries.add("keyword");
  if (state.linkedGroup) add("group", state.linkedGroup);
  if (state.linkedCategory) add("group-category", state.linkedCategory);
  (advanced?.groups || []).forEach((value) => add("adv-group", value));
  (advanced?.schools || []).forEach((value) => add("adv-school", value));
  (advanced?.excludedSubjects || []).forEach((value) => add("adv-exclude", value));
  if (advanced?.specialAdmissionMode && advanced.specialAdmissionMode !== "exclude") add("adv-special", advanced.specialAdmissionMode);
  (advanced?.identities || []).forEach((value) => add("adv-identity", value));
  return entries;
}

function countFilterChanges() {
  const now = filterUsageEntries(state.filters, state.filters.advanced);
  const before = state.countedFilterEntries || new Set();
  state.countedFilterEntries = now;
  if (state.applyingRoute || !state.records?.length) return;
  now.forEach((entry) => { if (!before.has(entry)) countUsage("filter", entry); });
}

// 「學校」下拉選單已收進精準篩選：網址或其他入口帶來的單一學校，改成學校清單裡的一項。
function moveSchoolIntoScope(filters, select) {
  if (!filters || !filters.school || filters.school === "all") return;
  const scope = `school:${filters.school}`;
  if (!shortcutList(filters.schoolScope).includes(scope)) filters.schoolScope = toggleShortcutValue(filters.schoolScope, scope, "all");
  filters.school = "all";
  if (select) select.value = "all";
}

function applyFilters() {
  moveSchoolIntoScope(state.filters, els.schoolFilter);
  moveSchoolIntoScope(state.placement, els.placementSchoolFilter);
  refreshQueryYears(els.yearFilter, state.filters);
  renderQueryShortcuts("workbenchQuickFilters", state.filters);
  const groupNeedles = getGroupNeedles(state.linkedGroup);
  const categoryNeedles = getCategoryNeedles(state.linkedGroup, state.linkedCategory);
  state.filtered = state.records.filter((record) => {
    if (!recordInWorkbenchYear(record, state.filters.year)) return false;
    if (state.filters.channel !== "all" && record.channelKey !== state.filters.channel) return false;
    // 先比學類再比學群：學類條件少、先篩掉大部分，結果不變。
    if (categoryNeedles.size && !matchesGroup(record, categoryNeedles)) return false;
    if (groupNeedles.size && !matchesGroup(record, groupNeedles)) return false;
    if (!recordMatchesAdvancedFilters(record)) return false;
    return recordMatchesQuickFilters(record, state.filters);
  });
  // 最新年度的資料排在前面；同一年度內依序為個人申請、四技申請、其他管道，
  // 同管道維持原本的排序（sort 為穩定排序）。
  const channelOrder = (record) => record.channelKey === "personal_application" ? 0 : record.channelKey === "tech_application" ? 1 : 2;
  state.filtered.sort((a, b) => (Number(b.year) - Number(a.year)) || (channelOrder(a) - channelOrder(b)));
  promoteHotTracked();
  countFilterChanges();
  renderAdvancedFilterSummary();
  renderTable();
  if (state.placement?.stage === "results") renderPlacementAnalysis();
  syncUrl();
}

function hydrateSchoolFilter() {
  for (const select of [els.schoolFilter, els.placementSchoolFilter]) {
    if (!select) continue;
    const current = select.value;
    select.replaceChildren(new Option('全部學校', 'all'));
    AdmissionCatalog.schoolOptions().forEach(school => select.add(new Option(`${school.code ? school.code + ' ' : ''}${school.name}`, school.name)));
    // 舊年度載入後重建選單時，保留已選的學校。
    if (current && [...select.options].some(option => option.value === current)) select.value = current;
  }
}

// 同一份捷徑內容與互動，供校系查詢和落點分析使用。
// 學校、熱門學類、地區、雙聯是四個獨立條件，可以同時選（例如：公立＋電機＋雙北），彼此取交集。
// 同一行內可複選（取聯集）；再按一次已選的按鍵就取消。
function toggleQueryShortcut(filters, category = "") {
  if (category) filters.quickCategory = toggleShortcutValue(filters.quickCategory, category);
  else filters.dualDegreeOnly = !filters.dualDegreeOnly;
}

function mountQueryShortcuts() {
  const template = document.getElementById("queryShortcutsTemplate");
  if (!template) return;
  for (const id of ["workbenchQuickFilters", "placementQuickFilters", "explorerQuickFilters"]) {
    const host = document.getElementById(id);
    if (!host) continue;
    host.appendChild(template.content.cloneNode(true));
    // 手機版預設收起，讓第一筆結果留在第一屏；桌機由 CSS 隱藏這顆按鈕。
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "query-shortcuts-toggle";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", id);
    toggle.textContent = "快速篩選";
    toggle.addEventListener("click", () => {
      toggle.setAttribute("aria-expanded", String(host.classList.toggle("is-open")));
    });
    host.before(toggle);
    const placement = id === "placementQuickFilters";
    const explorer = id === "explorerQuickFilters";
    // 十八學群的校系清單已鎖定學類，不放熱門學類，只留學校、地區與雙聯。
    if (explorer) host.querySelectorAll(".placement-popular-categories").forEach(row => row.remove());
    // 校系查詢與落點分析：學校細項（台大、中字輩、雙聯……）移到精準篩選，外面只留公立、私立、頂大與地區。
    else host.querySelectorAll("[data-school-detail-toggle], [data-school-detail]").forEach(element => element.remove());
    const filters = () => explorer ? state.explorerFilters : placement ? state.placement : state.filters;
    const refresh = () => {
      if (explorer) { renderExplorerDepartments(); return; }
      if (placement) { renderPlacementControls(); renderPlacementAnalysis(); }
      else applyFilters();
    };
    host.querySelector("[data-query-dual-degree]")?.addEventListener("click", () => {
      toggleQueryShortcut(filters());
      refresh();
    });
    host.querySelectorAll("[data-placement-school-scope]").forEach(button => {
      button.addEventListener("click", () => {
        const f = filters();
        const scope = button.dataset.placementSchoolScope;
        f.schoolScope = toggleShortcutValue(f.schoolScope, scope, "all");
        // 學校捷徑和「學校」下拉選單是同一個維度，選捷徑就把下拉選單放回全部。
        f.school = "all";
        const select = explorer ? els.explorerSchoolFilter : placement ? els.placementSchoolFilter : els.schoolFilter;
        if (select) select.value = "all";
        refresh();
      });
    });
    host.querySelectorAll("[data-placement-region]").forEach(button => {
      button.addEventListener("click", () => {
        const f = filters();
        const region = button.dataset.placementRegion;
        f.region = toggleShortcutValue(f.region, region);
        refresh();
      });
    });
    host.querySelectorAll("[data-hot-tab]").forEach(tab => {
      tab.addEventListener("click", () => {
        const key = tab.dataset.hotTab;
        // 再點一次目前的分頁：取消這個分頁裡已選的學類（例如點兩下「商管」清掉商管的細項）。
        if (host.dataset.hotTab === key && tab.classList.contains("has-selection")) {
          const inPanel = [...host.querySelectorAll(`[data-hot-panel="${key}"] [data-placement-popular-category]`)].map(b => b.dataset.placementPopularCategory);
          const f = filters();
          f.quickCategory = shortcutList(f.quickCategory).filter(category => !inPanel.includes(category)).join(",");
          refresh();
          return;
        }
        showHotTab(host, key);
      });
    });
    host.querySelector("[data-school-detail-toggle]")?.addEventListener("click", () => {
      // 學生自己收合過，就不再因為有選取而自動展開。
      host.dataset.schoolDetailTouched = "1";
      setSchoolDetailOpen(host, host.querySelector("[data-school-detail]")?.hidden);
    });
    host.querySelectorAll("[data-placement-popular-category]").forEach(button => {
      button.addEventListener("click", () => {
        const category = button.dataset.placementPopularCategory;
        toggleQueryShortcut(filters(), category);
        if (placement && shortcutList(state.placement.quickCategory).includes(category) && button.dataset.categoryEvent) {
          trackEvent(`placement-category-${button.dataset.categoryEvent}`, category);
        }
        refresh();
      });
    });
  }
}

function renderQueryShortcuts(id, filters) {
  const host = document.getElementById(id);
  if (!host) return;
  const mark = (button, selected) => {
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  };
  host.querySelectorAll("[data-query-dual-degree]").forEach(button => mark(button, Boolean(filters.dualDegreeOnly)));
  host.querySelectorAll("[data-placement-school-scope]").forEach(button => mark(button, shortcutList(filters.schoolScope).includes(button.dataset.placementSchoolScope)));
  host.querySelectorAll("[data-placement-region]").forEach(button => mark(button, shortcutList(filters.region).includes(button.dataset.placementRegion)));
  host.querySelectorAll("[data-placement-popular-category]").forEach(button => mark(button, shortcutList(filters.quickCategory).includes(button.dataset.placementPopularCategory)));
  // 分頁標記有已選學類；第一次顯示時（例如從網址帶入條件）直接開在有已選學類的分頁。
  host.querySelectorAll("[data-hot-tab]").forEach(tab => {
    const panel = host.querySelector(`[data-hot-panel="${tab.dataset.hotTab}"]`);
    const selected = Boolean(panel?.querySelector(".placement-chip.active"));
    tab.classList.toggle("has-selection", selected);
    tab.title = selected ? "再點一次取消此分頁的選取" : "";
  });
  if (!host.dataset.hotTab) {
    showHotTab(host, host.querySelector("[data-hot-tab].has-selection")?.dataset.hotTab || host.querySelector("[data-hot-tab]")?.dataset.hotTab);
  }
  // 細項有選取但收著時自動展開，避免選了卻看不到。
  const detail = host.querySelector("[data-school-detail]");
  if (detail?.querySelector(".placement-chip.active") && detail.hidden && !host.dataset.schoolDetailTouched) {
    setSchoolDetailOpen(host, true);
  }
  const toggle = host.previousElementSibling;
  if (toggle?.classList.contains("query-shortcuts-toggle")) {
    const selected = host.querySelectorAll(".active").length;
    toggle.textContent = selected ? `快速篩選（已選 ${selected}）` : "快速篩選";
  }
}

function setSchoolDetailOpen(host, open) {
  const detail = host?.querySelector("[data-school-detail]");
  if (!detail) return;
  detail.hidden = !open;
  host.querySelector("[data-school-detail-toggle]")?.setAttribute("aria-expanded", String(Boolean(open)));
}

// 熱門學類一次只顯示一個分頁；切換分頁不影響已選條件。
function showHotTab(host, key) {
  if (!host || !key) return;
  host.dataset.hotTab = key;
  host.querySelectorAll("[data-hot-tab]").forEach(tab => {
    const current = tab.dataset.hotTab === key;
    tab.classList.toggle("is-current", current);
    tab.setAttribute("aria-selected", String(current));
  });
  host.querySelectorAll("[data-hot-panel]").forEach(panel => { panel.hidden = panel.dataset.hotPanel !== key; });
}

// ── 校系查詢的年度 ──
// 預設「最新年度」：每個管道各看自己最新的一年（例如個申、繁星看 116 簡章，分發還沒公告 116 就看 115）。
// 年度選單只列全站最近兩個年度（今年、去年）；更早的年度留在資料裡，給校系詳情的趨勢與落點分析用。
// 年度全部由資料算出：匯入新年度（例如 117）後選單與預設會自動跟著換，不必改程式。
const WORKBENCH_YEAR_COUNT = 2;

function newestYearByChannel() {
  if (state.newestYearsSource !== state.records) {
    const newest = new Map();
    for (const record of state.records || []) {
      const year = Number(record.year) || 0;
      if (year > (newest.get(record.channelKey) || 0)) newest.set(record.channelKey, year);
    }
    state.newestYears = newest;
    state.newestYearsSource = state.records;
  }
  return state.newestYears;
}

function recordInWorkbenchYear(record, year) {
  if (!year || year === "all") return true;
  if (year === "latest") return Number(record.year) === newestYearByChannel().get(record.channelKey);
  return String(record.year) === year;
}

function workbenchYearOptions(channel) {
  const all = [...new Set((state.records || []).map(record => Number(record.year)).filter(Boolean))].sort((a, b) => b - a);
  const recent = all.slice(0, WORKBENCH_YEAR_COUNT);
  const own = new Set((state.records || []).filter(record => !channel || channel === "all" || record.channelKey === channel).map(record => Number(record.year)));
  return recent.filter(year => own.has(year)).map(String);
}

function refreshQueryYears(select, filters) {
  if (!select || !state.records.length) return;
  const forPlacement = select === els.placementYearFilter;
  if (!forPlacement) {
    const years = workbenchYearOptions(filters.channel);
    if (!years.includes(filters.year)) filters.year = "latest";
    placementFilterOptions(select, years, "最新年度", filters.year, year => `${year}年度`, "latest");
    return;
  }
  const years = [...new Set(state.records
    .filter(record => !forPlacement || !record.resultsPending)
    .filter(record => !filters.channel || filters.channel === "all" || record.channelKey === filters.channel)
    .map(record => String(record.year)).filter(Boolean))].sort((a, b) => b.localeCompare(a, "en"));
  // 落點分析預設看最近一個年度；學生自己改過年度選單後就照他的選擇。
  if (filters.yearAuto && years.length) filters.year = years[0];
  if (!years.includes(filters.year)) filters.year = "all";
  placementFilterOptions(select, years, "全部年度", filters.year, year => `${year}年度`);
}

// 舊側欄的展開按鈕已改成上方導覽列，保留函式讓呼叫端不用改。
function setExplorerToolsExpanded() {}

// 聯絡方式：contact-config.js 有填才顯示，沒填就整個隱藏。
function setupContactLinks() {
  const config = window.YUHSIN_CONTACT_CONFIG || {};
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.email || "") ? config.email : "";
  const safeUrl = (value) => { try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; } catch { return ""; } };
  const booking = (email ? `mailto:${email}?subject=${encodeURIComponent("錯誤回報")}` : "");
  const invite = email ? `mailto:${email}?subject=${encodeURIComponent("合作邀請")}` : safeUrl(config.lineUrl);
  const actions = document.getElementById("aboutActions");
  if (actions) actions.hidden = !booking;
  const bookingLink = document.getElementById("contactBooking");
  if (bookingLink && booking) { bookingLink.href = booking; if (booking.startsWith("https:")) { bookingLink.target = "_blank"; bookingLink.rel = "noopener noreferrer"; } }
  const inviteLink = document.getElementById("contactInvite");
  if (inviteLink) { inviteLink.hidden = !invite; if (invite) inviteLink.href = invite; }
  document.querySelectorAll("[data-contact-link]").forEach((link) => link.addEventListener("click", () => trackEvent("contact-click", "錯誤回報")));
  const footEmail = document.getElementById("footEmail");
  const footLine = document.getElementById("footLine");
  if (footEmail && email) { footEmail.hidden = false; footEmail.href = `mailto:${email}`; footEmail.textContent = email; }
  if (footLine && safeUrl(config.lineUrl)) { footLine.hidden = false; footLine.href = safeUrl(config.lineUrl); }
  const footContact = document.getElementById("footContact");
  if (footContact) footContact.hidden = !(email || safeUrl(config.lineUrl));
}


// ── 網址狀態 ──────────────────────────────────────────
// 目前頁面、查詢條件與開啟中的校系會寫進網址 #，
// 讓「上一頁」留在網站內，也能把查詢結果或校系詳情的連結直接分享給學生。
//   #workbench?channel=star_recommendation&year=115&q=資工
//   #placement
//   #workbench?record=115-personal_application-001012-115_apply
const ROUTE_FILTER_KEYS = { channel: "channel", year: "year", school: "school", q: "keyword", scope: "schoolScope", region: "region", category: "quickCategory", dual: "dualDegreeOnly" };

function routeHash() {
  if (state.view === "overview" && !state.openDetailId) return "";
  const params = new URLSearchParams();
  if (state.view === "workbench") {
    Object.entries(ROUTE_FILTER_KEYS).forEach(([param, key]) => {
      const value = state.filters[key];
      if (value && value !== "all" && value !== "latest") params.set(param, value === true ? "1" : value);
    });
  }
  if (state.view === "explorer" && state.selectedGroup && state.selectedExplorerStage !== "overview") {
    // 學群、學類寫進網址，手機的「上一頁」才會回到上一層，而不是離開十八學群。
    params.set("group", state.selectedGroup);
    if (state.selectedCategory) params.set("category", state.selectedCategory);
    if (state.selectedExplorerStage === "departments") params.set("stage", "departments");
  }
  if (state.openDetailId) params.set("record", state.openDetailId);
  const query = params.toString();
  return `#${state.view}${query ? `?${query}` : ""}`;
}

function syncUrl({ push = false } = {}) {
  if (state.applyingRoute || !window.history?.replaceState || !window.location) return;
  if (state.pendingBack) {
    // 關閉詳情的「上一頁」還在進行，等它完成再更新網址，避免把新頁面一起退掉。
    state.deferredSync = push ? "push" : (state.deferredSync || "replace");
    return;
  }
  const hash = routeHash();
  if (hash === window.location.hash || (!hash && !window.location.hash)) return;
  const url = `${window.location.pathname}${window.location.search}${hash}`;
  if (push) window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

function parseRoute(hash) {
  const [view, query = ""] = String(hash || "").replace(/^#/, "").split("?");
  const params = new URLSearchParams(query);
  return {
    view: view && document.getElementById(`${view}View`) ? view : "overview",
    filters: Object.fromEntries(Object.entries(ROUTE_FILTER_KEYS).map(([param, key]) => [key, params.get(param) || ""])),
    record: params.get("record") || "",
    explorer: { group: params.get("group") || "", category: params.get("category") || "", stage: params.get("stage") || "" },
  };
}

// 依網址還原十八學群的層級；學群或學類不存在時回到總覽。
function applyExplorerRoute(target = {}) {
  const groupExists = target.group && state.groups?.some((row) => row.groupName === target.group);
  const categoryExists = groupExists && target.category && state.groups.some((row) => row.groupName === target.group && row.categoryName === target.category);
  const stage = !groupExists ? "overview" : !categoryExists ? "group" : target.stage === "departments" ? "departments" : "category";
  if (stage === state.selectedExplorerStage && (state.selectedGroup || "") === (groupExists ? target.group : "") && (state.selectedCategory || "") === (categoryExists ? target.category : "")) return false;
  if (stage === "overview") {
    resetExplorerState("overview");
  } else {
    if (state.selectedGroup !== target.group || state.selectedCategory !== (categoryExists ? target.category : "")) {
      state.explorerChannel = "personal_application";
      state.explorerYear = "";
      state.explorerListFilter = "";
    }
    state.selectedGroup = target.group;
    state.selectedCategory = categoryExists ? target.category : "";
    state.selectedExplorerStage = stage;
  }
  return true;
}

// 在十八學群內往下一層：重畫、捲回頂端，並新增一筆瀏覽紀錄。
function explorerNavigate({ push = true } = {}) {
  renderExplorer();
  const view = document.getElementById("explorerView");
  if (view && view.getBoundingClientRect().top < 0) window.scrollTo?.({ top: 0 });
  syncUrl({ push });
}

function applyRoute(route) {
  state.applyingRoute = true;
  try {
    if (route.view === "workbench") {
      // 年度不在選單裡（例如舊連結的 114）時，refreshQueryYears 會改回最新年度。
      const year = /^\d{3}$/.test(route.filters.year) ? route.filters.year : "latest";
      const channel = [...els.channelFilter.options].some((option) => option.value === route.filters.channel) ? route.filters.channel : "all";
      const school = [...els.schoolFilter.options].some((option) => option.value === route.filters.school) ? route.filters.school : "all";
      Object.assign(state.filters, { year, channel, school, keyword: route.filters.keyword,
        schoolScope: route.filters.schoolScope || "all",
        region: shortcutList(route.filters.region).filter(region => Object.hasOwn(SCHOOL_REGIONS, region)).join(","),
        quickCategory: route.filters.quickCategory || "",
        dualDegreeOnly: route.filters.dualDegreeOnly === "1" });
      els.yearFilter.value = year;
      els.channelFilter.value = channel;
      els.schoolFilter.value = school;
      els.keywordInput.value = route.filters.keyword;
          applyFilters();
    }
    if (state.view !== route.view) {
      if (route.view === "explorer") applyExplorerRoute(route.explorer);
      setView(route.view);
    } else if (route.view === "explorer" && applyExplorerRoute(route.explorer)) {
      renderExplorer();
      window.scrollTo?.({ top: 0 });
    }
    if (route.record && state.records.some((record) => record.id === route.record)) {
      if (state.openDetailId !== route.record) openDetail(route.record);
    } else if (state.openDetailId) {
      closeDrawer();
    }
  } finally {
    state.applyingRoute = false;
  }
}

// 使用次數統計（usage.js）：只記錄用了哪些功能，不記錄成績、篩選條件或校系以外的個人資料。
const VIEW_TITLES = { overview: "首頁", workbench: "查詢工作台", placement: "落點分析", explorer: "十八學群", compare: "追蹤清單", quality: "資料品質" };
function trackPage(view) { try { window.YuhsinUsage?.page(`view/${view}`, VIEW_TITLES[view] || view); } catch {} }
function trackEvent(name, title, options) {
  try {
    window.YuhsinUsage?.event(name, title, options);
    // 功能點擊也記進自家後台；打開詳情、加入追蹤另有逐校系的紀錄，不重複算。
    if (!/^(detail-|compare-)/.test(name)) countUsage("feature", name);
  } catch {}
}
// 自家後台的逐項計數（usage.js → Supabase）：只記校系名稱、按鈕名稱與次數。
function countUsage(kind, key) { try { window.YuhsinUsage?.count?.(kind, key); } catch {} }
function programUsageKey(record) { return `${record.schoolName}|${record.departmentName}`; }

// 校系屬於哪些學群（同一系可能跨學群），只用來統計各學群的熱門程度，不記錄是哪一個校系。
// 先用學群對照表的「校系全名」精確比對，找不到才退回模糊比對，避免把資工算進生命科學學群。
function recordGroupNamesForUsage(record) {
  if (!record || !state.groups?.length) return [];
  if (recordGroupNamesForUsage.source !== state.groups) {
    const index = new Map();
    visibleGroupRows().forEach((row) => {
      const key = normalize(row.schoolDepartmentName).replace(/[（(].*?[）)]/g, "");
      if (!index.has(key)) index.set(key, new Set());
      index.get(key).add(row.groupName);
    });
    recordGroupNamesForUsage.index = index;
    recordGroupNamesForUsage.source = state.groups;
  }
  const key = normalize(`${record.schoolName}${record.departmentName}`).replace(/[（(].*?[）)]/g, "");
  const exact = recordGroupNamesForUsage.index.get(key);
  const names = exact ? [...exact] : [...new Set(visibleGroupRows().map(row => row.groupName))]
    .filter(name => matchesGroup(record, getGroupNeedles(name)));
  return names.slice(0, 3);
}

function trackRecordGroups(prefix, title, record) {
  recordGroupNamesForUsage(record).forEach(name => trackEvent(`${prefix}/${name}`, title, { total: true }));
}

// 加入追蹤前，未登入且還沒選過訪客時先跳出登入視窗；登入或選擇訪客後才繼續，取消則不加入。
// 各頁面（落點分析、追蹤清單、學群探索）不再擋登入，訪客可直接使用。
function passLoginGate(onPass) {
  const auth = window.YuhsinStudentAuth;
  if (!auth?.requireEntry || auth.entryAllowed()) return true;
  auth.requireEntry(onPass, () => {});
  return false;
}

// 分頁標題跟著目前頁面與打開的校系，書籤、分享與搜尋結果比較好認。
const SITE_TITLE = "祐馨升學網";
// 首頁把網站名稱放最前面，要和 index.html 的 <title> 一致。
const HOME_TITLE = `${SITE_TITLE}｜學測落點分析・大學校系查詢`;
const DOCUMENT_TITLES = {
  workbench: "大學校系查詢（個人申請、繁星、分科、四技、特殊選才）",
  placement: "學測落點分析",
  compare: "我的追蹤清單",
  explorer: "十八學群與學類介紹",
};
function updateDocumentTitle(record = null) {
  const page = record ? `${record.year} ${record.schoolName}${record.departmentName}｜${record.channel}` : DOCUMENT_TITLES[state.view];
  document.title = page ? `${page}｜${SITE_TITLE}` : HOME_TITLE;
}

function setView(view) {
  state.view = view;
  updateDocumentTitle();
  trackPage(view);
  document.body.dataset.activeView = view;
  document.querySelectorAll(".nav-item").forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (button.dataset.view) { if (active) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current"); }
  });
  window.scrollTo?.({ top: 0 });
  document.querySelectorAll(".view-panel").forEach((panel) => panel.classList.remove("active"));
  document.getElementById(`${view}View`).classList.add("active");
  if (view === "compare") renderCompare();
  if (view === "explorer") {
    setExplorerToolsExpanded(true);
    renderExplorer();
  }
  if (view === "placement") renderPlacementAnalysis();
  if (view === "quality") renderQualityReport();
  syncUrl({ push: true });
}

function defaultPlacementState() {
  return {
    stage: "setup",
    // 預設先看「符合」（剛好達標排最前），不是保底。
    resultTab: "match",
    scores: {
      國文: "",
      英文: "",
      數A: "",
      數B: "",
      社會: "",
      自然: "",
      英聽: "",
      在校: "",
      數甲: "",
      數乙: "",
      歷史: "",
      地理: "",
      公民: "",
      物理: "",
      化學: "",
      生物: "",
    },
    channels: ["personal_application"],
    // 「申請」同時看個人申請（一般大學）與四技申請（科大）；結果篩選可只看其中一種。
    applyScope: "all",
    scoresByMode: {},
    schoolOwnership: "all",
    topUniversityOnly: false,
    specialAdmissionMode: "exclude",
    groups: [],
    categories: [],
    year: "all",
    yearAuto: true,
    channel: "personal_application",
    school: "all",
    schoolScope: "all",
    region: "",
    quickCategory: "",
    dualDegreeOnly: false,
    keyword: "",
  };
}

function placementSubjects(channel) {
  const gsat = ["國文", "英文", "數A", "數B", "社會", "自然"];
  const distribution = ["數甲", "數乙", "歷史", "地理", "公民", "物理", "化學", "生物"];
  if (channel === "star_recommendation") return [...gsat, "英聽", "在校"];
  if (channel === "personal_application") return [...gsat, "英聽"];
  if (channel === "exam_distribution") return [...gsat, ...distribution];
  return channel === "all" ? [...gsat, "英聽", "在校", ...distribution] : [];
}

function selectPlacementChannel(channel) {
  if (!["star_recommendation", "personal_application", "exam_distribution"].includes(channel)) return;
  const mode = value => value === "exam_distribution" ? "distribution" : "gsat";
  const oldMode = mode(state.placement.channel);
  const newMode = mode(channel);
  state.placement.scoresByMode ||= {};
  state.placement.scoresByMode[oldMode] = state.placement.scores;
  state.placement.scores = state.placement.scoresByMode[newMode] || {};
  state.placement.channel = channel;
  state.placement.channels = [channel];
  state.placement.resultTab = "match";
  state.placement.stage = "setup";
  hydratePlacementResultFilters();
  renderPlacementStage();
  renderPlacementControls();
}

function bindPlacementEvents() {
  document.querySelectorAll("[data-placement-score]").forEach((input) => {
    input.addEventListener("input", () => {
      state.placement.scores[input.dataset.placementScore] = input.value.trim();
      // 成績立即保存，避免快速按分析時漏掉最後一筆；輸入階段不跑校系分析。
      renderPlacementControls();
    });
  });
  document.querySelectorAll("[data-placement-channel]").forEach((button) => {
    button.addEventListener("click", () => {
      selectPlacementChannel(button.dataset.placementChannel);
    });
  });
  document.querySelectorAll("[data-placement-ownership]").forEach((button) => {
    button.addEventListener("click", () => {
      state.placement.schoolOwnership = button.dataset.placementOwnership || "all";
      renderPlacementControls();
      renderPlacementAnalysis();
    });
  });
  document.querySelector("[data-placement-top]")?.addEventListener("click", () => {
    state.placement.topUniversityOnly = !state.placement.topUniversityOnly;
    renderPlacementControls();
    renderPlacementAnalysis();
  });
  document.querySelectorAll("[data-placement-special]").forEach((button) => {
    button.addEventListener("click", () => {
      state.placement.specialAdmissionMode = button.dataset.placementSpecial || "exclude";
      renderPlacementControls();
      renderPlacementAnalysis();
    });
  });
  document.getElementById("runPlacementAnalysis")?.addEventListener("click", showPlacementResults);
  document.getElementById("editPlacementCriteria")?.addEventListener("click", showPlacementSetup);
  document.getElementById("placementCriteriaSummary")?.addEventListener("click", (event) => {
    const scoreButton = event.target.closest("[data-placement-edit-score]");
    if (!scoreButton) return;
    showPlacementSetup();
    const input = [...document.querySelectorAll("[data-placement-score]")]
      .find((item) => item.dataset.placementScore === scoreButton.dataset.placementEditScore);
    input?.focus();
  });
  document.getElementById("placementOpenAdvancedFiltersButton")?.addEventListener("click", openAdvancedFilters);
  document.getElementById("placementResetFiltersButton")?.addEventListener("click", resetPlacementFilters);
  els.placementYearFilter?.addEventListener("change", () => {
    state.placement.yearAuto = false;
    updatePlacementResultFilters();
  });
  els.placementSchoolFilter?.addEventListener("change", updatePlacementResultFilters);
  els.placementChannelFilter?.addEventListener("change", () => {
    const value = els.placementChannelFilter.value;
    if (PLACEMENT_APPLY_OPTIONS[value]) {
      // 個申與四技都用學測成績：已在申請時只換範圍、留在結果頁；從繁星或分發切過來才回到輸入。
      const scope = PLACEMENT_APPLY_OPTIONS[value];
      if (state.placement.channel === "personal_application") {
        state.placement.applyScope = scope;
        state.placement.resultTab = "match";
        hydratePlacementResultFilters();
        renderPlacementAnalysis();
      } else {
        selectPlacementChannel("personal_application");
        state.placement.applyScope = scope;
        hydratePlacementResultFilters();
      }
      return;
    }
    if (value !== state.placement.channel) selectPlacementChannel(value);
  });
  els.placementKeywordInput?.addEventListener("input", debounce(updatePlacementResultFilters, 120));
  document.querySelectorAll("[data-placement-result-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.placement.resultTab = button.dataset.placementResultTab || "all";
      renderPlacementAnalysis();
    });
  });
}

// 每次看落點結果時，記下用了哪些條件（不記分數）。
function countPlacementFilters(profile) {
  const entries = new Set([`channel=${state.placement.channel || "all"}`]);
  if (state.placement.channel === "personal_application" && state.placement.applyScope) entries.add(`apply-scope=${state.placement.applyScope}`);
  const add = (name, value) => { if (value && value !== "all" && value !== "exclude") entries.add(`${name}=${value === true ? "on" : value}`); };
  add("ownership", profile.schoolOwnership);
  add("top", profile.topUniversityOnly);
  add("special", profile.specialAdmissionMode);
  String(profile.schoolScope || "").split(",").filter(Boolean).forEach((value) => add("scope", value));
  add("school", profile.school);
  add("dual", profile.dualDegreeOnly);
  String(profile.region || "").split(",").filter(Boolean).forEach((value) => add("region", value));
  String(profile.quickCategory || "").split(",").filter(Boolean).forEach((value) => add("category", value));
  profile.groups.forEach((value) => add("group", value));
  profile.categories.forEach((value) => add("group-category", value));
  Object.entries(profile.scores).forEach(([subject, score]) => { if (score !== "" && score != null) entries.add(`subject=${subject}`); });
  entries.forEach((entry) => countUsage("placement-filter", entry));
}

function showPlacementResults() {
  const profile = placementProfile();
  if (!placementHasAnyInput(profile)) return;
  const invalid = [...document.querySelectorAll("[data-placement-score]")]
    .find(input => !input.closest("label").hidden && !input.checkValidity());
  if (invalid) { invalid.reportValidity(); return; }
  state.placement.stage = "results";
  trackEvent("placement-run", "查看落點分析結果", { total: true });
  countPlacementFilters(profile);
  state.placement.resultTab = "match";
  renderPlacementStage();
  renderPlacementAnalysis();
}

function showPlacementSetup() {
  state.placement.stage = "setup";
  renderPlacementStage();
}

function renderPlacementStage() {
  const setupStage = document.getElementById("placementSetupStage");
  const resultStage = document.getElementById("placementResultStage");
  const resultActions = document.getElementById("placementResultActions");
  const showingResults = state.placement?.stage === "results";
  if (setupStage) setupStage.hidden = showingResults;
  if (resultStage) resultStage.hidden = !showingResults;
  if (resultActions) resultActions.hidden = !showingResults;
}

function hydratePlacementFilters() {
  hydratePlacementResultFilters();
}

function hydratePlacementCategoryFilter() {
  hydratePlacementResultFilters();
}

function placementFilterOptions(select, items, allLabel, value, label = (item) => item, allValue = "all") {
  if (!select) return;
  select.replaceChildren();
  const all = document.createElement("option");
  all.value = allValue;
  all.textContent = allLabel;
  select.appendChild(all);
  items.forEach((item) => {
    const option = document.createElement("option");
    option.value = item;
    option.textContent = label(item);
    select.appendChild(option);
  });
  select.value = value;
}

// 落點結果的「入學管道」選單：申請拆成三個選項，切換時不必重新輸入學測成績。
const PLACEMENT_APPLY_OPTIONS = { personal_application: "all", apply_university: "university", apply_tech: "tech" };

function placementChannelSelectValue() {
  if (state.placement.channel !== "personal_application") return state.placement.channel;
  return { university: "apply_university", tech: "apply_tech" }[state.placement.applyScope] || "personal_application";
}

function hydratePlacementResultFilters() {
  refreshQueryYears(els.placementYearFilter, state.placement);
  placementFilterOptions(els.placementChannelFilter, ["personal_application", "apply_university", "apply_tech", "star_recommendation", "exam_distribution"], "入學管道", placementChannelSelectValue(), (channel) => ({
    personal_application: "申請：個申＋四技",
    apply_university: "個人申請（一般大學）",
    apply_tech: "四技申請",
    star_recommendation: "繁星推薦",
    exam_distribution: "分發入學",
  })[channel]);
  if (els.placementChannelFilter) {
    els.placementChannelFilter.querySelector('option[value="all"]')?.remove();
    els.placementChannelFilter.disabled = false;
  }
  if (els.placementKeywordInput) els.placementKeywordInput.value = state.placement.keyword;
  if (els.placementSchoolFilter) els.placementSchoolFilter.value = state.placement.school || "all";
}

function updatePlacementResultFilters() {
  state.placement.year = els.placementYearFilter?.value || "all";
  const channelValue = els.placementChannelFilter?.value || "personal_application";
  if (PLACEMENT_APPLY_OPTIONS[channelValue]) {
    state.placement.channel = "personal_application";
    state.placement.applyScope = PLACEMENT_APPLY_OPTIONS[channelValue];
  } else state.placement.channel = channelValue;
  const school = els.placementSchoolFilter?.value || "all";
  if (school !== state.placement.school) state.placement.schoolScope = "all";
  state.placement.school = school;
  state.placement.keyword = els.placementKeywordInput?.value.trim() || "";
  hydratePlacementResultFilters();
  renderPlacementAnalysis();
}

function resetPlacementFilters() {
  Object.assign(state.placement, { year: "all", yearAuto: true, school: "all", keyword: "", schoolScope: "all", region: "", quickCategory: "", dualDegreeOnly: false,
    groups: [], categories: [], schoolOwnership: "all", topUniversityOnly: false, specialAdmissionMode: "exclude" });
  state.filters.advanced = defaultAdvancedFilters();
  advancedFilterDraft = null;
  hydratePlacementResultFilters();
  renderAdvancedFilterDrawer();
  applyFilters();
}

function renderPlacementControls() {
  renderQueryShortcuts("placementQuickFilters", state.placement);
  const reset = document.getElementById("placementResetFiltersButton");
  if (reset) reset.hidden = !(!state.placement.yearAuto || state.placement.school !== "all" || state.placement.keyword
    || state.placement.schoolScope !== "all" || state.placement.region || state.placement.quickCategory || state.placement.dualDegreeOnly || state.placement.groups.length || state.placement.categories.length
    || state.placement.schoolOwnership !== "all" || state.placement.topUniversityOnly || advancedFilterSummaryText());
  const channel = state.placement.channel;
  const subjects = placementSubjects(channel);
  const distribution = channel === "exam_distribution";
  const fields = document.getElementById("placementScoreFields");
  if (fields) fields.hidden = !subjects.length;
  const hint = document.getElementById("placementScoreHint");
  if (hint) hint.textContent = distribution
    ? "學測與分科都填 60 級分，未填以 0 計算"
    : channel === "star_recommendation" ? "校排填百分比，未填以 0 計算"
    : "含個申與四技，未填以 0 計算";
  document.querySelectorAll("[data-placement-score]").forEach(input => {
    const subject = input.dataset.placementScore;
    input.closest("label").hidden = !subjects.includes(subject);
    const value = state.placement.scores[subject] || "";
    if (input.value !== value) input.value = value;
    if (["國文", "英文", "數A", "數B", "社會", "自然"].includes(subject)) {
      input.max = distribution ? "60" : "15";
      input.placeholder = distribution ? "0–60" : "0–15";
    }
    input.required = subject === "在校" && channel === "star_recommendation";
    if (subject === "在校") input.min = "0.01";
    // 讀螢幕軟體除了科目名稱，也唸出可填的範圍與單位；瀏覽器不自動帶入舊值。
    input.setAttribute("aria-label", subject === "英聽" ? "英聽等級，填 A、B、C 或 F"
      : subject === "在校" ? "在校成績百分比，例如 15 代表前 15%"
      : `${subject}，${input.min || 0} 到 ${input.max} ${["數甲", "數乙", "歷史", "地理", "公民", "物理", "化學", "生物"].includes(subject) ? "分科級分" : "級分"}`);
    input.setAttribute("aria-describedby", "placementScoreHint");
    input.autocomplete = "off";
  });
  document.querySelectorAll("[data-placement-channel]").forEach((button) => {
    const selected = channel === button.dataset.placementChannel;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  document.querySelectorAll("[data-placement-ownership]").forEach((button) => {
    button.classList.toggle("active", state.placement.schoolOwnership === button.dataset.placementOwnership);
  });
  document.querySelector("[data-placement-top]")?.classList.toggle("active", state.placement.topUniversityOnly);
  document.querySelectorAll("[data-placement-special]").forEach((button) => {
    button.classList.toggle("active", state.placement.specialAdmissionMode === button.dataset.placementSpecial);
  });
  const runButton = document.getElementById("runPlacementAnalysis");
  if (runButton) runButton.disabled = !placementHasAnyInput(placementProfile());
}

function renderPlacementDirectionOptions() {
  if (!els.placementGroupChips || !els.placementCategoryChips) return;
  els.placementGroupChips.innerHTML = advancedGroupNames().map(placementGroupChipHtml).join("");
  const categoryNames = placementVisibleCategoryNames();
  els.placementCategoryChips.innerHTML = categoryNames.length
    ? categoryNames.map(placementCategoryChipHtml).join("")
    : `<span class="placement-direction-hint">先選一個學群，再挑選學類</span>`;

  els.placementGroupChips.querySelectorAll("[data-placement-group-chip]").forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.placementGroupChip;
      if (!value) return;
      if (state.placement.groups.includes(value)) {
        state.placement.groups = state.placement.groups.filter((item) => item !== value);
        state.placement.categories = state.placement.categories.filter((category) => placementCategoryBelongsToSelection(category));
      } else {
        state.placement.groups = [...state.placement.groups, value];
      }
      renderPlacementControls();
      renderPlacementAnalysis();
    });
  });

  els.placementCategoryChips.querySelectorAll("[data-placement-category-chip]").forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.placementCategoryChip;
      if (!value) return;
      if (state.placement.categories.includes(value)) {
        state.placement.categories = state.placement.categories.filter((item) => item !== value);
      } else {
        state.placement.categories = [...state.placement.categories, value];
      }
      renderPlacementControls();
      renderPlacementAnalysis();
    });
  });
}

function placementGroupChipHtml(name) {
  const active = state.placement.groups.includes(name) ? " active" : "";
  return `
    <button class="placement-direction-chip${active}" data-placement-group-chip="${escapeAttr(name)}">
      ${escapeHtml(name)}
    </button>
  `;
}

function placementCategoryChipHtml(name) {
  const active = state.placement.categories.includes(name) ? " active" : "";
  return `
    <button class="placement-direction-chip${active}" data-placement-category-chip="${escapeAttr(name)}">
      ${escapeHtml(displayCategoryName(name))}
    </button>
  `;
}

function placementVisibleCategoryNames() {
  if (!state.placement.groups.length) {
    return advancedCategoryNames("").slice(0, 28);
  }
  const selectedGroups = new Set(state.placement.groups);
  return [...new Set(state.groups
    .filter((row) => selectedGroups.has(row.groupName) && row.categoryName)
    .map((row) => row.categoryName))]
    .sort((a, b) => displayCategoryName(a).localeCompare(displayCategoryName(b), "zh-Hant"));
}

function placementCategoryBelongsToSelection(categoryName) {
  if (!state.placement.groups.length) return true;
  return state.groups.some((row) => row.categoryName === categoryName && state.placement.groups.includes(row.groupName));
}

function placementProfile() {
  return {
    scores: Object.fromEntries(placementSubjects(state.placement.channel).map(subject => [subject, state.placement.scores[subject] ?? ""])),
    // 申請：預設同時看個人申請與四技申請，可在結果篩選只看其中一種。
    channels: state.placement.channel === "personal_application"
      ? ({ university: ["personal_application"], tech: ["tech_application"] }[state.placement.applyScope] || ["personal_application", "tech_application"])
      : state.placement.channel !== "all"
        ? state.placement.channel ? [state.placement.channel] : []
        : ["personal_application", "tech_application", "star_recommendation", "exam_distribution"],
    schoolOwnership: state.placement.schoolOwnership,
    topUniversityOnly: state.placement.topUniversityOnly,
    specialAdmissionMode: state.placement.specialAdmissionMode || "exclude",
    groups: [...state.placement.groups],
    categories: [...state.placement.categories],
    schoolScope: state.placement.schoolScope || "all",
    region: state.placement.region || "",
    school: state.placement.school || "all",
    quickCategory: state.placement.quickCategory || "",
    dualDegreeOnly: Boolean(state.placement.dualDegreeOnly),
  };
}

// 一次畫一批，學生要看再往下載，避免一次產生上千張卡片。
const PLACEMENT_PAGE_SIZE = 120;

function renderPlacementTabCounts(rows) {
  const counts = {};
  (rows || []).forEach((row) => { counts[row.evaluation.status] = (counts[row.evaluation.status] || 0) + 1; });
  document.querySelectorAll("[data-placement-tab-count]").forEach((node) => {
    node.textContent = rows ? fmt.format(counts[node.dataset.placementTabCount] || 0) : "";
  });
}

function renderPlacementAnalysis() {
  if (!els.placementResults) return;
  renderPlacementControls();
  // 設定畫面只更新按鈕狀態，按「查看分析結果」才計算全體校系。
  if (state.placement.stage !== "results") return;
  const profile = placementProfile();
  const criteriaSummary = document.getElementById("placementCriteriaSummary");
  if (criteriaSummary) criteriaSummary.innerHTML = placementCriteriaSummaryHtml(profile);
  document.querySelectorAll("[data-placement-result-tab]").forEach((button) => {
    button.classList.toggle("active", (button.dataset.placementResultTab || "all") === state.placement.resultTab);
  });
  if (dataPending()) {
    renderPlacementTabCounts(null);
    els.placementResultCount.textContent = "—";
    els.placementResults.innerHTML = loadStatusHtml();
    return;
  }
  if (!placementHasAnyInput(profile)) {
    renderPlacementTabCounts(null);
    els.placementResultCount.textContent = "0";
    if (els.placementResultCountLabel) els.placementResultCountLabel.textContent = "筆符合";
    els.placementResults.innerHTML = `<div class="empty-state">先輸入至少一科成績，系統會依門檻與篩選標準整理可能校系。</div>`;
    return;
  }
  const allRows = placementAnalysisRows(profile);
  const visibleRows = allRows.filter((row) => row.evaluation.status === state.placement.resultTab);
  renderPlacementTabCounts(allRows);
  // 換分頁或條件改變時，回到第一批。
  const list = renderPlacementAnalysis.list;
  if (list?.rows !== allRows || list.tab !== state.placement.resultTab) {
    renderPlacementAnalysis.list = { rows: allRows, tab: state.placement.resultTab, shown: PLACEMENT_PAGE_SIZE };
  }
  const rows = visibleRows.slice(0, renderPlacementAnalysis.list.shown);
  const countLabel = {
    safe: "筆保底",
    match: "筆符合",
    near: "筆接近",
    miss: "筆未達",
    missing: "筆資料不足",
  }[state.placement.resultTab] || "筆結果";
  els.placementResultCount.textContent = fmt.format(visibleRows.length);
  if (els.placementResultCountLabel) els.placementResultCountLabel.textContent = countLabel;
  if (!rows.length) {
    els.placementResults.innerHTML = `<div class="empty-state">目前沒有此狀態的校系，可切換結果狀態，或放寬年度、學校與關鍵字等篩選。</div>`;
    return;
  }
  const remaining = visibleRows.length - rows.length;
  els.placementResults.innerHTML = rows.map(({ record, evaluation }) => placementResultCardHtml(record, evaluation)).join("")
    + (remaining > 0 ? `<div class="placement-load-more"><span>已顯示 ${fmt.format(rows.length)} / ${fmt.format(visibleRows.length)} 筆</span><button class="ghost-button" type="button" data-placement-more>再看 ${fmt.format(Math.min(remaining, PLACEMENT_PAGE_SIZE))} 筆</button></div>` : "");
  els.placementResults.querySelectorAll("[data-placement-detail]").forEach((button) => {
    button.addEventListener("click", () => openDetail(button.dataset.placementDetail));
  });
  els.placementResults.querySelectorAll("[data-compare]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation(); // 卡片本身點了會開詳情，追蹤按鈕不能一起觸發。
      toggleCompare(button.dataset.compare);
    });
  });
  els.placementResults.querySelector("[data-placement-more]")?.addEventListener("click", () => {
    renderPlacementAnalysis.list.shown += PLACEMENT_PAGE_SIZE;
    renderPlacementAnalysis();
    els.placementResults.querySelector("[data-placement-more]")?.focus({ preventScroll: true });
  });
}

function placementAnalysisRows(profile) {
  // 結果分頁切換不重跑門檻分析；成績、篩選或資料更新才重新計算。
  const key = JSON.stringify([profile, state.placement.year, state.placement.keyword, state.filters.advanced]);
  const previous = placementAnalysisRows.cache;
  if (previous?.key === key && previous.records === state.records
    && previous.results === state.results && previous.groups === state.groups
    && previous.standards === state.gsatStandards) return previous.rows;
  const collator = new Intl.Collator("zh-Hant");
  const rows = state.records
    .filter((record) => placementMatchesFilters(record, profile))
    .map((record) => ({ record, evaluation: evaluatePlacementRecord(record, profile) }))
    // 同一狀態內一般大學在前、科大（四技）在後；四技的級分差換算方式不同，不和個申混在一起比。
    // 達標的校系超出越少越前面，剛好達標排最前。有術科、APCS 等特殊條件的一律排在同一狀態的最後。
    // 最新年度優先，同年度再依狀態與差距排序。
    .sort((a, b) => Number(b.record.year) - Number(a.record.year)
      || placementStatusWeight(a.evaluation.status) - placementStatusWeight(b.evaluation.status)
      || Number(a.evaluation.specialConditions) - Number(b.evaluation.specialConditions)
      || isTechRecord(a.record) - isTechRecord(b.record)
      || a.evaluation.gapTotal - b.evaluation.gapTotal
      || (a.evaluation.margin ?? 0) - (b.evaluation.margin ?? 0)
      || collator.compare(`${a.record.schoolCode}${a.record.departmentName}`, `${b.record.schoolCode}${b.record.departmentName}`));
  placementAnalysisRows.cache = { key, records: state.records, results: state.results,
    groups: state.groups, standards: state.gsatStandards, rows };
  return rows;
}

function placementCriteriaSummaryHtml(profile) {
  const scoreTags = Object.entries(profile.scores)
    .filter(([, value]) => String(value || "").trim())
    .map(([subject, value]) => `<button type="button" class="placement-score-edit" data-placement-edit-score="${escapeAttr(subject)}" aria-label="修改${escapeAttr(shortSubject(subject))}成績：${escapeAttr(value)}">${escapeHtml(`${shortSubject(subject)} ${value}`)}</button>`);
  const directionTags = [
    ...profile.groups,
    ...profile.categories.map(displayCategoryName),
  ];
  return scoreTags.join("") + directionTags.filter(Boolean)
    .map((label) => `<span>${escapeHtml(label)}</span>`).join("");
}

function placementSummaryCardsHtml(rows) {
  const counts = rows.reduce((acc, row) => {
    const status = row.evaluation?.status || "missing";
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, { safe: 0, match: 0, near: 0, miss: 0 });
  const cards = [
    { key: "safe", label: "保底", value: counts.safe, note: "超過門檻 2 分以上" },
    { key: "match", label: "符合", value: counts.match, note: "剛好達標或超過 1 分" },
    { key: "near", label: "接近", value: counts.near, note: "差距較小可參考" },
    { key: "miss", label: "未達", value: counts.miss, note: "門檻仍有差距" },
  ];
  return cards.map((card) => `
    <article class="placement-summary-card ${escapeAttr(card.key)}">
      <span>${escapeHtml(card.label)}</span>
      <strong>${fmt.format(card.value)}</strong>
      <small>${escapeHtml(card.note)}</small>
    </article>
  `).join("");
}

function placementHasAnyInput(profile) {
  if (!profile.channels?.length) return false;
  if (profile.channels.length === 1 && profile.channels[0] === "star_recommendation"
    && !(Number(profile.scores.在校) > 0 && Number(profile.scores.在校) <= 100)) return false;
  return Object.values(profile.scores || {}).some(value => String(value ?? "").trim() !== "");
}

function isTechRecord(record) {
  return record.channelKey === "tech_application" ? 1 : 0;
}

function placementStatusWeight(status) {
  return { safe: 0, match: 1, near: 2, miss: 3 }[status] ?? 4;
}

function placementResultCardHtml(record, evaluation) {
  const statusLabel = {
    safe: "保底",
    match: "符合",
    near: "接近",
    miss: "未達",
    missing: "資料不足",
  }[evaluation.status] || "未判斷";
  const summary = placementCardNote(evaluation);
  // 標題旁寫「需術科」「需APCS」；軍校已有（軍校）標籤。細項寫在下方「另需」。
  const conditions = evaluation.conditions || [];
  const specialCondition = conditions.filter(item => item.key !== "military")
    .map(item => `<span class="special-admission-badge">需${escapeHtml(item.label)}</span>`).join("");
  // 官方原表全是「--」：申請人數未超過倍率，一階沒有刷人。
  const noScreeningHtml = evaluation.noScreening
    ? `<span class="placement-req-group"><span class="placement-req-label">一階篩選：未篩選（申請人少）</span></span>` : "";
  const conditionsHtml = conditions.length
    ? `<span class="placement-req-group placement-req-extra"><span class="placement-req-label">另需</span>${conditions
      .map(item => `<span class="placement-req note">${escapeHtml(item.detail ? `${item.label}：${item.detail}` : `${item.label}（詳見簡章）`)}</span>`).join("")}</span>`
    : "";
  return `
    <article class="placement-result-card ${escapeAttr(evaluation.status)} is-clickable" data-placement-detail="${escapeAttr(record.id)}">
      <div class="placement-result-main">
        <div class="placement-result-title">
          <strong>${escapeHtml(record.schoolName)}</strong>
          <h3>${escapeHtml(record.departmentName)}${specialAdmissionBadgeHtml(record)}${dualDegreeBadgeHtml(record)}${specialCondition}</h3>
          <p class="placement-result-meta">
            <span>${escapeHtml(record.year)} ${escapeHtml(channelShort(record.channelKey))}</span>
            <span class="placement-status ${escapeAttr(evaluation.status)}">${escapeHtml(statusLabel)}</span>
            ${summary ? `<span class="placement-result-summary">${escapeHtml(summary)}</span>` : ""}
          </p>
        </div>
        ${compareToggleHtml(record)}
      </div>
      <div class="placement-result-side">
        <div class="placement-requirements">
          ${placementRequirementChipsHtml(evaluation.requirements, evaluation.status === "missing")}${noScreeningHtml}${conditionsHtml}
        </div>
      </div>
    </article>
  `;
}

function placementMatchesFilters(record, profile) {
  // 簡章剛公告的年度沒有篩選結果，也還沒有當年的學測五標，無法判斷落點。
  if (record.resultsPending) return false;
  if (state.placement.year !== "all" && String(record.year) !== state.placement.year) return false;
  if (profile.school && profile.school !== "all" && (record.schoolFilterName || record.schoolName) !== profile.school) return false;
  if (profile.dualDegreeOnly && !matchesDualDegree(record)) return false;
  if (!schoolScopesAllow(record, profile.schoolScope)) return false;
  if (!regionsAllow(record, profile.region)) return false;
  if (!queryKeywordMatches(record, state.placement.keyword)) return false;
  if (typeof recordMatchesAdvancedFilters === "function" && !recordMatchesAdvancedFilters(record)) return false;
  if (!profile.channels.includes(record.channelKey)) return false;
  if (!placementChannelHasRequiredScores(record, profile)) return false;
  if (profile.schoolOwnership !== "all" && schoolOwnership(record) !== profile.schoolOwnership) return false;
  if (profile.topUniversityOnly && !isTopUniversity(record)) return false;
  const needles = placementSelectedNeedles(profile);
  if (needles.size && !matchesGroup(record, needles)) return false;
  if (profile.quickCategory && !quickCategoriesMatch(record, profile.quickCategory)) return false;
  return true;
}

function placementSelectedNeedles(profile) {
  return cachedGroupNeedles(profile.groups || [], profile.categories || []);
}

// 四技申請一階：學測加權平均（百分制）和官方最低篩選標準比較，差距換算成級分顯示。
function evaluateTechPlacement(record, profile) {
  const nearLevel = 1; // 加權平均差 1 級分以內列為「接近」
  const tech = record.techApplication || {};
  const weights = (record.weightedSubjects || []).map((item) => ({ subject: shortSubject(item.subject), weight: Number(item.weight) }))
    .filter((item) => item.weight > 0);
  const scores = weights.map((item) => placementScoreValue(profile, item.subject));
  if (!weights.length || tech.screeningStandard == null || !Number.isFinite(Number(tech.screeningStandard)) || scores.some((score) => score == null)) {
    return { status: "missing", requirements: [], gapTotal: 0, missingCount: 1, missCount: 0, tech: true };
  }
  const total = weights.reduce((sum, item) => sum + item.weight, 0);
  const average = weights.reduce((sum, item, index) => sum + scores[index] * item.weight, 0) / total;
  const threshold = Number(tech.screeningStandard) * 15 / 100;
  // 官方標準精確到百分制小數兩位，比較時用百分制避免換算捨入誤差。
  const passed = Number((average / 15 * 100).toFixed(2)) >= Number(tech.screeningStandard);
  // 通過時 gap 為負值（超出的級分），用來判斷保底。
  const gap = threshold - average;
  const requirement = { kind: "techAverage", subjects: weights.map((item) => item.subject), weights, actual: average, threshold,
    zero: Number(tech.screeningStandard) === 0, source: "加權平均篩選", status: passed ? "match" : "miss", gap };
  return { status: passed ? "match" : gap <= nearLevel ? "near" : "miss", requirements: [requirement], gapTotal: passed ? 0 : gap,
    missingCount: 0, missCount: passed ? 0 : 1, tech: true };
}

// 達標的校系再分兩級：每個篩選門檻都超過 2 分以上為「保底」，剛好或只超過 1 分為「符合」。
// 術科、APCS、軍校甄試等學測以外的條件一併帶出，卡片逐項寫清楚，排序時排在同一狀態的最後。
function evaluatePlacementRecord(record, profile) {
  const safeMargin = 2;
  const conditions = AdmissionRules.specialConditionList?.(record) || [];
  const evaluation = { ...evaluatePlacementRecordBase(record, profile), specialConditions: conditions.length > 0, conditions };
  if (evaluation.status === "missing") return { ...evaluation, missingReason: placementMissingReason(record, evaluation) };
  if (evaluation.status !== "match") return evaluation;
  const margin = placementSafetyMargin(evaluation.requirements);
  return { ...evaluation, margin, status: margin != null && margin >= safeMargin - 1e-9 ? "safe" : "match" };
}

// 資料不足的原因，寫在卡片上。對照過官方原表的「--」已視為該順位沒刷人、照常判定，
// 這裡只剩未核對的空白（可能是讀圖沒讀到），寫「一階結果待核對」。
function placementMissingReason(record, evaluation) {
  if (evaluation.tech) return "缺一階標準";
  if (record.channelKey === "exam_distribution") return "無去年錄取分數";
  if (record.channelKey === "star_recommendation") return "缺校排標準";
  if (record.channelKey !== "personal_application") return "";
  const sieve = record.applySieveResult || {};
  const items = sieve.rankedItems || [];
  const scored = (item) => /^\d/.test(String(item.score ?? ""));
  const academic = new Set(["國文", "英文", "數A", "數B", "社會", "自然"]);
  const isAcademic = (item) => (item.subjects || []).every((name) => academic.has(AdmissionRules.subject(name)));
  if ((sieve.specializations || []).length) return "依主修術科篩選";
  if (!Object.keys(sieve).length) return "尚未收錄一階結果";
  if (sieve.publishedStatus === "not-published" || (items.length && items.every((item) => !scored(item)))) return "一階結果待核對";
  if (items.length && !items.some(isAcademic)) {
    return items.some((item) => (item.subjects || []).some((name) => /APCS|程式/.test(name))) ? "一階看APCS" : "一階看術科";
  }
  if (items.some((item) => isAcademic(item) && !scored(item))) return "一階結果待核對";
  if (evaluation.missingCount) return "檢定待核對";
  return "無一階篩選資料";
}

// 取最緊的門檻超出多少（gap 為門檻減成績，超出時為負值）。
// 檢定、英聽等只需通過的條件不算在內；沒有其他條件時才用它們判斷。
function placementSafetyMargin(requirements) {
  const comparable = (requirements || []).filter((item) => item.status === "match" && Number.isFinite(Number(item.gap)) && item.kind !== "note");
  const passFail = (item) => item.kind === "listening" || ["檢定", "數學檢定", "學測"].includes(item.source);
  const ranked = comparable.filter((item) => !passFail(item));
  const pool = ranked.length ? ranked : comparable;
  if (!pool.length) return null;
  return Math.min(...pool.map((item) => -Number(item.gap)));
}

function evaluatePlacementRecordBase(record, profile) {
  if (record.channelKey === "tech_application") return evaluateTechPlacement(record, profile);
  if (record.channelKey === "personal_application") return AdmissionRules.evaluate(record, profile, state.gsatStandards);
  const requirements = placementRecordRequirements(record);
  if (!requirements.length) return { status: "missing", requirements: [], gapTotal: 0, missingCount: 1, missCount: 0 };
  const checked = requirements.map((requirement) => placementRequirementResult(requirement, profile));
  const comparable = checked.filter((item) => item.status !== "missing");
  const missingCount = checked.length - comparable.length;
  const missCount = comparable.filter((item) => item.status === "miss").length;
  const gapTotal = comparable.reduce((sum, item) => sum + Math.max(0, item.gap || 0), 0);
  let status = missingCount ? "missing" : "match";
  if (missCount && gapTotal <= 3) status = "near";
  else if (missCount) status = "miss";
  return { status, requirements: checked, gapTotal, missingCount, missCount };
}

function placementRecordRequirements(record) {
  if (record.channelKey === "personal_application") return placementApplyRequirements(record);
  if (record.channelKey === "star_recommendation") return placementStarRequirements(record);
  if (record.channelKey === "exam_distribution") return placementDistributionRequirements(record);
  return [];
}

function placementApplyRequirements(record) {
  return AdmissionRules.requirements(record, state.gsatStandards);
}

function legacyPlacementApplyRequirements(record) {
  const requirements = [];
  applySieveRankedItems(record).forEach((item) => {
    const threshold = Number(item.score);
    const isSingleSubject = item.subjects?.length === 1;
    if (Number.isFinite(threshold) && threshold > 0 && item.subjects?.length && (!isSingleSubject || threshold <= 15)) {
      requirements.push({ kind: isSingleSubject ? "score" : "sum", subjects: item.subjects.map(shortSubject), threshold, source: "篩選" });
    }
  });
  if (!requirements.length) {
    (record.applySieveResult?.sieveResultItems || []).forEach((item) => {
      const threshold = Number(item.score);
      const isSingleSubject = item.subjects?.length === 1;
      if (Number.isFinite(threshold) && threshold > 0 && item.subjects?.length && (!isSingleSubject || threshold <= 15)) {
        requirements.push({ kind: isSingleSubject ? "score" : "sum", subjects: item.subjects.map(shortSubject), threshold, source: "篩選" });
      }
    });
  }
  (record.cacDetail?.screeningSubjects || []).forEach((item) => {
    const subject = shortSubject(item.subject);
    const score = state.gsatStandards?.[String(record.year)]?.[normalizeSubject(item.subject)]?.[item.standard];
    if (subject && score != null) {
      requirements.push({ kind: "score", subjects: [subject], threshold: Number(score), source: "申請" });
    }
  });
  if (record.examRequired === "是") {
    requirements.push({ kind: "note", subjects: ["術科"], threshold: null, source: "術科" });
  }
  return uniquePlacementRequirements(requirements);
}

function placementStarRequirements(record) {
  const requirements = [];
  const testItems = record.starAdmissionResult?.testRequirements?.length
    ? record.starAdmissionResult.testRequirements
    : record.cacDetail?.testRequirements || [];
  testItems.forEach((item) => {
    const subject = shortSubject(item.subject);
    const score = item.score || state.gsatStandards?.[String(record.year)]?.[normalizeSubject(item.subject)]?.[item.standard];
    if (subject && score) requirements.push({ kind: "score", subjects: [subject], threshold: Number(score), source: "學測" });
  });
  const rankText = record.starAdmissionResult?.distributionStandards?.[0]?.firstRoundStandard
    || record.starAdmissionResult?.distributionStandards?.[0]?.secondRoundStandard
    || record.starRankStandard?.academicRankPercentileStandard
    || "";
  const rank = Number(String(rankText).match(/(\d+(?:\.\d+)?)/)?.[1]);
  if (Number.isFinite(rank)) requirements.push({ kind: "percent", subjects: ["在校"], threshold: rank, source: "校排" });
  return uniquePlacementRequirements(requirements);
}

function placementDistributionRequirements(record) {
  const weighted = (record.weightedSubjects || [])
    .filter((item) => item?.raw && item.raw !== "--" && item.raw !== "---")
    .map((item) => ({
      subject: distributionSubjectLabel(item.subject),
      weight: Number(distributionWeightLabel(item.weight)),
    }))
    .filter((item) => item.subject && Number.isFinite(item.weight));
  const result = distributionResult(record);
  const totalScore = result?.regularTotalScore;
  const total = totalScore == null || String(totalScore).trim() === "" ? NaN : Number(totalScore);
  if (!weighted.length) return [];
  return [{
    kind: "weightedTotal",
    subjects: weighted.map((item) => item.subject),
    weighted,
    threshold: Number.isFinite(total) ? total : null,
    source: "分發",
  }];
}

function uniquePlacementRequirements(requirements) {
  const merged = [];
  const seen = new Set();
  const strictestIndex = new Map();
  requirements.forEach((item) => {
    // 個申可能同時提供「篩選」與「申請」兩個來源；同一科目只顯示較高的門檻。
    if (["score", "sum"].includes(item.kind)) {
      const strictestKey = `${item.kind}|${item.subjects.join("+")}`;
      const existingIndex = strictestIndex.get(strictestKey);
      if (existingIndex == null) {
        strictestIndex.set(strictestKey, merged.length);
        merged.push(item);
      } else if (Number(item.threshold) > Number(merged[existingIndex].threshold)) {
        merged[existingIndex] = item;
      }
      return;
    }
    const key = `${item.kind}|${item.subjects.join("+")}|${item.threshold}|${item.source}`;
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(item);
  });
  return merged;
}

function placementRequirementResult(requirement, profile) {
  if (requirement.kind === "note") return { ...requirement, status: "missing", actual: "", gap: 0 };
  if (requirement.kind === "weightedTotal") {
    let missing = false;
    const actual = requirement.weighted.reduce((sum, item) => {
      const score = placementScoreValue(profile, item.subject);
      if (score == null) missing = true;
      return sum + (Number(score || 0) * item.weight);
    }, 0);
    if (missing || requirement.threshold == null) return { ...requirement, status: "missing", actual, gap: 0 };
    const gap = requirement.threshold - actual;
    return { ...requirement, status: gap <= 0 ? "match" : "miss", actual, gap };
  }
  if (requirement.kind === "percent") {
    const actual = placementScoreValue(profile, "在校");
    if (actual == null) return { ...requirement, status: "missing", actual: "", gap: 0 };
    const gap = actual - requirement.threshold;
    return { ...requirement, status: gap <= 0 ? "match" : "miss", actual, gap };
  }
  const scores = requirement.subjects.map((subject) => placementScoreValue(profile, subject));
  if (scores.some((score) => score == null)) return { ...requirement, status: "missing", actual: "", gap: 0 };
  const actual = requirement.kind === "sum" ? scores.reduce((sum, score) => sum + score, 0) : scores[0];
  const gap = requirement.threshold - actual;
  return { ...requirement, status: gap <= 0 ? "match" : "miss", actual, gap };
}

function placementScoreValue(profile, subject) {
  const key = advancedSubjectKey(subject) || shortSubject(subject);
  const raw = profile.scores?.[key] ?? profile.scores?.[shortSubject(subject)] ?? "";
  // 科目空白沿用 0 分；校排空白不能當成前 0% 而通過所有繁星條件。
  if (String(raw).trim() === "" || raw == null) return key === "在校" ? null : 0;
  const value = Number(raw);
  const distribution = profile.channels?.length === 1 && profile.channels[0] === "exam_distribution";
  const max = key === "在校" ? 100 : !distribution && ["國文", "英文", "數A", "數B", "社會", "自然"].includes(key) ? 15 : 60;
  return Number.isFinite(value) && value >= 0 && value <= max
    && (key === "在校" ? value > 0 : Number.isInteger(value)) ? value : null;
}

function placementRequirementLabel(item) {
  if (item.kind === "techAverage") {
    if (item.zero) return `加權平均 ${formatTechLevel(item.actual, 2)}／未篩除申請者`;
    return `加權平均 ${formatTechLevel(item.actual, 2)}／${formatTechLevel(item.threshold, 2)} 級分`;
  }
  if (["any", "listening"].includes(item.kind)) return AdmissionRules.describe(item);
  const subject = item.subjects.join("+");
  if (item.kind === "weightedTotal") {
    const actual = Number(item.actual || 0).toFixed(1).replace(/\.0$/, "");
    return item.threshold == null ? `估算 ${actual}` : `總分 ${actual}/${item.threshold}`;
  }
  if (item.kind === "percent") return `在校 ${item.actual || "--"}/${item.threshold}%`;
  if (item.kind === "note") return item.source || subject;
  return `${subject} ${item.actual || "--"}／${item.threshold}`;
}

function placementRequirementLabels(item) {
  if (item.kind === "any") {
    const options = item.checkedOptions || item.options;
    return options.map((option) => ({ item: option, label: placementRequirementLabel(option) }));
  }
  return [{ item, label: placementRequirementLabel(item) }];
}

function placementRequirementChipsHtml(requirements, incomplete = false) {
  const isTest = (item) => ["檢定", "數學檢定"].includes(item.source);
  const tests = requirements.filter(isTest);
  const primary = requirements.filter((item) => !isTest(item));
  // 一階篩選只寫門檻，不重複學生的成績；未達由標籤顏色表示。
  const thresholdLabel = (item) => {
    if (item.kind === "any") return (item.checkedOptions || item.options).map(thresholdLabel).join(" 或 ");
    if (item.kind === "techAverage") return item.zero ? "加權平均 未篩除申請者" : `加權平均 ${formatTechLevel(item.threshold, 2)} 級分`;
    if (["score", "sum"].includes(item.kind)) return `${item.subjects.join("+")} ${item.threshold}`;
    return placementRequirementLabel(item);
  };
  const numericLabel = (item) => item.kind === "any"
    ? (item.checkedOptions || item.options).map(numericLabel).join(" 或 ")
    : placementRequirementLabel(item);
  const testLabel = (item) => item.kind === "any"
    ? (item.checkedOptions || item.options).map(testLabel).join(" 或 ")
    : `${placementRequirementLabel(item)} ${item.standard || "檢定"}`;
  const testChip = (item, label) => `<span class="placement-req placement-req-test ${escapeAttr(item.status)}">${escapeHtml(label)}${item.status === "miss" ? " · 未達" : ""}</span>`;
  const group = (label, chips) => chips.length ? `<span class="placement-req-group"><span class="placement-req-label">${label}</span>${chips.join("")}</span>` : "";
  const screening = primary.filter(item => ["倍率篩選", "官方篩選暫估", "篩選資料暫估", "加權平均篩選"].includes(item.source));
  const other = primary.filter(item => !screening.includes(item));
  const chip = (item, label) => `<span class="placement-req ${escapeAttr(item.status)}">${escapeHtml(label(item))}</span>`;
  // 申請門檻全部達標時合成一句；有沒達到的才逐項列出。資料不足的校系只能說已收錄的項目符合。
  const unmetTests = tests.filter((item) => item.status !== "match");
  const testsHtml = tests.length && !unmetTests.length
    ? `<span class="placement-req-group"><span class="placement-req-label">申請門檻：${incomplete ? "已收錄項目符合" : "已符合"}</span></span>`
    : group("申請門檻", unmetTests.map(item => testChip(item, testLabel(item))));
  return testsHtml
    + group("一階篩選", screening.map(item => chip(item, thresholdLabel)))
    + other.map(item => chip(item, numericLabel)).join("");
}

// 卡片狀態標籤旁的短句。標籤已寫保底／符合／接近／未達／資料不足，這裡只補差距；資料不足寫原因。
function placementCardNote(evaluation) {
  return evaluation.status === "missing" ? evaluation.missingReason || "" : placementResultSummary(evaluation);
}

// 所有管道同一種寫法：剛好達標／超出 N／差 N，資料是估計或不完整時加「・暫估」。
function placementResultSummary(evaluation) {
  if (evaluation.status === "missing") return "資料不足";
  const number = (value) => evaluation.tech ? formatTechGap(value) : String(Number(value.toFixed(1)));
  let text;
  if (["safe", "match"].includes(evaluation.status)) {
    const margin = evaluation.margin == null ? null : Math.max(0, Number(evaluation.margin));
    text = margin == null ? "達標" : margin < 0.05 ? "剛好達標" : `超出 ${number(margin)}`;
  } else {
    text = `差 ${number(Number(evaluation.gapTotal) || 0)}`;
  }
  return evaluation.estimatedScreeningData || evaluation.pendingData ? `${text}・暫估` : text;
}

// 七個地區：依各校主校區所在縣市（基隆併入雙北）。系名或校名標有校區的，改用該校區所在地。
const SCHOOL_REGIONS = {
  taipei: "世新大學 中國文化大學 中國科技大學 中華科技大學 亞東科技大學 台北海洋科技大學 國立政治大學 國立臺北商業大學 國立臺北大學 國立臺北教育大學 國立臺北科技大學 國立臺北藝術大學 國立臺北護理健康大學 國立臺灣大學 國立臺灣師範大學 國立臺灣海洋大學 國立臺灣科技大學 國立臺灣藝術大學 國防醫學大學 大同大學 宏國德霖科技大學 實踐大學 崇右影藝科技大學 德明財經科技大學 德育學校財團法人德育護理健康學院 明志科技大學 景文科技大學 東南科技大學 東吳大學 淡江大學 真理大學 聖約翰科技大學 致理科技大學 臺北城市科技大學 臺北基督學院 臺北市立大學 臺北醫學大學 華梵大學 輔仁大學 醒吾科技大學 銘傳大學 馬偕醫學大學 馬偕醫學院 黎明技術學院",
  taoyuan: "中原大學 中華大學 健行科技大學 元培醫事科技大學 元智大學 南亞技術學院 國立中央大學 國立清華大學 國立陽明交通大學 國立聯合大學 國立體育大學 國防大學 敏實科技大學 明新科技大學 玄奘大學 育達科技大學 萬能科技大學 長庚大學 長庚學校財團法人長庚科技大學 開南大學 龍華科技大學",
  taichung: "中國醫藥大學 中山醫學大學 中臺科技大學 亞洲大學 修平科技大學 僑光科技大學 南開科技大學 國立中興大學 國立勤益科技大學 國立暨南國際大學 國立彰化師範大學 國立臺中教育大學 國立臺中科技大學 國立臺灣體育運動大學 大葉大學 嶺東科技大學 建國科技大學 弘光科技大學 朝陽科技大學 東海大學 逢甲大學 靜宜大學",
  chiayi: "中信科技大學 中信金融管理學院 中華醫事科技大學 南臺科技大學 南華大學 台南應用科技大學 吳鳳科技大學 嘉藥學校財團法人嘉南藥理大學 國立中正大學 國立嘉義大學 國立成功大學 國立臺南大學 國立臺南藝術大學 國立虎尾科技大學 國立雲林科技大學 崑山科技大學 康寧大學 長榮大學",
  east: "佛光大學 國立宜蘭大學 國立東華大學 國立臺東大學 慈濟大學",
  kaoping: "台鋼科技大學 國立中山大學 國立屏東大學 國立屏東科技大學 國立高雄大學 國立高雄師範大學 國立高雄科技大學 國立高雄餐旅大學 大仁科技大學 文藻外語大學 樹德科技大學 正修科技大學 美和科技大學 義守大學 輔英科技大學 高雄醫學大學",
  islands: "國立金門大學 國立澎湖科技大學",
};
const regionSchoolKey = name => String(name || "").replace(/[（(].*?[)）]/g, "").replace(/台(?!北海洋|南應用|鋼)/g, "臺").replace(/\s/g, "");
const SCHOOL_REGION_BY_NAME = new Map(Object.entries(SCHOOL_REGIONS)
  .flatMap(([region, names]) => names.split(" ").map(name => [regionSchoolKey(name), region])));
const CAMPUS_REGIONS = [
  [/(臺北|台北|士林|淡水)(校區)?$|(臺北|台北|士林|淡水)校區/, "taipei"],
  [/(桃園|新竹|林口)(校區)?$|(桃園|新竹|林口)校區/, "taoyuan"],
  [/嘉義校區/, "chiayi"],
  [/(高雄)$|高雄校區/, "kaoping"],
];
// 陽明交大的醫學、牙醫、藥學與醫事相關學系在臺北陽明校區，其餘在新竹。
const NYCU_TAIPEI_DEPARTMENTS = /^(醫學系|牙醫學系|中醫學系|藥學系|護理學系|物理治療暨輔助科技學系|生物醫學影像暨放射科學系|醫學生物技術暨檢驗學系|生命科學系暨基因體科學研究所|生物醫學工程學系)/;

function schoolRegion(record) {
  const school = String(record?.schoolName || "");
  const department = String(record?.departmentName || "").replace(/\s/g, "");
  const campus = school.match(/[（(](.+?)[)）]/)?.[1] || department.match(/[^（(]*校區/g)?.pop() || "";
  if (campus) {
    const hit = CAMPUS_REGIONS.find(([pattern]) => pattern.test(campus));
    if (hit) return hit[1];
  }
  const key = regionSchoolKey(school);
  if (key === "國立陽明交通大學" && NYCU_TAIPEI_DEPARTMENTS.test(department)) return "taipei";
  return SCHOOL_REGION_BY_NAME.get(key) || "";
}

function placementSchoolScopeAllows(record, scope = "all") {
  // 精準篩選搜尋加入的個別學校：school:學校全名。
  if (String(scope).startsWith("school:")) return (record.schoolFilterName || record.schoolName) === String(scope).slice(7);
  const areas = { "area-north": "北", "area-central": "中", "area-south": "南", "area-east": "東" };
  if (areas[scope]) return AdmissionCatalog.matchesArea(record, areas[scope]);
  if (scope === "public" || scope === "private") return schoolOwnership(record) === scope;
  if (scope === "top") return isTopUniversity(record);
  // 科大：四技申請的校系（科技大學、技術學院與招四技的大學）。
  if (scope === "tech") return record.channelKey === "tech_application";
  if (scope === "medical") {
    return ["臺北醫學大學", "中山醫學大學", "中國醫藥大學", "高雄醫學大學", "馬偕醫學大學", "馬偕醫學院", "國防醫學大學", "國防醫學院"]
      .some((name) => normalize(name) === normalize(stripSchoolCampus(record.schoolName)));
  }
  if (scope === "central") return ["國立中央大學", "國立中興大學", "國立中山大學", "國立中正大學"].includes(record.schoolName);
  // 師大只指臺師大；師範是其他師範與教育大學。
  if (scope === "teacher") {
    return [
      "國立彰化師範大學", "國立高雄師範大學",
      "國立臺北教育大學", "國立臺中教育大學", "國立臺南大學", "臺北市立大學",
    ].some((name) => normalize(name) === normalize(record.schoolName));
  }
  const schoolScopes = {
    ntu: ["國立臺灣大學", "國立台灣大學", "臺灣大學", "台灣大學"],
    nthu: ["國立清華大學", "清華大學"],
    nycu: ["國立陽明交通大學", "陽明交通大學"],
    ncku: ["國立成功大學", "成功大學"],
    nccu: ["國立政治大學", "政治大學"],
    ntpu: ["國立臺北大學", "國立台北大學", "臺北大學", "台北大學"],
    ntnu: ["國立臺灣師範大學", "國立台灣師範大學", "臺灣師範大學", "台灣師範大學"],
    ntust: ["國立臺灣科技大學", "國立台灣科技大學"],
    ntut: ["國立臺北科技大學", "國立台北科技大學"],
    military: ["國防大學", "國防醫學大學", "國防醫學院"],
    scu: ["東吳大學"],
    fju: ["輔仁大學"],
    ncu: ["國立中央大學"],
    nchu: ["國立中興大學"],
    nsysu: ["國立中山大學"],
    ccu: ["國立中正大學"],
    tku: ["淡江大學"],
    fcu: ["逢甲大學"],
    thu: ["東海大學"],
  };
  if (schoolScopes[scope]) return schoolScopes[scope].some((name) => normalize(name) === normalize(record.schoolName));
  return true;
}

function placementChannelHasRequiredScores(record, profile) {
  if (record.channelKey === "personal_application" || record.channelKey === "tech_application") return true;
  if (record.channelKey === "star_recommendation") return placementScoreValue(profile, "在校") != null;
  if (record.channelKey === "exam_distribution") {
    return ["數甲", "數乙", "歷史", "地理", "公民", "物理", "化學", "生物"]
      .some((subject) => placementScoreValue(profile, subject) != null);
  }
  return true;
}

function renderTable() {
  if (dataPending()) {
    els.resultCount.textContent = "—";
    els.recordTableBody.innerHTML = `<tr><td colspan="3">${loadStatusHtml()}</td></tr>`;
    return;
  }
  els.resultCount.textContent = fmt.format(state.filtered.length);
  syncWorkbenchControls();
  // Special selection can be browsed in full across the available years.
  // Keep the all-channel workbench responsive when it contains tens of thousands of rows.
  const rows = state.filters.channel === "special_selection" ? state.filtered : state.filtered.slice(0, 350);
  if (!rows.length) {
    els.recordTableBody.innerHTML = `<tr><td colspan="3"><div class="empty-state">目前沒有符合條件的校系，可清除關鍵字或放寬篩選。</div></td></tr>`;
    return;
  }
  els.recordTableBody.innerHTML = rows.map(record => workbenchRecordRowHtml(record, false, true)).join("");

  els.recordTableBody.querySelectorAll("[data-detail]").forEach((button) => {
    button.addEventListener("click", () => openDetail(button.dataset.detail));
  });
  els.recordTableBody.querySelectorAll("[data-compare]").forEach((button) => {
    button.addEventListener("click", () => toggleCompare(button.dataset.compare));
  });
}

// 工作臺上方：年度與管道的快速選項、「重設」只在有篩選時出現、追蹤清單浮動列。
function workbenchFiltersActive() {
  const f = state.filters;
  return f.year !== "latest" || f.channel !== "all" || f.school !== "all" || Boolean(f.keyword)
    || Boolean(f.schoolScope && f.schoolScope !== "all") || Boolean(f.region) || Boolean(f.quickCategory) || Boolean(f.dualDegreeOnly)
    || Boolean(state.linkedGroup) || Boolean(advancedFilterSummaryText());
}

function setupWorkbenchSegments() {
  document.querySelectorAll("[data-seg-for]").forEach((group) => {
    const select = document.getElementById(group.dataset.segFor);
    if (!select) return;
    group.innerHTML = [...select.options].map((option) => (
      `<button type="button" class="wb-seg-option" data-seg-value="${escapeAttr(option.value)}" aria-pressed="false">${escapeHtml(group.dataset.segAllLabel && option.value === "all" ? group.dataset.segAllLabel : option.textContent)}</button>`
    )).join("");
    group.addEventListener("click", (event) => {
      const button = event.target.closest("[data-seg-value]");
      if (!button || select.value === button.dataset.segValue) return;
      select.value = button.dataset.segValue;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });
}

function syncWorkbenchControls() {
  document.querySelectorAll("[data-seg-for]").forEach((group) => {
    const select = document.getElementById(group.dataset.segFor);
    group.querySelectorAll("[data-seg-value]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.segValue === select?.value));
    });
  });
  const reset = document.getElementById("resetFiltersButton");
  if (reset) reset.hidden = !workbenchFiltersActive();
  const tray = document.getElementById("compareTray");
  if (tray) {
    tray.hidden = !state.compare.length;
  }
}

// 校系查詢與落點結果共用同一顆追蹤按鈕，狀態由 syncCompareButtons 一起更新。
function compareToggleHtml(record) {
  const inCompare = state.compare.some((item) => item.id === record.id);
  const name = `${record.schoolName}${record.departmentName}`;
  return `<button class="small-button rec-compare${inCompare ? " is-on" : ""}" type="button" data-compare="${escapeAttr(record.id)}" aria-pressed="${inCompare}" aria-label="${inCompare ? "從追蹤清單移除" : "加入追蹤清單"}：${escapeAttr(name)}">${inCompare ? "已追蹤" : "＋ 追蹤"}</button>`;
}

// 工作臺與追蹤清單共用同一列，確保管道、標準與軍校等備註一致。
// 繁星一階、二階使用同樣的條件列；其他管道依主要條件呈現。
function workbenchRecordRowHtml(record, comparing = false, showHot = false) {
  const summary = recordSummary(record);
  const keyPart = (key) => `<span class="rec-label">${escapeHtml(key.label)}</span><span class="rec-key-value">${key.html}</span>`;
  const keys = [summary.key, summary.secondKey].filter(Boolean);
  const keyHtml = keys.map((key) => `<p class="rec-key">${keyPart(key)}</p>`).join("");
  const joiner = summary.sub?.joiner || "、";
  const subHtml = summary.sub ? `<p class="rec-sub"><span class="rec-label">${escapeHtml(summary.sub.label)}</span><span>${String(summary.sub.text).split(joiner).map((item) => `<span class="rec-item">${escapeHtml(item)}</span>`).join(joiner)}</span></p>` : "";
  const name = `${record.schoolName}${record.departmentName}`;
  return `
      <tr class="rec-row">
        <td class="rec-channel">
          <span class="year-number">${record.year}年度</span>
          ${channelBadge(record)}
        </td>
        <td class="rec-main">
          <button class="rec-open" type="button" data-detail="${escapeAttr(record.id)}">
            <span class="rec-school">${escapeHtml(record.schoolName)}</span>
            <span class="rec-dept program-name">${escapeHtml(record.departmentName)}${specialAdmissionBadgeHtml(record)}${dualDegreeBadgeHtml(record)}${showHot ? hotTrackedBadgeHtml(record) : ""}</span>
            ${specialRegistrationBadgeHtml(record)}
          </button>
          ${summary.sub?.label === "申請門檻" ? subHtml + keyHtml : keyHtml + subHtml}
        </td>
        <td class="rec-action">
          ${comparing
            ? `<button class="small-button rec-compare" type="button" data-remove-compare="${escapeAttr(record.id)}" aria-label="移除 ${escapeAttr(name)}">移除</button>`
            : compareToggleHtml(record)}
        </td>
      </tr>
    `;
}

// 今年還沒有結果時，列表改顯示前一年同校系的結果，數字前面用不同顏色標年份。
// 今年的篩選科目、採計或比序改了，去年的數字不能直接比較，另外加註。
// previousResult 由 tools/build_site_data.js 產生；結果公布、移除 resultsPending 後自動改顯示當年數字。
function previousResultKey(record) {
  const previous = record.resultsPending && record.previousResult;
  if (!previous) return null;
  const changes = record.ruleChanges?.changes || [];
  let label = "一階最低";
  let items = [];
  let changed = "";
  if (record.channelKey === "personal_application") {
    items = personalApplicationDisplayResults(previous).map((item) => formatSubjectScore(trendSubjectLabel(item.subjects), item.score));
    if (changes.some((item) => /篩選倍率$/.test(item.item) && (item.from === "無") !== (item.to === "無"))) changed = "今年科目不同";
  } else if (record.channelKey === "star_recommendation") {
    const standards = previous.starAdmissionResult?.distributionStandards || [];
    const field = standards.some((item) => hasDisplayValue(item.firstRoundStandard)) ? "firstRoundStandard" : "secondRoundStandard";
    label = field === "firstRoundStandard" ? "第一輪" : "第二輪";
    items = standards.filter((item) => hasDisplayValue(item[field]))
      .map((item) => `${/^學測/.test(item.item) ? "學測" : ""}${compactStarDistributionItem(item.item)} ${item[field]}`);
    if (changes.some((item) => item.item === "分發比序")) changed = "今年比序不同";
  } else if (record.channelKey === "tech_application") {
    const { screeningStandard, screeningLevel } = previous.techApplication || {};
    if (screeningStandard === 0) items = ["未篩除申請者"];
    else if (screeningLevel != null && screeningLevel !== "") items = [String(Number(formatTechLevel(screeningLevel, 2)))];
    if (changes.some((item) => item.item === "學測採計")) changed = "今年採計不同";
  }
  if (!items.length) return null;
  // 頓號和前一項包在一起，手機換行時不會跑到行首。
  const html = items.map((text, index) => `<span class="rec-item"><b>${escapeHtml(text)}</b>${index < items.length - 1 ? "、" : ""}</span>`).join("");
  return { label, html: `<span class="rec-year">${escapeHtml(previous.year)} 年</span>${html}${changed ? `<span class="rec-changed">${changed}</span>` : ""}` };
}

// 依管道整理主要條件與補充門檻；繁星兩階段維持同等格式。
function recordSummary(record) {
  const steps = (items) => items.map((text) => `<b>${escapeHtml(text)}</b>`).join('<i class="rec-step" aria-hidden="true">›</i><span class="sr-only">，</span>');
  if (record.specialSelection) {
    // 上排報名日期，下排一行甄選方式；名額、門檻等細節留在詳情頁。
    const range = specialRegistrationRange(record.specialSelection);
    const shortEnd = (start, end) => end.slice(0, 4) === start.slice(0, 4) ? end.slice(5) : end;
    const exam = specialExamSummaryText(record.specialSelection);
    return {
      key: range ? { label: "報名", html: `<span class="sp-reg-date">${escapeHtml(range.start)} ~ ${escapeHtml(shortEnd(range.start, range.end))}</span>` } : null,
      sub: exam ? { label: "甄選", text: exam, joiner: "+" } : null,
    };
  }
  if (record.channelKey === "personal_application") {
    const parts = personalApplicationStandardParts(record);
    const screening = parts.filter((part) => part.type === "screening").map((part) => part.text);
    const status = parts.filter((part) => part.type === "status").map((part) => part.text);
    const thresholds = parts.filter((part) => part.type === "threshold").map((part) => part.text);
    const key = screening.length
      ? { label: "一階篩選", html: steps(screening) }
      : previousResultKey(record) || (status.length ? { label: "一階篩選", html: `<span class="rec-muted">${escapeHtml(status.join("、"))}</span>` } : null);
    return { key, sub: thresholds.length ? { label: "申請門檻", text: thresholds.join("、") } : null };
  }
  if (record.channelKey === "star_recommendation") {
    const thresholds = starThresholdParts(record);
    const [first, second] = starRoundRows(record);
    const firstItems = first?.items || [];
    const secondItems = second?.items || [];
    const key = firstItems.length
      ? { label: "一階", html: steps(firstItems) }
      : (first ? { label: "一階", html: '<span class="rec-muted">從缺</span>' } : previousResultKey(record));
    const secondKey = secondItems.length
      ? { label: "二階", html: steps(secondItems) }
      : (second ? { label: "二階", html: '<span class="rec-muted">從缺</span>' } : null);
    return { key, secondKey, sub: thresholds.length ? { label: "申請門檻", text: thresholds.join("、") } : null };
  }
  if (record.channelKey === "tech_application") {
    return {
      key: previousResultKey(record) || { label: "一階最低", html: techScreeningHtml(record) },
      sub: record.weightedSubjectsText ? { label: "採計", text: record.weightedSubjectsText } : null,
    };
  }
  if (record.channelKey === "exam_distribution") {
    const result = distributionResult(record);
    const tie = result?.regularTieBreak && result.regularTieBreak !== "-----" ? result.regularTieBreak : "";
    const weights = (record.weightedSubjects || [])
      .filter((item) => item?.raw && item.raw !== "--" && item.raw !== "---")
      .map((item) => {
        const subject = distributionSubjectLabel(item.subject);
        const weight = distributionWeightLabel(item.weight);
        return subject && weight ? `${subject}×${weight}` : "";
      })
      .filter(Boolean);
    return {
      key: result?.regularTotalScore
        ? { label: "最低錄取", html: `<b>${escapeHtml(result.regularTotalScore)}</b>${tie ? `<span class="rec-after">同分 ${escapeHtml(tie)}</span>` : ""}` }
        : null,
      sub: weights.length ? { label: "採計", text: weights.join("、") } : (record.weightedSubjectsText ? { label: "採計", text: record.weightedSubjectsText } : null),
    };
  }
  const text = getHighlight(record);
  return { key: text ? { label: "條件", html: escapeHtml(text) } : null, sub: null };
}

// 四技申請一階：官方公布百分制最低篩選標準，換算成學測加權平均級分（百分制 ÷ 100 × 15）比較好懂。
function formatTechLevel(level, digits = 1) {
  return Number(level).toFixed(digits);
}

// 落點分析的差距：兩位小數、無條件進位，避免沒達標卻顯示「差 0.00」。
function formatTechGap(gap) {
  return (Math.ceil(Number(gap) * 100 - 1e-9) / 100).toFixed(2);
}

function techScreeningText(record) {
  const tech = record.techApplication || {};
  if (tech.screeningStandard === 0) return "未篩除申請者";
  // 簡章剛公告的年度沒有一階標準（null）；Number(null) 是 0，要先排除，不能顯示成 0 級分。
  if (tech.screeningLevel == null || tech.screeningLevel === "") return "";
  return Number.isFinite(Number(tech.screeningLevel)) ? `加權平均 ${formatTechLevel(tech.screeningLevel)} 級分` : "";
}

function techScreeningHtml(record) {
  const text = techScreeningText(record);
  if (!text) return '<span class="rec-muted">尚未公布</span>';
  return record.techApplication?.screeningStandard === 0 ? `<span class="rec-muted">${escapeHtml(text)}</span>` : `<b>${escapeHtml(text)}</b>`;
}

function getHighlight(record) {
  if (record.channelKey === "tech_application") {
    return [techScreeningText(record) ? `一階最低 ${techScreeningText(record)}` : "", record.weightedSubjectsText ? `採計 ${record.weightedSubjectsText}` : ""].filter(Boolean).join("｜");
  }
  if (record.specialSelection) return `${AdmissionCatalog.examTags(record.specialSelection).tags.join('、')}｜名額 ${record.quota} 名`;
  if (record.channelKey === "exam_distribution") {
    const result = distributionResult(record);
    return [
      result?.regularTotalScore ? `總分 ${result.regularTotalScore}` : "",
      record.weightedSubjectsText ? `採計 ${record.weightedSubjectsText}` : "",
    ].filter(Boolean).join("｜") || record.weightedSubjectsText || "";
  }
  if (record.channelKey === "personal_application") {
    const parts = personalApplicationStandardParts(record);
    if (parts.length) return parts.map((part) => part.text).join("、");
    const detail = record.cacDetail;
    if (detail?.screeningSubjects?.length) return "篩選結果待複核";
    return [
      record.expectedSecondStageCount ? `甄試 ${record.expectedSecondStageCount}` : "",
      record.screeningDate ? `日期 ${record.screeningDate}` : "",
      record.examRequired ? `術科 ${record.examRequired}` : "",
    ].filter(Boolean).join("｜");
  }
  if (record.channelKey === "star_recommendation") {
    const thresholds = starThresholdParts(record).join("、");
    const rounds = starRoundRows(record).map((row) => `${row.label}：${row.items.join("、")}`).join("｜");
    return [thresholds, rounds].filter(Boolean).join("｜") || record.starGroup || record.category;
  }
  return "";
}

function distributionResult(record) {
  return record?.programCode ? state.results[`${record.year}-${record.programCode}`] : null;
}

function distributionWeightsHtml(record) {
  const items = (record.weightedSubjects || [])
    .filter((item) => item?.raw && item.raw !== "--" && item.raw !== "---")
    .map((item) => {
      const subject = distributionSubjectLabel(item.subject);
      const weight = distributionWeightLabel(item.weight);
      if (!subject || !weight) return "";
      const kind = item.exam_type === "學測" ? "gsat" : item.exam_type === "分科" ? "ast" : "other";
      return `<span class="distribution-weight-chip ${kind}">${escapeHtml(`${subject} x ${weight}`)}</span>`;
    })
    .filter(Boolean);
  return items.length ? `<div class="distribution-weights">${items.join("")}</div>` : "";
}

function distributionSubjectLabel(subject) {
  const normalized = String(subject || "").replace(/\s+/g, "");
  return {
    "國文": "國文",
    "英文": "英文",
    "數學A": "數A",
    "數A": "數A",
    "數學B": "數B",
    "數B": "數B",
    "數學甲": "數甲",
    "數甲": "數甲",
    "數學乙": "數乙",
    "數乙": "數乙",
    "歷史": "歷史",
    "地理": "地理",
    "公民與社會": "公民",
    "公民": "公民",
    "物理": "物理",
    "化學": "化學",
    "生物": "生物",
  }[normalized] || normalized;
}

function distributionWeightLabel(weight) {
  const value = String(weight || "").trim();
  if (!value) return "";
  const number = Number(value);
  return Number.isFinite(number) ? String(number) : value;
}

function starStandardHtml(record) {
  const thresholds = starThresholdParts(record);
  const rows = starRoundRows(record);
  if (!thresholds.length && !rows.length) return "";
  return `
    <div class="star-standard">
      ${thresholds.length ? `
        <div class="star-thresholds">
          ${thresholds.map((text) => `<span class="standard-chip threshold">${escapeHtml(text)}</span>`).join("")}
        </div>
      ` : ""}
      ${rows.length ? `
        <div class="star-rounds">
          ${rows.map((row) => `
            <div class="star-round-row">
              <span class="star-round-label">${escapeHtml(row.label)}</span>
              <span class="star-round-items">${escapeHtml(row.items.join("、") || "從缺")}</span>
            </div>
          `).join("")}
        </div>
      ` : ""}
    </div>
  `;
}

function starThresholdParts(record) {
  const pdfRequirements = record.starAdmissionResult?.testRequirements || [];
  const source = pdfRequirements.length ? pdfRequirements : (record.cacDetail?.testRequirements || []);
  return source
    .filter((item) => item.standard || item.score)
    .map((item) => formatStarRequirement(record.year, item))
    .filter(Boolean);
}

function formatStarRequirement(year, item) {
  const subject = shortSubject(item.subject);
  const standard = String(item.standard || "").trim();
  // 申請門檻呈現官方五標名稱；數值仍由落點分析另外比對。
  if (standard && standard !== "--") {
    if (subject === "英聽") return `${subject}${standard.replace(/級$/, "")}`;
    return `${subject} ${standard}`;
  }
  const score = String(item.score || "").trim();
  return score ? formatSubjectScore(subject, score) : "";
}

function starRoundRows(record) {
  const result = record.starAdmissionResult;
  if (!result?.distributionStandards?.length) return [];
  const first = [];
  const second = [];
  result.distributionStandards.forEach((item) => {
    const label = compactStarDistributionItem(item.item);
    if (hasDisplayValue(item.firstRoundStandard)) first.push(`${label} ${item.firstRoundStandard}`);
    if (hasDisplayValue(item.secondRoundStandard)) second.push(`${label} ${item.secondRoundStandard}`);
  });
  return [
    { label: "一階：", items: first },
    { label: "二階：", items: second },
  ];
}

function compactStarDistributionItem(value) {
  const text = String(value || "")
    .replace(/^學測/, "")
    .replace(/在校學業/g, "在校")
    .replace(/國語文學業/g, "在校國文")
    .replace(/英語文學業/g, "在校英文")
    .replace(/數學學業/g, "在校數學")
    .replace(/歷史學業/g, "在校歷史")
    .replace(/地理學業/g, "在校地理")
    .replace(/公民與社會學業/g, "在校公民")
    .replace(/公社學業/g, "在校公民")
    .replace(/物理學業/g, "在校物理")
    .replace(/化學學業/g, "在校化學")
    .replace(/生物學業/g, "在校生物")
    .replace(/地球科學學業/g, "在校地科")
    .replace(/國英數A社自/g, "國+英+數A+社+自")
    .replace(/國數A社自/g, "國+數A+社+自")
    .replace(/國英數A自/g, "國+英+數A+自")
    .replace(/國英數B社/g, "國+英+數B+社")
    .replace(/國英社/g, "國+英+社")
    .replace(/英數A社自/g, "英+數A+社+自")
    .replace(/英數A社/g, "英+數A+社")
    .trim();
  return text || "其他";
}

function personalApplicationStandardParts(record) {
  if (record.channelKey !== "personal_application") return [];
  if (record.militaryAdmission) return record.militaryAdmission.rules.map(rule => ({ type: "threshold", text: rule.label || `${rule.subjects.join('+')}${rule.standard}` }));
  const displayResults = personalApplicationDisplayResults(record);
  return [
    ...(displayResults.length
      ? displayResults.filter(i => i.score).map(i => ({ type: "screening", text: rankedSieveLabel(i) }))
      : [{ type: "status", text: personalApplicationNoResultLabel(record) }]),
    ...applicationThresholdLabelParts(record),
  ];
}

function personalApplicationDisplayResults(record) {
  const ranked = (record.applySieveResult?.rankedItems || [])
    .filter(i => i.score !== "" && i.score != null)
    .map(i => ({ ...i, subjects: (i.subjects || []).map(shortSubject) }));
  if (ranked.length) return ranked;
  return (record.applySieveResult?.sieveResultItems || [])
    .filter(i => i.score !== "" && i.score != null && Number(i.score) <= 60)
    .map((i, index) => ({ ...i, rank: index + 1, multiplier: "", subjects: (i.subjects || []).map(shortSubject) }));
}

function legacyPersonalApplicationStandardParts(record) {
  const parts = [];
  const result = record.applySieveResult;
  const rankedItems = applySieveRankedItems(record);
  const sieveResultItems = (result?.sieveResultItems || []).filter((item) => !((item.subjects || []).length === 1 && Number(item.score) > 15));
  const sieveResultStandard = String(result?.sieveResultStandard || "")
    .split("、")
    .filter((item) => !/^(國文|英文|數學A|數學B|數A|數B|社會|自然|英聽)\s*\d{2,}$/.test(item.trim()))
    .join("、");
  const coveredSubjects = coveredSubjectsFromResult(result, record);
  if (rankedItems.length) {
    rankedItems.forEach((item) => {
      const label = rankedSieveLabel(item);
      if (label && item.score) parts.push({ type: "screening", text: label });
    });
  } else if (sieveResultItems.length) {
    sieveResultItems.forEach((item) => {
      const label = normalizeSieveLabel(item.label || sieveItemLabel(item));
      splitSieveLabelParts(label).forEach((text) => parts.push({ type: "screening", text }));
    });
  } else if (sieveResultStandard) {
    normalizeSieveLabel(sieveResultStandard).split("、").forEach((label) => {
      splitSieveLabelParts(label).forEach((text) => parts.push({ type: "screening", text }));
    });
  }
  if (!sieveResultStandard && !rankedItems.length) {
    parts.push({ type: "status", text: personalApplicationNoResultLabel(record) });
  }
  parts.push(...applicationThresholdParts(record, coveredSubjects));
  return parts;
}

function rankedSieveLabel(item) {
  const subjects = (item.subjects || []).map(shortSubject).join("+");
  if (!subjects) return "";
  return formatSubjectScore(subjects, item.score);
}

function personalApplicationNoResultLabel(record) {
  if (record.resultsPending) return "一階篩選結果尚未公布";
  if (record.applySieveResult?.specializations?.length) return "依主修分別篩選，詳見校系資料";
  if (record.applySieveResult?.publishedStatus === "not-published") return "官方未列篩選分數";
  const review = record.applySieveReview;
  if (review?.status === "special_result" || review?.status === "manual_special") return "術科考試";
  if (record.examRequired === "是") return "術科考試";
  if (hasUnresolvedSingleSubjectScore(record)) return "篩選分數待覆核";
  if (officialEmptyResult(record)) return "官方從缺";
  return "已套用現有條件";
}

function officialEmptyResult(record) {
  return (state.qualityReport?.confirmedOfficialEmptyResults || []).find((item) => item.recordId === record.id);
}

function applicationThresholdParts(record, coveredSubjects = new Set()) {
  if (record.militaryAdmission) return applicationThresholdLabelParts(record);
  return AdmissionRules.thresholds(record, state.gsatStandards).flatMap(r => r.kind === "any"
    ? r.options.map(option => ({ type: "threshold", text: formatApplicationThresholdRule(record.year, option) }))
    : [{ type: "threshold", text: formatApplicationThresholdRule(record.year, r) }]);
}

function applicationThresholdLabelParts(record) {
  if (record.militaryAdmission) return AdmissionRules.thresholds(record, state.gsatStandards).map(rule => ({ type: "threshold", text: AdmissionRules.describe(rule) }));
  return AdmissionRules.thresholds(record, state.gsatStandards).flatMap((rule) => {
    const rules = rule.kind === "any" ? rule.options : [rule];
    return rules.map((item) => ({ type: "threshold", text: AdmissionRules.describe(item) }));
  });
}

function formatApplicationThresholdRule(year, rule) {
  if (rule?.kind === "score" && rule.standard) {
    return formatApplicationThresholdWithStandard(year, rule.subjects?.[0], rule.standard);
  }
  return AdmissionRules.describe(rule);
}

function legacyApplicationThresholdParts(record, coveredSubjects = new Set()) {
  const items = record.cacDetail?.screeningSubjects || [];
  return items
    .filter((item) => item.standard && item.standard !== "--")
    .filter((item) => !coveredSubjects.has(subjectKey(item.subject)))
    .map((item) => ({ type: "threshold", text: formatApplicationThreshold(record.year, item.subject, item.standard) }))
    .filter((part) => part.text);
}

function coveredSubjectsFromSieve(result) {
  const subjects = new Set();
  (result?.sieveResultItems || []).forEach((item) => {
    if ((item.subjects || []).length === 1) {
      subjects.add(subjectKey(item.subjects[0]));
    }
  });
  return subjects;
}

function coveredSubjectsFromResult(result, record = null) {
  const subjects = new Set();
  const rankedItems = record ? applySieveRankedItems(record) : (result?.rankedItems || []);
  rankedItems.forEach((item) => {
    if (!item.score) return;
    if ((item.subjects || []).length === 1) {
      subjects.add(subjectKey(item.subjects[0]));
    }
  });
  if (!subjects.size) {
    (result?.sieveResultItems || []).forEach((item) => {
      if (!item.score) return;
      if ((item.subjects || []).length === 1) {
        subjects.add(subjectKey(item.subjects[0]));
      }
    });
  }
  return subjects;
}

function applySieveOverrideConfig(record) {
  const override = APPLY_SIEVE_SCORE_OVERRIDES[record?.id];
  if (!override) return { scores: {}, additions: [] };
  if (override.scores || override.additions) {
    return {
      scores: override.scores || {},
      additions: override.additions || [],
    };
  }
  return { scores: override, additions: [] };
}

// 修正表是人工對照官方原表的結果，載入時套回資料，詳情、列表與落點才會用同一組分數；官方已核對的資料不動。
function applySieveCorrections(records) {
  records.flatMap((record) => (record.previousResult ? [record, record.previousResult] : [record])).forEach((record) => {
    if (!APPLY_SIEVE_SCORE_OVERRIDES[record.id] || record.admissionAudit?.resultStatus === "verified") return;
    record.applySieveResult = {
      ...record.applySieveResult,
      rankedItems: applySieveRankedItems(record),
      ...(APPLY_SIEVE_SCORE_OVERRIDES[record.id].clear ? { sieveResultItems: [] } : {}),
    };
  });
}

function applySieveRankedItems(record) {
  const corrected = APPLY_SIEVE_SCORE_OVERRIDES[record?.id] && record.admissionAudit?.resultStatus !== "verified";
  if (record.admissionAudit && !corrected) return AdmissionRules.verifiedResults(record);
  // 官方原表沒有列分數，資料裡的數字是錯位來的。
  if (corrected && APPLY_SIEVE_SCORE_OVERRIDES[record.id].clear) return [];
  const items = record?.applySieveResult?.rankedItems || [];
  const { scores, additions } = applySieveOverrideConfig(record);
  const correctedItems = items.map((item) => {
    const overrideScore = scores[item.rank];
    if (!overrideScore) return { ...item };
    const subjects = (item.subjects || []).join("+");
    return {
      ...item,
      score: overrideScore,
      label: subjects ? `${subjects}${overrideScore}` : item.label,
    };
  });
  // 修正表優先於第三方比對來源：該來源有整列錯位的情形（例如臺大公衛官方 38，來源是下一列的 44）。
  additions.forEach((item) => {
    const corrected = {
      rank: item.rank,
      multiplier: item.multiplier || "",
      subjects: [...(item.subjects || [])],
      score: item.score || "",
      label: item.label || ((item.subjects || []).length ? `${item.subjects.join("+")}${item.score || ""}` : ""),
    };
    const index = correctedItems.findIndex((existing) => existing.rank === item.rank);
    if (index >= 0) correctedItems[index] = { ...correctedItems[index], ...corrected };
    else correctedItems.push(corrected);
  });
  return correctedItems
    .filter((item) => !((item.subjects || []).length === 1 && Number(item.score) > 15))
    .sort((a, b) => Number(a.rank || 0) - Number(b.rank || 0));
}

function hasUnresolvedSingleSubjectScore(record) {
  const overrideScores = applySieveOverrideConfig(record).scores;
  return (record?.applySieveResult?.rankedItems || []).some((item) => (
    (item.subjects || []).length === 1 && Number(item.score) > 15
    && !(Number(overrideScores[item.rank]) >= 0 && Number(overrideScores[item.rank]) <= 15)
  ));
}

function dataQualityStatusInfo(record) {
  if (record.militaryAdmission) return { label: "軍校官方簡章", tone: "official", summary: "依軍校個申簡章列示學測檢定；另有體檢、報考身分、智力測驗及口試等條件，非一般個申倍率篩選。" };
  if (record.channelKey === "personal_application") {
    const audit = record.admissionAudit;
    const checked = audit?.resultStatus === "verified" && audit?.detailStatus === "parsed" && !audit?.issues?.length;
    if (checked) return { label: "已核對篩選級分", tone: "official", summary: "簡章已重新解析，一階倍率級分已對照官方原表。" };
    if (personalApplicationDisplayResults(record).length) {
      return { label: "已套用現有條件", tone: "official", summary: "已依目前收錄的篩選條件進行落點判定。" };
    }
    return { label: "已套用現有條件", tone: "official", summary: "已依目前收錄的檢定與倍率條件進行落點判定。" };
  }
  const report = state.qualityReport || {};
  const anomaly = (report.anomalies || []).find((item) => item.recordId === record.id && item.risk === "high");
  const officialEmpty = officialEmptyResult(record);
  if (anomaly?.manualCorrectionApplied) {
    return { label: "人工修正", tone: "corrected", summary: "已套用人工確認修正" };
  }
  if (anomaly) {
    return { label: "覆核中", tone: "review", summary: anomaly.reviewAction || "高風險 OCR 待覆核" };
  }
  if (record.channelKey === "personal_application") {
    if (hasUnresolvedSingleSubjectScore(record)) {
      return { label: "分數待覆核", tone: "review", summary: "已隱藏不可能的單科分數，等待官方表格覆核" };
    }
    if (officialEmpty) {
      return { label: "官方從缺", tone: "official", summary: officialEmpty.reason || "官方結果空白，已確認從缺" };
    }
    if (applySieveRankedItems(record).length) {
      return { label: "官方完整", tone: "official", summary: "已接入正式篩選順位" };
    }
    if (record.applySieveResult?.sieveResultStandard || record.applySieveReview?.label) {
      return { label: "待補正式結果", tone: "missing", summary: "目前只有部分結果或 OCR 文字" };
    }
    return { label: "從缺待補", tone: "missing", summary: "官方未顯示或尚未接入" };
  }
  if (record.channelKey === "star_recommendation") {
    if (record.starAdmissionResult || record.starRankStandard) {
      return { label: "官方完整", tone: "official", summary: "繁星門檻與分發標準已接入" };
    }
  }
  if (record.channelKey === "exam_distribution") {
    if (distributionResult(record)) {
      return { label: "官方完整", tone: "official", summary: "分發結果與總分已接入" };
    }
  }
  return { label: "基礎資料", tone: "basic", summary: "目前僅提供校系與分則資料" };
}

function dataQualityStatusSummary(record) {
  return dataQualityStatusInfo(record).summary;
}

function dataQualityStatusPillHtml(record) {
  const status = dataQualityStatusInfo(record);
  return `<span class="data-status-pill ${escapeAttr(status.tone)}">${escapeHtml(status.label)}</span>`;
}

function subjectKey(subject) {
  return shortSubject(normalizeSubject(subject)).replace(/\s+/g, "");
}

function formatApplicationThreshold(year, subject, standard) {
  const cleanSubject = normalizeSubject(subject);
  const cleanStandard = String(standard || "").trim();
  if (!cleanSubject || !cleanStandard || cleanStandard === "--") return "";
  const score = state.gsatStandards?.[String(year)]?.[cleanSubject]?.[cleanStandard];
  if (score != null) return formatSubjectScore(shortSubject(cleanSubject), score);
  if (cleanSubject === "英聽") return `${cleanSubject}${cleanStandard.replace(/級$/, "")}`;
  return `${shortSubject(cleanSubject)}${cleanStandard}`;
}

function formatSubjectScore(subjects, score) {
  const cleanSubjects = String(subjects || "").trim();
  const cleanScore = String(score || "").trim();
  if (!cleanSubjects) return "";
  return cleanScore ? `${cleanSubjects} ${cleanScore}` : cleanSubjects;
}

function normalizeSieveLabel(label) {
  return String(label || "")
    .replace(/\s+/g, "")
    .replace(/數學A/g, "數A")
    .replace(/數學B/g, "數B")
    .replace(/＋|／|\//g, "+")
    .replace(/\(([^)]*\+[^)]*)\)(\d+(?:\.\d+)?)/g, "$1$2")
    .replace(/、+/g, "、")
    .trim();
}

function displaySieveLabel(label) {
  const value = normalizeSieveLabel(label);
  const match = value.match(/^(.+?)(\d+(?:\.\d+)?)$/);
  if (!match) return value;
  return formatSubjectScore(match[1], match[2]);
}

function splitSieveLabelParts(label) {
  const value = normalizeSieveLabel(label);
  if (!value) return [];
  if (value.includes("、")) return value.split("、").map(displaySieveLabel).filter(Boolean);
  if (value.includes("+")) return [displaySieveLabel(value)];
  const subjectPattern = "(國文|英文|數A|數B|社會|自然|英聽|APCS實作)";
  const matches = [...value.matchAll(new RegExp(`${subjectPattern}(\\d+(?:\\.\\d+)?)`, "g"))];
  if (matches.length <= 1) return [value];
  const rebuilt = matches.map((match) => match[0]).join("");
  return rebuilt === value ? matches.map((match) => displaySieveLabel(match[0])) : [displaySieveLabel(value)];
}

function sieveItemLabel(item) {
  if (!item) return "";
  if (item.type === "combined" && item.subjects?.length && item.score) {
    return formatSubjectScore(item.subjects.map(shortSubject).join("+"), item.score);
  }
  if (item.type === "single" && item.subjects?.length && item.score) {
    return formatSubjectScore(shortSubject(item.subjects[0]), item.score);
  }
  return item.label || "";
}

function formatRequirementList(year, items) {
  return (items || [])
    .filter((item) => item.standard && item.standard !== "--")
    .map((item) => formatRequirement(year, item.subject, item.standard))
    .filter(Boolean);
}

function summarizeCombinedScreening(text) {
  const value = String(text || "").trim();
  if (!value) return "";
  return value
    .replace(/^一、/, "超額 ")
    .replace(/^二、/, "超額 ")
    .replace(/學科能力測驗/g, "學測")
    .replace(/之級分總和/g, "級分和")
    .replace(/學測/g, "")
    .replace(/[，。]$/g, "")
    .trim();
}

function formatRequirement(year, subject, standard) {
  const cleanSubject = normalizeSubject(subject);
  const cleanStandard = String(standard || "").trim();
  if (!cleanSubject || !cleanStandard || cleanStandard === "--") return "";
  const score = state.gsatStandards?.[String(year)]?.[cleanSubject]?.[cleanStandard];
  if (score != null) return formatSubjectScore(shortSubject(cleanSubject), score);
  if (cleanSubject === "英聽") return `${cleanSubject}${cleanStandard.replace(/級$/, "")}`;
  return `${shortSubject(cleanSubject)} ${cleanStandard}`;
}

function formatRequirementWithStandard(year, subject, standard) {
  const cleanSubject = normalizeSubject(subject);
  const cleanStandard = String(standard || "").trim();
  if (!cleanSubject || !cleanStandard || cleanStandard === "--") return "";
  const score = state.gsatStandards?.[String(year)]?.[cleanSubject]?.[cleanStandard];
  if (score != null) return `${formatSubjectScore(shortSubject(cleanSubject), score)}級（${cleanStandard}）`;
  if (cleanSubject === "英聽") return `${cleanSubject}${cleanStandard.replace(/級$/, "")}`;
  return `${shortSubject(cleanSubject)} ${cleanStandard}`;
}

function formatApplicationThresholdWithStandard(year, subject, standard) {
  const cleanSubject = normalizeSubject(subject);
  const cleanStandard = String(standard || "").trim();
  if (!cleanSubject || !cleanStandard || cleanStandard === "--") return "";
  const score = state.gsatStandards?.[String(year)]?.[cleanSubject]?.[cleanStandard];
  if (score != null) return `${shortSubject(cleanSubject)} ${cleanStandard}（${score}級分）`;
  if (cleanSubject === "英聽") return `${cleanSubject}${cleanStandard.replace(/級$/, "")}`;
  return `${shortSubject(cleanSubject)}${cleanStandard}`;
}

function normalizeSubject(subject) {
  const text = String(subject || "").replace(/\s+/g, "");
  const map = {
    國文: "國文",
    英文: "英文",
    數學A: "數學A",
    數A: "數學A",
    數學B: "數學B",
    數B: "數學B",
    社會: "社會",
    自然: "自然",
    英聽: "英聽",
  };
  return map[text] || text;
}

function shortSubject(subject) {
  const cleanSubject = normalizeSubject(subject);
  return {
    國文: "國文",
    英文: "英文",
    數學A: "數A",
    數學B: "數B",
    社會: "社會",
    自然: "自然",
    英聽: "英聽",
  }[cleanSubject] || cleanSubject;
}

function channelClass(channelKey) {
  return {
    special_selection: "special",
    star_recommendation: "star",
    exam_distribution: "distribution",
    tech_application: "tech",
  }[channelKey] || "apply";
}

function channelPill(record) {
  const className = channelClass(record.channelKey) === "apply" ? "" : channelClass(record.channelKey);
  return `<span class="channel-pill ${className}">${record.year} ${escapeHtml(record.channel)}</span>`;
}

function channelBadge(record) {
  const className = channelClass(record.channelKey);
  return `<span class="channel-mini ${className}">${escapeHtml(channelShort(record.channelKey))}</span>`;
}

function channelShort(channelKey) {
  return {
    special_selection: "特選",
    personal_application: "個申",
    tech_application: "四技",
    star_recommendation: "繁星",
    exam_distribution: "分發",
  }[channelKey] || "";
}

function displayCategoryName(name) {
  return CATEGORY_NAME_ALIASES[name] || name;
}

function displayCategoryKeyword(name) {
  return displayCategoryName(name).replace(/學類$/, "");
}

function renderExplorer() {
  if (!els.explorerRoot) return;
  const departments = !dataPending() && state.selectedExplorerStage === "departments" && Boolean(state.selectedGroup && state.selectedCategory);
  els.explorerRoot.hidden = departments;
  if (els.explorerDepartmentStage) els.explorerDepartmentStage.hidden = !departments;
  renderExplorerBreadcrumb();
  if (dataPending()) {
    els.explorerRoot.innerHTML = loadStatusHtml();
    return;
  }
  if (departments) {
    els.explorerRoot.innerHTML = "";
    renderExplorerDepartments();
    return;
  }
  if (state.selectedExplorerStage === "overview" || !state.selectedGroup) {
    els.explorerRoot.innerHTML = explorerOverviewHtml();
  } else if (state.selectedExplorerStage === "group" || !state.selectedCategory) {
    els.explorerRoot.innerHTML = explorerGroupIntroHtml();
  } else {
    els.explorerRoot.innerHTML = explorerCategoryIntroHtml();
  }
}

// 十八學群的路徑導覽：取代各層各自的「返回」按鈕，點前面任一層就回到那一層。
// 只有一個學類的學群（例如不分系）沒有學群頁，路徑直接從十八學群接到學類。
function explorerBreadcrumbItems() {
  if (dataPending() || state.selectedExplorerStage === "overview" || !state.selectedGroup) return [];
  const stage = state.selectedCategory ? state.selectedExplorerStage : "group";
  const onlyCategory = explorerCategoriesForGroup(state.selectedGroup).length === 1;
  const items = [{ target: "overview", label: "十八學群" }];
  if (!onlyCategory) items.push({ target: "group", label: state.selectedGroup });
  if (state.selectedCategory) items.push({ target: "category", label: displayCategoryName(state.selectedCategory) });
  if (stage === "departments") items.push({ target: "departments", label: "相關校系" });
  const current = { group: "group", category: "category", departments: "departments" }[stage] || "category";
  return items.map((item) => ({ ...item, current: item.target === current }));
}

function renderExplorerBreadcrumb() {
  const nav = els.explorerBreadcrumb;
  if (!nav) return;
  const items = explorerBreadcrumbItems();
  nav.hidden = !items.length;
  // 進到學群以後，路徑第一項就是「十八學群」，頁面大標題只留給報讀軟體。
  nav.previousElementSibling?.classList.toggle("sr-only", items.length > 0);
  nav.innerHTML = items.length ? `<ol>${items.map((item) => `<li>${item.current
    ? `<span aria-current="page">${escapeHtml(item.label)}</span>`
    : `<button type="button" data-explorer-crumb="${item.target}">${escapeHtml(item.label)}</button>`}</li>`).join("")}</ol>` : "";
}

function goToExplorerLevel(target) {
  if (target === "overview") {
    resetExplorerState("overview");
  } else if (target === "group") {
    state.selectedExplorerStage = "group";
    state.selectedCategory = "";
  } else if (target === "category") {
    state.selectedExplorerStage = "category";
  } else {
    return;
  }
  explorerNavigate({ push: false });
}

function rollupCategories() {
  const map = new Map();
  visibleGroupRows().forEach((row) => map.set(row.categoryName, (map.get(row.categoryName) || 0) + 1));
  return map;
}

function visibleGroupRows() {
  return state.groups.filter((row) => row.groupName !== "跨領域");
}

function groupSummaries() {
  const groupMap = new Map();
  visibleGroupRows().forEach((row) => {
    if (!groupMap.has(row.groupName)) {
      groupMap.set(row.groupName, {
        name: row.groupName,
        categories: new Map(),
        keywords: new Set(),
        departments: new Set(),
      });
    }
    const group = groupMap.get(row.groupName);
    group.categories.set(row.categoryName, (group.categories.get(row.categoryName) || 0) + 1);
    group.departments.add(row.schoolDepartmentName);
  });
  // 卡片上的關鍵字用校系數最多的學類。學群照 group-introductions.js 的順序排，相近的學群排在一起，不分系在最後。
  const order = Object.keys(window.GroupIntroductions.summaries);
  const rank = (name) => (order.includes(name) ? order.indexOf(name) : order.length);
  groupMap.forEach((group) => {
    group.keywords = new Set([...group.categories].sort((a, b) => b[1] - a[1]).map(([name]) => displayCategoryKeyword(name)));
  });
  return [...groupMap.values()].sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, "zh-Hant"));
}

// 只有人工整理過介紹的學類，才顯示課程、特質與能力；其餘不顯示套版文字，避免誤導。
function isCuratedCategory(categoryName) {
  return Boolean(state.categoryInsights?.[categoryName]);
}

function shortSchoolName(name) {
  return String(name || "").replace(/^國立/, "");
}

// 學群頁、學類頁、路徑導覽與點學群卡片都要用到同一份學類清單（含介紹），
// 每個學群算一次就存起來；學群資料重新載入（新的 groups 陣列）時重算。
function explorerCategoriesForGroup(groupName) {
  explorerCategoriesForGroup.cache ||= new WeakMap();
  let cache = explorerCategoriesForGroup.cache.get(state.groups);
  if (!cache) {
    cache = new Map();
    explorerCategoriesForGroup.cache.set(state.groups, cache);
  }
  if (!cache.has(groupName)) cache.set(groupName, buildExplorerCategories(groupName));
  return cache.get(groupName);
}

function buildExplorerCategories(groupName) {
  return [...new Map(
    visibleGroupRows()
      .filter((row) => row.groupName === groupName)
      .map((row) => [row.categoryName, row.categoryName])
  ).values()].map((name) => {
    const rows = selectedCategoryRows(groupName, name);
    return {
      name,
      rows,
      count: rows.length,
      insight: getCategoryInsight(name, groupName, rows),
      curated: isCuratedCategory(name),
    };
  }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-Hant"));
}

function getGroupNeedles(groupName) {
  return cachedGroupNeedles(groupName ? [groupName] : []);
}

function getCategoryNeedles(groupName, categoryName) {
  return cachedGroupNeedles(categoryName && groupName ? [groupName] : [], categoryName ? [categoryName] : [], true);
}

// 心理興趣同時涵蓋輔導與諮商；資料列仍保留原本的正式學類。
function categorySelectionNames(categoryName) {
  return categoryName === "心理學類" ? ["心理學類", "輔導諮商學類"] : [categoryName];
}

function selectedCategoryRows(groupName, categoryName) {
  const categories = categoryName ? categorySelectionNames(categoryName) : [];
  const rows = visibleGroupRows().filter(row => (!groupName || row.groupName === groupName)
    && (!categories.length || categories.includes(row.categoryName)));
  if (categoryName !== "心理學類") return rows;
  // 跨列在兩個學類的同一校系只顯示一次，優先保留心理學類的來源列。
  const unique = new Map();
  rows.forEach(row => {
    const key = normalize(row.schoolDepartmentName);
    if (!unique.has(key) || row.categoryName === categoryName) unique.set(key, row);
  });
  return [...unique.values()];
}

// 按學群資料與選取條件快取，不再為每筆校系重掃學群或重建 Set。
// 資料重新載入（新陣列）即使用新快取；保留原本 OR／學群內學類的語意。
function cachedGroupNeedles(groupNames = [], categoryNames = [], withinGroup = false) {
  const groups = [...new Set(groupNames)].sort();
  const categories = [...new Set(categoryNames.flatMap(categorySelectionNames))].sort();
  const key = JSON.stringify([groups, categories, withinGroup]);
  cachedGroupNeedles.cache ||= new WeakMap();
  let cache = cachedGroupNeedles.cache.get(state.groups);
  if (!cache) {
    cache = new Map();
    cachedGroupNeedles.cache.set(state.groups, cache);
  }
  if (cache.has(key)) return cache.get(key);
  const rows = state.groups.filter(row => withinGroup
    ? categories.includes(row.categoryName) && (!groups.length || groups.includes(row.groupName))
    : groups.includes(row.groupName) || categories.includes(row.categoryName));
  const needles = groupRowsToNeedles(rows);
  // 限制常駐條件組數；被淘汰的比對快取可由 WeakMap 自動回收。
  if (cache.size >= 32) cache.delete(cache.keys().next().value);
  cache.set(key, needles);
  return needles;
}

// 學群比對用的名稱鍵：去掉括號與標點、臺／台視為相同，學群資料的「(台北校區)」才對得上招生資料的「（臺北校區）」。
function groupKey(value) {
  return normalize(value).replace(/[()\[\]【】．.、,，:：\-－‐‑–—_＿]/g, "").replace(/臺/g, "台");
}

// 系名結尾的校區（高雄校區、台北校區）在比對時拿掉：「應用日文學系商務組(高雄校區)」才算「應用日文學系(高雄校區)」的分組。
function withoutCampus(key) {
  return key.replace(/[^\s]{2}校區$/, "");
}

// 學群資料的比對鍵：needles 是「校名＋系名」，needles.departments 是不含校名的系名（讓別校同名系也能對上）。
function groupRowsToNeedles(rows) {
  const needles = new Set();
  const departments = new Set();
  rows.forEach((row) => {
    needles.add(groupKey(row.schoolDepartmentName));
    needles.add(withoutCampus(groupKey(row.schoolDepartmentName)));
    const dept = row.schoolDepartmentName.replace(/^.*?(大學|學院)/, "");
    if (dept) departments.add(withoutCampus(groupKey(dept)));
  });
  needles.departments = departments;
  return needles;
}

// 同一系的分組、校區或主修也算同系（資訊工程學系資安組、傳統音樂學系南管樂、資訊管理學系台北校區），
// 但後綴若又出現「系、學程、學院、學士班」就是另一個系；也不接受前面多字（特殊教育學系 ≠ 教育學系）。
function isSameDepartmentTrack(base, department) {
  if (!base || base.length < 3 || !department.startsWith(base)) return false;
  return !/系|學程|學院|學士班/.test(department.slice(base.length));
}

// 系名的比對候選：原系名；跨系招生組（晨光招生(生命科學系)、薪火招生(醫學系)）另以括號內的系名比對。
function recordDepartmentKeys(departmentName) {
  const keys = [groupKey(departmentName)];
  const inner = String(departmentName || "").match(/招生[（(]([^（）()]+)[）)]/);
  if (inner) keys.push(groupKey(inner[1]));
  return [...new Set(keys.flatMap((key) => [key, withoutCampus(key)]))];
}

function matchesGroup(record, needles) {
  matchesGroup.cache ||= new WeakMap();
  let cache = matchesGroup.cache.get(needles);
  if (!cache) {
    cache = new WeakMap();
    matchesGroup.cache.set(needles, cache);
  }
  const nameKey = JSON.stringify([record.schoolName, record.departmentName]);
  const previous = cache.get(record);
  if (previous?.nameKey === nameKey) return previous.matched;
  // 特選的校名帶校區（銘傳大學(桃園)），學群資料沒有，比對時先拿掉。
  const school = groupKey(stripSchoolCampus(record.schoolName));
  const depts = recordDepartmentKeys(record.departmentName);
  const fulls = depts.map((dept) => school + dept);
  let matched = false;
  // 校名＋系名：招生系名可多出分組等後綴。
  for (const needle of needles) {
    if (needle && fulls.some((full) => full.includes(needle) || needle.includes(full))) {
      matched = true;
      break;
    }
  }
  // 只比系名時須同系（含分組），不能因「特殊教育學系」含「教育學系」、「牙醫學系」含「醫學系」而誤收。
  if (!matched && needles.departments) {
    for (const base of needles.departments) {
      if (depts.some((dept) => dept === base || isSameDepartmentTrack(base, dept))) {
        matched = true;
        break;
      }
    }
  }
  cache.set(record, { nameKey, matched });
  return matched;
}

function getExplorerDepartmentRows() {
  if (!state.selectedGroup && !state.selectedCategory) return [];
  return selectedCategoryRows(state.selectedGroup, state.selectedCategory);
}

function stripSchoolCampus(schoolName) {
  return String(schoolName || "").replace(/\s*[（(][^（）()]*[）)]\s*$/, "");
}

function schoolMatchKey(schoolName) {
  return normalize(stripSchoolCampus(schoolName)).replace(/台/g, "臺");
}

function isTechGroupRow(row) {
  return state.techSchoolKeys.has(schoolMatchKey(splitSchoolDepartmentName(row.schoolDepartmentName).schoolName));
}

function explorerResultTitle() {
  if (state.selectedCategory && state.selectedGroup) return `${state.selectedGroup} / ${displayCategoryName(state.selectedCategory)}`;
  if (state.selectedCategory) return `${displayCategoryName(state.selectedCategory)} 相關校系`;
  if (state.selectedGroup) return `${state.selectedGroup} 相關校系`;
  return "請先選擇學群";
}

function explorerOverviewHtml() {
  const groups = groupSummaries();
  return `
    <div class="explorer-overview">
      <div class="explorer-group-grid">
        ${groups.map((group) => `
          <button class="explorer-group-card" data-open-group="${escapeAttr(group.name)}">
            <strong>${escapeHtml(group.name)}</strong>
            <p>${escapeHtml([...group.keywords].slice(0, 4).join("、"))}</p>
            <small class="explorer-group-meta">${fmt.format(group.categories.size)} 學類・${fmt.format(group.departments.size)} 校系</small>
          </button>
        `).join("")}
      </div>
    </div>
  `;
}

function explorerGroupIntroHtml() {
  const categories = explorerCategoriesForGroup(state.selectedGroup);
  // 同校系可跨學類，總數要去重才會和學群卡片一致。
  const departmentCount = new Set(categories.flatMap((item) => item.rows.map((row) => row.schoolDepartmentName))).size;
  return `
    <div class="explorer-stage explorer-group-stage">
      <div class="explorer-stage-head">
        <div class="explorer-stage-copy">
          <h3>${escapeHtml(state.selectedGroup)}</h3>
          <p>${escapeHtml(window.GroupIntroductions.summaries?.[state.selectedGroup] || groupSummaryLine(state.selectedGroup, categories))}</p>
        </div>
        <div class="explorer-stage-actions">
          <span class="explorer-stage-meta">${fmt.format(categories.length)} 學類・${fmt.format(departmentCount)} 校系</span>
        </div>
      </div>
      <div class="explorer-category-grid">
        ${categories.map((category) => `
          <button class="explorer-category-card ${category.curated ? "" : "is-brief"}" data-open-category="${escapeAttr(category.name)}">
            <div class="explorer-category-top">
              <div class="explorer-category-title">
                <strong>${escapeHtml(displayCategoryName(category.name))}</strong>
                <span>${fmt.format(category.count)} 校系</span>
              </div>
              ${category.curated ? `<p>${escapeHtml(category.insight.summary)}</p>` : ""}
            </div>
            ${category.curated ? `<div class="explorer-course-cluster compact">
              ${category.insight.coreCourses.slice(0, 4).map((course) => `<span class="course-chip">${escapeHtml(course)}</span>`).join("")}
            </div>` : ""}
          </button>
        `).join("")}
      </div>
    </div>
  `;
}

function explorerCategoryIntroHtml() {
  const rows = selectedCategoryRows(state.selectedGroup, state.selectedCategory);
  const insight = getCategoryInsight(state.selectedCategory, state.selectedGroup, rows);
  const representative = categoryRepresentativeGroups(state.selectedCategory, rows);
  const representativeSections = [
    ["一般大學", representative.general.slice(0, representative.tech.length ? 5 : 6)],
    ["科大", representative.tech.slice(0, representative.general.length ? 5 : 6)],
  ].filter(([, schools]) => schools.length);
  const representativeSplit = representativeSections.length > 1;
  const categorySummary = categorySummaryProfile(state.selectedCategory, insight, state.selectedGroup);
  const curated = isCuratedCategory(state.selectedCategory);
  // 特質與能力目前是依學類名稱推測的，人工整理過才顯示，避免出現不貼切的標籤。
  const curatedProfile = Boolean(state.categoryInsights?.[state.selectedCategory]?.traits?.length);
  // 只有一個學類的學群（例如不分系）跳過學群頁，所以用學群介紹當說明，返回時回到十八學群。
  const onlyCategory = explorerCategoriesForGroup(state.selectedGroup).length === 1;
  const groupLine = onlyCategory ? window.GroupIntroductions.summaries?.[state.selectedGroup] : "";
  return `
    <div class="explorer-stage explorer-category-stage">
      <section class="explorer-category-hero">
        <div class="explorer-category-hero-copy">
          <div class="explorer-category-title-row">
            <h3>${escapeHtml(displayCategoryName(state.selectedCategory))}</h3>
            <button class="solid-button explorer-category-cta" data-open-category-results aria-label="看 ${fmt.format(rows.length)} 個校系">看校系 →</button>
          </div>
          ${curated ? `<p>${escapeHtml([insight.summary, insight.note].filter(Boolean).join(""))}</p>` : groupLine ? `<p>${escapeHtml(groupLine)}</p>` : `<p class="explorer-pending-note">這個學類的課程介紹整理中，可以先看相關校系。</p>`}
          ${state.selectedCategory === "心理學類" ? '<p>包含心理、輔導與諮商相關科系；各科系保留原本學類標示。</p>' : ''}
        </div>
      </section>
      ${curated ? `<section class="explorer-category-brief">
        <article class="explorer-brief-main">
          ${state.categoryInsights?.[state.selectedCategory]?.compareDescription ? `<section class="explorer-section">
            <h4>${escapeHtml(insight.compareTitle)}</h4>
            <ul class="explorer-compare-list">${insight.compareDescription.split(/[；。]/).filter(Boolean).map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>
          </section>` : ""}
          <section class="explorer-section">
            <h4>課程</h4>
            <div class="explorer-brief-courses">
              ${renderCategoryCourseHighlights(insight)}
            </div>
          </section>
        </article>
        ${curatedProfile ? `<aside class="explorer-brief-side">
          <div class="explorer-brief-combined">
            <div class="explorer-brief-block is-mint">
              <h5 class="explorer-brief-title">適合特質</h5>
              <div class="explorer-profile-grid">
                ${categorySummary.traits.map((item) => `<span class="profile-chip trait" title="${escapeAttr(item)}">${escapeHtml(compactProfileLabel(item))}</span>`).join("")}
              </div>
            </div>
            <div class="explorer-brief-divider"></div>
            <div class="explorer-brief-block is-indigo">
              <h5 class="explorer-brief-title">常見能力</h5>
              <div class="explorer-profile-grid">
                ${categorySummary.abilities.map((item) => `<span class="profile-chip ability" title="${escapeAttr(item)}">${escapeHtml(compactProfileLabel(item))}</span>`).join("")}
              </div>
            </div>
          </div>
        </aside>` : ""}
      </section>` : ""}
      <section class="explorer-section">
        <h4>代表校系</h4>
        ${representativeSections.length ? `<div class="${representativeSplit ? "explorer-representative-split" : ""}">${representativeSections.map(([label, schools]) => `
          <div>
            ${representativeSplit ? `<h5 class="explorer-representative-label">${escapeHtml(label)}</h5>` : ""}
            <ul class="explorer-representative-grid">
              ${schools.map((item) => `
                <li>
                  <strong class="representative-school-name">${escapeHtml(shortSchoolName(item.school))}</strong>
                  <span class="representative-departments">${escapeHtml(item.departments.join("、") || "此校在本學類有相關校系")}</span>
                </li>
              `).join("")}
            </ul>
          </div>
        `).join("")}</div>` : `<p>目前沒有整理到相關校系。</p>`}
      </section>
      ${explorerSiblingCategoriesHtml(insight)}
    </div>
  `;
}

// 學類頁底部：同學群的其他學類，不用回上一層就能切換；「和…的差別」提到的學類排前面。
function explorerSiblingCategoriesHtml(insight) {
  const compareText = state.categoryInsights?.[state.selectedCategory]?.compareDescription ? `${insight.compareTitle}${insight.compareDescription}` : "";
  const mentioned = (category) => compareText.includes(displayCategoryKeyword(category.name));
  const siblings = explorerCategoriesForGroup(state.selectedGroup)
    .filter((category) => category.name !== state.selectedCategory)
    .sort((a, b) => mentioned(b) - mentioned(a));
  if (!siblings.length) return "";
  return `
    <nav class="explorer-category-next explorer-sibling-nav" aria-label="${escapeAttr(state.selectedGroup)}的其他學類">
      <h4>${escapeHtml(state.selectedGroup)}的其他學類</h4>
      <div class="explorer-sibling-list">
        ${siblings.map((category) => `<button type="button" class="explorer-sibling-chip" data-open-category="${escapeAttr(category.name)}" title="${escapeAttr(displayCategoryName(category.name))}">${escapeHtml(displayCategoryKeyword(category.name))}<span>${fmt.format(category.count)}</span></button>`).join("")}
      </div>
    </nav>
  `;
}

function categoryRepresentativeSchools(categoryName, rows) {
  const schoolMap = new Map();
  rows.forEach((row) => {
    const { schoolName, departmentName: fullName } = splitSchoolDepartmentName(row.schoolDepartmentName);
    if (!schoolName) return;
    // 同一科系的甲乙組、公費自費只列一次。
    const departmentName = String(fullName || "")
      .replace(/[（(](公費生?|自費生?|[甲乙丙丁戊]組)[)）]$/, "")
      .replace(/[甲乙丙丁戊]組([（(].*[)）])?$/, "");
    if (!schoolMap.has(schoolName)) {
      schoolMap.set(schoolName, []);
    }
    // 飛鳶、薪火等特殊招生組不當代表校系，學校仍保留。
    if (departmentName && !specialAdmissionInfo({ departmentName: fullName }).special && !schoolMap.get(schoolName).includes(departmentName)) {
      schoolMap.get(schoolName).push(departmentName);
    }
  });
  const priorities = state.categoryRepresentatives?.[categoryName]?.prioritySchools || [];
  const ranked = priorities
    .filter((school) => schoolMap.has(school))
    .map((school) => ({ school, departments: schoolMap.get(school).slice(0, 2) }));
  const fallback = [...schoolMap.entries()]
    .filter(([school]) => !priorities.includes(school))
    .map(([school, departments]) => ({ school, departments: departments.slice(0, 2) }));
  return [...ranked, ...fallback];
}

function categoryRepresentativeGroups(categoryName, rows) {
  const national = (item) => (/^國立/.test(item.school) ? 0 : 1);
  return {
    general: categoryRepresentativeSchools(categoryName, rows.filter((row) => !isTechGroupRow(row))),
    tech: categoryRepresentativeSchools(categoryName, rows.filter(isTechGroupRow)).sort((a, b) => national(a) - national(b)),
  };
}

function categorySummaryProfile(categoryName, insight, groupName = "") {
  const curated = state.categoryInsights?.[categoryName] || {};
  const generalAbilityPool = ["閱讀整理", "問題分析", "資料判讀", "口語表達", "企劃發想", "跨域整合", "專題統整", "現場應變"];
  const generalTraitPool = ["願意持續練習", "樂於討論", "能接受修正", "對議題有好奇心", "願意整理脈絡", "喜歡動手嘗試", "重視細節", "能穩定投入"];
  const contextText = [
    categoryName,
    groupName,
    insight.summary,
    insight.focusDescription,
    ...(insight.foundationCourses || []),
    ...(insight.coreCourses || []),
    ...(insight.appliedCourses || []),
  ].join(" ");
  const profiles = [
    {
      test: /(大眾傳播|新聞|廣告公關|廣電電影|資訊傳播|圖文傳播|媒體設計|文化產業)/,
      abilities: ["寫作採編", "內容企劃", "受眾分析", "媒體敘事", "社群經營", "影像製作", "品牌溝通", "議題包裝"],
      traits: ["對媒體敏感", "關心公共議題", "喜歡團隊討論", "願意快速迭代", "能接受回饋修稿", "喜歡觀察受眾"],
    },
    {
      test: /(資訊工程|資訊管理|資訊傳播|數位學習|生物資訊|電機資訊|數據統計|人工智慧|數學|物理|化學|自然科學)/,
      abilities: ["邏輯分析", "系統拆解", "程式設計", "資料處理", "模型思考", "介面規劃", "除錯排查", "抽象推理"],
      traits: ["耐心除錯", "喜歡規則", "願意持續練習", "享受拆解問題", "對新工具有好奇心", "能長時間專注"],
    },
    {
      test: /(電機工程|電子工程|通訊工程|光電工程|機械工程|航空工程|工程科學|材料工程|化學工程|土木工程|水利工程|生醫工程|營建安全|職業安全)/,
      abilities: ["數理分析", "系統整合", "結構拆解", "實驗量測", "工程設計", "工具操作", "專題實作", "流程驗證"],
      traits: ["喜歡動手驗證", "願意反覆測試", "重視精度", "能面對複雜流程", "樂於修正模型", "對機制有興趣"],
    },
    {
      test: /(建築|景觀|都市計畫|空間設計|室內設計)/,
      abilities: ["空間想像", "圖面表達", "設計提案", "材料判讀", "使用者觀察", "模型製作", "場域分析"],
      traits: ["對空間敏感", "喜歡反覆推敲", "在意細節", "能兼顧美感與實用", "願意長時間修圖改圖"],
    },
    {
      test: /(財務金融|會計|經濟|企業管理|國際企業|財稅|行銷|保險)/,
      abilities: ["數字判讀", "決策分析", "商業簡報", "資料整理", "市場觀察", "策略規劃", "風險評估", "商業溝通"],
      traits: ["對市場敏感", "重視邏輯", "願意反覆比對資料", "能兼顧效率與細節", "喜歡從案例找規律"],
    },
    {
      test: /(法律|政治|行政|社會工作|心理|教育|諮商|社會學)/,
      abilities: ["論證分析", "資料閱讀", "人際理解", "文字表達", "訪談引導", "制度判讀", "案例整理", "議題討論"],
      traits: ["重視脈絡", "對制度敏感", "願意聆聽", "能同理他人", "願意長時間陪伴議題", "對社會現象有感"],
    },
    {
      test: /(外語|英語|日語|歐語|中國語文|台灣語文|文史哲|翻譯)/,
      abilities: ["文本分析", "語言表達", "閱讀整理", "跨文化理解", "口筆譯轉換", "論述書寫", "觀點整理"],
      traits: ["喜歡閱讀", "對文化差異敏感", "願意反覆修稿", "在意文字細節", "喜歡梳理觀點"],
    },
    {
      test: /(醫學|護理|物理治療|職能治療|生命科學|生物科技|食品營養|公共衛生|藥學)/,
      abilities: ["實驗操作", "照護判斷", "資料紀錄", "科學分析", "臨床觀察", "流程執行", "健康評估"],
      traits: ["重視責任感", "能穩定執行步驟", "對生命議題敏感", "願意長時間練習", "在意安全細節"],
    },
    {
      test: /(農業|園藝|森林|獸醫|動物|水產|環境|地球科學)/,
      abilities: ["生態觀察", "田野紀錄", "實驗管理", "資料判讀", "環境分析", "問題追蹤", "現地調查"],
      traits: ["喜歡接近自然", "願意長期觀察", "能接受戶外工作", "在意環境變化", "對生物有耐心"],
    },
    {
      test: /(藝術|音樂|美術|設計|戲劇|舞蹈|工藝)/,
      abilities: ["創意發想", "視覺表達", "作品整合", "風格分析", "媒材操作", "展演規劃", "概念提案"],
      traits: ["樂於表達自我", "能接受作品被修正", "對美感敏感", "願意反覆練習", "喜歡探索風格"],
    },
    {
      test: /(體育|運動|休閒|觀光|餐旅)/,
      abilities: ["活動帶領", "現場應變", "流程規劃", "服務溝通", "團隊協作", "實務執行", "接待安排"],
      traits: ["喜歡與人互動", "有行動力", "能適應現場變化", "願意長時間站場", "重視團隊默契"],
    },
    {
      test: /(數學|數據統計|統計)/,
      abilities: ["數據建模", "抽樣分析", "邏輯推演", "公式推導", "資料解釋", "量化分析"],
      traits: ["喜歡精確推理", "願意反覆驗算", "對模式敏感", "能沉浸抽象思考", "重視一致性"],
    },
    {
      test: /(物理|光電|電子|電機|通訊)/,
      abilities: ["訊號分析", "電路理解", "量測驗證", "系統調校", "模組整合", "原理推導"],
      traits: ["喜歡從原理解題", "對誤差敏感", "願意長時間調校", "樂於拆解機制", "重視測試結果"],
    },
    {
      test: /(機械|航空|車輛|動力)/,
      abilities: ["機構設計", "運動分析", "結構判讀", "製圖建模", "機件整合", "製程理解"],
      traits: ["喜歡看機構如何運作", "能耐心調整零件細節", "對動力系統有興趣", "願意把圖面做準"],
    },
    {
      test: /(土木|水利|營建|運輸物流)/,
      abilities: ["結構規劃", "工程估算", "施工管理", "場域判讀", "流程協調", "安全檢核"],
      traits: ["對大型系統有耐心", "重視穩定與安全", "能處理多工協調", "願意看圖說與規範"],
    },
    {
      test: /(材料|化學工程|化學|生化|化妝品)/,
      abilities: ["配方理解", "物性分析", "實驗設計", "反應觀察", "製程控制", "檢測紀錄"],
      traits: ["喜歡比較材料差異", "對配方與變因敏感", "願意細看實驗結果", "重視操作條件"],
    },
    {
      test: /(建築|空間設計|景觀|都市計畫)/,
      abilities: ["空間構想", "場景分析", "草圖發展", "模型推敲", "空間敘事", "環境整合"],
      traits: ["會在意動線與尺度", "喜歡從使用者角度思考", "能接受多輪改圖", "對場域感受敏銳"],
    },
    {
      test: /(企業管理|國際企業|工業管理|行銷經營|休閒管理|管理跨學類)/,
      abilities: ["流程管理", "溝通協調", "簡報提案", "資源整合", "策略整理", "團隊分工"],
      traits: ["喜歡統整多方資訊", "願意協調不同角色", "重視執行節奏", "會主動推進任務"],
    },
    {
      test: /(財務金融|會計|財稅|保險|經濟)/,
      abilities: ["財報閱讀", "投資判讀", "成本估算", "風險試算", "制度理解", "數字比較"],
      traits: ["看到數字會想驗證", "喜歡比對制度差異", "重視風險與細節", "能長時間檢核資料"],
    },
    {
      test: /(法律|財經法律|犯罪防治)/,
      abilities: ["法條閱讀", "案例分析", "論證組織", "爭點整理", "制度比較", "文字攻防"],
      traits: ["重視證據脈絡", "願意反覆推敲用詞", "對規範界線敏感", "喜歡從案例拆解觀點"],
    },
    {
      test: /(政治|行政|勞工關係|土地資產)/,
      abilities: ["政策分析", "制度比較", "協商討論", "法規整理", "公共溝通", "議題追蹤"],
      traits: ["對公共事務有感", "會留意制度如何影響人", "願意讀規範文本", "喜歡整理立場差異"],
    },
    {
      test: /(心理|輔導諮商|社會工作|兒童家庭)/,
      abilities: ["傾聽引導", "需求判讀", "個案整理", "關係建立", "情境觀察", "紀錄分析"],
      traits: ["能同理不同處境", "願意穩定陪伴", "對情緒變化敏感", "尊重個別差異"],
    },
    {
      test: /(教育|幼兒教育|特殊教育|成人教育|華語文教育|英語教育|科技教育|數學教育|社科教育)/,
      abilities: ["教學設計", "引導說明", "課程安排", "學習診斷", "互動帶領", "教材轉化"],
      traits: ["喜歡陪人理解", "願意拆解抽象概念", "能觀察學習反應", "重視節奏與回饋"],
    },
    {
      test: /(中國語文|台灣語文|歷史|哲學|宗教|史地|文史哲|圖書資訊)/,
      abilities: ["文本爬梳", "史料閱讀", "觀點比較", "論述建構", "文獻整理", "脈絡分析"],
      traits: ["喜歡追問背景原因", "願意慢慢讀材料", "重視概念精準", "對觀點差異有耐心"],
    },
    {
      test: /(日語|英語|歐語|東方語文|外語跨學類|翻譯)/,
      abilities: ["聽說讀寫", "跨文化判讀", "語境轉換", "詞義比較", "口筆譯表達", "外文閱讀"],
      traits: ["喜歡語言細節", "對文化差異敏感", "願意反覆修正文句", "樂於與不同語境互動"],
    },
    {
      test: /(醫學|牙醫|藥學|公共衛生|健康照護|護理|呼吸治療|物理治療|職能治療|影像放射|語療聽力|視光)/,
      abilities: ["評估判斷", "臨床紀錄", "照護執行", "專業溝通", "流程遵循", "健康解讀"],
      traits: ["重視安全與責任", "面對人時能保持穩定", "願意精準執行步驟", "能接受長時間實作訓練"],
    },
    {
      test: /(生命科學|生物科技|生物資訊|生態|海洋科學|海洋資源|地球科學|大氣科學)/,
      abilities: ["研究觀察", "資料建檔", "樣本分析", "系統理解", "變因控制", "模型解讀"],
      traits: ["對自然系統好奇", "願意長期追蹤現象", "喜歡從資料找線索", "對變化敏感"],
    },
    {
      test: /(農藝|園藝|森林|植物保護|動物科學|獸醫|水產)/,
      abilities: ["田野觀察", "生長管理", "照護判讀", "農場紀錄", "生物監測", "實地操作"],
      traits: ["願意接觸戶外與現場", "對生物照護有耐心", "能接受季節與環境變化", "重視長期累積"],
    },
    {
      test: /(工業設計|商業設計|服裝設計|媒體設計|藝術設計|工藝|美術)/,
      abilities: ["造型發想", "版面編排", "視覺溝通", "作品提案", "媒材操作", "風格整合"],
      traits: ["對畫面與比例敏感", "願意多輪修整作品", "喜歡把概念做成成品", "能接受作品被討論"],
    },
    {
      test: /(表演藝術|音樂|舞蹈|戲劇)/,
      abilities: ["舞台表達", "節奏掌握", "排練整合", "角色詮釋", "展演執行", "觀眾感知"],
      traits: ["樂於在眾人前表達", "願意長時間排練", "對節奏和氛圍敏感", "能接受現場即時調整"],
    },
    {
      test: /(觀光|餐旅|休閒|運動管理|運動保健|體育)/,
      abilities: ["接待互動", "活動規劃", "現場帶領", "服務調度", "流程控場", "健康促進"],
      traits: ["喜歡高互動情境", "有現場應變力", "願意維持服務品質", "重視團隊默契與節奏"],
    },
  ];
  const matched = profiles.filter((item) => item.test.test(contextText));
  const seed = stableProfileHash(`${groupName}|${categoryName}`);
  const abilityPool = [...new Set([
    ...matched.flatMap((item) => item.abilities || []),
    ...generalAbilityPool,
  ])];
  const traitPool = [...new Set([
    ...matched.flatMap((item) => item.traits || []),
    ...generalTraitPool,
  ])];
  const abilityCount = curated.abilities?.length ? 2 : 4;
  const traitCount = curated.traits?.length ? 2 : 4;
  return {
    abilities: mergeProfileItems(curated.abilities, seededProfileItems(abilityPool, abilityCount + 2, seed), 4),
    traits: mergeProfileItems(curated.traits, seededProfileItems(traitPool, traitCount + 2, seed + 17), 4),
    sceneSummary: insight.coreCourses.slice(0, 3).join("、"),
  };
}

function stableProfileHash(value) {
  return [...String(value || "")].reduce((acc, char) => ((acc * 33) + char.charCodeAt(0)) % 2147483647, 7);
}

function compactProfileLabel(label) {
  const text = String(label || "").trim();
  if (!text) return "";
  const aliases = {
    "願意持續練習": "持續練習",
    "能接受修正": "接受修正",
    "對議題有好奇心": "關注議題",
    "願意整理脈絡": "整理脈絡",
    "喜歡動手嘗試": "動手嘗試",
    "能穩定投入": "穩定投入",
    "關心公共議題": "關注公共議題",
    "喜歡團隊討論": "團隊討論",
    "願意快速迭代": "快速迭代",
    "能接受回饋修稿": "接受修稿",
    "喜歡觀察受眾": "觀察受眾",
    "對新工具有好奇心": "熟悉新工具",
    "能長時間專注": "長時專注",
    "喜歡動手驗證": "動手驗證",
    "願意反覆測試": "反覆測試",
    "能面對複雜流程": "面對流程",
    "樂於修正模型": "修正模型",
    "對機制有興趣": "理解機制",
    "對空間敏感": "空間敏感",
    "喜歡反覆推敲": "反覆推敲",
    "在意細節": "在意細節",
    "能兼顧美感與實用": "兼顧美感",
    "願意長時間修圖改圖": "長時修圖",
    "對市場敏感": "市場敏感",
    "願意反覆比對資料": "比對資料",
    "能兼顧效率與細節": "兼顧效率",
    "喜歡從案例找規律": "案例找規律",
    "重視脈絡": "重視脈絡",
    "對制度敏感": "制度敏感",
    "願意聆聽": "願意聆聽",
    "能同理他人": "同理他人",
    "願意長時間陪伴議題": "陪伴議題",
    "對社會現象有感": "關注社會",
    "喜歡閱讀": "喜歡閱讀",
    "對文化差異敏感": "文化敏感",
    "願意反覆修稿": "反覆修稿",
    "在意文字細節": "文字細節",
    "喜歡梳理觀點": "梳理觀點",
    "重視責任感": "重視責任",
    "能穩定執行步驟": "穩定執行",
    "對生命議題敏感": "生命敏感",
    "願意長時間練習": "長時練習",
    "在意安全細節": "安全細節",
    "喜歡接近自然": "親近自然",
    "願意長期觀察": "長期觀察",
    "能接受戶外工作": "接受戶外",
    "在意環境變化": "在意環境",
    "對生物有耐心": "對生物耐心",
    "樂於表達自我": "表達自我",
    "能接受作品被修正": "接受修作",
    "對美感敏感": "美感敏感",
    "喜歡探索風格": "探索風格",
    "喜歡與人互動": "喜歡互動",
    "有行動力": "有行動力",
    "能適應現場變化": "適應現場",
    "願意長時間站場": "長時站場",
    "重視團隊默契": "團隊默契",
    "喜歡精確推理": "精確推理",
    "願意反覆驗算": "反覆驗算",
    "對模式敏感": "模式敏感",
    "能沉浸抽象思考": "抽象思考",
    "重視一致性": "重視一致",
    "喜歡從原理解題": "原理解題",
    "對誤差敏感": "誤差敏感",
    "願意長時間調校": "長時調校",
    "樂於拆解機制": "拆解機制",
    "重視測試結果": "重視測試",
    "喜歡看機構如何運作": "理解機構",
    "能耐心調整零件細節": "調整零件",
    "對動力系統有興趣": "動力興趣",
    "願意把圖面做準": "圖面做準",
    "對大型系統有耐心": "系統耐心",
    "重視穩定與安全": "穩定安全",
    "能處理多工協調": "多工協調",
    "願意看圖說與規範": "看圖規範",
    "喜歡比較材料差異": "比較材料",
    "對配方與變因敏感": "配方敏感",
    "願意細看實驗結果": "細看實驗",
    "重視操作條件": "重視操作",
    "會在意動線與尺度": "在意動線",
    "喜歡從使用者角度思考": "使用者思考",
    "能接受多輪改圖": "接受改圖",
    "對場域感受敏銳": "場域敏銳",
    "喜歡統整多方資訊": "統整資訊",
    "願意協調不同角色": "協調角色",
    "重視執行節奏": "執行節奏",
    "會主動推進任務": "主動推進",
    "看到數字會想驗證": "驗證數字",
    "喜歡比對制度差異": "制度比對",
    "重視風險與細節": "重視風險",
    "能長時間檢核資料": "檢核資料",
    "重視證據脈絡": "證據脈絡",
    "願意反覆推敲用詞": "推敲用詞",
    "對規範界線敏感": "規範敏感",
    "喜歡從案例拆解觀點": "拆解案例",
    "對公共事務有感": "關注公共",
    "會留意制度如何影響人": "制度影響",
    "願意讀規範文本": "閱讀規範",
    "喜歡整理立場差異": "整理立場",
    "能同理不同處境": "同理處境",
    "願意穩定陪伴": "穩定陪伴",
    "對情緒變化敏感": "情緒敏感",
    "尊重個別差異": "尊重差異",
    "喜歡陪人理解": "陪人理解",
    "願意拆解抽象概念": "拆解概念",
    "能觀察學習反應": "觀察學習",
    "重視節奏與回饋": "節奏回饋",
    "喜歡追問背景原因": "追問背景",
    "願意慢慢讀材料": "細讀材料",
    "重視概念精準": "概念精準",
    "對觀點差異有耐心": "觀點耐心",
    "喜歡語言細節": "語言細節",
    "樂於與不同語境互動": "語境互動",
    "重視安全與責任": "安全責任",
    "面對人時能保持穩定": "面對人穩定",
    "願意精準執行步驟": "精準執行",
    "能接受長時間實作訓練": "長時實作",
    "對自然系統好奇": "好奇自然",
    "願意長期追蹤現象": "追蹤現象",
    "喜歡從資料找線索": "資料找線索",
    "對變化敏感": "變化敏感",
    "願意接觸戶外與現場": "接觸現場",
    "對生物照護有耐心": "照護耐心",
    "能接受季節與環境變化": "接受變化",
    "重視長期累積": "長期累積",
    "對畫面與比例敏感": "畫面敏感",
    "願意多輪修整作品": "修整作品",
    "喜歡把概念做成成品": "概念成品",
    "能接受作品被討論": "接受討論",
    "樂於在眾人前表達": "眾前表達",
    "願意長時間排練": "長時排練",
    "對節奏和氛圍敏感": "節奏敏感",
    "能接受現場即時調整": "即時調整",
    "喜歡高互動情境": "高互動",
    "有現場應變力": "現場應變",
    "願意維持服務品質": "維持品質",
    "重視團隊默契與節奏": "團隊節奏",
    "跨域整合": "跨域整合",
    "問題分析": "問題分析",
    "資料判讀": "資料判讀",
    "口語表達": "口語表達",
    "企劃發想": "企劃發想",
    "閱讀整理": "閱讀整理",
    "專題統整": "專題統整",
    "現場應變": "現場應變",
    "寫作採編": "寫作採編",
    "內容企劃": "內容企劃",
    "受眾分析": "受眾分析",
    "媒體敘事": "媒體敘事",
    "社群經營": "社群經營",
    "影像製作": "影像製作",
    "品牌溝通": "品牌溝通",
    "議題包裝": "議題包裝",
    "邏輯分析": "邏輯分析",
    "系統拆解": "系統拆解",
    "程式設計": "程式設計",
    "資料處理": "資料處理",
    "模型思考": "模型思考",
    "介面規劃": "介面規劃",
    "除錯排查": "除錯排查",
    "抽象推理": "抽象推理",
    "數理分析": "數理分析",
    "系統整合": "系統整合",
    "結構拆解": "結構拆解",
    "實驗量測": "實驗量測",
    "工程設計": "工程設計",
    "工具操作": "工具操作",
    "專題實作": "專題實作",
    "流程驗證": "流程驗證",
    "空間想像": "空間想像",
    "圖面表達": "圖面表達",
    "設計提案": "設計提案",
    "材料判讀": "材料判讀",
    "使用者觀察": "使用者觀察",
    "模型製作": "模型製作",
    "場域分析": "場域分析",
    "數字判讀": "數字判讀",
    "決策分析": "決策分析",
    "商業簡報": "商業簡報",
    "資料整理": "資料整理",
    "市場觀察": "市場觀察",
    "策略規劃": "策略規劃",
    "風險評估": "風險評估",
    "商業溝通": "商業溝通",
    "論證分析": "論證分析",
    "資料閱讀": "資料閱讀",
    "人際理解": "人際理解",
    "文字表達": "文字表達",
    "訪談引導": "訪談引導",
    "制度判讀": "制度判讀",
    "案例整理": "案例整理",
    "議題討論": "議題討論",
    "文本分析": "文本分析",
    "語言表達": "語言表達",
    "跨文化理解": "跨文化理解",
    "口筆譯轉換": "口筆譯",
    "論述書寫": "論述書寫",
    "觀點整理": "觀點整理",
    "實驗操作": "實驗操作",
    "照護判斷": "照護判斷",
    "資料紀錄": "資料紀錄",
    "科學分析": "科學分析",
    "臨床觀察": "臨床觀察",
    "流程執行": "流程執行",
    "健康評估": "健康評估",
    "生態觀察": "生態觀察",
    "田野紀錄": "田野紀錄",
    "實驗管理": "實驗管理",
    "環境分析": "環境分析",
    "問題追蹤": "問題追蹤",
    "現地調查": "現地調查",
    "創意發想": "創意發想",
    "視覺表達": "視覺表達",
    "作品整合": "作品整合",
    "風格分析": "風格分析",
    "媒材操作": "媒材操作",
    "展演規劃": "展演規劃",
    "概念提案": "概念提案",
    "活動帶領": "活動帶領",
    "流程規劃": "流程規劃",
    "服務溝通": "服務溝通",
    "團隊協作": "團隊協作",
    "實務執行": "實務執行",
    "接待安排": "接待安排",
    "數據建模": "數據建模",
    "抽樣分析": "抽樣分析",
    "邏輯推演": "邏輯推演",
    "公式推導": "公式推導",
    "資料解釋": "資料解釋",
    "量化分析": "量化分析",
    "訊號分析": "訊號分析",
    "電路理解": "電路理解",
    "量測驗證": "量測驗證",
    "系統調校": "系統調校",
    "模組整合": "模組整合",
    "原理推導": "原理推導",
    "機構設計": "機構設計",
    "運動分析": "運動分析",
    "結構判讀": "結構判讀",
    "製圖建模": "製圖建模",
    "機件整合": "機件整合",
    "製程理解": "製程理解",
    "結構規劃": "結構規劃",
    "工程估算": "工程估算",
    "施工管理": "施工管理",
    "場域判讀": "場域判讀",
    "流程協調": "流程協調",
    "安全檢核": "安全檢核",
    "配方理解": "配方理解",
    "物性分析": "物性分析",
    "實驗設計": "實驗設計",
    "反應觀察": "反應觀察",
    "製程控制": "製程控制",
    "檢測紀錄": "檢測紀錄",
    "空間構想": "空間構想",
    "場景分析": "場景分析",
    "草圖發展": "草圖發展",
    "模型推敲": "模型推敲",
    "空間敘事": "空間敘事",
    "環境整合": "環境整合",
    "流程管理": "流程管理",
    "溝通協調": "溝通協調",
    "簡報提案": "簡報提案",
    "資源整合": "資源整合",
    "策略整理": "策略整理",
    "團隊分工": "團隊分工",
    "財報閱讀": "財報閱讀",
    "投資判讀": "投資判讀",
    "成本估算": "成本估算",
    "風險試算": "風險試算",
    "制度理解": "制度理解",
    "數字比較": "數字比較",
    "法條閱讀": "法條閱讀",
    "案例分析": "案例分析",
    "論證組織": "論證組織",
    "爭點整理": "爭點整理",
    "制度比較": "制度比較",
    "文字攻防": "文字攻防",
    "政策分析": "政策分析",
    "協商討論": "協商討論",
    "法規整理": "法規整理",
    "公共溝通": "公共溝通",
    "議題追蹤": "議題追蹤",
    "傾聽引導": "傾聽引導",
    "需求判讀": "需求判讀",
    "個案整理": "個案整理",
    "關係建立": "關係建立",
    "情境觀察": "情境觀察",
    "紀錄分析": "紀錄分析",
    "教學設計": "教學設計",
    "引導說明": "引導說明",
    "課程安排": "課程安排",
    "學習診斷": "學習診斷",
    "互動帶領": "互動帶領",
    "教材轉化": "教材轉化",
    "文本爬梳": "文本爬梳",
    "史料閱讀": "史料閱讀",
    "觀點比較": "觀點比較",
    "論述建構": "論述建構",
    "文獻整理": "文獻整理",
    "脈絡分析": "脈絡分析",
    "聽說讀寫": "聽說讀寫",
    "跨文化判讀": "文化判讀",
    "語境轉換": "語境轉換",
    "詞義比較": "詞義比較",
    "外文閱讀": "外文閱讀",
    "評估判斷": "評估判斷",
    "臨床紀錄": "臨床紀錄",
    "照護執行": "照護執行",
    "專業溝通": "專業溝通",
    "流程遵循": "流程遵循",
    "健康解讀": "健康解讀",
    "研究觀察": "研究觀察",
    "資料建檔": "資料建檔",
    "樣本分析": "樣本分析",
    "系統理解": "系統理解",
    "變因控制": "變因控制",
    "模型解讀": "模型解讀",
    "田野觀察": "田野觀察",
    "生長管理": "生長管理",
    "農場紀錄": "農場紀錄",
    "生物監測": "生物監測",
    "實地操作": "實地操作",
    "造型發想": "造型發想",
    "版面編排": "版面編排",
    "視覺溝通": "視覺溝通",
    "作品提案": "作品提案",
    "風格整合": "風格整合",
    "舞台表達": "舞台表達",
    "節奏掌握": "節奏掌握",
    "排練整合": "排練整合",
    "角色詮釋": "角色詮釋",
    "展演執行": "展演執行",
    "觀眾感知": "觀眾感知",
    "接待互動": "接待互動",
    "活動規劃": "活動規劃",
    "現場帶領": "現場帶領",
    "服務調度": "服務調度",
    "流程控場": "流程控場",
    "健康促進": "健康促進",
  };
  const compact = aliases[text] || text;
  const glyphs = [...compact];
  return glyphs.length <= 8 ? compact : glyphs.slice(0, 8).join("");
}

function seededProfileItems(pool, count, seed) {
  const items = [...new Set(pool || [])];
  if (!items.length) return [];
  const results = [];
  const start = Math.abs(seed) % items.length;
  for (let index = 0; index < items.length && results.length < count; index += 1) {
    results.push(items[(start + index) % items.length]);
  }
  return results;
}

function mergeProfileItems(primary, fallback, count) {
  return [...new Set([...(primary || []), ...(fallback || [])])].slice(0, count);
}

function renderCategoryCourseHighlights(insight) {
  // 依基礎、核心、應用分三列，學生看得出課程的先後；和審查準備清單一樣左邊類別、右邊標籤。
  const rows = [
    ["基礎", insight.foundationCourses],
    ["核心", insight.coreCourses],
    ["應用", insight.appliedCourses],
  ].filter(([, items]) => items?.length);
  return rows.map(([label, items]) => `
    <div class="explorer-course-row">
      <span class="explorer-course-label">${label}</span>
      <ul class="explorer-course-list">
        ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
      </ul>
    </div>
  `).join("");
}

const EXPLORER_PAGE_SIZE = 120;
const EXPLORER_CHANNELS = [
  ["personal_application", "個人申請"],
  ["star_recommendation", "繁星推薦"],
  ["exam_distribution", "分發入學"],
  ["tech_application", "四技申請"],
  ["special_selection", "特殊選才"],
];

// 學類的招生資料：和校系查詢帶入學群／學類時同一套比對（matchesGroup），兩頁才會是同一批校系。
// 這套比對也接得到改名或分組寫法不同的系（例如政大資訊科學系→資訊工程學系）。
// 依學群、學類快取；資料重新載入（新的 records 陣列）就重算。
function explorerCategoryRecords(groupName, categoryName) {
  if (!groupName || !categoryName) return [];
  explorerCategoryRecords.cache ||= new WeakMap();
  let cache = explorerCategoryRecords.cache.get(state.records);
  if (!cache) {
    cache = new Map();
    explorerCategoryRecords.cache.set(state.records, cache);
  }
  const key = JSON.stringify([groupName, categoryName]);
  if (!cache.has(key)) {
    const groupNeedles = getGroupNeedles(groupName);
    const categoryNeedles = getCategoryNeedles(groupName, categoryName);
    cache.set(key, groupNeedles.size && categoryNeedles.size
      // 先比學類（條件少、篩掉大部分），再對剩下的比學群；結果和反過來一樣，但工程學群這類大學群快很多。
      ? state.records.filter((record) => matchesGroup(record, categoryNeedles) && matchesGroup(record, groupNeedles))
      : []);
  }
  return cache.get(key);
}

// 這個學類各管道的招生資料，以招生資料為單位去重；管道選項的筆數看最新年度。
function explorerChannelSummaries(categoryRecords) {
  const records = new Map(categoryRecords.map((record) => [record.id, record]));
  return EXPLORER_CHANNELS.map(([key, label]) => {
    const channelRecords = [...records.values()].filter((record) => record.channelKey === key);
    const years = [...new Set(channelRecords.map((record) => record.year))].sort((a, b) => b - a);
    return { key, label, years, records: channelRecords, count: channelRecords.filter((record) => record.year === years[0]).length };
  }).filter((item) => item.count);
}

function explorerRecordRank(record) {
  return `${record.schoolCode}${record.departmentName}`;
}

// 學類校系清單：一次看一個管道、一個年度（每列因此不重複顯示管道），再套學校、地區與關鍵字。
function explorerListModel() {
  const channels = explorerChannelSummaries(explorerCategoryRecords(state.selectedGroup, state.selectedCategory));
  const channel = channels.find((item) => item.key === state.explorerChannel) || channels[0];
  const year = channel?.years.find((item) => String(item) === state.explorerYear) ?? channel?.years[0];
  const yearRecords = (channel?.records || []).filter((record) => record.year === year);
  const isActive = (record) => isRegistrationActive(specialRegistrationStatus(record.specialSelection));
  const canFilterOpen = channel?.key === "special_selection" && yearRecords.some(isActive);
  const openOnly = canFilterOpen && state.explorerListFilter === "open";
  const matched = yearRecords.filter((record) => (!openOnly || isActive(record)) && recordMatchesQuickFilters(record, state.explorerFilters));
  const collator = new Intl.Collator("zh-Hant");
  // 報名中先看最快截止的校系。
  const allRows = openOnly
    ? compareDisplayOrder(matched)
    : matched.sort((a, b) => collator.compare(explorerRecordRank(a), explorerRecordRank(b)));
  return { channels, channel, year, yearRecords, canFilterOpen, openOnly, allRows };
}

function explorerFiltersActive(model) {
  const f = state.explorerFilters;
  return f.school !== "all" || shortcutList(f.schoolScope).length > 0 || Boolean(f.region) || f.dualDegreeOnly || Boolean(f.keyword) || model.openOnly;
}

// 學類頁按鈕寫「看 N 個校系」（學群資料的校系數），清單只列有招生資料的那幾筆；用同一句話把兩個數字接起來。
function explorerListScopeText(model) {
  const total = getExplorerDepartmentRows().length;
  if (!model.channel) return `本學類整理 ${fmt.format(total)} 個校系，目前沒有對應的招生資料。`;
  return `本學類整理 ${fmt.format(total)} 個校系，${model.year}年度${model.channel.label}有 ${fmt.format(model.yearRecords.length)} 筆招生資料。`;
}

function setExplorerSelectOptions(select, options, value) {
  if (!select) return;
  const signature = JSON.stringify(options);
  if (select.dataset.options !== signature) {
    select.replaceChildren(...options.map(([optionValue, label]) => new Option(label, optionValue)));
    select.dataset.options = signature;
  }
  select.value = value;
}

function renderExplorerDepartments() {
  if (!els.explorerResults) return;
  const f = state.explorerFilters;
  // 學校選單只列這個學類在目前管道有招生的學校；換到沒有該校的管道就放回全部。
  let model = explorerListModel();
  const channelRecords = model.channel?.records || [];
  const schools = [...new Map(channelRecords.map((record) => [record.schoolFilterName || record.schoolName, record.schoolCode || ""])).entries()]
    .sort((a, b) => String(a[1]).localeCompare(String(b[1]), "en") || a[0].localeCompare(b[0], "zh-Hant"));
  if (f.school !== "all" && !schools.some(([name]) => name === f.school)) {
    f.school = "all";
    model = explorerListModel();
  }
  els.explorerListTitle.textContent = explorerResultTitle();
  if (els.explorerListScope) els.explorerListScope.textContent = explorerListScopeText(model);
  els.explorerResultCount.textContent = fmt.format(model.allRows.length);
  setExplorerSelectOptions(els.explorerChannelFilter, model.channels.map((item) => [item.key, `${item.label}（${fmt.format(item.count)}）`]), model.channel?.key || "");
  setExplorerSelectOptions(els.explorerYearFilter, (model.channel?.years || []).map((item) => [String(item), `${item}年度`]), String(model.year ?? ""));
  setExplorerSelectOptions(els.explorerSchoolFilter, [["all", "全部學校"], ...schools.map(([name]) => [name, name])], f.school);
  if (els.explorerKeywordInput && els.explorerKeywordInput.value.trim() !== f.keyword) els.explorerKeywordInput.value = f.keyword;
  if (els.explorerOpenOnlyButton) {
    els.explorerOpenOnlyButton.hidden = !model.canFilterOpen;
    els.explorerOpenOnlyButton.classList.toggle("active", model.openOnly);
    els.explorerOpenOnlyButton.setAttribute("aria-pressed", String(model.openOnly));
  }
  const reset = document.getElementById("explorerResetFiltersButton");
  if (reset) reset.hidden = !explorerFiltersActive(model);
  renderQueryShortcuts("explorerQuickFilters", f);
  // 換學類、管道、年度或篩選條件時，從第一頁重新顯示。
  const listKey = JSON.stringify([state.selectedGroup, state.selectedCategory, model.channel?.key, model.year, model.openOnly, f]);
  if (state.explorerListKey !== listKey) {
    state.explorerListKey = listKey;
    state.explorerVisibleCount = EXPLORER_PAGE_SIZE;
  }
  els.explorerResults.innerHTML = explorerDepartmentListHtml(model);
}

function explorerDepartmentListHtml(model = explorerListModel()) {
  const { allRows } = model;
  const rows = allRows.slice(0, state.explorerVisibleCount);
  const remaining = allRows.length - rows.length;
  if (!rows.length) {
    return model.yearRecords.length
      ? `<div class="empty-state">目前沒有符合條件的校系，可清除關鍵字或放寬篩選。</div>`
      : `<div class="empty-state">目前沒有可對應的校系資料。</div>`;
  }
  return `
    <div class="table-shell rec-list">
      <table aria-label="${escapeAttr(explorerResultTitle())}校系">
        <thead class="sr-only"><tr><th scope="col">管道</th><th scope="col">學校 / 校系與條件</th><th scope="col">操作</th></tr></thead>
        <tbody>${rows.map((record) => workbenchRecordRowHtml(record)).join("")}</tbody>
      </table>
    </div>
    ${remaining ? `<div class="explorer-load-more"><button class="ghost-button" type="button" data-explorer-load-more>再顯示 ${fmt.format(Math.min(remaining, EXPLORER_PAGE_SIZE))} 個（還有 ${fmt.format(remaining)} 個）</button></div>` : ""}
  `;
}

// 「到校系查詢」：把學類和目前的管道、年度、學校、地區、關鍵字一起帶過去，學生不必重選一次。
// 校系查詢原本的精準篩選與熱門學類會先清掉，避免和學類條件交集成 0 筆；「只看報名中」校系查詢沒有對應條件，不帶。
function carryExplorerListToWorkbench() {
  const model = explorerListModel();
  const f = state.explorerFilters;
  state.linkedGroup = state.selectedGroup;
  state.linkedCategory = state.selectedCategory;
  Object.assign(state.filters, {
    channel: model.channel?.key || "all",
    year: model.year ? String(model.year) : "latest",
    school: f.school,
    schoolScope: f.schoolScope,
    region: f.region,
    dualDegreeOnly: f.dualDegreeOnly,
    keyword: f.keyword,
    quickCategory: "",
    // 十八學群的清單包含青年儲蓄、飛鳶等特殊組；校系查詢預設排除，帶過去時改成「含特殊組」，兩邊筆數才會一致。
    advanced: { ...defaultAdvancedFilters(), specialAdmissionMode: "include" },
  });
  advancedFilterDraft = null;
  els.channelFilter.value = state.filters.channel;
  els.schoolFilter.value = state.filters.school;
  // 校系查詢的學校選單沒有這個選項時（名稱寫法不同），改回全部學校，不留下看不見的條件。
  if (els.schoolFilter.value !== state.filters.school) {
    state.filters.school = "all";
    els.schoolFilter.value = "all";
  }
  els.keywordInput.value = state.filters.keyword;
  trackEvent("explorer-to-workbench", "從十八學群帶條件到校系查詢");
  renderAdvancedFilterDrawer();
  setView("workbench");
  applyFilters();
}

// 校系清單的篩選區固定在頁面上，事件只綁一次；結果列用事件委派，重畫後不必重綁。
function setupExplorerListControls() {
  const refresh = () => renderExplorerDepartments();
  els.explorerChannelFilter?.addEventListener("change", () => {
    state.explorerChannel = els.explorerChannelFilter.value;
    state.explorerYear = "";
    state.explorerListFilter = "";
    refresh();
  });
  els.explorerYearFilter?.addEventListener("change", () => {
    state.explorerYear = els.explorerYearFilter.value;
    state.explorerListFilter = "";
    refresh();
  });
  els.explorerSchoolFilter?.addEventListener("change", () => {
    // 學校下拉和學校捷徑是同一個維度，選了單一學校就清掉捷徑。
    state.explorerFilters.school = els.explorerSchoolFilter.value;
    if (state.explorerFilters.school !== "all") state.explorerFilters.schoolScope = "all";
    refresh();
  });
  els.explorerKeywordInput?.addEventListener("input", debounce(() => {
    state.explorerFilters.keyword = els.explorerKeywordInput.value.trim();
    refresh();
  }, 120));
  els.explorerOpenOnlyButton?.addEventListener("click", () => {
    state.explorerListFilter = state.explorerListFilter === "open" ? "" : "open";
    refresh();
  });
  document.getElementById("explorerResetFiltersButton")?.addEventListener("click", () => {
    state.explorerFilters = { school: "all", schoolScope: "all", region: "", quickCategory: "", dualDegreeOnly: false, keyword: "" };
    state.explorerListFilter = "";
    if (els.explorerKeywordInput) els.explorerKeywordInput.value = "";
    refresh();
  });
  els.explorerBreadcrumb?.addEventListener("click", (event) => {
    const crumb = event.target.closest("[data-explorer-crumb]");
    if (crumb) goToExplorerLevel(crumb.dataset.explorerCrumb);
  });
  document.getElementById("applyGroupToSearchButton")?.addEventListener("click", carryExplorerListToWorkbench);
  els.explorerResults?.addEventListener("click", (event) => {
    const detail = event.target.closest("[data-detail]");
    if (detail) { openDetail(detail.dataset.detail); return; }
    const compare = event.target.closest("[data-compare]");
    if (compare) { toggleCompare(compare.dataset.compare); return; }
    if (event.target.closest("[data-explorer-load-more]")) {
      state.explorerVisibleCount += EXPLORER_PAGE_SIZE;
      refresh();
    }
  });
}

function renderCourseGroup(title, courses) {
  return `
    <section class="course-group-card">
      <span class="section-tag">${escapeHtml(title)}</span>
      <div class="explorer-course-cluster">
        ${(courses || []).map((course) => `<span class="course-chip">${escapeHtml(course)}</span>`).join("")}
      </div>
    </section>
  `;
}

function groupSummaryLine(groupName, categories) {
  return window.GroupIntroductions.describe(groupName, categories.map(item => item.name));
}

function getCategoryInsight(categoryName, groupName, rows = []) {
  const curated = state.categoryInsights?.[categoryName] || null;
  return curated ? normalizeInsight(curated) : inferCategoryInsight(categoryName, groupName, rows);
}

function normalizeInsight(source) {
  return {
    summary: source.summary || "這個學類整理中，會先用常見課程與代表校系協助辨識方向。",
    // 課程表看不出來的重點：實習、證照、分組方向或上課方式。
    note: source.note || "",
    focusTitle: source.focusTitle || "這個學類在學什麼",
    focusDescription: source.focusDescription || source.summary || "",
    compareTitle: source.compareTitle || "和相近學類的差別",
    compareDescription: source.compareDescription || "可先透過核心課程與代表校系理解學類差異。",
    foundationCourses: source.foundationCourses || [],
    coreCourses: source.coreCourses || [],
    appliedCourses: source.appliedCourses || [],
  };
}

function inferCategoryInsight(categoryName, groupName, rows = []) {
  const name = displayCategoryName(categoryName);
  const base = {
    summary: `${name}通常會從基礎知識、核心方法與應用實作三個面向，帶學生理解這個領域的訓練方式。`,
    focusTitle: "這個學類在學什麼",
    focusDescription: `${name}會先建立基礎，再透過專業課程和實作訓練，讓學生知道這個領域如何解決問題。`,
    compareTitle: "和相近學類的差別",
    compareDescription: `可先看${name}常見課程，再和相近學類比較課名與訓練方向。`,
    foundationCourses: ["導論", "研究方法", "資料閱讀"],
    coreCourses: ["專題研討", "核心理論", "實務應用"],
    appliedCourses: ["專題製作", "實習", "跨域應用"],
  };
  const recipes = [
    {
      test: /(傳播|新聞|廣告|廣電|電影)/,
      data: {
        summary: `${name}重點在內容表達、媒體理解與實作訓練，常會結合寫作、企劃、影音或數位內容製作。`,
        focusDescription: `${name}不只是在看媒體，也會實際學採訪、企劃、影像敘事與受眾分析。`,
        compareDescription: "可先比較寫作導向、企劃導向或影音製作導向的課程差異。",
        foundationCourses: ["傳播學概論", "媒體識讀", "基礎寫作"],
        coreCourses: ["採訪寫作", "傳播理論", "影音製作", "廣告企劃", "新聞編採"],
        appliedCourses: ["專題報導", "社群內容製作", "品牌傳播", "影像敘事"],
      },
    },
    {
      test: /(資訊工程|資訊管理|資訊傳播|數據|統計|電機資訊)/,
      data: {
        summary: `${name}通常會結合程式、資料處理、系統設計或數位內容，重點在用科技方法解決問題。`,
        focusDescription: `${name}常見課程會讓學生同時接觸邏輯訓練、工具操作與實作專題。`,
        compareDescription: "可比較偏程式系統、偏管理應用，或偏媒體設計與互動內容的差別。",
        foundationCourses: ["程式設計", "微積分", "離散數學"],
        coreCourses: ["資料結構", "資料庫系統", "演算法", "系統分析", "使用者體驗設計"],
        appliedCourses: ["專題實作", "資料分析", "網頁與互動設計", "資訊系統開發"],
      },
    },
    {
      test: /(工程|機械|土木|材料|化學工程|生醫工程|建築)/,
      data: {
        summary: `${name}會把數理基礎轉成設計、分析與實作能力，重點在如何把理論應用到工程問題。`,
        focusDescription: `${name}常會從數學、物理與專業工具出發，再延伸到設計與專題。`,
        compareDescription: "可比較它偏向結構、設備、材料、空間設計或跨域整合哪一種訓練。",
        foundationCourses: ["微積分", "普通物理", "工程圖學"],
        coreCourses: ["工程力學", "材料學", "熱力學", "結構分析", "設計實作"],
        appliedCourses: ["工程專題", "電腦輔助設計", "系統整合", "實驗與量測"],
      },
    },
    {
      test: /(財務金融|會計|經濟|企業管理|國際企業|財稅)/,
      data: {
        summary: `${name}多半會從商業基礎、數據判讀與管理決策切入，幫學生理解企業或市場怎麼運作。`,
        focusDescription: `${name}會讓學生同時接觸商業理論、數量分析與實務案例。`,
        compareDescription: "可比較它偏財務分析、企業經營、國際市場或制度規範的差別。",
        foundationCourses: ["經濟學", "會計學", "統計學"],
        coreCourses: ["財務管理", "管理學", "投資學", "成本會計", "行銷管理"],
        appliedCourses: ["個案分析", "金融市場", "企業策略", "商業專題"],
      },
    },
    {
      test: /(法律|政治|行政|社會工作|心理)/,
      data: {
        summary: `${name}多半會從制度、行為與社會議題切入，讓學生理解人、組織與公共規則的關係。`,
        focusDescription: `${name}不只讀理論，也會透過案例、討論或田野實作理解真實情境。`,
        compareDescription: "可比較它偏制度分析、助人工作、心理理解或公共治理哪一種訓練。",
        foundationCourses: ["社會學", "心理學", "法學緒論"],
        coreCourses: ["行政學", "人格心理學", "諮商理論", "憲法", "社會政策"],
        appliedCourses: ["個案研討", "田野調查", "模擬法庭", "公共議題分析"],
      },
    },
    {
      test: /(醫學|護理|生命科學|生物科技|食品營養)/,
      data: {
        summary: `${name}通常會先建立生物與化學基礎，再延伸到人體、健康、生命系統或實驗操作。`,
        focusDescription: `${name}常見課程會把科學基礎和實驗、照護或應用能力結合在一起。`,
        compareDescription: "可比較它偏臨床照護、基礎研究、生命技術或健康應用的差別。",
        foundationCourses: ["普通生物", "普通化學", "人體解剖學"],
        coreCourses: ["生理學", "生物化學", "微生物學", "病理學", "營養學"],
        appliedCourses: ["實驗技術", "臨床技能", "照護實務", "專題研究"],
      },
    },
    {
      test: /(語文|中國語文|日語文|歐語文|英語文)/,
      data: {
        summary: `${name}會從語言能力、文本閱讀與文化理解切入，幫學生建立表達與分析能力。`,
        focusDescription: `${name}常見課程不只學語言本身，也會讀文學、文化與跨文化溝通。`,
        compareDescription: "可比較它偏文學研究、語言應用、翻譯或文化傳播哪一種方向。",
        foundationCourses: ["語言學概論", "閱讀與寫作", "文化導論"],
        coreCourses: ["文學概論", "翻譯", "語法分析", "跨文化溝通"],
        appliedCourses: ["口譯筆譯", "文本分析", "語言教學應用", "專題寫作"],
      },
    },
  ];
  const recipe = recipes.find((item) => item.test.test(categoryName));
  const merged = recipe ? { ...base, ...recipe.data } : base;
  if (rows.length && !merged.compareDescription.includes("校系")) {
    merged.compareDescription = `${merged.compareDescription} 目前這個學類整理到 ${fmt.format(rows.length)} 個相關校系，可再往下看實際科系差異。`;
  }
  return normalizeInsight(merged);
}

// 總覽、學群頁、學類頁的點擊：在 explorerRoot 上綁一次，畫面重畫後不必重綁，也不會重複觸發。
function setupExplorerEvents() {
  els.explorerRoot?.addEventListener("click", (event) => {
    const group = event.target.closest("[data-open-group]");
    if (group) {
      // 只有一個學類的學群（例如不分系），直接打開那個學類。
      const categories = explorerCategoriesForGroup(group.dataset.openGroup);
      state.selectedGroup = group.dataset.openGroup;
      trackEvent(`explorer-group/${group.dataset.openGroup}`, "打開學群");
      state.selectedExplorerStage = categories.length === 1 ? "category" : "group";
      state.selectedCategory = categories.length === 1 ? categories[0].name : "";
      explorerNavigate();
      return;
    }
    const category = event.target.closest("[data-open-category]");
    if (category) {
      state.selectedExplorerStage = "category";
      state.selectedCategory = category.dataset.openCategory || "";
      trackEvent(`explorer-category/${state.selectedCategory}`, "打開學類");
      explorerNavigate();
      return;
    }
    if (event.target.closest("[data-open-category-results]")) {
      state.selectedExplorerStage = "departments";
      state.explorerChannel = "personal_application";
      state.explorerYear = "";
      state.explorerListFilter = "";
      explorerNavigate();
    }
  });
}

function openDetail(id) {
  trackEvent("detail-open", "打開校系詳情", { total: true });
  const record = state.records.find((item) => item.id === id);
  if (!record) return;
  trackRecordGroups("detail-group", "打開校系詳情（學群）", record);
  countUsage("detail-open", `${programUsageKey(record)}|${record.channelKey}`);
  const result = record.channelKey === "exam_distribution" ? distributionResult(record) : null;
  els.detailMeta.textContent = `${record.year} ${record.channel}`;
  updateDocumentTitle(record);
  els.detailTitle.textContent = `${record.schoolName} ${record.departmentName}`;
  els.detailCompareButton.dataset.recordId = record.id;
  updateDetailCompareButton(record.id);
  updateDetailNav(record.id);
  updateDetailOfficialLink(record);
  markDetailCurrent(record.id);
  const needsDetail = record.detailChunk !== undefined && !record.detailLoaded;
  els.detailBody.innerHTML = needsDetail
    ? `<div class="empty-state detail-loading" role="status">正在載入校系詳情…</div>`
    : detailHtml(record, result);
  els.detailBody.scrollTop = 0;
  // 近三年趨勢檔第一次用到才下載，載好後重畫這一筆（捲動位置保留）。
  if (TREND_FILES[record.channelKey] && !record.specialSelection && !state.trendIndexes[record.channelKey]) {
    ensureTrendIndex(record.channelKey)
      .then(() => {
        if (state.openDetailId !== record.id || (record.detailChunk !== undefined && !record.detailLoaded)) return;
        const top = els.detailBody.scrollTop;
        els.detailBody.innerHTML = detailHtml(record, result);
        els.detailBody.scrollTop = top;
      })
      .catch(() => {
        if (state.openDetailId !== record.id) return;
        els.detailBody.querySelector(".trend-card .stage-note")?.replaceChildren("近三年資料暫時無法載入，請稍後再試。");
      });
  }
  const drawerWasOpen = Boolean(state.openDetailId);
  els.detailDrawer.classList.add("open");
  els.detailDrawer.setAttribute("aria-hidden", "false");
  state.openDetailId = record.id;
  if (!state.applyingRoute) {
    // 從列表點開才新增一筆瀏覽紀錄，讓「上一頁」先關閉詳情。
    if (!drawerWasOpen) state.detailInHistory = true;
    syncUrl({ push: !drawerWasOpen });
  }
  if (!needsDetail) return;
  loadRecordDetail(record)
    .then(() => {
      if (state.openDetailId !== record.id) return;
      els.detailBody.innerHTML = detailHtml(record, result);
      updateDetailOfficialLink(record);
    })
    .catch(() => {
      if (state.openDetailId !== record.id) return;
      els.detailBody.innerHTML = `
        <div class="empty-state load-error" role="alert">
          <p>詳細資料暫時無法載入，以下先顯示主要資訊。</p>
          <button class="ghost-button" type="button" data-retry-detail="${escapeAttr(record.id)}">重新載入</button>
        </div>
        ${detailHtml(record, result)}
      `;
    });
}

function updateDetailCompareButton(id) {
  if (!els.detailCompareButton) return;
  const included = state.compare.some((item) => item.id === id);
  document.querySelectorAll("[data-drawer-compare]").forEach((button) => {
    button.textContent = included ? "已追蹤" : "加入追蹤";
    button.classList.toggle("is-added", included);
  });
}

const DETAIL_TRIGGER_SELECTOR = "[data-detail], [data-detail-card], [data-placement-detail]";

function detailSequenceFrom(trigger) {
  const scope = trigger.closest("section[id$='View'], #compareGrid, main") || document.body;
  const ids = [...scope.querySelectorAll(DETAIL_TRIGGER_SELECTOR)]
    .map((el) => el.dataset.detail || el.dataset.detailCard || el.dataset.placementDetail)
    .filter(Boolean);
  return [...new Set(ids)];
}

function updateDetailNav(id) {
  if (!els.detailNav) return;
  const sequence = state.detailSequence || [];
  const index = sequence.indexOf(id);
  const usable = index >= 0 && sequence.length > 1;
  els.detailNav.hidden = !usable;
  if (!usable) return;
  els.detailNavPos.textContent = `${index + 1} / ${sequence.length}`;
  els.detailPrevButton.disabled = index === 0;
  els.detailNextButton.disabled = index === sequence.length - 1;
}

function stepDetail(delta) {
  const sequence = state.detailSequence || [];
  const index = sequence.indexOf(state.openDetailId);
  const nextId = index >= 0 ? sequence[index + delta] : "";
  if (!nextId) return;
  openDetail(nextId);
  document.querySelector(".is-detail-current")?.scrollIntoView({ block: "nearest" });
}

// 清單上標示目前開著的這一筆；切換上下筆時清單也跟著捲到這一筆。
function markDetailCurrent(id) {
  document.querySelectorAll(".is-detail-current").forEach((el) => el.classList.remove("is-detail-current"));
  if (!id) return;
  const trigger = document.querySelector(`[data-detail-card="${CSS.escape(id)}"], [data-detail="${CSS.escape(id)}"], [data-placement-detail="${CSS.escape(id)}"]`);
  (trigger?.closest(".rec-row, [data-detail-card]") || trigger)?.classList.add("is-detail-current");
}

// 各管道最新年度的校系有自己的靜態網頁（tools/build_dept_pages.js 產生），可以分享、Google 也搜得到。
// 網址用校系代碼；特殊選才沒有代碼，用「學校代碼-校名系名計畫的雜湊」，同一個計畫每年網址不變。
function deptPageKey(record) {
  if (!record?.specialSelection) return record?.programCode || "";
  const text = `${record.schoolFilterName || record.schoolName}|${record.departmentName}|${record.specialSelection.plan || ""}`;
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return `${record.schoolCode || "s"}-${hash.toString(36)}`;
}

function detailPagePath(record) {
  const slug = { personal_application: "apply", star_recommendation: "star", exam_distribution: "dist", tech_application: "tech", special_selection: "special" }[record?.channelKey];
  const key = deptPageKey(record);
  if (!slug || record.militaryAdmission || !key) return "";
  if (Number(record.year) !== newestYearByChannel().get(record.channelKey)) return "";
  return `./dept/${slug}/${key}/`;
}

function updateDetailOfficialLink(record) {
  if (els.detailPageLink) {
    const page = detailPagePath(record);
    els.detailPageLink.hidden = !page;
    if (page) els.detailPageLink.href = page;
  }
  const link = els.detailOfficialLink;
  if (!link) return;
  const url = record.detailUrl || record.specialSelection?.url || record.sourceUrl || "";
  link.hidden = !url;
  if (url) link.href = url;
}

function closeDrawer() {
  updateDocumentTitle();
  els.detailDrawer.classList.remove("open");
  els.detailDrawer.setAttribute("aria-hidden", "true");
  state.openDetailId = "";
  markDetailCurrent("");
  if (state.applyingRoute) return;
  if (state.detailInHistory && window.history?.back) {
    state.detailInHistory = false;
    state.pendingBack = true;
    window.history.back();
  } else {
    syncUrl();
  }
}

// ===== 軍校正期班甄選（列在個人申請）=====
// 只有 115 一年資料，不畫近三年；版面和其他管道一致：摘要 → 學測門檻 → 第二階段 → 收合的報考須知。
function militaryDetailHtml(record) {
  const mil = record.militaryAdmission || {};
  const cac = record.cacDetail || {};
  const quotas = Object.entries(mil.quotas || {}).filter(([, n]) => Number(n) > 0);
  const summary = detailSummaryHtml([
    ["名額", `${escapeHtml(record.quota || "--")} 名`],
    ...quotas.map(([type, n]) => [type, `${escapeHtml(n)} 名`]),
    valueOk(cac.importantDates?.screening_date) ? ["口試", escapeHtml(cac.importantDates.screening_date)] : null,
  ]);

  // 學測門檻：每條規則一行；單科「均標、前標」等再附上級分（標紅，和第一階段表一致）。
  const ruleLine = (rule) => {
    const single = rule.kind === "score" && rule.subjects?.length === 1 && rule.standard;
    const score = single ? gsatStandardScore(record.year, rule.subjects[0], rule.standard) : "";
    const label = rule.label || `${(rule.subjects || []).join("、")}${rule.standard || ""}`;
    return `<li>${escapeHtml(label)}${score ? ` <b class="mil-score">${escapeHtml(score)} 級分</b>` : ""}</li>`;
  };
  const rules = (mil.rules || []).flatMap((rule) => (rule.kind === "score" && !rule.standard && rule.options?.length ? rule.options.map((option) => ({ ...option, label: `${option.subjects.join("、")}${option.standard}` })) : [rule]));
  const stage1 = `<section class="detail-section">
    <h3>學測門檻</h3>
    ${rules.length ? `<ul class="mil-rules">${rules.map(ruleLine).join("")}</ul>` : `<p class="stage-note is-body">${escapeHtml(mil.thresholdText || "詳見簡章")}</p>`}
  </section>`;

  // 第二階段：學測加權（比例條）＋口試（合格制，不計分）。
  const weights = (cac.screeningSubjects || []).filter((item) => valueOk(item.score_weight)).map((item) => `${compactSubjectName(item.subject)}${String(item.score_weight).replace("*", "×")}`);
  const oral = (cac.secondStageItems || []).find((item) => /口試/.test(item.item));
  const stage2 = `<section class="detail-section">
    <h3>第二階段</h3>
    ${stageShareHtml([{ label: "學測", pct: percentNumber(cac.academicPercentage) || 100, note: weights.join("、") }])}
    ${oral ? `<div class="detail-list dist-threshold">${kv("口試", `${oral.standard || "合格制"}（不計分）`)}</div>` : ""}
    ${sameScoreStepsHtml(cac.sameScoreOrder)}
    ${applyTimelineHtml({ screening_date: cac.importantDates?.screening_date }, [["screening_date", "口試"]])}
  </section>`;

  // 報考須知：只留額外條件（體檢、智力測驗、服役義務等），和上面重複的行不列。
  const notes = String(record.selectionNotes || cac.notes || "").split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line && !/^（軍校）|^招生名額|^學測檢定原文|^來源/.test(line));
  const notesHtml = notes.length ? `<section class="detail-section"><details class="rv-desc"><summary>報考須知</summary><ol>${notes.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol></details></section>` : "";

  return summary + stage1 + stage2 + notesHtml + detailFooterHtml([
    [`軍校簡章${mil.sourcePage ? `（第 ${mil.sourcePage} 頁）` : ""}`, mil.pdfUrl || cac.detailUrl],
    ["國防部公告", mil.sourceUrl],
  ], "以官方公告為準");
}

// ===== 四技申請詳情 =====
// 四技的志願代碼每年會重新分配（114、115 同代碼約三成是不同系組），近三年改用「校名＋系名」串接。
const TECH_DATE_LABELS = [
  ["uploadDeadline", "備審截止"],
  ["interview", "複試"],
  ["scoreAnnounce", "公告總成績"],
  ["recheckDeadline", "複查截止"],
  ["admissionAnnounce", "公告錄取"],
];

const techNameKey = (record) => `${normalize(record.schoolName)}|${normalize(String(record.departmentName || "").replace(/[()（）\s]/g, ""))}`;

function techTrendHtml(record) {
  const years = trendYears(record);
  const peers = state.techRecordsByName?.get(techNameKey(record)) || [record];
  const byYear = new Map(years.map((year) => [year, peers.find((item) => Number(item.year) === year) || null]));
  byYear.set(Number(record.year), record);
  const weightsKey = (item) => String(item?.weightedSubjectsText || "").replace(/\s+/g, "");
  const levelCells = years.map((year, index) => {
    const item = byYear.get(year);
    const tech = item?.techApplication;
    if (!tech) return null;
    if (tech.screeningStandard === 0) return { num: null, text: "未篩除", compare: false };
    const level = trendNumber(tech.screeningLevel);
    if (level == null) return null;
    const previous = index ? byYear.get(years[index - 1]) : null;
    // 顯示兩位小數，和增減的精度一致（12.33 → 12.67 ▲0.34）。
    return { num: level, text: String(Math.round(level * 100) / 100), compare: Boolean(previous) && weightsKey(previous) === weightsKey(item) };
  });
  return trendCardHtml({
    title: "近三年",
    years,
    currentYear: Number(record.year),
    groups: [
      { rows: [
        trendCountRow("名額", years, byYear, (item) => item.quota),
        trendCountRow("複試人數", years, byYear, (item) => item.expectedSecondStageCount),
      ] },
      { heading: "一階門檻", rows: [{ label: "加權平均", small: "級分", cells: levelCells }] },
    ],
  });
}

function techApplicationDetailHtml(record) {
  const tech = record.techApplication || {};
  const items = tech.secondStageItems || [];
  const shortItem = (name) => String(name || "").replace("學科能力測驗", "學測");

  // 第一階段：學測各科加權（和分發相同的比例條）＋最低篩選標準。
  const weighted = (record.weightedSubjects || []).filter((item) => Number(item.weight) > 0);
  const totalWeight = weighted.reduce((sum, item) => sum + Number(item.weight), 0);
  const weightBar = weighted.length ? stageShareHtml(weighted.map((item) => ({
    label: distributionSubjectLabel(item.subject),
    pct: Number(item.weight),
    valueText: `×${distributionWeightLabel(item.weight)}`,
    note: totalWeight ? `佔加權 ${Math.round((Number(item.weight) / totalWeight) * 1000) / 10}%` : "",
  }))) : "";
  const screening = tech.screeningStandard === 0
    ? "未篩除申請者"
    : valueOk(tech.screeningLevel) ? `加權平均 ${Math.round(Number(tech.screeningLevel) * 100) / 100} 級分（百分制 ${Number(tech.screeningStandard).toFixed(2)}）` : "";
  const stage1 = `<section class="detail-section">
    <h3>第一階段</h3>
    ${weightBar}
    <div class="detail-list dist-threshold">
      ${screening ? kv("最低篩選", screening) : ""}
      ${tech.apcsLevel != null ? kv("APCS 超額篩選", `APCS ${tech.apcsLevel} 級以上，加權成績 ${tech.apcsWeighted ?? "--"}`) : ""}
    </div>
  </section>`;

  // 第二階段：有比例的項目畫比例條；同分參酌依項目順序。
  const shares = items.filter((item) => Number(item.percentage) > 0).map((item) => ({ label: shortItem(item.item), pct: Number(item.percentage) }));
  const stage2 = `<section class="detail-section">
    <h3>第二階段</h3>
    ${shares.length ? stageShareHtml(shares) : ""}
    <div class="detail-list dist-threshold">
      ${kv("方式", tech.reviewOnly ? "書面審查，不必到校" : `須到校：${tech.onsiteItems || "詳見簡章"}`)}
      ${record.screeningFee ? kv("複試費", `${record.screeningFee} 元`) : ""}
      ${valueOk(tech.waitlist) ? kv("備取", tech.waitlist) : ""}
    </div>
    ${sameScoreStepsHtml(items.map((item) => shortItem(item.item)))}
    ${applyTimelineHtml(tech.dates, TECH_DATE_LABELS)}
  </section>`;

  // 備審資料：列出有採計的項目（不採計的不列）。
  const portfolio = (tech.portfolio || []).filter((item) => item.requirement && item.requirement !== "不採計");
  const groupsOf = { A: "修課紀錄", B: "課程學習成果", C: "多元表現", D: "學習歷程自述" };
  const grouped = Object.entries(groupsOf).map(([letter, name]) => [name, portfolio.filter((item) => item.item.startsWith(letter))]).filter(([, list]) => list.length);
  const chipName = (item) => item.item.replace(/^[A-D]-?\d?\./, "").replace(/（.*$/, "");
  const chipCode = (item) => (item.item.match(/^[A-D](-\d)?/) || [""])[0];
  const portfolioHtml = grouped.length ? `<section class="detail-section review-prep">
    <h3>備審資料</h3>
    <div class="rv-groups">${grouped.map(([name, list]) => `<div class="rv-group"><span class="rv-group-name">${escapeHtml(name)}</span><ul class="rv-chips">${list.map((item) => `<li class="rv-chip"><b>${escapeHtml(chipCode(item))}</b>${escapeHtml(chipName(item))}</li>`).join("")}</ul></div>`).join("")}</div>
  </section>` : "";

  const folded = (title, text) => valueOk(text) ? `<details class="rv-desc"><summary>${escapeHtml(title)}</summary><p style="white-space:pre-line">${escapeHtml(text)}</p></details>` : "";
  const more = `<section class="detail-section">
    ${folded("複試說明", tech.interviewNotes)}
    ${folded("備註", tech.notes)}
    ${folded("和個人申請的差異", "四技申請和大學個人申請可以同時報名，志願分開計算，各自最多 6 個（部分學校限選更少）。錄取後要直接向各科大報到，時間比大學分發早；若最後選擇一般大學，記得在期限內向科大聲明放棄。")}
  </section>`;

  return techTrendHtml(record) + stage1 + stage2 + portfolioHtml + more + detailFooterHtml([
    ["簡章分則", record.detailUrl || record.sourceUrl],
    [`${record.year} 最低篩選標準`, tech.standardUrl],
    [`${record.year} 系組資料`, tech.minuteUrl],
  ], "以官方公告為準");
}

// 報名狀態：依招生資料的報名起訖日（教育部彙整，部分為暫定）與使用者裝置今天日期比較。
function specialRegistrationRange(source) {
  const start = source?.dates?.registrationStart;
  const end = source?.dates?.registrationEnd;
  if (start && end) return { start, end };
  const match = String(source?.schedule || "").match(/報名日期[^】]*】\s*(\d{4}\/\d{1,2}\/\d{1,2})\s*[~～-]\s*(\d{4}\/\d{1,2}\/\d{1,2})/);
  return match ? { start: match[1], end: match[2] } : null;
}

const REGISTRATION_CLOSING_DAYS = 3;

function registrationDate(text) {
  const [y, m, d] = text.split("/").map(Number);
  return new Date(y, m - 1, d);
}

function specialRegistrationStatus(source, today = new Date()) {
  const range = specialRegistrationRange(source);
  if (!range) return null;
  const start = registrationDate(range.start);
  const end = registrationDate(range.end);
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const md = (date) => `${date.getMonth() + 1}/${date.getDate()}`;
  const tentative = Boolean(source.tentative?.registration) || /報名日期（暫定）/.test(source.schedule || "");
  const note = tentative ? "日期為暫定，以學校簡章為準" : "";
  if (day > end) return { key: "closed", label: "已截止", short: "已截止", note };
  if (day < start) return { key: "upcoming", label: `尚未開始（${md(start)} 起）`, short: "尚未開始", note };
  if (end - day <= REGISTRATION_CLOSING_DAYS * 86400000) return { key: "closing", label: `即將截止（至 ${md(end)}）`, short: "即將截止", note };
  return { key: "open", label: `報名中（至 ${md(end)}）`, short: "報名中", note };
}

function isRegistrationActive(status) {
  return status?.key === "open" || status?.key === "closing";
}

function specialRegistrationBadgeHtml(record) {
  if (!record.specialSelection) return "";
  const status = specialRegistrationStatus(record.specialSelection);
  if (!status) return "";
  const title = `報名期間 ${specialRegistrationRange(record.specialSelection).start} ~ ${specialRegistrationRange(record.specialSelection).end}${status.note ? `；${status.note}` : ""}`;
  return `<span class="sp-reg-badge is-${status.key}" title="${escapeAttr(title)}">${escapeHtml(status.short)}</span>`;
}

// 考試項目：簡章常把「審查」「口試」連成一行，依項目換行。
function formatSpecialExamText(text) {
  return String(text || "")
    .replace(/(?<!^)(?<![\d.])(?=(?:[一二三四五六七八九十]+、|\d+[\.．、](?!\d)))/g, "\n")
    .replace(/(?<=[%％)）。；;])\s*(?=(?:資料審查|書面審查|審查|口試|面試|筆試|術科|實作))/g, "\n")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

// 特殊選才報名門檻：清單列顯示重點標籤，詳情頁依類型分組列出完整條件。
// 資料保留細分類型（之後做篩選用），詳情頁合併成 7 組顯示。
const SPECIAL_REQ_DISPLAY = [
  ["身分資格", ["identity"]],
  ["證照檢定", ["lang", "apcs", "exam", "cert"]],
  ["在校成績", ["rank"]],
  ["特殊班級", ["class"]],
  ["競賽成果", ["contest", "work"]],
  ["課程經歷", ["course", "experience"]],
  ["特殊才能", ["talent", "recommend", "other"]],
];

function specialRequirementLogicText(group) {
  if (group.logic === "all") return { long: "以下條件須全部符合", short: "須全部符合", strict: true };
  if (group.logic === "nOf") return { long: `以下條件須至少符合 ${group.n} 項`, short: `至少符合 ${group.n} 項`, strict: true };
  if (group.logic === "identity") return { long: "限特定身分報考", short: "限特定身分", strict: true };
  if (group.logic === "open") return { long: "簡章未列明確數字門檻", short: "未列數字門檻", strict: false };
  return { long: "符合以下任一條件即可報名", short: "符合任一即可", strict: false };
}

// 條件邏輯改成標題旁的小標籤，不另佔一行。
function specialRequirementLogicTag(group) {
  const logic = specialRequirementLogicText(group);
  return `<span class="trend-tag${logic.strict ? "" : " is-neutral"}" title="${escapeAttr(logic.long)}">${escapeHtml(logic.short)}</span>`;
}

function specialRequirementDetailHtml(source) {
  const req = source.requirements;
  if (!req) {
    // 尚未整理門檻的校系：保留教育部資料的招生對象，並提示查閱簡章。
    return `<section class="detail-section sp-req-detail"><h3>${source.year === 116 ? "報名門檻" : "招生對象"}</h3>${source.year === 116 ? `<p class="sp-req-note is-top">本校系門檻整理中，請查閱官方招生簡章。</p>` : ""}${source.target ? `<div class="detail-list"><div class="kv"><span>招生對象</span><span>${escapeHtml(source.target)}</span></div></div>` : ""}</section>`;
  }
  const groups = req.groups || [req];
  const groupHtml = (group) => {
    const rows = SPECIAL_REQ_DISPLAY.map(([label, types]) => [label, group.items.filter((item) => types.includes(item.type) || (label === "特殊才能" && !SPECIAL_REQ_DISPLAY.some(([, list]) => list.includes(item.type))))]).filter(([, list]) => list.length);
    return `${groups.length > 1 ? `<h4 class="sp-req-group">${escapeHtml(group.name || "一般組")} ${specialRequirementLogicTag(group)}</h4>` : ""}
      ${group.logic === "open"
        ? `<p class="sp-req-open">${escapeHtml(group.items.map((item) => item.text).join("；"))}</p>`
        : `<div class="detail-list">${rows.map(([label, list]) => `<div class="kv"><span>${escapeHtml(label)}</span><span>${list.map((item) => escapeHtml(item.text)).join("\n")}</span></div>`).join("")}</div>`}
      ${group.alt?.length ? `<p class="sp-req-alt">或：${escapeHtml(group.alt.join("；"))}</p>` : ""}`;
  };
  return `<section class="detail-section sp-req-detail">
    <div class="trend-head"><h3>報名門檻</h3>${groups.length === 1 ? `<div class="trend-tags">${specialRequirementLogicTag(groups[0])}</div>` : ""}</div>
    ${groups.map(groupHtml).join("")}
    ${req.recommend ? `<p class="sp-req-alert">${escapeHtml(req.recommend)}</p>` : ""}
  </section>`;
}

// 重要日程：優先用結構化日期，否則解析「【項目】日期」文字。
function specialScheduleRows(source) {
  const rows = [];
  const re = /【([^】（]+)(（暫定）)?】\s*([^【\n]+)/g;
  let match;
  while ((match = re.exec(source.schedule || ""))) rows.push({ label: match[1].replace(/日期$/, "").trim(), value: match[3].trim(), tentative: Boolean(match[2]) });
  return rows;
}

// 特選校系更名／整併：[學校, 計畫, 舊名所在學年度, 舊系組名, 下一年的新系組名]。
// 只收確定是同一單位改名或分組合併的情形；名額不同年度直接以舊名資料呈現（多組合併時加總）。
const SPECIAL_PROGRAM_RENAMES = [
  ["國立臺灣師範大學", "特殊選才", 114, "幼兒與家庭科學學系家庭生活與教育組", "幼兒與家庭科學學系"],
  ["國立臺灣師範大學", "特殊選才", 114, "表演藝術學士學位學程", "表演藝術學系"],
  ["國立中山大學", "特殊選才", 114, "人文暨科技跨領域學士學位學程", "人文暨科技跨領域學系"],
  ["臺北市立大學", "特殊選才", 114, "數學系", "數據科學與數學系"],
  ["國立臺東大學", "特殊選才", 114, "應用科學系應用物理組", "應用科學系物理暨光電科學組"],
  ["東海大學", "特殊選才", 114, "生命科學系生態暨生物多樣性組", "生命科學系"],
  ["淡江大學", "特殊選才", 114, "電機工程學系電機資訊組", "電機工程學系"],
  ["淡江大學", "特殊選才", 114, "電機工程學系電機通訊組", "電機工程學系"],
  ["淡江大學", "特殊選才", 114, "電機工程學系電機與系統組", "電機工程學系"],
  ["大同大學", "特殊選才", 114, "數位媒體設計學系數位遊戲設計組", "數位媒體設計學系"],
  ["大同大學", "特殊選才", 114, "數位媒體設計學系互動媒體設計組", "數位媒體設計學系"],
  ["南華大學", "特殊選才", 114, "生死學系社會工作組", "社會工作學系"],
  ["慈濟大學", "特殊選才", 114, "醫學資訊學系", "資訊工程學系"],
  ["佛光大學", "特殊選才", 114, "社會學暨社會工作學系", "社會工作學系"],
  ["佛光大學", "特殊選才", 114, "樂活產業學系", "健康與創意蔬食產業學系"],
  ["銘傳大學", "特殊選才", 114, "醫療資訊與管理學系", "智慧醫療與永續管理學系"],
  // 中央機械系官網沿革：大學部「設計與分析組」更名為「智慧系統與永續能源組」。
  ["國立中央大學", "特殊選才", 114, "機械工程學系設計與分析組", "機械工程學系智慧系統與永續能源組"],
  // 大葉 115 未辦特選，114 設計學系直接接到 116 AI 創新設計學程。
  ["大葉大學", "特殊選才", 114, "設計學系", "AI創新設計學士學位學程"],
  ["國立政治大學", "特殊選才", 115, "資訊科學系", "資訊工程學系"],
  ["臺北市立大學", "資安外加", 115, "資訊科學系", "資訊工程學系"],
  ["國立中正大學", "特殊選才", 115, "紫荊不分系學士學位學程", "紫荊科際整合學士學位學程"],
  ["國立暨南國際大學", "特殊選才", 115, "科技學院學士班", "科技學院半導體學士班"],
  ["靜宜大學", "特殊選才", 115, "寰宇外語教育學士學位學程", "教育科技與語言應用學士學位學程"],
  ["靜宜大學", "特殊選才", 115, "英國語文學系", "英文暨全球事務學系"],
  // 靜宜中文系、台文系 116 起整併為人文跨域與應用學系。
  ["靜宜大學", "特殊選才", 115, "中國文學系", "人文跨域與應用學系"],
  ["靜宜大學", "特殊選才", 115, "台灣文學系", "人文跨域與應用學系"],
  ["長庚大學", "特殊選才", 115, "化工與材料工程學系", "材料與化學工程學系"],
  ["慈濟大學", "特殊選才", 115, "傳播學系", "國際數位傳播學系"],
];

// 特選近三年名額：以「校名｜系組名｜計畫」對應各年度（系組名去掉括號與標點後比對），
// 改名的校系順著 SPECIAL_PROGRAM_RENAMES 接到最新的名稱。
function specialQuotaTrendHtml(source) {
  // 116 的校名帶校區（「銘傳大學(桃園)」），馬偕醫學院 115 起改名醫學大學；比對時都歸成同一校。
  const schoolKey = (school) => groupKey(school)
    .replace(/(台北|桃園|高雄|基隆|新竹|台中|台南|嘉義|屏東|宜蘭|花蓮|台東|金門)(校區)?$/, "")
    .replace(/^馬偕醫學院$/, "馬偕醫學大學");
  const rawKey = (school, department, plan, year) => `${schoolKey(school)}|${groupKey(department)}|${plan || ""}|${year}`;
  const renames = new Map(SPECIAL_PROGRAM_RENAMES.map(([school, plan, year, from, to]) => [rawKey(school, from, plan, year), to]));
  const keyOf = (item) => {
    let department = item.department;
    // 名稱沒變的年度也要往後找：114、115 都叫「化工與材料工程學系」，116 才改名。
    for (let year = Number(item.year); year <= Number(item.year) + 5; year += 1) {
      department = renames.get(rawKey(item.school, department, item.plan, year)) || department;
    }
    return `${schoolKey(item.school)}|${groupKey(department)}|${item.plan || ""}`;
  };
  if (!state.specialByProgram) {
    state.specialByProgram = new Map();
    state.specialLatestYear = 0;
    state.records.forEach((record) => {
      const item = record.specialSelection;
      if (!item) return;
      const key = keyOf(item);
      const year = Number(item.year);
      if (!state.specialByProgram.has(key)) state.specialByProgram.set(key, new Map());
      const byYear = state.specialByProgram.get(key);
      const entry = byYear.get(year) || { quota: 0, items: [] };
      if (!entry.items.some((other) => other.department === item.department)) {
        entry.items.push(item);
        entry.quota += Number(item.quota) || 0;
      }
      byYear.set(year, entry);
      state.specialLatestYear = Math.max(state.specialLatestYear, year);
    });
  }
  const currentYear = Number(source.year);
  const latest = Math.max(currentYear, state.specialLatestYear || 0);
  const years = Array.from({ length: TREND_YEARS }, (_, index) => latest - (TREND_YEARS - 1) + index);
  const byYear = new Map(state.specialByProgram.get(keyOf(source)) || []);
  byYear.set(currentYear, { quota: source.quota, items: [source] });
  // 其他年度用的是不同名稱時，在表格下註明當年的校系名稱。
  const notes = years.filter((year) => year !== currentYear && byYear.get(year))
    .map((year) => [year, byYear.get(year).items.map((item) => item.department)])
    .filter(([, names]) => names.some((name) => groupKey(name) !== groupKey(source.department)))
    .map(([year, names]) => `${year} 校系名稱：${names.join("、")}${names.length > 1 ? "（名額合計）" : ""}`);
  return trendCardHtml({
    title: "近三年名額",
    years,
    currentYear,
    tags: source.plan === "資安外加" ? `<span class="trend-tag is-neutral">資安外加名額</span>` : "",
    groups: [{ rows: [trendCountRow("名額", years, byYear, (item) => item.quota)] }],
    notes,
    missingYears: years.filter((year) => !byYear.get(year)),
  });
}

// 特選甄選項目與比例；比例合計不是 100% 時視為讀不準，回傳空陣列。
function specialExamShares(source) {
  const shares = [];
  for (const match of String(source?.exam || "").matchAll(/(書面審查|資料審查|審查|口試|面試|筆試|術科|實作|作品)[^%％\d]{0,12}?(\d+(?:\.\d+)?)\s*[%％]/g)) {
    if (!shares.some((item) => item.label === match[1])) shares.push({ label: match[1], pct: Number(match[2]) });
  }
  const total = shares.reduce((sum, item) => sum + item.pct, 0);
  return shares.length && Math.abs(total - 100) <= 1 ? shares : [];
}

// 工作臺列的一行甄選摘要：有比例時「書面(60%)+面試(40%)」，沒有比例時只列項目「書面+口試」。
const SPECIAL_EXAM_ITEMS = /書面審查|資料審查|審查|口試|面試|筆試|術科|實作|作品/g;
function specialExamSummaryText(source) {
  const short = (label) => /審查/.test(label) ? "書面" : label;
  const shares = specialExamShares(source);
  if (shares.length) {
    const merged = [];
    shares.forEach((item) => {
      const found = merged.find((entry) => entry.label === short(item.label));
      if (found) found.pct += item.pct;
      else merged.push({ label: short(item.label), pct: item.pct });
    });
    return merged.map((item) => `${item.label}(${item.pct}%)`).join("+");
  }
  const names = [...new Set((String(source?.exam || "").match(SPECIAL_EXAM_ITEMS) || []).map(short))];
  return names.join("+");
}

function specialSelectionDetailHtml(source) {
  const examText = formatSpecialExamText(source.exam);
  // 最上方：近三年名額（同校同系同計畫跨年對應）；順序：名額 → 重要日程 → 甄選方式 → 報名門檻。
  const summary = specialQuotaTrendHtml(source);

  // 甄選方式：簡章寫明各項比例且合計 100% 時只畫比例條；沒有比例時才直接列出文字。
  const shares = specialExamShares(source);
  const hasShares = shares.length > 0;
  const examHtml = hasShares || examText ? `<section class="detail-section">
    <h3>甄選方式</h3>
    ${hasShares ? stageShareHtml(shares) : `<p class="stage-note" style="white-space:pre-line">${escapeHtml(examText)}</p>`}
  </section>` : "";

  // 重要日程：時間軸。日期是否暫定不在每一項標示（太佔空間），由報名狀態的說明提醒以簡章為準。
  const scheduleRows = specialScheduleRows(source);
  // 116 有結構化日期；115 只有日程文字（「【報名日期】 2025/11/12 ~ 2025/11/21」），從文字取：報名取結束日、考試取開始日。
  const dates = source.dates || {};
  const fromSchedule = (word, last = false) => {
    const found = String(scheduleRows.find((row) => row.label.includes(word))?.value || "").match(/\d{4}\/\d{1,2}\/\d{1,2}/g) || [];
    return last ? found[found.length - 1] : found[0];
  };
  const timeline = applyTimelineHtml({
    announcement: dates.announcement || fromSchedule("簡章"),
    registrationEnd: dates.registrationEnd || fromSchedule("報名", true),
    examStart: dates.examStart || fromSchedule("考試"),
    results: dates.results || fromSchedule("放榜"),
  }, [
    ["announcement", "簡章公告"],
    ["registrationEnd", "報名截止"],
    ["examStart", "考試"],
    ["results", "放榜"],
  ]);
  const contact = String(source.contact || "").split("\n").map((line) => line.replace(/^(聯絡人|聯絡電話)[:：]/, "").trim()).filter(Boolean).join("｜");
  const scheduleHtml = timeline || contact ? `<section class="detail-section">
    <h3>重要日程</h3>
    ${timeline}
    ${contact ? `<p class="stage-note">聯絡：${escapeHtml(contact)}</p>` : ""}
  </section>` : "";

  return summary + scheduleHtml + examHtml + specialRequirementDetailHtml(source) + detailFooterHtml([
    ["官方招生簡章", source.url],
    [`教育部 ${source.year} 特殊選才招生資訊`, source.sourceUrl ? `${source.sourceUrl}#page=${source.sourcePage}` : ""],
  ], "以官方公告為準");
}

// ===== 個人申請／繁星詳情頁（精簡版）：摘要列 → 門檻表 → 其他 → 底部連結 =====
const valueOk = (value) => value != null && String(value).trim() !== "" && !["--", "---", "-"].includes(String(value).trim());

function compactSubjectName(subject) {
  const text = normalizeSubject(subject);
  if (["國文", "英文", "數學A", "數學B", "社會", "自然", "英聽"].includes(text)) return shortSubject(text);
  const parts = String(subject || "").match(/數學?A|數學?B|國|英|社|自/g);
  return parts && parts.join("").length === String(subject).replace(/\s/g, "").length
    ? parts.map((part) => ({ 國: "國", 英: "英", 社: "社", 自: "自" }[part] || part.replace("數學", "數"))).join("+")
    : String(subject || "");
}

function subjectSetKey(subjects) {
  return (subjects || []).map((subject) => compactSubjectName(subject).replace(/^(國|英|社|自)[文會然]?$/, "$1")).sort().join("+");
}

function detailSummaryHtml(items, extra = "") {
  return `<section class="detail-section sp-summary"><div class="sp-summary-row">${items.filter(Boolean).map(([label, value]) => `<div><span>${escapeHtml(label)}</span><b>${value}</b></div>`).join("")}</div>${extra}</section>`;
}

function detailFooterHtml(links, note) {
  const list = links.filter(([, url]) => url);
  return `<p class="sp-footnote">${list.map(([label, url]) => `<a href="${escapeAttr(url)}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`).join("・")}${list.length && note ? "<br>" : ""}${note ? escapeHtml(note) : ""}</p>`;
}

// 第二階段比例條：各項目佔總成績的比例。百分比缺漏或加總不是 100% 時，照實際加總畫，並註明。
function percentNumber(value) {
  const match = String(value ?? "").match(/(\d+(?:\.\d+)?)\s*%?/);
  return match ? Number(match[1]) : null;
}

function stageShareHtml(segments) {
  const parts = segments.filter((seg) => seg.pct > 0);
  if (!parts.length) return "";
  const total = Math.round(parts.reduce((sum, seg) => sum + seg.pct, 0) * 100) / 100;
  const bar = parts.map((seg, index) => `<span class="share-seg share-c${index % 6}" style="flex:${seg.pct}" title="${escapeAttr(`${seg.label} ${seg.pct}%`)}"></span>`).join("");
  const shown = (seg) => seg.valueText ?? `${seg.pct}%`;
  const legend = parts.map((seg, index) => `<li><span class="share-dot share-c${index % 6}" aria-hidden="true"></span><span class="share-name">${escapeHtml(seg.label)}</span><b>${escapeHtml(shown(seg))}</b>${seg.note ? `<small>${escapeHtml(seg.note)}</small>` : ""}</li>`).join("");
  const checkTotal = parts.every((seg) => seg.valueText == null);
  return `<div class="share-bar" role="img" aria-label="${escapeAttr(parts.map((seg) => `${seg.label} ${shown(seg)}`).join("、"))}">${bar}</div>
    <ul class="share-legend">${legend}</ul>
    ${checkTotal && Math.abs(total - 100) > 0.5 ? `<p class="stage-note">各項比例合計 ${escapeHtml(total)}%，以官方分則為準。</p>` : ""}`;
}

function sameScoreStepsHtml(order, label = "同分參酌") {
  const steps = (order || []).map((text) => String(text).replace(/^[一二三四五六七八九十]+、/, "").trim()).filter(Boolean);
  if (!steps.length) return "";
  return `<div class="same-score"><span>${escapeHtml(label)}</span><ol>${steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol></div>`;
}

// 重要時程：民國年日期轉成時間軸，已過的日期轉灰、下一個要到的日期標示出來。
const APPLY_DATE_LABELS = [
  ["screening_notice", "甄試通知"],
  ["submission_deadline", "備審截止"],
  ["screening_date", "指定項目甄試"],
  ["score_review_deadline", "成績複查截止"],
  ["result_announcement", "榜示"],
];

// 民國（115.5.15）或西元（2026/11/20）日期都接受。
function rocDate(text) {
  const match = String(text || "").match(/(?<!\d)(\d{2,4})\s*[.\/年-]\s*(\d{1,2})\s*[.\/月-]\s*(\d{1,2})/);
  if (!match) return null;
  const year = Number(match[1]);
  return new Date(year > 1911 ? year : year + 1911, Number(match[2]) - 1, Number(match[3]));
}

function applyTimelineHtml(dates, labels = APPLY_DATE_LABELS, today = new Date()) {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const items = labels
    .map(([key, label]) => ({ label, raw: dates?.[key], date: rocDate(dates?.[key]) }))
    // 「詳見複試說明」這類文字不是日期，不放進時間軸。
    .filter((item) => valueOk(item.raw) && (item.date || String(item.raw).length <= 8));
  if (!items.length) return "";
  items.sort((a, b) => (a.date && b.date ? a.date - b.date : 0));
  const nextIndex = items.findIndex((item) => item.date && item.date >= day);
  const md = (item) => item.date ? `${item.date.getMonth() + 1}/${item.date.getDate()}` : String(item.raw);
  return `<ol class="apply-timeline">${items.map((item, index) => {
    const status = item.date && item.date < day ? "is-past" : index === nextIndex ? "is-next" : "";
    return `<li class="${status}"><span class="tl-date">${escapeHtml(md(item))}</span><span class="tl-label">${escapeHtml(item.label)}</span></li>`;
  }).join("")}</ol>`;
}

// ===== 近三年趨勢（個人申請）=====
// 以志願代碼串接各年度；只列數字與增減，不下結論，讓學生自己判斷。
const TREND_YEARS = 3;

function trendSubjectLabel(subjects) {
  const list = (subjects || []).map((subject) => compactSubjectName(subject));
  return list.length > 1 ? list.map((name) => name.replace(/^(國|英|社|自)[文會然]?$/, "$1")).join("+") : (list[0] || "");
}

// 篩選結果（官方圖檔辨識）有些年度沒有存倍率：改用同一筆校系分則的倍率。
// 合計科目只在各科倍率都相同時才補；對不上就留空，不猜。
function sieveItemMultiplier(record, item) {
  if (valueOk(item.multiplier)) return String(item.multiplier);
  const brochure = new Map((record?.cacDetail?.screeningSubjects || [])
    .map((row) => [subjectSetKey(compactSubjectName(row.subject).split("+")), String(row.screening_multiplier ?? "").trim()]));
  const key = subjectSetKey(item.subjects);
  const values = brochure.has(key) ? [brochure.get(key)] : [...new Set(key.split("+").map((subject) => brochure.get(subject)))];
  return values.length === 1 && /^\d+(\.\d+)?$/.test(values[0] || "") ? values[0] : "";
}

function trendSieveItems(record) {
  const result = record?.applySieveResult;
  const ranked = (result?.rankedItems || []).filter((item) => item.subjects?.length);
  const items = ranked.length ? ranked : (result?.sieveResultItems || []).filter((item) => item.subjects?.length);
  return items.map((item) => ({
    key: subjectSetKey(item.subjects),
    label: trendSubjectLabel(item.subjects),
    multiplier: sieveItemMultiplier(record, item),
    score: valueOk(item.score) && /^\d+(\.\d+)?$/.test(String(item.score).trim()) ? Number(item.score) : null,
  }));
}

// 增減顏色只看方向（▲ 紅、▼ 綠），名額和分數一致，避免同一張表兩種意思。
function trendDeltaHtml(current, previous, unit = "") {
  if (current == null || previous == null) return "";
  const diff = Math.round((current - previous) * 100) / 100;
  if (!diff) return "";
  return `<span class="trend-delta ${diff > 0 ? "is-up" : "is-down"}" aria-label="${diff > 0 ? "增加" : "減少"} ${Math.abs(diff)}${unit}">${diff > 0 ? "▲" : "▼"}${Math.abs(diff)}${unit}</span>`;
}

// 共用的趨勢表：rows 依年份給 cells，{ num, text, note, unit, compare }。
// compare === false 表示這一年的規則與前一年不同，不計增減。
function trendCardHtml({ title, years, currentYear, groups, tags = "", notes = [], missingYears = [] }) {
  const cellHtml = (cell, previous, row) => {
    // 數字固定靠右，增減放在右側固定寬度的欄位，有沒有箭頭都不會推動數字。
    // 倍率等附註放在同一格的數字正下方。
    const slot = (value, delta = "", note = "", noteChanged = false) => `<span class="trend-cell"><span class="trend-val">${value}</span><span class="trend-slot">${delta}</span>${note ? `<small class="trend-mul${noteChanged ? " is-changed" : ""}">${escapeHtml(note)}</small>` : ""}</span>`;
    // 今年已不用的組合：數字位置只放灰色 ✕（分組標題「往年篩選科目」已說明），報讀軟體讀「不採計」。
    if (cell?.adjusted) return `<td class="trend-adjusted">${slot(`<span class="trend-adjusted-mark" aria-label="不採計">✕</span>`)}</td>`;
    if (!cell || (cell.num == null && !cell.text)) return `<td class="trend-na">${slot("—")}</td>`;
    const shown = cell.text ?? cell.num;
    const delta = cell.compare === false || !previous ? "" : trendDeltaHtml(cell.num, previous.num, cell.unit || "");
    return `<td>${slot(escapeHtml(shown), delta, cell.note, cell.noteChanged)}</td>`;
  };
  const rowHtml = (row) => `<tr><th scope="row">${escapeHtml(row.label)}${row.small ? `<small>${escapeHtml(row.small)}</small>` : ""}</th>${row.cells.map((cell, index) => cellHtml(cell, row.cells[index - 1], row)).join("")}</tr>`;
  const body = groups.filter((group) => group.rows.length).map((group) => `${group.heading ? `<tr class="trend-divider"><th scope="row" colspan="${years.length + 1}">${escapeHtml(group.heading)}</th></tr>` : ""}${group.rows.map(rowHtml).join("")}`).join("");
  const missing = missingYears;
  return `<section class="detail-section trend-card">
    <div class="trend-head"><h3>${escapeHtml(title)}</h3>${tags ? `<div class="trend-tags">${tags}</div>` : ""}</div>
    <div class="trend-scroll"><table class="trend-table">
      <colgroup><col class="trend-label-col">${years.map(() => "<col>").join("")}</colgroup>
      <thead><tr><th></th>${years.map((year) => `<th scope="col" class="${year === currentYear ? "is-current" : ""}"><span class="trend-cell"><span class="trend-val">${year}</span><span class="trend-slot"></span></span></th>`).join("")}</tr></thead>
      <tbody>${body}</tbody>
    </table></div>
    ${notes.length ? `<p class="stage-note">${notes.map(escapeHtml).join("；")}</p>` : ""}
  </section>`;
}

// 一律呈現該管道最新的三個年度（不論目前打開的是哪一年的資料）。
// 尚無結果的新年度：呈現有結果的三年，再加上今年（只有名額、倍率等簡章資料），方便對照今年改了什麼。
function trendYears(record) {
  // 簡章剛公告的年度也算進近三年（例如 114–116），該年的門檻欄顯示尚未公布。
  const resultLatest = state.latestYearByChannel?.get(record.channelKey) || 0;
  const latest = Math.max(Number(record.year), resultLatest);
  return Array.from({ length: TREND_YEARS }, (_, index) => latest - (TREND_YEARS - 1) + index);
}

// 尚無結果的新年度不在趨勢檔裡：用標記好的前一年同校系（同代碼且同名，或代碼改了但同名）接上趨勢檔。
function previousYearRecord(record) {
  const id = record.ruleChanges?.previousId;
  if (!id) return null;
  if (!state.recordsById) state.recordsById = new Map(state.records.map((item) => [item.id, item]));
  return state.recordsById.get(id) || null;
}

function trendNumber(value) {
  const text = String(value ?? "").trim();
  const match = valueOk(text) ? text.match(/-?\d+(?:\.\d+)?/) : null;
  return match ? Number(match[0]) : null;
}

function channelProgramPeers(record) {
  return state.recordsByChannelProgram?.get(`${record.channelKey}|${record.programCode}`) || [record];
}

function trendCountRow(label, years, byYear, pick) {
  return { label, cells: years.map((year) => (byYear.get(year) ? { num: trendNumber(pick(byYear.get(year))) } : null)) };
}

function applyTrendHtml(record) {
  const currentYear = Number(record.year);
  const years = trendYears(record);
  const { byYear, program } = trendPeersByYear(record, years, (row) => ({
    quota: row.quota,
    expectedSecondStageCount: row.expectedSecondStageCount,
    expectedSecondStageCountEstimated: row.expectedSecondStageCountEstimated,
    applySieveResult: { sieveResultItems: row.sieveResultItems || [] },
  }));
  // 趨勢檔標示三年篩選科目相同時，倍率缺漏的年度（113 由圖檔辨識，沒有倍率）也可比較。
  const comparable = program?.comparableAcrossYears === true;

  // 篩選列：以本年度的篩選順序為主，往年多出來的組合排在後面。
  const sieveByYear = new Map(years.map((year) => [year, trendSieveItems(byYear.get(year))]));
  // 簡章剛公告、還沒有篩選結果的年度：改用簡章的篩選科目與倍率，方便和往年對照倍率的調整。
  if (record.resultsPending && !(sieveByYear.get(currentYear) || []).length) {
    sieveByYear.set(currentYear, (record.cacDetail?.screeningSubjects || [])
      .filter((item) => valueOk(item.subject) && valueOk(item.screening_multiplier) && item.screening_multiplier !== "◎")
      .map((item) => {
        const subjects = compactSubjectName(item.subject).split("+");
        return { key: subjectSetKey(subjects), label: trendSubjectLabel(subjects), multiplier: String(item.screening_multiplier), score: null, pending: true };
      }));
  }
  const rowKeys = [];
  [currentYear, ...years.slice().reverse()].forEach((year) => sieveByYear.get(year).forEach((item) => {
    if (!rowKeys.some((row) => row.key === item.key)) rowKeys.push({ key: item.key, label: item.label, multiplier: item.multiplier });
  }));
  // 倍率是每年各自的設定，放在該年分數下方；科目標籤只寫科目，不再在旁邊加倍率。
  const sieveRows = rowKeys.map((row) => ({
    key: row.key,
    label: row.label,
    cells: years.map((year, index) => {
      const item = sieveByYear.get(year).find((entry) => entry.key === row.key);
      const previous = index ? sieveByYear.get(years[index - 1]).find((entry) => entry.key === row.key) : null;
      // 倍率和前一年不同、或今年新增的篩選科目（前一年有篩選但沒有這一項），倍率用紅字標出。
      const previousItems = index ? sieveByYear.get(years[index - 1]) || [] : [];
      const newlyAdded = Boolean(item?.multiplier) && !previous && previousItems.length > 0;
      const multiplierChanged = newlyAdded || Boolean(previous?.multiplier && item?.multiplier && Number(previous.multiplier) !== Number(item.multiplier));
      if (item?.pending) return { text: "—", note: `${item.multiplier} 倍`, noteChanged: multiplierChanged, compare: false };
      // 該年有篩選資料、但沒有用這個組合：打 ✕（不採計）；該年沒有資料或沒有結果仍是「—」。
      if (!item) return (sieveByYear.get(year) || []).length ? { adjusted: true } : null;
      if (item.score == null) return null;
      const multiplierKnown = previous?.multiplier && item.multiplier;
      return {
        num: item.score,
        compare: Boolean(previous) && (multiplierKnown ? previous.multiplier === item.multiplier : comparable),
        note: item.multiplier ? `${item.multiplier} 倍` : "",
        noteChanged: multiplierChanged,
      };
    }),
  }));
  // 今年的篩選科目在上；今年已不用的往年組合另成一組，看得出科目有調整。
  const currentKeys = new Set((sieveByYear.get(currentYear) || []).map((item) => item.key));
  const currentRows = currentKeys.size ? sieveRows.filter((row) => currentKeys.has(row.key)) : sieveRows;
  const droppedRows = currentKeys.size ? sieveRows.filter((row) => !currentKeys.has(row.key)) : [];
  // 今年已不用的往年組合：今年那一格打 ✕，不是單純的空白。
  const currentIndex = years.indexOf(currentYear);
  if (currentIndex >= 0) droppedRows.forEach((row) => { if (!row.cells[currentIndex]) row.cells[currentIndex] = { adjusted: true }; });

  const noResult = !(sieveByYear.get(currentYear) || []).some((item) => item.score != null);
  return trendCardHtml({
    title: "近三年",
    years,
    currentYear,
    tags: record.examRequired === "是" ? `<span class="trend-tag">需考術科</span>` : "",
    groups: [
      { rows: [
        trendCountRow("名額", years, byYear, (item) => item.quota),
        trendCountRow("甄試人數", years, byYear, (item) => item.expectedSecondStageCount),
      ] },
      { heading: "一階門檻", rows: currentRows },
      { heading: "往年篩選", rows: droppedRows },
    ],
    // 只在本年度沒有篩選結果時說明原因，其餘說明一律省略。
    notes: noResult ? [`${record.year}：${personalApplicationNoResultLabel(record)}`] : [],
    missingYears: years.filter((year) => !byYear.get(year)),
  });
}

// 繁星：名額、錄取人數、在校排名門檻與各比序項目的最後錄取標準。
function starTrendHtml(record) {
  const currentYear = Number(record.year);
  const years = trendYears(record);
  const { byYear } = trendPeersByYear(record, years, (row) => ({
    quota: row.quota,
    starAdmissionResult: row,
    starRankStandard: row.academicRankStandard ? { academicRankPercentileStandard: row.academicRankStandard, fromRepost: row.academicRankSource === "reposted_summary" } : null,
  }));
  const repostYears = years.filter((year) => byYear.get(year)?.starRankStandard?.fromRepost);
  const result = record.starAdmissionResult;
  const isEight = result?.standardType === "eight";
  const standardRows = (round) => {
    const field = round === 1 ? "firstRoundStandard" : "secondRoundStandard";
    const labels = [];
    [currentYear, ...years.slice().reverse()].forEach((year) => (byYear.get(year)?.starAdmissionResult?.distributionStandards || []).forEach((item) => {
      if (valueOk(item[field]) && !labels.includes(item.item)) labels.push(item.item);
    }));
    return labels.map((label) => ({
      label,
      cells: years.map((year, index) => {
        const item = (byYear.get(year)?.starAdmissionResult?.distributionStandards || []).find((entry) => entry.item === label);
        if (!item || !valueOk(item[field])) return null;
        const text = String(item[field]).trim();
        const previous = index ? (byYear.get(years[index - 1])?.starAdmissionResult?.distributionStandards || []).find((entry) => entry.item === label) : null;
        return { num: trendNumber(text), text, unit: /%/.test(text) ? "%" : "", compare: Boolean(previous) && previous.rank === item.rank };
      }),
    }));
  };
  const rankCell = (item) => {
    const text = item?.starRankStandard?.academicRankPercentileStandard;
    return valueOk(text) ? { num: trendNumber(text), text: String(text).replace(/\s+/g, ""), unit: "%" } : null;
  };
  const group = record.starGroup || record.category;
  return trendCardHtml({
    title: "近三年",
    years,
    currentYear,
    tags: [group && group !== "一般" ? `<span class="trend-tag is-neutral">${escapeHtml(group)}</span>` : ""].join(""),
    groups: [
      { rows: [
        trendCountRow("名額", years, byYear, (item) => item.quota),
        trendCountRow(isEight ? "通過篩選" : "錄取人數", years, byYear, (item) => item.starAdmissionResult?.totalCount),
        { label: "在校排名", cells: years.map((year) => rankCell(byYear.get(year))) },
      ] },
      { heading: "第一輪", rows: standardRows(1) },
      { heading: "第二輪", rows: standardRows(2) },
    ],
    notes: [],
    missingYears: years.filter((year) => !byYear.get(year)),
  });
}

// 各管道近三年趨勢檔（依校名＋系組名串接，系組代碼改變也對得上）；第一次打開該管道詳情才下載。
// 用哪一份由 data/data_years.json 的 trendFiles 決定（新增新年份的趨勢檔後自動改用），讀不到時用下面的預設檔。
// 版本號依檔案內容自動產生（見 fetchJson），更新趨勢資料不必改這裡。
const TREND_FILES = {
  personal_application: "./data/apply_trends_113_115.json",
  star_recommendation: "./data/star_trends_113_115.json",
  exam_distribution: "./data/distribution_trends_113_115.json",
};
const trendFileRequests = new Map();
state.trendIndexes = {};

function ensureTrendIndex(channelKey) {
  if (state.trendIndexes[channelKey]) return Promise.resolve(state.trendIndexes[channelKey]);
  if (!TREND_FILES[channelKey]) return Promise.resolve(null);
  if (!trendFileRequests.has(channelKey)) {
    trendFileRequests.set(channelKey, fetchJson(TREND_FILES[channelKey]).then((data) => {
      const index = new Map();
      (data.programs || []).forEach((program) => Object.entries(program.years || {}).forEach(([year, row]) => {
        if (row?.programCode) index.set(`${year}-${row.programCode}`, program);
      }));
      state.trendIndexes[channelKey] = index;
      return index;
    }).catch((error) => {
      trendFileRequests.delete(channelKey);
      throw error;
    }));
  }
  return trendFileRequests.get(channelKey);
}

function trendProgram(record) {
  return state.trendIndexes[record.channelKey]?.get(`${record.year}-${record.programCode}`) || null;
}

// 先找同代碼的年度資料；代碼改過的用趨勢檔對應的代碼找；網站沒有那一年的完整資料時，用趨勢檔的欄位補。
function trendPeersByYear(record, years, fromTrendRow) {
  const previous = record.resultsPending ? previousYearRecord(record) : null;
  const program = trendProgram(record) || (previous && trendProgram(previous));
  // 尚無結果的新年度沒有接上前一年時，不用同代碼硬接（代碼可能已改給別的校系）。
  const sameCode = record.resultsPending && !previous ? [record] : channelProgramPeers(previous || record);
  const byYear = new Map(years.map((year) => {
    // 代碼每年可能重新分配（例如 114 的 134232 和 115 的 134232 是不同系組），
    // 有趨勢檔對應時一律以它為準；沒有對應的系組才退回用同代碼找。
    const linkedCode = program?.years?.[year]?.programCode;
    // 趨勢檔還沒載入時先不顯示其他年度（載入後會重畫），避免先閃出別系的資料。
    const indexLoaded = Boolean(state.trendIndexes[record.channelKey]);
    const found = program
      ? ((linkedCode && (state.recordsByChannelProgram?.get(`${record.channelKey}|${linkedCode}`) || []).find((item) => Number(item.year) === year))
        || (program.years?.[year] ? { year, fromTrendFile: true, ...fromTrendRow(program.years[year]) } : null))
      : indexLoaded ? sameCode.find((item) => Number(item.year) === year) : null;
    return [year, found || null];
  }));
  byYear.set(Number(record.year), record);
  return { byYear, program };
}

function distributionTrendHtml(record) {
  if (!state.trendIndexes.exam_distribution) {
    return `<section class="detail-section trend-card"><div class="trend-head"><h3>近三年</h3></div><p class="stage-note" role="status">近三年資料載入中…</p></section>`;
  }
  const currentYear = Number(record.year);
  const years = trendYears(record);
  const program = trendProgram(record);
  const current = distributionResult(record);
  const rowFor = (year) => {
    const row = program?.years?.[year] || (year === currentYear && current ? { ...current, programCode: record.programCode } : null);
    if (!row) return null;
    const rec = year === currentYear ? record : (state.recordsByChannelProgram?.get(`exam_distribution|${row.programCode}`) || []).find((item) => Number(item.year) === year);
    return { ...row, quota: rec?.quota ?? row.quota, weights: String(row.weightedSubjectsCompact || "").split(/\s+/).filter(Boolean).sort().join(" ") };
  };
  const rows = years.map(rowFor);
  const scoreCells = rows.map((row, index) => {
    if (!row || trendNumber(row.regularMinScore) == null) return null;
    const previous = rows[index - 1];
    const sameWeights = Boolean(previous) && previous.weights === row.weights;
    return { num: trendNumber(row.regularMinScore), compare: sameWeights, note: previous && previous.weights && !sameWeights ? "採計不同" : "" };
  });
  const missingNotes = (program?.missingYears || []).filter((item) => years.includes(Number(item.year))).map((item) => `${item.year} 年度：${item.label}`);
  return trendCardHtml({
    title: "近三年",
    years,
    currentYear,
    groups: [
      { rows: [
        { label: "名額", cells: rows.map((row) => (row && trendNumber(row.quota) != null ? { num: trendNumber(row.quota) } : null)) },
        { label: "錄取人數", cells: rows.map((row) => (row && trendNumber(row.admittedCount) != null ? { num: trendNumber(row.admittedCount) } : null)) },
        { label: "最低分", cells: scoreCells },
      ] },
    ],
    notes: [],
    missingYears: missingNotes.length ? [] : years.filter((year, index) => !rows[index]),
  });
}

// ===== 審查準備清單 =====
// 甄選會「學習歷程審查資料」代碼。R 以後是各校系自訂的「其他」項目，名稱以資料內文字為準。
const REVIEW_CODE_NAMES = {
  A: "修課紀錄",
  B: "書面報告",
  C: "實作作品",
  D: "自然探究成果",
  E: "社會探究成果",
  F: "自主學習計畫與成果",
  G: "社團活動經驗",
  H: "擔任幹部經驗",
  I: "服務學習經驗",
  J: "競賽表現",
  K: "非修課成果作品",
  L: "檢定證照",
  M: "特殊優良表現",
  N: "多元表現綜整心得",
  O: "學習歷程反思",
  P: "就讀動機",
  Q: "未來學習計畫",
};

// 依個人申請全部校系簡章統計各代碼的出現率（114–116 學年度結果一致）：
// 常見＝七成以上校系要求；少見＝不到三分之一；其餘（C、D、G、J、M）不上色。
const REVIEW_COMMON_CODES = new Set(["A", "B", "F", "N", "O", "P", "Q"]);
const REVIEW_RARE_CODES = new Set(["E", "H", "I", "K", "L"]);

function reviewItemFrequency(item) {
  if (REVIEW_COMMON_CODES.has(item.code)) return "common";
  if (REVIEW_RARE_CODES.has(item.code)) return "rare";
  // R 以後是校系自訂項目（自傳、推薦函、作品集…），約兩成校系才有，用最醒目的實心色。
  // 「其他有利審查資料」只是通用欄位，不算特殊要求；NFKC 用來統一簡章裡的相容漢字（例如「利」）。
  if (item.code >= "R" && item.name && !/有利|有助/.test(item.name.normalize("NFKC"))) return "special";
  return "";
}

const REVIEW_FREQUENCY_LABELS = {
  common: ["常見", "七成以上校系都要求"],
  rare: ["少見", "不到三分之一的校系要求，記得提早準備"],
  special: ["校系自訂", "這個校系自己訂的項目，通常要另外準備"],
};

const halfWidthCodes = (text) => String(text || "")
  .replace(/[Ａ-Ｚ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
  .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
  .replace(/．/g, ".");

// 「修課紀錄(A)、課程學習成果(B、C)、其他(R.自傳)」→ [{ group, items: [{ code, name }] }]
function parseReviewItems(text) {
  const source = halfWidthCodes(text);
  const groups = [];
  const re = /([^、()（）]+?)\s*[(（]([^()（）]*)[)）]/g;
  let match;
  while ((match = re.exec(source))) {
    let group = match[1].trim();
    const tokens = match[2].split(/[、,，]/).map((token) => token.trim()).filter(Boolean);
    const items = tokens.map((token) => {
      const code = token.match(/^([A-Z])(?:\s*[.:：]\s*(.+))?$/);
      if (!code) return null;
      return { code: code[1], name: (code[2] || REVIEW_CODE_NAMES[code[1]] || "").trim() };
    }).filter(Boolean);
    // 「R.自傳(說明)」這種寫法：代碼在組名上。
    const head = group.match(/^([A-Z])\s*[.:：]\s*(.+)$/);
    if (head) { items.unshift({ code: head[1], name: head[2].trim() }); group = "其他"; }
    if (!items.length) continue;
    const existing = groups.find((item) => item.group === group);
    if (existing) existing.items.push(...items); else groups.push({ group, items });
  }
  return groups;
}

// 只抓簡章寫得很明確的規則：「AOPQN必備」「必備：A、O」與字數「OP各600字」「(N.綜整心得)：500字內」。
function parseReviewRules(text) {
  const source = halfWidthCodes(text);
  const required = new Set();
  const words = {};
  for (const match of source.matchAll(/(?<![A-Za-z])([A-Q]{1,8}|[A-Q](?:\s*[、,，]\s*[A-Q])+)\s*(?:項目)?\s*(?:均為|皆為|為)?\s*必備/g)) match[1].replace(/[^A-Q]/g, "").split("").forEach((code) => required.add(code));
  for (const match of source.matchAll(/必備(?:項目)?\s*[:：]\s*([A-Q](?:\s*[、,，]\s*[A-Q])*)/g)) match[1].replace(/[^A-Q]/g, "").split("").forEach((code) => required.add(code));
  for (const match of source.matchAll(/(?<![A-Za-z])([A-Q]{1,4})\s*各?\s*(\d{2,4})\s*字/g)) [...match[1]].forEach((code) => { words[code] ||= match[2]; });
  for (const match of source.matchAll(/[(（]?\s*([A-Z])\s*\.[^()（）。；;\d]{1,16}[)）]?[^。；;\d]{0,12}?(\d{2,4})\s*字/g)) words[match[1]] ||= match[2];
  // 「(O)高中學習歷程反思：請以中文1000字以內」「多元表現(N)以二頁共800字為限」
  for (const match of source.matchAll(/[(（]\s*([A-Z])\s*[)）][^()（）。；;\d、]{0,20}?(\d{2,4})\s*字/g)) words[match[1]] ||= match[2];
  return { required, words };
}

// 「1.xxx 2.xxx」依連續編號斷成條列；編號不連續就保持原文，避免把日期或小數切開。
const CHINESE_ORDINALS = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

function splitNumberedText(text) {
  const source = halfWidthCodes(text).replace(/\s*\n\s*/g, " ").trim();
  const styles = [
    { re: /(?<![\d.])(\d{1,2})[.、](?!\d)/g, value: (token) => Number(token), strip: /^\d{1,2}[.、]\s*/ },
    { re: /(?<![一二三四五六七八九十])([一二三四五六七八九十])、/g, value: (token) => CHINESE_ORDINALS.indexOf(token) + 1, strip: /^[一二三四五六七八九十]、\s*/ },
  ];
  for (const style of styles) {
    const cuts = [];
    let expected = 1;
    for (const match of source.matchAll(style.re)) {
      if (style.value(match[1]) !== expected) continue;
      cuts.push(match.index);
      expected += 1;
    }
    if (cuts.length >= 2 && cuts[0] <= 2) return cuts.map((start, index) => source.slice(start, cuts[index + 1]).replace(style.strip, "").trim()).filter(Boolean);
  }
  return [source];
}

// ===== 分發入學詳情 =====
function distributionDetailHtml(record, result) {
  const weighted = (record.weightedSubjects || []).filter((item) => valueOk(item?.raw) && item.raw !== "---" && Number(item.weight) > 0);
  const totalWeight = weighted.reduce((sum, item) => sum + Number(item.weight), 0);
  const segments = weighted.map((item) => {
    const weight = distributionWeightLabel(item.weight);
    return {
      label: distributionSubjectLabel(item.subject),
      pct: Number(item.weight),
      valueText: `×${weight}`,
      note: [item.exam_type, totalWeight ? `佔加權 ${Math.round((Number(item.weight) / totalWeight) * 1000) / 10}%` : ""].filter(Boolean).join("・"),
    };
  });
  const tieOrder = weighted
    .filter((item) => /^\d+$/.test(String(item.tie_break_order || "")))
    .sort((a, b) => Number(a.tie_break_order) - Number(b.tie_break_order))
    .map((item) => `${distributionSubjectLabel(item.subject)}（${item.exam_type || ""}）`.replace("（）", ""));
  const thresholds = valueOk(record.testRequirementStandard) ? splitNumberedText(record.testRequirementStandard).map((line) => line.replace(/^\d{1,2}[.、]\s*/, "").replace(/\s+(?=[A-Z(（])/g, "")) : [];
  const scoring = `<section class="detail-section">
    <h3>採計科目與加權</h3>
    ${segments.length ? stageShareHtml(segments) : `<p class="sp-req-note is-top">${escapeHtml(record.weightedSubjectsText || "未列採計科目")}</p>`}
    ${thresholds.length ? `<div class="detail-list dist-threshold">${kv("學測／英聽檢定", thresholds.join("；"))}</div>` : ""}
    ${sameScoreStepsHtml(tieOrder)}
    ${valueOk(result?.regularTieBreak) ? `<p class="stage-note">最低分同分：${escapeHtml(result.regularTieBreak)}</p>` : ""}
  </section>`;
  const notes = valueOk(record.selectionNotes) ? splitNumberedText(record.selectionNotes) : [];
  const notesHtml = notes.length ? `<section class="detail-section">
    <h3>選系說明</h3>
    <div class="rv-desc">${notes.length > 1 ? `<ol>${notes.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol>` : `<p>${escapeHtml(notes[0])}</p>`}</div>
  </section>` : "";
  return distributionTrendHtml(record) + scoring + notesHtml + detailFooterHtml([
    ["招生簡章", record.sourceUrl],
    [`${record.year} 分發結果`, result?.sourceUrl],
  ], "以官方公告為準");
}

function reviewPrepHtml(cac) {
  if (!cac.reviewItems && !cac.reviewDescription && !cac.interviewOrTestDescription) return "";
  const groups = parseReviewItems(cac.reviewItems);
  const { required, words } = parseReviewRules(cac.reviewDescription);
  const chip = (item) => {
    const frequency = reviewItemFrequency(item);
    return `<li class="rv-chip${frequency ? ` is-${frequency}` : ""}"><b>${escapeHtml(item.code)}</b>${escapeHtml(item.name || "")}${words[item.code] ? `<small>${escapeHtml(words[item.code])}字</small>` : ""}${required.has(item.code) ? `<em class="rv-req">必備</em>` : ""}${frequency ? `<span class="sr-only">（${REVIEW_FREQUENCY_LABELS[frequency][0]}）</span>` : ""}</li>`;
  };
  const grid = groups.length
    ? `<div class="rv-groups">${groups.map((group) => `<div class="rv-group"><span class="rv-group-name">${escapeHtml(group.group)}</span><ul class="rv-chips">${group.items.map(chip).join("")}</ul></div>`).join("")}</div>`
    : (cac.reviewItems ? `<p class="stage-note is-body">${escapeHtml(cac.reviewItems)}</p>` : "");
  const desc = valueOk(cac.reviewDescription) && !/^無$/.test(String(cac.reviewDescription).trim()) ? splitNumberedText(cac.reviewDescription) : [];
  const descHtml = desc.length
    ? `<details class="rv-desc"><summary>簡章說明</summary>${desc.length > 1 ? `<ol>${desc.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ol>` : `<p>${escapeHtml(desc[0])}</p>`}</details>`
    : "";
  const frequencies = new Set(groups.flatMap((group) => group.items.map(reviewItemFrequency)));
  const legendChips = Object.entries(REVIEW_FREQUENCY_LABELS)
    .filter(([key]) => frequencies.has(key))
    .map(([key, [label, hint]]) => `<i class="rv-chip is-${key}" title="${hint}">${label}</i>`).join("");
  const legend = legendChips ? `<span class="rv-legend">${legendChips}</span>` : "";
  return `<section class="detail-section review-prep">
    <h3>審查準備清單${legend}</h3>
    ${grid}
    ${descHtml}
    ${cac.interviewOrTestDescription ? `<details class="sp-raw"><summary>甄試時間與地點等細節</summary><p>${escapeHtml(cac.interviewOrTestDescription)}</p></details>` : ""}
  </section>`;
}

function gsatStandardScore(year, subject, standard) {
  const score = state.gsatStandards?.[String(year)]?.[normalizeSubject(subject)]?.[String(standard || "").trim()];
  return score != null ? String(score) : "";
}

function personalApplicationDetailHtml(record) {
  const cac = record.cacDetail;

  // 第一階段：門檻、篩選倍率與上一年度篩選級分合成一張表。
  const ranked = (record.applySieveResult?.rankedItems || []).filter((item) => item.subjects?.length);
  const usedRanked = new Set();
  const rows = [...(cac.screeningSubjects || []), ...(cac.apcsSubjects || []), ...(cac.artSubjects || [])]
    .filter((item) => valueOk(item.subject))
    .map((item) => {
      const isApcs = (cac.apcsSubjects || []).includes(item) || /APCS/.test(item.subject);
      const isArt = (cac.artSubjects || []).includes(item);
      const name = isApcs || isArt ? String(item.subject) : compactSubjectName(item.subject);
      const key = isApcs || isArt ? "" : subjectSetKey(name.split("+"));
      const match = key && ranked.find((rank, index) => !usedRanked.has(index) && subjectSetKey(rank.subjects) === key && (usedRanked.add(index), true));
      const multiplier = item.screening_multiplier === "◎" ? "依主修" : valueOk(item.screening_multiplier) ? `${item.screening_multiplier} 倍` : "—";
      return {
        name,
        standard: valueOk(item.standard) ? `${item.standard}${isApcs && /^\d+$/.test(item.standard) ? " 級" : ""}` : "—",
        standardScore: !isApcs && !isArt && valueOk(item.standard) ? gsatStandardScore(record.year, item.subject, item.standard) || "—" : "—",
        multiplier,
        result: match && valueOk(match.score) ? String(match.score) : "—",
      };
    });
  ranked.forEach((rank, index) => {
    if (usedRanked.has(index)) return;
    const multiplier = sieveItemMultiplier(record, rank);
    rows.push({ name: rank.subjects.map(compactSubjectName).join("+"), standard: "—", standardScore: "—", multiplier: multiplier ? `${multiplier} 倍` : "—", result: valueOk(rank.score) ? String(rank.score) : "—" });
  });
  // 同倍率的科目會加總篩選：單科列標示「併計」，讓學生對照下方合計列。
  rows.forEach((row) => {
    if (row.result !== "—" || row.multiplier === "—" || row.name.includes("+")) return;
    const key = subjectSetKey([row.name]);
    if (rows.some((other) => other.name.includes("+") && other.multiplier === row.multiplier && other.result !== "—" && subjectSetKey(other.name.split("+")).split("+").includes(key))) row.result = "併計";
  });
  // 單科實際最低門檻：檢定級分與一階最低通過取較高者標紅（只有其中一個就標那一個；相同時標最低通過）。
  // 併計科目（例如 英文+數A）沒有檢定級分，一階最低通過就是實際門檻，同樣標紅。
  rows.forEach((row) => {
    if (/APCS|主修|術科/.test(row.name)) return;
    if (row.name.includes("+")) {
      if (/^\d+(\.\d+)?$/.test(row.result)) row.keyResult = true;
      return;
    }
    const std = /^\d+(\.\d+)?$/.test(row.standardScore) ? Number(row.standardScore) : null;
    const res = /^\d+(\.\d+)?$/.test(row.result) ? Number(row.result) : null;
    if (res != null && (std == null || res >= std)) row.keyResult = true;
    else if (std != null) row.keyStandard = true;
  });
  const specializations = record.applySieveResult?.specializations || [];
  const noResult = !ranked.some((rank) => valueOk(rank.score));
  const stage1 = `<section class="detail-section">
    <h3>第一階段</h3>
    ${rows.length ? `<table class="stage-table">
      <colgroup><col class="c-subject"><col class="c-std"><col class="c-num"><col class="c-mul"><col class="c-num"></colgroup><thead><tr class="stage-group"><th rowspan="2">科目</th><th colspan="2">學測檢定</th><th class="col-split" colspan="2">一階篩選</th></tr><tr><th>標準</th><th>級分</th><th class="col-split">倍率</th><th>最低通過</th></tr></thead>
      <tbody>${rows.map((row) => `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.standard)}</td><td class="num${row.keyStandard ? " is-key" : ""}">${escapeHtml(row.standardScore)}</td><td class="col-split">${escapeHtml(row.multiplier)}</td><td class="num strong${row.keyResult ? " is-key" : ""}">${escapeHtml(row.result)}</td></tr>`).join("")}</tbody>
    </table>` : `<p class="sp-req-note is-top">未設學測檢定與倍率。</p>`}
    ${specializations.length ? `<div class="detail-list">${specializations.map((sp) => kv(`${sp.major}（${sp.quota}名）`, `${sp.artStandards ? `術科檢定 ${sp.artStandards}；` : ""}${(sp.rankedItems || []).map((item) => `${(item.subjects || []).join("+")}${item.multiplier ? ` ${item.multiplier}倍` : ""} ${item.score || "未列"}`).join("；")}`)).join("")}</div>` : ""}
    ${valueOk(cac.overEnrollmentScreening) ? sameScoreStepsHtml(splitNumberedText(cac.overEnrollmentScreening), "超額篩選") : ""}
  </section>`;

  const items = cac.secondStageItems || [];
  const weights = (cac.screeningSubjects || []).filter((item) => valueOk(item.score_weight) && valueOk(item.subject)).map((item) => `${compactSubjectName(item.subject)}${String(item.score_weight).replace("*", "×").replace(/\.0+$|(\.\d*?)0+$/, "$1")}`);
  const itemNote = (item) => {
    if (!valueOk(item.standard)) return "";
    const text = String(item.standard).trim();
    return /^\d+(\.\d+)?\s*分$/.test(text) ? `最低 ${text.replace(/\s*分$/, "")} 分` : text;
  };
  const segments = [
    { label: "學測", pct: percentNumber(cac.academicPercentage), note: weights.join("、") },
    cac.artPercentage ? { label: "術科", pct: percentNumber(cac.artPercentage), note: "" } : null,
    ...items.map((item) => ({ label: item.item, pct: percentNumber(item.percentage), note: itemNote(item) })),
  ].filter(Boolean);
  const unweighted = items.filter((item) => !(percentNumber(item.percentage) > 0));
  const hasShare = segments.some((seg) => seg.pct > 0);
  const stage2 = `<section class="detail-section">
    <h3>第二階段</h3>
    ${hasShare ? stageShareHtml(segments) : ""}
    ${(!hasShare ? items : unweighted).length || cac.apcsSubjects?.length ? `<div class="detail-list">
      ${(!hasShare ? items : unweighted).map((item) => kv(item.item, [itemNote(item), item.percentage ? `佔 ${item.percentage}` : ""].filter(Boolean).join("，") || "不計分")).join("")}
      ${cac.apcsSubjects?.length ? kv("APCS", cac.apcsSubjects.map((item) => `${shortSubject(item.subject)} ${item.standard || "--"}，倍率 ${item.screening_multiplier || "--"}`).join("；")) : ""}
    </div>` : ""}
    ${sameScoreStepsHtml(cac.sameScoreOrder)}
    ${applyTimelineHtml(cac.importantDates || (valueOk(record.screeningDate) ? { screening_date: record.screeningDate } : null))}
  </section>`;

  const review = reviewPrepHtml(cac);

  // 最上方改放近三年趨勢；原本摘要的名額、甄試人數併入趨勢表，甄試日期併入第二階段時程。
  return applyTrendHtml(record) + stage1 + stage2 + review + detailFooterHtml([
    ["官方校系分則", record.detailUrl],
    ["一階篩選原表", record.applySieveResult?.sourceImageUrl],
  ], "以官方公告為準");
}

function starDetailHtml(record) {
  const cac = record.cacDetail;
  const result = record.starAdmissionResult;
  const isEight = result?.standardType === "eight";
  // 最上方：近三年名額、錄取人數、在校排名門檻與比序標準。
  const summary = starTrendHtml(record);

  // 檢定：科目、門檻、級分三欄；優先用錄取標準 PDF 中的實際級分。
  const pdf = result?.testRequirements || [];
  const tests = (pdf.length ? pdf : cac.testRequirements || []).filter((item) => valueOk(item.standard));
  const testHtml = `<section class="detail-section">
    <h3>學測檢定</h3>
    ${tests.length ? `<table class="stage-table is-narrow"><thead><tr><th>科目</th><th>門檻</th><th>級分</th></tr></thead><tbody>${tests.map((item) => {
      const score = valueOk(item.score) ? item.score : gsatStandardScore(record.year, item.subject, item.standard);
      return `<tr><td>${escapeHtml(shortSubject(item.subject))}</td><td>${escapeHtml(item.standard)}</td><td class="num">${escapeHtml(score || "—")}</td></tr>`;
    }).join("")}</tbody></table>` : `<p class="sp-req-note is-top">未設學測檢定。</p>`}
    ${result?.artExamRequirements?.length ? `<p class="stage-note">術科檢定：${escapeHtml(formatStarPdfRequirements(record.year, result.artExamRequirements))}</p>` : ""}
  </section>`;

  // 比序：順位、項目與上一年度錄取標準合在同一張表。
  const standards = result?.distributionStandards || [];
  const order = cac.distributionOrder || [];
  const orderRows = (standards.length ? standards.map((item) => ({ rank: item.rank, label: order[item.rank - 1] ? shortOrderItem(order[item.rank - 1]) : item.item, first: item.firstRoundStandard, second: item.secondRoundStandard }))
    : order.map((text, index) => ({ rank: index + 1, label: shortOrderItem(text), first: "", second: "" })));
  const hasSecond = orderRows.some((row) => valueOk(row.second));
  const hasResult = orderRows.some((row) => valueOk(row.first));
  const lastUsed = orderRows.reduce((last, row) => (valueOk(row.first) || valueOk(row.second) ? row.rank : last), 0);
  const orderHtml = orderRows.length ? `<section class="detail-section">
    <h3>${isEight ? "比序與篩選標準" : "比序與錄取標準"}</h3>
    <table class="stage-table">
      <colgroup><col class="c-rank"><col>${hasResult ? `<col class="c-res">` : ""}${hasSecond ? `<col class="c-res">` : ""}</colgroup><thead><tr><th>順位</th><th>比序項目</th>${hasResult ? `<th>${hasSecond ? "第一輪" : `${escapeHtml(record.year)} 標準`}</th>` : ""}${hasSecond ? `<th>第二輪</th>` : ""}</tr></thead>
      <tbody>${orderRows.map((row) => `<tr class="${hasResult && row.rank > lastUsed ? "is-unused" : ""}"><td class="num">${escapeHtml(row.rank)}</td><td>${escapeHtml(row.label)}</td>${hasResult ? `<td class="num strong">${escapeHtml(valueOk(row.first) ? row.first : row.rank > lastUsed ? "未用到" : "—")}</td>` : ""}${hasSecond ? `<td class="num strong">${escapeHtml(valueOk(row.second) ? row.second : "—")}</td>` : ""}</tr>`).join("")}</tbody>
    </table>
  </section>` : "";

  const notes = String(cac.notes || "");
  const notesHtml = /限|須|不得|不予|僅|需具|需檢附|需繳|辨色|色盲|體格|不受理/.test(notes) ? `<section class="detail-section"><h3>注意事項</h3><p class="stage-note is-body">${escapeHtml(notes.replace(/\n{2,}/g, "\n"))}</p></section>` : "";

  return summary + testHtml + orderHtml + notesHtml + detailFooterHtml([
    ["官方校系分則", record.detailUrl],
    [`${record.year} 錄取標準原表`, result?.sourceUrl],
    ["在校排名標準", record.starRankStandard?.sourceUrl],
  ], "以官方公告為準");
}

// 比序項目沿用官方錄取標準表的短名稱，例如「英語文學業」「學測國文」。
function shortOrderItem(text) {
  const label = String(text).replace(/^\d+、/, "");
  const combined = label.match(/^學測(.+)之級分總和$/);
  if (combined) return `學測${combined[1].replace(/、/g, "").replace(/文|會|然/g, "").replace(/數學/g, "數")}`;
  return label.replace(/學業成績(總平均)?全校排名百分比$/, "學業").replace(/級分$/, "");
}

function detailHtml(record, result) {
  if (record.specialSelection) return specialSelectionDetailHtml(record.specialSelection);
  if (record.channelKey === "tech_application") return techApplicationDetailHtml(record);
  if (record.militaryAdmission) return militaryDetailHtml(record);
  if (record.channelKey === "personal_application" && record.cacDetail) return personalApplicationDetailHtml(record);
  if (record.channelKey === "star_recommendation" && record.cacDetail) return starDetailHtml(record);
  if (record.channelKey === "exam_distribution") return distributionDetailHtml(record, result);
  const weighted = record.weightedSubjects?.filter((item) => item.raw && item.raw !== "--" && item.raw !== "---") || [];
  const cac = record.cacDetail;
  return `
    <section class="detail-section">
      <h3>基本資料</h3>
      <div class="detail-list">
        ${kv("年度", record.year)}
        ${kv("入學管道", record.channel)}
        ${kv("資料狀態", dataQualityStatusSummary(record))}
        ${kv("學校", record.schoolName)}
        ${kv("學系", record.departmentName)}
        ${kv("招生名額", record.quota || record.approvedQuota || "--")}
      </div>
      <div class="detail-status-row">${dataQualityStatusPillHtml(record)}</div>
    </section>
    ${summaryDetailHtml(record)}
    ${starAdmissionResultHtml(record)}
    ${record.channelKey === "personal_application" && cac ? personalApplicationThresholdHtml(record, cac) : ""}
    ${applySieveResultHtml(record)}
    ${applySieveReviewHtml(record)}
    ${cac ? cacDetailHtml(record, cac) : ""}
    ${weighted.length && record.channelKey !== "exam_distribution" ? `
      <section class="detail-section">
        <h3>採計與同分參酌</h3>
        <div class="detail-list">
          ${weighted.map((item) => kv(item.tie_break_order ? `順序 ${item.tie_break_order}` : "採計", item.raw)).join("")}
        </div>
      </section>
    ` : ""}
    ${result ? `
      <section class="detail-section">
        <h3>${record.year} 分發結果</h3>
        <div class="detail-list">
          ${kv("錄取人數", result.admittedCount || "--")}
          ${kv("普通生最低錄取總分", result.regularTotalScore || result.regularMinScore || "--")}
          ${kv("同分參酌", result.regularTieBreak || "--")}
        </div>
        ${distributionWeightsHtml(record)}
      </section>
    ` : ""}
    ${record.selectionNotes ? `
      <section class="detail-section">
        <h3>選系說明</h3>
        <p>${escapeHtml(record.selectionNotes)}</p>
      </section>
    ` : ""}
    <section class="detail-section">
      <h3>來源</h3>
      ${record.sourceUrl
        ? `<a href="${escapeAttr(record.sourceUrl)}" target="_blank" rel="noreferrer noopener">${escapeHtml(record.sourceOrganization || record.sourceUrl)}</a>`
        : `<p>${escapeHtml(record.sourceOrganization || "--")}</p>`}
    </section>
  `;
}

function starAdmissionResultHtml(record) {
  const result = record.starAdmissionResult;
  if (record.channelKey !== "star_recommendation" || !result) return "";
  const isEight = result.standardType === "eight";
  const title = isEight ? "繁星第八類篩選標準" : "繁星錄取標準";
  const totalLabel = isEight ? "通過篩選人數" : "錄取人數";
  const standardLabel = isEight ? "比序篩選標準" : "分發比序標準";
  return `
    <section class="detail-section">
      <h3>${title}</h3>
      <div class="detail-list">
        ${kv(totalLabel, result.totalCount || "--")}
        ${hasDisplayValue(result.firstRoundCount) ? kv("第一輪人數", result.firstRoundCount) : ""}
        ${hasDisplayValue(result.secondRoundCount) ? kv("第二輪人數", result.secondRoundCount) : ""}
        ${result.testRequirements?.length ? kv("五標門檻", formatStarPdfRequirements(record.year, result.testRequirements)) : ""}
        ${result.distributionStandards?.length ? kv(standardLabel, formatStarDistributionStandards(result.distributionStandards)) : ""}
        ${result.artExamRequirements?.length ? kv("術科檢定", formatStarPdfRequirements(record.year, result.artExamRequirements)) : ""}
      </div>
    </section>
  `;
}

function hasDisplayValue(value) {
  const text = String(value || "").trim();
  return Boolean(text && text !== "--");
}

function formatStarDistributionStandards(items) {
  const first = [];
  const second = [];
  (items || []).forEach((item) => {
    const label = compactStarDistributionItem(item.item);
    if (hasDisplayValue(item.firstRoundStandard)) first.push(`${label} ${item.firstRoundStandard}`);
    if (hasDisplayValue(item.secondRoundStandard)) second.push(`${label} ${item.secondRoundStandard}`);
  });
  return [
    `一階：${first.join("、") || "從缺"}`,
    `二階：${second.join("、") || "從缺"}`,
  ].join("\n");
}

function formatStarPdfRequirements(year, items) {
  return (items || [])
    .filter((item) => item.standard || item.score)
    .map((item) => {
      return formatStarRequirement(year, item);
    })
    .filter(Boolean)
    .join("、");
}

function summaryDetailHtml(record) {
  const rows = [];
  if (record.channelKey === "exam_distribution") {
    if (record.testRequirementStandard) rows.push(kv("學測/英聽門檻", record.testRequirementStandard));
    if (record.weightedSubjectsText) rows.push(kv("採計科目", record.weightedSubjectsText));
  } else {
    if (record.expectedSecondStageCount) rows.push(kv("甄試人數", record.expectedSecondStageCount));
    if (record.screeningDate) rows.push(kv("甄試日期", record.screeningDate));
    if (record.examRequired) rows.push(kv("術科", record.examRequired));
    const category = record.starGroup || record.category;
    if (category && category !== "一般") rows.push(kv("學群/類別", category));
  }
  if (!rows.length) return "";
  return `
    <section class="detail-section">
      <h3>管道摘要</h3>
      <div class="detail-list">
        ${rows.join("")}
      </div>
    </section>
  `;
}

function applySieveResultHtml(record) {
  if (record.militaryAdmission) return `<section class="detail-section"><h3>軍校個人申請</h3><div class="detail-list">${kv("招生類別名額", Object.entries(record.militaryAdmission.quotas).map(([name, count]) => `${name} ${count}名`).join('；'))}${kv("學測檢定", record.militaryAdmission.thresholdText)}${kv("判讀方式", "比對學測檢定；軍校另須通過體檢、智力測驗及口試，符合學測不代表錄取。加總檢定按各科五標相加試算，實際資格以招生單位認定為準。")}</div></section>`;
  if (record.channelKey === "personal_application") {
    const rows = personalApplicationDisplayResults(record);
    const result = record.applySieveResult || {};
    const specializations = result.specializations || [];
    return `<section class="detail-section"><h3>第一階段篩選結果</h3><div class="detail-list">
      ${rows.length ? rows.map(i => kv(`順位 ${i.rank}${i.multiplier ? `（${i.multiplier}倍）` : ""}`, rankedSieveLabel(i))).join("") : specializations.length ? kv("篩選方式", "依主修分別篩選") : kv("資料狀態", result.publishedStatus === "not-published" ? "官方未列篩選分數（--）" : "官方未列或尚未接入")}
      ${specializations.map(s => kv(`${s.major}（${s.quota}名）`, `${s.artStandards ? `術科檢定：${s.artStandards}；` : ""}${s.rankedItems.map(i => `順位 ${i.rank}${i.multiplier ? `（${i.multiplier}倍）` : ""}：${i.score ? rankedSieveLabel(i) : `${(i.subjects || []).join('+')} 官方未列分數`}`).join('；')}${s.excessScreening ? '；有超額篩選' : ''}`)).join("")}
      ${kv("判讀方式", "先通過檢定，再按倍率由大至小篩選；同倍率科目合計。學測為級分、APCS為級、術科為分數（體育為百分等級）。落點僅比對學測；術科、主修及APCS須另核對。符合列示門檻不代表通過超額篩選或錄取。")}
      ${record.applySieveResult?.sourceImageUrl ? `<a href="${escapeAttr(record.applySieveResult.sourceImageUrl)}" target="_blank" rel="noopener">查看官方篩選原表</a>` : ""}
      </div></section>`;
  }
  const result = record.applySieveResult;
  const correctedRankedItems = applySieveRankedItems(record);
  const sieveResultStandard = String(result?.sieveResultStandard || "")
    .split("、")
    .filter((item) => !/^(國文|英文|數學A|數學B|數A|數B|社會|自然|英聽)\s*\d{2,}$/.test(item.trim()))
    .join("、");
  const sieveResultItems = (result?.sieveResultItems || []).filter((item) => !((item.subjects || []).length === 1 && Number(item.score) > 15));
  if (record.channelKey !== "personal_application" || (!sieveResultStandard && !correctedRankedItems.length)) return "";
  const rankedItems = formatRankedSieveItems(correctedRankedItems);
  const missingRankedItems = formatMissingRankedSieveItems(correctedRankedItems);
  const parsedItems = correctedRankedItems.length ? "" : formatSieveResultItems(sieveResultItems);
  const thresholds = applicationThresholdParts(record, coveredSubjectsFromResult(result, record)).map((part) => part.text).join("、");
  return `
    <section class="detail-section">
      <h3>第一階段篩選結果</h3>
      <div class="detail-list">
        ${rankedItems ? kv("篩選順位", rankedItems) : kv("通過篩選最低級分", sieveResultStandard)}
        ${missingRankedItems ? kv("官方未列分數", missingRankedItems) : ""}
        ${parsedItems ? kv("系統解讀", parsedItems) : ""}
        ${thresholds ? kv("檢定標準", thresholds) : ""}
      </div>
    </section>
  `;
}

function applySieveReviewHtml(record) {
  if (record.channelKey === "personal_application") return "";
  const review = record.applySieveReview;
  if (record.channelKey !== "personal_application" || applySieveRankedItems(record).length || !review?.label) return "";
  const thresholds = applicationThresholdParts(record).map((part) => part.text).join("、");
  const status = personalApplicationNoResultLabel(record);
  return `
    <section class="detail-section">
      <h3>第一階段篩選結果</h3>
      <div class="detail-list">
        ${kv("資料狀態", status)}
        ${thresholds ? kv("檢定標準", thresholds) : ""}
        ${review.raw ? kv("OCR 原文", review.raw) : ""}
      </div>
    </section>
  `;
}

function formatRankedSieveItems(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return items.filter((item) => item.score).map((item) => {
    const subjects = (item.subjects || []).map(shortSubject).join("+");
    if (!subjects) return "";
    return formatSubjectScore(subjects, item.score);
  }).filter(Boolean).join("；");
}

function formatMissingRankedSieveItems(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return items.filter((item) => !item.score).map((item) => {
    const subjects = (item.subjects || []).map(shortSubject).join("+");
    return subjects || "";
  }).filter(Boolean).join("；");
}

function formatSieveResultItems(items) {
  if (!Array.isArray(items) || !items.length) return "";
  return items.map((item) => {
    if (item.type === "combined" && item.subjects?.length) {
      return `${item.subjects.join("+")} 合計 ${item.score}`;
    }
    if (item.type === "single" && item.subjects?.length) {
      return `${item.subjects[0]} ${item.score}`;
    }
    return item.label || "";
  }).filter(Boolean).join("；");
}

function cacDetailHtml(record, cac) {
  if (record.channelKey === "star_recommendation") {
    const rank = record.starRankStandard?.academicRankPercentileStandard;
    return `
      <section class="detail-section">
        <h3>繁星檢定與比序</h3>
        <div class="detail-list">
          ${rank ? kv("校排標準", rank) : kv("校排標準", "目前未取得此年度附件資料")}
          ${cac.testRequirements?.length ? kv("學測/英聽檢定", formatStarPdfRequirements(record.year, cac.testRequirements)) : ""}
          ${cac.distributionOrder?.length ? kv("分發比序項目", cac.distributionOrder.map((text, index) => `${index + 1}、${shortOrderItem(text)}`).join("\n")) : ""}
        </div>
      </section>
      ${cac.notes ? `
        <section class="detail-section">
          <h3>備註</h3>
          <p>${escapeHtml(cac.notes)}</p>
        </section>
      ` : ""}
    `;
  }

  if (record.channelKey === "personal_application") {
    return `
      <section class="detail-section">
        <h3>第二階段採計</h3>
        <div class="detail-list">
          ${kv("學測成績占比", cac.academicPercentage || "--")}
          ${cac.artPercentage ? kv("術科成績占比", cac.artPercentage) : ""}
          ${cac.secondStageItems?.length ? cac.secondStageItems.map((item) => (
            kv(item.item, [
              item.standard && item.standard !== "--" ? item.standard : "",
              item.percentage ? `佔比 ${item.percentage}` : "",
            ].filter(Boolean).join("，") || "--")
          )).join("") : kv("資料", "--")}
          ${cac.sameScoreOrder?.length ? kv("同分參酌", cac.sameScoreOrder.join("\n")) : ""}
          ${cac.apcsSubjects?.length ? kv("APCS篩選", cac.apcsSubjects.map(i => `${shortSubject(i.subject)} ${i.standard || "--"}，倍率 ${i.screening_multiplier || "--"}`).join("；")) : ""}
        </div>
      </section>
      ${(cac.reviewItems || cac.reviewDescription || cac.interviewOrTestDescription || cac.overEnrollmentScreening) ? `
        <section class="detail-section">
          <h3>甄試與審查說明</h3>
          <div class="detail-list">
            ${cac.reviewItems ? kv("審查項目", cac.reviewItems) : ""}
            ${cac.reviewDescription ? kv("審查說明", cac.reviewDescription) : ""}
            ${cac.interviewOrTestDescription ? kv("甄試說明", cac.interviewOrTestDescription) : ""}
            ${cac.overEnrollmentScreening ? kv("超額篩選", cac.overEnrollmentScreening) : ""}
          </div>
        </section>
      ` : ""}
    `;
  }
  return "";
}

function personalApplicationThresholdHtml(record, cac) {
  if (!cac?.screeningSubjects?.length) return "";
  if (record.militaryAdmission) return `<section class="detail-section"><h3>軍校學測檢定與採計</h3><div class="detail-list compact-list">${applicationThresholdParts(record).map(p => singleLine(p.text)).join('')}${record.weightedSubjects.map(item => kv(shortSubject(item.subject), `學測加權 ×${item.weight}`)).join('')}</div></section>`;
  const valid = value => value && value !== "--";
  return `
    <section class="detail-section">
      <h3>申請門檻</h3>
      <div class="detail-list compact-list">
        ${applicationThresholdParts(record).map(p => singleLine(p.text)).join("") || singleLine("未設學測／英聽檢定")}
      </div>
      <h3>簡章倍率與加權</h3>
      <div class="detail-list compact-list">
        ${[...cac.screeningSubjects, ...(cac.apcsSubjects || []), ...(cac.artSubjects || [])].filter(i => valid(i.subject)).map(item => kv(shortSubject(item.subject), [
          item.screening_multiplier === "◎" ? "依主修項目分別設定倍率" : valid(item.screening_multiplier) ? `篩選 ${item.screening_multiplier}倍` : "不作倍率篩選",
          valid(item.score_weight) ? `二階加權 ${item.score_weight}` : "",
          (cac.apcsSubjects || []).includes(item) && valid(item.standard) ? `APCS檢定 ${item.standard}級` : "",
          (cac.artSubjects || []).includes(item) && valid(item.standard) ? `術科檢定 ${item.standard}` : "",
        ].filter(Boolean).join("，"))).join("")}
      </div>
      ${record.detailUrl ? `<a href="${escapeAttr(record.detailUrl)}" target="_blank" rel="noopener">查看官方校系分則</a>` : ""}
    </section>
  `;
}

function kv(label, value) {
  return `<div class="kv"><span>${escapeHtml(label)}</span><span>${escapeHtml(value ?? "")}</span></div>`;
}

function singleLine(value) {
  return `<div class="kv single"><span>${escapeHtml(value ?? "")}</span></div>`;
}

// 畫面先更新，雲端在背景依序儲存；同一校系連按時只送最後狀態，失敗才退回帳號內容。
function changeCloudCompare(changes){
  const owner=accountRecords.student?.id;if(!owner||!changes.length)return Promise.resolve();
  changes.forEach(c=>compareCloudPending.set(c.recordId,c.removed));
  applyCloudPending();
  state.compareStorageStatus='正在儲存到你的帳號…';renderCompare();syncCompareButtons();
  compareCloudFlush||=flushCloudCompare(owner).finally(()=>{compareCloudFlush=null;});
  return compareCloudFlush;
}
function applyCloudPending(){
  compareCloudPending.forEach((removed,id)=>{
    state.compare=state.compare.filter(r=>r.id!==id);
    const record=removed?null:state.records.find(r=>r.id===id);
    if(record)state.compare.push(record);
  });
}
async function flushCloudCompare(owner){
  compareCloudBusy=true;
  let failure='',synced=false;
  while(compareCloudPending.size&&accountRecords.student?.id===owner){
    const cloud=new Map(compareCloudRows.map(r=>[r.record_id,r]));
    const entries=[...compareCloudPending].slice(0,100);
    entries.forEach(([id])=>compareCloudPending.delete(id));
    const changes=entries.filter(([id,removed])=>removed===Boolean(cloud.get(id)&&!cloud.get(id).removed_at));
    if(!changes.length)continue;
    try{
      await accountRecords.client.syncRecords({action:'tracking',operationId:crypto.randomUUID(),changes:changes.map(([recordId,removed])=>({recordId,removed,revision:cloud.get(recordId)?.revision||0}))},owner);
    }catch(error){failure=error.message;compareCloudPending.clear();}
    await restoreCompare();synced=true;
    applyCloudPending();renderCompare();syncCompareButtons();
  }
  compareCloudPending.clear();compareCloudBusy=false;
  if(accountRecords.student?.id!==owner)return;
  if(!synced)await restoreCompare();
  if(failure)state.compareStorageStatus=failure;
  renderCompare();syncCompareButtons();updateDetailCompareButton(els.detailCompareButton.dataset.recordId);
}
function renderCompareImport(){
  const status=document.getElementById('compareStorageStatus');if(!status)return;
  let box=document.getElementById('compareAccountImport');
  if(!box){box=document.createElement('div');box.id='compareAccountImport';status.after(box);}
  box.replaceChildren();if(!accountRecords?.student)return;
  let ids=[];try{ids=JSON.parse(accountRecords.guest(COMPARE_STORAGE_KEY)||'null')?.ids||[];}catch{}
  if(!ids.length||accountRecords.read('tracking-imported')==='1')return;
  const p=document.createElement('p');p.textContent='這台瀏覽器另有訪客追蹤清單，請只匯入你自己的校系。';
  const button=document.createElement('button');button.type='button';button.className='small-button';button.textContent='匯入訪客追蹤清單';button.disabled=compareCloudBusy;
  button.addEventListener('click',async()=>{
    const known=new Set(state.records.map(r=>r.id)),active=new Set(compareCloudRows.filter(r=>!r.removed_at).map(r=>r.record_id));
    const selected=[...new Set(ids)].filter(id=>known.has(id)&&!active.has(id)).slice(0,100);
    if(selected.length)await changeCloudCompare(selected.map(recordId=>({recordId,removed:false})));
    if(!selected.length||selected.every(id=>compareCloudRows.some(r=>r.record_id===id&&!r.removed_at)))accountRecords.write('tracking-imported','1');
    renderCompareImport();
  });box.append(p,button);
}
function saveCompare() {
  if(accountRecords?.student)return true; // Cloud writes are explicit operations, never a bulk browser overwrite.
  try {
    window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify({
      version: 1,
      ids: state.compare.map(record => record.id),
    }));
    state.compareStorageStatus = state.compare.length
      ? "已自動儲存於此瀏覽器"
      : "會自動儲存於此瀏覽器";
    return true;
  } catch (error) {
    state.compareStorageStatus = "此瀏覽器目前無法儲存清單，關閉或重新整理網頁後可能遺失選項。";
    return false;
  }
}

async function restoreCompare() {
  if(accountRecords?.student){
    const owner=accountRecords.student.id,version=++compareGeneration;
    state.compareStorageStatus='正在載入帳號追蹤清單…';
    try{
      const rows=await accountRecords.client.readTracking(owner);
      if(version!==compareGeneration||accountRecords.student?.id!==owner)return;
      compareCloudRows=rows;
      const byId=new Map(state.records.map(r=>[r.id,r]));
      state.compare=rows.filter(r=>!r.removed_at).map(r=>byId.get(r.record_id)).filter(Boolean);
      const missing=rows.filter(r=>!r.removed_at&&!byId.has(r.record_id)).length;
      state.compareStorageStatus='已同步到你的帳號，授權教師可查看。'+(missing?'另有 '+missing+' 個舊校系仍保留於帳號，目前招生資料已不提供。':'');
    }catch(error){if(version===compareGeneration)state.compareStorageStatus=error.message+' 尚未完成同步。';}
    return;
  }
  let saved;
  try {
    saved = window.localStorage.getItem(COMPARE_STORAGE_KEY);
  } catch (error) {
    state.compareStorageStatus = "此瀏覽器目前無法讀取已儲存的清單，關閉或重新整理網頁後可能遺失選項。";
    return;
  }
  if (saved === null) {
    saveCompare();
    return;
  }
  let payload;
  try {
    payload = JSON.parse(saved);
    if (!payload || payload.version !== 1 || !Array.isArray(payload.ids)
      || !payload.ids.every(id => typeof id === "string")) throw new Error("Invalid compare list");
  } catch (error) {
    state.compareStorageStatus = "已儲存的清單格式無法讀取，請重新選取校系；新清單會在選取後儲存。";
    return;
  }
  // Keep selection order, but resolve every ID against current admission data.
  const recordsById = new Map(state.records.map(record => [record.id, record]));
  const ids = [...new Set(payload.ids)].slice(0, 100);
  state.compare = ids.map(id => recordsById.get(id)).filter(Boolean);
  const missingCount = ids.length - state.compare.length;
  if (saveCompare() && missingCount) {
    state.compareStorageStatus = `已恢復 ${state.compare.length} 個校系；${missingCount} 個項目已不在目前資料中，請重新確認。清單已儲存於此瀏覽器。`;
  }
}

function clearCompare() {
  if (state.compareReady === false) return;
  state.compare.forEach((record) => countUsage("track-remove", programUsageKey(record)));
  if(accountRecords?.student)return changeCloudCompare(compareCloudRows.filter(r=>!r.removed_at).map(r=>({recordId:r.record_id,removed:true})));
  state.compare = [];
  saveCompare();
  renderCompare();
  renderTable();
  updateDetailCompareButton(els.detailCompareButton.dataset.recordId);
}

function toggleCompare(id) {
  // 清單還在還原中（舊年度資料載入中）：先記下，還原後再套用，避免覆蓋已存的清單。
  if (state.compareReady === false) {
    (state.pendingCompareToggles ||= []).push(id);
    return;
  }
  const exists = state.compare.some((item) => item.id === id);
  const record = exists ? null : state.records.find((item) => item.id === id);
  if (!exists && (!record || state.compare.length >= 100)) {
    if (record) window.alert("追蹤清單最多可選取 100 個校系，請先移除部分校系再加入。");
    return;
  }
  if (record && !passLoginGate(() => toggleCompare(id))) return;
  if (record) { trackEvent("compare-add", "加入追蹤清單", { total: true }); trackRecordGroups("compare-group", "加入追蹤（學群）", record); countUsage("track-add", programUsageKey(record)); }
  else { const removed = state.compare.find((item) => item.id === id); if (removed) countUsage("track-remove", programUsageKey(removed)); }
  if (accountRecords?.student) {
    changeCloudCompare([{ recordId: id, removed: exists }]);
    updateDetailCompareButton(id);
    return;
  }
  if (exists) state.compare = state.compare.filter((item) => item.id !== id);
  else state.compare.push(record);
  saveCompare();
  renderCompare();
  syncCompareButtons();
  updateDetailCompareButton(id);
}

// 只更新狀態有變的按鈕；重畫整張表在列數多時會讓按鈕有延遲感。
function syncCompareButtons() {
  const tracked = new Set(state.compare.map((record) => record.id));
  document.querySelectorAll("[data-compare]").forEach((button) => {
    const included = tracked.has(button.dataset.compare);
    if (button.getAttribute("aria-pressed") === String(included)) return;
    const name = button.getAttribute("aria-label").split("：").slice(1).join("：");
    button.classList.toggle("is-on", included);
    button.setAttribute("aria-pressed", String(included));
    button.setAttribute("aria-label", `${included ? "從追蹤清單移除" : "加入追蹤清單"}：${name}`);
    button.textContent = included ? "已追蹤" : "＋ 追蹤";
  });
  const tray = document.getElementById("compareTray");
  if (tray) tray.hidden = !state.compare.length;
}

function renderCompare() {
  renderCompareImport();
  const hasRecords = state.compare.length > 0;
  const pending = dataPending() || state.compareReady === false;
  const tools = document.getElementById("compareTools");
  if (tools) tools.hidden = !hasRecords || pending;
  const headActions = document.getElementById("compareHeadActions");
  if (headActions) headActions.hidden = !hasRecords || pending;
  if (pending) {
    if (els.compareGrid) els.compareGrid.innerHTML = loadStatusHtml();
    return;
  }
  const storageStatus = document.getElementById("compareStorageStatus");
  if (storageStatus) storageStatus.textContent = state.compareStorageStatus;
  const years = [...new Set(state.records.map(record => String(record.year)))].sort((a, b) => Number(b) - Number(a));
  els.compareYearFilter.innerHTML = `<option value="all">全部年度</option>${years.map(year => `<option value="${escapeAttr(year)}">${escapeHtml(year)}年度</option>`).join('')}`;
  els.compareYearFilter.value = state.compareFilters.year;
  els.compareChannelFilter.value = state.compareFilters.channel;
  const visible = compareDisplayOrder(filteredCompareRecords());
  if (!state.compare.length) {
    els.compareGrid.innerHTML = `
      <section class="compare-empty-state" aria-labelledby="trackingEmptyTitle">
        <div class="compare-empty-content">
          <svg class="compare-empty-icon" viewBox="0 0 32 32" width="40" height="40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5h14a2 2 0 0 1 2 2v21l-9-6-9 6V7a2 2 0 0 1 2-2Z"/><path d="M12 12h8M12 16h5"/></svg>
          <h3 id="trackingEmptyTitle">從第一個感興趣的校系開始</h3>
          <p>查詢校系，按「＋ 追蹤」就會出現在這裡。</p>
          <div class="compare-empty-actions">
            <a class="solid-button" href="#workbench">查詢校系</a>
            <a class="ghost-button" href="#placement">落點分析</a>
          </div>
        </div>
        <p class="compare-empty-tip">個申、四技、繁星、分發、特選都能加入。</p>
      </section>`;
    return;
  }
  const countEl = document.getElementById("compareCount");
  if (countEl) countEl.textContent = fmt.format(visible.length);
  els.compareGrid.innerHTML = `${compareReminderHtml(state.compare)}<div class="table-shell rec-list"><table aria-label="已追蹤校系清單"><thead class="sr-only"><tr><th scope="col">管道</th><th scope="col">學校 / 校系與條件</th><th scope="col">操作</th></tr></thead><tbody>${visible.length
    ? visible.map(record => workbenchRecordRowHtml(record, true)).join('')
    : `<tr><td colspan="3"><div class="empty-state">目前篩選條件沒有符合的追蹤校系<br>篩選只影響顯示，不會移除追蹤校系。</div></td></tr>`}</tbody></table></div>`;
  els.compareGrid.querySelectorAll("[data-remove-compare]").forEach((button) => {
    button.addEventListener("click", () => toggleCompare(button.dataset.removeCompare));
  });
  els.compareGrid.querySelectorAll("[data-detail]").forEach((button) => {
    button.addEventListener("click", () => openDetail(button.dataset.detail));
  });
}

// 特選報名中的排最前面（最快截止優先），接著是尚未開始、其他管道，已截止放最後；同一類保留加入順序。
function compareDisplayOrder(records) {
  const rank = (record) => {
    const source = record.specialSelection;
    const status = source ? specialRegistrationStatus(source) : null;
    if (!status) return [2, 0];
    const range = specialRegistrationRange(source);
    if (isRegistrationActive(status)) return [0, registrationDate(range.end).getTime()];
    return status.key === "upcoming" ? [1, registrationDate(range.start).getTime()] : [3, 0];
  };
  return records
    .map((record) => ({ record, order: rank(record) }))
    .sort((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1])
    .map((item) => item.record);
}

function compareReminderHtml(records) {
  const active = records
    .filter((record) => record.specialSelection && isRegistrationActive(specialRegistrationStatus(record.specialSelection)))
    .map((record) => ({ status: specialRegistrationStatus(record.specialSelection), end: specialRegistrationRange(record.specialSelection).end }));
  if (!active.length) return "";
  const nearest = active.reduce((soonest, item) => (registrationDate(item.end) < registrationDate(soonest.end) ? item : soonest));
  const closing = active.filter((item) => item.status.key === "closing").length;
  return `<p class="compare-reminder">特選報名中 <b>${fmt.format(active.length)}</b> 筆${closing ? `，<b>${fmt.format(closing)}</b> 筆即將截止` : ""}｜最快 ${escapeHtml(nearest.end.slice(5))} 截止，以簡章為準</p>`;
}

function filteredCompareRecords() {
  return state.compare.filter(record => (state.compareFilters.year === "all" || String(record.year) === state.compareFilters.year)
    && (state.compareFilters.channel === "all" || state.compareFilters.channel === record.channelKey));
}

function renderQualityReport() {
  if (!els.qualityReportRoot) return;
  const report = state.qualityReport;
  if (!report) {
    els.qualityReportRoot.innerHTML = `<div class="empty-state">資料檢查報告尚未載入</div>`;
    return;
  }
  const anomalies = report.anomalies || [];
  const highRisk = anomalies.filter((item) => item.risk === "high").slice(0, 12);
  const missing = (report.missingOfficialResults || []).slice(0, 24);
  const reviewQueue = (report.reviewQueue || []).slice(0, 18);
  const coverage = (report.coverageBySchool || []).slice(0, 12);
  const mixedPublicFundSchools = (report.mixedPublicFundSchools || []).slice(0, 8);
  els.qualityReportRoot.innerHTML = `
    <section class="quality-hero">
      <div>
        <span class="section-tag">Data Quality</span>
        <h3>114 個申補強狀態</h3>
      </div>
      <div class="quality-hero-note">
        OCR 異常採同校、同層級與同科目數比較，不使用「低於某分就是錯」的單一規則。
      </div>
    </section>
    ${qualityReportSummaryHtml(report)}
    <section class="quality-panel quality-rules-panel">
      <div class="quality-panel-head">
        <div>
          <h3>判讀規則</h3>
          <p>先看資料結構，再用學校脈絡判斷分數是否合理。</p>
        </div>
      </div>
      <div class="quality-rule-list">
        ${(report.qualityRules || []).map((rule) => `<span>${escapeHtml(rule)}</span>`).join("")}
      </div>
    </section>
    <section class="quality-panel">
      <div class="quality-panel-head">
        <div>
          <h3>優先覆核隊列</h3>
          <p>把高風險 OCR 與待補正式結果排成同一條處理順序。</p>
        </div>
      </div>
      <div class="quality-review-queue">
        ${reviewQueue.map(qualityReviewQueueHtml).join("")}
      </div>
    </section>
    <section class="quality-panel">
      <div class="quality-panel-head">
        <div>
          <h3>混合型公費生學校</h3>
          <p>同校公費生同時出現「有分數」與「官方空白」，最適合優先看圖釐清。</p>
        </div>
        <strong>${fmt.format(report.mixedPublicFundSchools?.length || 0)}</strong>
      </div>
      <div class="quality-anomaly-list">
        ${mixedPublicFundSchools.map(qualityMixedPublicFundSchoolHtml).join("") || `<div class="empty-state">目前沒有混合型公費生學校</div>`}
      </div>
    </section>
    <section class="quality-layout">
      <div class="quality-panel">
        <div class="quality-panel-head">
          <div>
            <h3>高風險 OCR 異常</h3>
            <p>優先處理合計分數錯位、同校落差過大的紀錄。</p>
          </div>
          <strong>${fmt.format(highRisk.length)} / ${fmt.format(anomalies.length)}</strong>
        </div>
        <div class="quality-anomaly-list">
          ${highRisk.map(qualityAnomalyCardHtml).join("") || `<div class="empty-state">目前沒有高風險異常</div>`}
        </div>
      </div>
      <div class="quality-panel">
        <div class="quality-panel-head">
          <div>
            <h3>待補官方結果</h3>
            <p>未接入正式篩選順位，暫不應拿來做錄取分數判讀。</p>
          </div>
          <strong>${fmt.format(report.summary?.missingOfficialResultCount || 0)}</strong>
        </div>
        <div class="quality-missing-list">
          ${missing.map(qualityMissingRowHtml).join("")}
        </div>
      </div>
    </section>
    <section class="quality-panel">
      <div class="quality-panel-head">
        <div>
          <h3>校別接入率最低</h3>
          <p>適合安排下一批官方圖檔 OCR 或人工覆核。</p>
        </div>
      </div>
      <div class="quality-coverage-table">
        ${coverage.map(qualityCoverageRowHtml).join("")}
      </div>
    </section>
  `;
}

function qualityReportSummaryHtml(report) {
  const summary = report.summary || {};
  const rate = Math.round((summary.officialResultCoverageRate || 0) * 1000) / 10;
  const cards = [
    ["資料總數", `${fmt.format(summary.totalRecords || 0)} 筆`, "114 個人申請"],
    ["官方順位接入", `${fmt.format(summary.officialResultCount || 0)} 筆`, `${rate}%`],
    ["待補官方結果", `${fmt.format(summary.missingOfficialResultCount || 0)} 筆`, "需再補正式篩選結果"],
    ["高風險 OCR", `${fmt.format(summary.highRiskCount || 0)} 筆`, "優先覆核"],
  ];
  return `
    <section class="quality-summary-grid">
      ${cards.map(([label, value, note]) => `
        <article class="quality-summary-card">
          <span>${escapeHtml(label)}</span>
          <strong>${escapeHtml(value)}</strong>
          <em>${escapeHtml(note)}</em>
        </article>
      `).join("")}
    </section>
  `;
}

function qualityAnomalyCardHtml(item) {
  const correction = item.manualCorrectionApplied ? `<span class="quality-correction">已套用人工修正</span>` : "";
  const contextLabel = item.context?.basis === "same_school" ? "同校比較" : item.context?.basis === "tier" ? "同層級比較" : "人工確認";
  const context = item.context?.median
    ? `${contextLabel}中位數 ${item.context.median}，目前 ${item.rawScore}`
    : contextLabel;
  return `
    <article class="quality-anomaly-card ${item.risk === "high" ? "is-high" : ""}">
      <div class="quality-card-title">
        <div>
          <strong>${escapeHtml(item.schoolName)}</strong>
          <span>${escapeHtml(item.departmentName)}</span>
        </div>
        <em>${escapeHtml(item.programCode || "")}</em>
      </div>
      <div class="quality-score-line">
        <span>${escapeHtml((item.subjects || []).join("+"))} ${escapeHtml(item.rawScore)}</span>
        ${correction}
        <span class="quality-action-tag">${escapeHtml(item.reviewAction || "先看官方圖")}</span>
      </div>
      <p>${escapeHtml(item.reason)}</p>
      <small>${escapeHtml(context)}</small>
      <div class="quality-card-links">
        ${item.sourceImageUrl ? `<a href="${escapeAttr(item.sourceImageUrl)}" target="_blank" rel="noreferrer">官方圖</a>` : ""}
        ${item.sourceUrl ? `<a href="${escapeAttr(item.sourceUrl)}" target="_blank" rel="noreferrer">校系列表</a>` : ""}
        ${item.detailUrl ? `<a href="${escapeAttr(item.detailUrl)}" target="_blank" rel="noreferrer">分則頁</a>` : ""}
      </div>
    </article>
  `;
}

function qualityMissingRowHtml(item) {
  return `
    <article class="quality-missing-row">
      <div>
        <strong>${escapeHtml(item.schoolName)}</strong>
        <span>${escapeHtml(item.departmentName)}</span>
      </div>
      <div class="quality-missing-meta">
        <em>${escapeHtml(item.programCode || "")}</em>
        <span class="quality-action-tag neutral">${escapeHtml(item.reviewAction || "補正式結果")}</span>
      </div>
    </article>
  `;
}

function qualityCoverageRowHtml(item) {
  const rate = Math.round((item.officialResultCoverageRate || 0) * 1000) / 10;
  return `
    <article class="quality-coverage-row">
      <div>
        <strong>${escapeHtml(item.schoolName)}</strong>
        <span>${fmt.format(item.officialResultCount)} / ${fmt.format(item.total)} 筆</span>
      </div>
      <div class="quality-rate-bar" aria-label="接入率 ${rate}%">
        <span style="width:${Math.max(4, rate)}%"></span>
      </div>
      <em>${rate}%</em>
    </article>
  `;
}

function qualityReviewQueueHtml(item) {
  const kindLabel = item.kind === "anomaly" ? "OCR" : "缺漏";
  const links = [
    item.sourceImageUrl ? `<a href="${escapeAttr(item.sourceImageUrl)}" target="_blank" rel="noreferrer">官方圖</a>` : "",
    item.sourceUrl ? `<a href="${escapeAttr(item.sourceUrl)}" target="_blank" rel="noreferrer">來源</a>` : "",
  ].filter(Boolean).join("");
  return `
    <article class="quality-queue-item ${item.kind === "anomaly" ? "is-anomaly" : "is-missing"}">
      <div class="quality-queue-top">
        <div>
          <strong>${escapeHtml(item.schoolName)}</strong>
          <span>${escapeHtml(item.departmentName)}</span>
        </div>
        <em>${escapeHtml(kindLabel)} ${escapeHtml(item.programCode || "")}</em>
      </div>
      <p>${escapeHtml(item.summary || item.reason || item.reviewAction || "")}</p>
      <div class="quality-queue-foot">
        <span class="quality-action-tag ${item.kind === "anomaly" ? "" : "neutral"}">${escapeHtml(item.reviewAction || "")}</span>
        <div class="quality-inline-links">${links}</div>
      </div>
    </article>
  `;
}

function qualityMixedPublicFundSchoolHtml(item) {
  const blankRows = (item.blankRows || []).map((row) => `${row.departmentName} ${row.programCode}`).join("、");
  const withDataRows = (item.withDataRows || []).map((row) => {
    const detail = row.highlight ? ` ${row.highlight}` : "";
    return `${row.departmentName} ${row.programCode}${detail}`;
  }).join("、");
  return `
    <article class="quality-anomaly-card">
      <div class="quality-card-title">
        <div>
          <strong>${escapeHtml(item.schoolName)}</strong>
          <span>公費生混合狀態</span>
        </div>
        <em>${escapeHtml(item.schoolCode || "")}</em>
      </div>
      <div class="quality-score-line">
        <span>空白 ${fmt.format(item.blankCount)} 筆</span>
        <span class="quality-action-tag neutral">有資料 ${fmt.format(item.withDataCount)} 筆</span>
      </div>
      <p><strong>待確認：</strong>${escapeHtml(blankRows || "--")}</p>
      <small><strong>已有資料：</strong>${escapeHtml(withDataRows || "--")}</small>
      <div class="quality-card-links">
        <a href="./public-fund-review.html?school=${escapeAttr(item.schoolCode || "")}" target="_blank" rel="noreferrer">進入覆核</a>
        <a href="https://www.cac.edu.tw/CacLink/apply114/114appLy_3Hd_SieVe_QueRy_9dS4cqa1g_Kp3z/html_sieve_114_Ja9z51F/Standard/report/pict/${escapeAttr(item.schoolCode || "")}.png" target="_blank" rel="noreferrer">官方圖</a>
      </div>
    </article>
  `;
}


function recordSearchText(record) {
  return normalize([
    record.year,
    record.channel,
    record.programCode,
    record.schoolName,
    record.departmentName,
    record.quota,
    record.category,
    record.starGroup,
    record.testRequirementStandard,
    record.applySieveResult?.sieveResultStandard,
    record.applySieveResult?.sieveResultRaw,
    record.weightedSubjectsText,
    record.selectionNotes,
    record.rawText ?? Object.values(record.rawFields || {}).join(" "),
  ].join(" "));
}

// 關鍵字：空白或逗號分開的每個詞都要對上。一個詞沒對上時，試著拆成「學校＋科系」（中央資工、台大電機、資工中央），
// 學校、科系分開比對，可以用簡稱（學校：北科、高醫、中央；科系：資工、應數、物治）。
function queryKeywordMatches(record, keyword) {
  if (!String(keyword || "").trim()) return true;
  // 學校簡稱：寫在這裡的只認這所學校（「台大」不會對到台灣師範大學）；其餘用「字依序出現、中間最多隔一字」比對（中央、東吳、北醫）。
  const schoolAliases = { 台大: "台灣大學", 清大: "清華大學", 交大: "陽明交通大學", 陽明: "陽明交通大學", 成大: "成功大學",
    政大: "政治大學", 師大: "台灣師範大學", 北大: "台北大學", 中大: "中央大學", 興大: "中興大學", 台科: "台灣科技大學",
    北科: "台北科技大學", 中科大: "台中科技大學", 高科: "高雄科技大學", 雲科: "雲林科技大學", 北醫: "台北醫學大學",
    高醫: "高雄醫學大學", 中醫: "中國醫藥大學", 北教大: "台北教育大學", 北藝大: "台北藝術大學", 嘉大: "嘉義大學",
    暨大: "暨南國際大學", 彰師: "彰化師範大學", 高師: "高雄師範大學", 輔大: "輔仁大學", 文大: "文化大學" };
  // 科系簡稱：只認這裡寫的全名，避免「資工」對到「資源工程」。
  const departmentAliases = { 資工: ["資訊工程"], 資管: ["資訊管理"], 資科: ["資訊科學"], 資安: ["資訊安全"], 企管: ["企業管理"],
    財金: ["財務金融"], 財管: ["財務管理"], 國企: ["國際企業"], 化工: ["化學工程"], 環工: ["環境工程"], 工工: ["工業工程"],
    工管: ["工業管理", "工業工程與管理"], 醫工: ["醫學工程"], 應數: ["應用數學"], 生科: ["生命科學"], 生醫: ["生物醫學"],
    物治: ["物理治療"], 職治: ["職能治療"], 醫技: ["醫學檢驗"], 公衛: ["公共衛生"], 社工: ["社會工作"], 公行: ["公共行政"],
    大傳: ["大眾傳播"], 圖資: ["圖書資訊"], 中文: ["中國文學", "中文"], 台文: ["台灣文學"], 外文: ["外國語文"],
    英文: ["英國語文", "英語", "英文"], 日文: ["日本語文", "日文", "日語"], 電物: ["電子物理"] };
  const clean = (value) => normalize(value).replace(/臺/g, "台");
  const text = clean(recordSearchText(record));
  const school = clean(record.schoolName);
  const department = clean(record.departmentName);
  const abbreviates = (short, full) => {
    let from = 0;
    for (let index = 0; index < short.length; index += 1) {
      const at = full.indexOf(short[index], from);
      if (at < 0 || (index && at - from > 1)) return false;
      from = at + 1;
    }
    return true;
  };
  const schoolMatches = (part) => schoolAliases[part] ? school.includes(schoolAliases[part]) : (school.includes(part) || abbreviates(part, school));
  const departmentMatches = (part) => (departmentAliases[part] || [part]).some((name) => department.includes(name));
  return String(keyword).trim().split(/[\s,，、]+/).filter(Boolean).every(term => {
    const normalized = clean(term);
    if (text.includes(schoolAliases[normalized] || departmentAliases[normalized]?.[0] || normalized)) return true;
    if (schoolAliases[normalized] || departmentAliases[normalized]) return schoolMatches(normalized) || departmentMatches(normalized);
    for (let cut = 2; cut <= normalized.length - 2; cut += 1) {
      const head = normalized.slice(0, cut);
      const tail = normalized.slice(cut);
      if ((schoolMatches(head) && departmentMatches(tail)) || (departmentMatches(head) && schoolMatches(tail))) return true;
    }
    return false;
  });
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[（）]/g, (char) => (char === "（" ? "(" : ")"));
}

function splitSchoolDepartmentName(value) {
  const text = String(value || "").trim();
  const match = text.match(/^(.+?(?:大學|學院))(.*)$/);
  if (!match) return { schoolName: "", departmentName: text };
  return {
    schoolName: match[1].trim(),
    departmentName: match[2].trim(),
  };
}

function countBy(rows, key) {
  return rows.reduce((acc, row) => {
    acc[row[key]] = (acc[row[key]] || 0) + 1;
    return acc;
  }, {});
}

function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}
