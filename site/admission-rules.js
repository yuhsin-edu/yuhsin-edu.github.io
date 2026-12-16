/* One rule model for application thresholds, summaries and placement. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AdmissionRules = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  const valid = v => v != null && !['', '--', '---'].includes(String(v).trim());
  const subject = v => String(v || '').replace(/\s/g, '').replace('數學A', '數A').replace('數學B', '數B')
    .replace(/^(程式識讀|APCS識讀)$/, 'APCS識讀').replace(/^(程式實作|APCS實作)$/, 'APCS實作');
  const listening = { A: 4, B: 3, C: 2, F: 1 };
  const canonical = v => ({ 數A: '數學A', 數B: '數學B' }[subject(v)] || subject(v));
  const academicSubjects = new Set(['國文', '英文', '數A', '數B', '社會', '自然']);
  const artSubjects = new Set(['主修', '副修', '視唱', '聽寫', '樂理', '素描', '彩繪技法', '創意表現', '美術鑑賞', '水墨書畫', '體育', '體育百分等級']);
  const academicResult = i => (i.subjects || []).length > 0 && i.subjects.every(name => academicSubjects.has(subject(name)));
  function threshold(item, year, standards) {
    if (!valid(item.standard)) return null;
    const s = subject(item.subject);
    if (s === '英聽') {
      const level = String(item.standard).replace(/級|\s/g, '');
      return listening[level] ? { kind: 'listening', subjects: [s], threshold: listening[level], level, source: '檢定' } : { kind: 'note', subjects: [s], source: '英聽檢定待核對' };
    }
    // 當年學測五標還沒公布（簡章剛出的年度）：照寫標準名稱，不說「待核對」。
    if (!s.startsWith('APCS') && standards && !standards[year]) return { kind: 'note', subjects: [s], standard: item.standard, source: `${s} ${item.standard}` };
    const score = s.startsWith('APCS') ? Number(String(item.standard).replace('級', '')) : standards?.[year]?.[canonical(s)]?.[item.standard];
    if (score == null || !Number.isFinite(Number(score))) return { kind: 'note', subjects: [s], source: `${s}檢定待核對` };
    return { kind: 'score', subjects: [s], threshold: Number(score), standard: item.standard, source: '檢定' };
  }
  function thresholds(record, standards) {
    if (record.militaryAdmission) {
      // 軍校的「任N科加總」為選擇式條件，不能拆成每科都須達標。
      function resolve(rule) {
        if (rule.kind === 'any') return { ...rule, options: rule.options.map(resolve) };
        const values = rule.subjects.map((s, i) => standards?.[String(record.year)]?.[canonical(s)]?.[rule.standards?.[i] || rule.standard]);
        if (values.some(v => !Number.isFinite(v))) throw new Error('Missing military GSAT standard');
        return { ...rule, threshold: values.reduce((a, b) => a + b, 0), source: '檢定' };
      }
      return record.militaryAdmission.rules.map(resolve);
    }
    const detail = record.cacDetail || {};
    const rules = [...(detail.screeningSubjects || []), ...(detail.apcsSubjects || [])]
      .filter(item => !subject(item.subject).startsWith('APCS'))
      .map(i => threshold(i, String(record.year), standards)).filter(Boolean);
    const math = rules.filter(r => ['數A', '數B'].includes(r.subjects[0]));
    if (math.length === 2 && math.every(r => r.kind === 'score')) {
      return [...rules.filter(r => !math.includes(r)), { kind: 'any', subjects: ['數A', '數B'], options: math, source: '數學檢定' }];
    }
    return rules;
  }
  function verifiedResults(record) {
    const method = record.applySieveResult?.verification?.method;
    return (record.admissionAudit?.resultStatus === 'verified' || method === 'university_tw_crosscheck')
      ? (record.applySieveResult?.rankedItems || [])
        .filter(academicResult)
        .map(i => ({ ...i, subjects: i.subjects.map(subject) })) : [];
  }
  function hasUsableApplicationDetail(record) {
    const detail = record.cacDetail || {};
    return [...(detail.screeningSubjects || [])]
      .some(item => valid(item.subject) && valid(item.standard));
  }
  // 學測以外、落點無法比對的條件，逐項寫出：術科科目、APCS 級分、軍校甄試。
  // 藝術類版面但術科欄位全是「--」且不需術科的校系（如劇場設計、表演藝術）不算。
  function specialConditionList(record) {
    const detail = record.cacDetail || {};
    const named = (items) => (items || []).filter(item => valid(item.subject));
    const list = [];
    const art = named(detail.artSubjects);
    if (record.examRequired === '是' || art.length) {
      list.push({ key: 'art', label: '術科', detail: [...new Set(art.map(item => item.subject.replace(/[（(].*?[）)]/g, '')))].join('、') });
    }
    const apcs = named(detail.apcsSubjects);
    if (apcs.length || /APCS/.test(record.departmentName)) {
      list.push({ key: 'apcs', label: 'APCS', detail: apcs.map(item => `${item.subject}${valid(item.standard) ? ' ' + item.standard : ''}`).join('、') });
    }
    if (record.militaryAdmission) list.push({ key: 'military', label: '軍校甄試', detail: '體檢、智力測驗、口試' });
    return list;
  }
  function hasSpecialConditions(record) {
    return specialConditionList(record).length > 0;
  }
  function importedScreeningResults(record) {
    const audit = record.admissionAudit;
    const rows = record.applySieveResult?.rankedItems || [];
    // 原圖連結是來源資訊，缺少連結不能讓已收錄的一階分數從落點分析消失。
    // 尚未核對的數值仍須檢查合理範圍，並在結果標示為暫估。
    if (audit?.resultStatus === 'verified' || !rows.length) return [];
    const complete = rows.every((item) => {
      const subjects = (item.subjects || []).map(subject).filter(Boolean);
      const score = Number(item.score);
      const maximum = subjects.reduce((total, name) => total + (artSubjects.has(name) ? 100 : (name.startsWith('APCS') ? 5 : 15)), 0);
      return subjects.length && (!valid(item.score) || (Number.isFinite(score) && score >= 0 && score <= maximum));
    });
    return complete ? rows
      .filter(academicResult)
      .map(i => ({ ...i, subjects: i.subjects.map(subject) })) : [];
  }
  function importedOfficialResults(record) {
    return String(record.applySieveResult?.sourceImageUrl || '').startsWith('https://www.cac.edu.tw/')
      ? importedScreeningResults(record) : [];
  }
  function requirements(record, standards) {
    const rules = thresholds(record, standards);
    const detail = record.cacDetail || {};
    const audit = record.admissionAudit;
    const specialConditions = hasSpecialConditions(record);
    const verified = verifiedResults(record);
    const importedResults = importedScreeningResults(record);
    // 第一階段落點只需要篩選科目與檢定；第二階段占比或舊版解析狀態
    // 不應讓已具備官方一階結果的校系整筆消失。
    const resultRows = verified.length ? verified : importedResults;
    const resultSource = importedResults.length
      ? (importedOfficialResults(record).length ? '官方篩選暫估' : '篩選資料暫估') : '倍率篩選';
    resultRows.forEach(i => {
      if (valid(i.score)) rules.push({ kind: i.subjects.length > 1 ? 'sum' : 'score', subjects: i.subjects, threshold: Number(i.score), rank: i.rank, source: resultSource });
      // 未公布的順位級分不使用推測值，保留其他已公布條件進行判定。
    });
    return rules;
  }
  function score(profile, s) {
    const raw = profile.scores?.[subject(s)] ?? profile.scores?.[canonical(s)];
    // 空白成績依落點分析設定視為 0 分，避免把「尚未輸入」誤列為資料不足。
    if (raw == null || String(raw).trim() === '') return 0;
    if (subject(s) === '英聽') return listening[String(raw).trim().toUpperCase()] ?? null;
    const n = Number(raw), max = subject(s).startsWith('APCS') ? 5 : 15;
    return Number.isInteger(n) && n >= (max === 5 ? 1 : 0) && n <= max ? n : null;
  }
  function check(rule, profile) {
    if (rule.kind === 'note') return { ...rule, status: 'missing', gap: 0, actual: '' };
    if (rule.kind === 'any') {
      const checked = rule.options.map(r => check(r, profile));
      const passed = checked.find(r => r.status === 'match');
      // An unprovided alternative is not required once either math exam is supplied.
      const supplied = checked.filter(r => r.status !== 'missing');
      const best = passed || supplied.sort((a, b) => a.gap - b.gap)[0];
      return {
        ...rule,
        status: best?.status || 'missing',
        gap: best?.gap || 0,
        actual: best?.actual ?? '',
        chosen: best?.subjects[0],
        checkedOptions: checked,
      };
    }
    const scores = rule.subjects.map(s => score(profile, s));
    if (scores.some(s => s == null)) return { ...rule, status: 'missing', actual: '', gap: 0 };
    const actual = rule.kind === 'sum' ? scores.reduce((a, b) => a + b, 0) : scores[0];
    const gap = rule.threshold - actual;
    return { ...rule, status: gap <= 0 ? 'match' : 'miss', actual, gap };
  }
  function describe(rule) {
    if (rule.label) return rule.label;
    if (rule.kind === 'any') return rule.options.map(describe).join(' 或 ');
    if (rule.kind === 'note') return rule.source;
    if (rule.kind === 'listening') return `英聽 ${rule.level}級`;
    if (rule.source === '檢定' && rule.standard) return `${rule.subjects.join('+')} ${rule.standard}`;
    return `${rule.subjects.join('+')} ≥ ${rule.threshold}${rule.subjects.some(s => s.startsWith('APCS')) ? '級' : '級分'}`;
  }
  // 官方篩選表的「--」表示該順位人數未超過倍率、沒有刷人；全部是「--」就是沒有篩選。
  // 只有對照過官方原表的結果才這樣解讀，未核對的 OCR 空白仍視為資料不足。
  function officiallyReviewed(record) {
    const method = record.applySieveResult?.verification?.method;
    return record.admissionAudit?.resultStatus === 'verified' || method === 'official-image-visual-review' || method === 'university_tw_crosscheck';
  }
  function noScreening(record) {
    const sieve = record.applySieveResult || {};
    const rows = sieve.rankedItems || [];
    return officiallyReviewed(record) && !(sieve.specializations || []).length
      && (sieve.publishedStatus === 'not-published' || (rows.length > 0 && rows.every(i => !valid(i.score))));
  }
  function evaluate(record, profile, standards) {
    const checked = requirements(record, standards).map(r => check(r, profile));
    const missingCount = checked.filter(r => r.status === 'missing').length;
    const missCount = checked.filter(r => r.status === 'miss').length;
    const gapTotal = checked.reduce((sum, r) => sum + Math.max(0, r.gap), 0);
    const specialConditions = hasSpecialConditions(record);
    const unscreened = noScreening(record);
    const hasScreening = unscreened || checked.some(r => r.rank != null || ['倍率篩選', '官方篩選暫估', '篩選資料暫估'].includes(r.source));
    const unreviewedBlank = !officiallyReviewed(record) && (record.applySieveResult?.rankedItems || []).some(i => academicResult(i) && !valid(i.score));
    const pendingData = missingCount > 0 || (!record.militaryAdmission && (!hasScreening || unreviewedBlank));
    return { status: missCount ? (gapTotal <= 3 ? 'near' : 'miss') : pendingData ? 'missing' : 'match',
      requirements: checked, missingCount, missCount, gapTotal, application: true,
      pendingData, noScreening: unscreened,
      importedOfficialData: checked.some(r => r.source === '官方篩選暫估'),
      estimatedScreeningData: checked.some(r => ['官方篩選暫估', '篩選資料暫估'].includes(r.source)),
      specialConditions,
      caveat: specialConditions ? '僅比對已收錄學測條件；術科、主修及APCS須另核對，不代表通過超額篩選或錄取。' : '僅比對已收錄條件；不代表通過超額篩選或錄取。' };
  }
  // 簡章說明提到「入學後可申請海外雙聯」的一般科系（系名本身就是雙聯組的，由 app.js 的 isInternationalDualDegree 判斷）。
  // 官方 PDF 會混入看起來一樣的相容字（聯、年），先用 NFKC 轉成一般字。
  // 不算：與雙聯組限擇一報名、還在洽談、輔系／雙主修、國內五年學碩雙學位。
  function dualDegreeOption(record) {
    const text = [record.selectionNotes, record.cacDetail?.notes, record.cacDetail?.interviewOrTestDescription,
      record.techApplication?.notes, record.specialSelection?.note].filter(Boolean).join('。');
    if (!text.includes('雙')) return false;
    return text.normalize('NFKC').replace(/\s+/g, '').split(/[。;]/).some((part) => {
      const sentence = part.replace(/雙聯(?:學位)?組/g, '');
      if (sentence.includes('雙聯')) return !sentence.includes('洽談雙聯');
      return (sentence.match(/.{0,45}雙學[位士].{0,30}/g) || []).some(near =>
        !/輔系|雙主修|主修學系|跨領域雙|[五5]年.{0,8}雙學位/.test(near)
        && /國際|海外|國外|姊妹|姐妹|交換|[美英日澳]|\d\+\d/.test(near));
    });
  }
  return { dualDegreeOption, subject, thresholds, requirements, verifiedResults, importedOfficialResults, importedScreeningResults, hasUsableApplicationDetail, specialConditionList, hasSpecialConditions, officiallyReviewed, noScreening, check, describe, evaluate };
});
