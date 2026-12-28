/* 網站數據：只有網站管理者（teacher_access.can_manage_accounts）看得到這個視窗。
   分三層：①總覽（4 個重點數字＋與前一期比較、使用深度、每日趨勢）②熱門內容（前 5 名）③大家怎麼用（收合）。
   主要來源是 Supabase owner_usage_report()（逐校系、逐按鈕的匿名計數）；
   「完成學群探索」與「熱門學群」只有 GoatCounter 有紀錄，改從 GoatCounter 公開計數讀同一段期間。
   會員紀錄來自 Supabase owner_site_stats()（只有總數與班群統計），預設收合。 */
(function () {
  'use strict';
  const GROUPS = ['資訊學群','工程學群','數理化學群','醫藥衛生學群','生命科學學群','生物資源學群','地球環境學群','建築設計學群','藝術學群','社會心理學群','大眾傳播學群','外語學群','文史哲學群','教育學群','法政學群','管理學群','財經學群','遊憩運動學群','不分系學群'];
  const fmt = new Intl.NumberFormat('zh-Hant-TW');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = (part, whole) => whole ? Math.round(part / whole * 100) + '%' : '—';
  const num = value => value === null || value === undefined ? '—' : fmt.format(value);
  const TOP = 5;

  // ── GoatCounter 公開計數（沒有紀錄的事件會回 404，視為 0） ──
  function counterBase() {
    const config = window.YUHSIN_USAGE_CONFIG || {};
    const code = /^[a-z0-9-]{2,50}$/.test(config.goatcounterCode || '') ? config.goatcounterCode : '';
    const start = /^\d{4}-\d{2}-\d{2}$/.test(config.visitorStartDate || '') ? config.visitorStartDate : '';
    return code ? { code, start } : null;
  }
  async function count(base, path, from, to) {
    const start = from && (!base.start || from > base.start) ? from : base.start;
    const query = new URLSearchParams();
    if (start) query.set('start', start);
    if (to) query.set('end', to);
    const qs = query.toString() ? '?' + query : '';
    const response = await fetch(`https://${base.code}.goatcounter.com/counter/${encodeURIComponent(path)}.json${qs}`, { credentials: 'omit' });
    if (response.status === 404) return 0;
    if (!response.ok) throw new Error('counter ' + response.status);
    const data = await response.json();
    const value = Number(String(data.count ?? '').replace(/[^\d]/g, ''));
    return Number.isSafeInteger(value) ? value : 0;
  }
  async function countAll(base, paths, from, to) {
    const result = new Map(); let index = 0, failed = 0;
    async function worker() {
      while (index < paths.length) {
        const path = paths[index++];
        try { result.set(path, await count(base, path, from, to)); } catch { result.set(path, null); failed++; }
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
    return { result, failed };
  }

  // 2026/11/02 18:00 以前，登入學生加入追蹤沒有送到 GoatCounter；看「全部」期間時，各學群的追蹤從資料庫補計。
  const BACKFILL_BEFORE = '2026-11-02T10:00:00Z';
  const normalize = value => String(value || '').toLowerCase().replace(/\s+/g, '').replace(/[（(].*?[）)]/g, '');
  let groupIndex = null;
  async function loadGroupIndex() {
    if (groupIndex) return groupIndex;
    const rows = await fetch('../data/group_departments.json', { credentials: 'omit' }).then(r => r.ok ? r.json() : []);
    const index = new Map();
    for (const row of Array.isArray(rows) ? rows : []) {
      if (row.groupName === '跨領域') continue;
      const key = normalize(row.schoolDepartmentName);
      if (!index.has(key)) index.set(key, new Set());
      index.get(key).add(row.groupName);
    }
    return (groupIndex = index);
  }
  async function backfill(client) {
    if (typeof client?.adminTrackingAddedBefore !== 'function') return null;
    const [rows, index] = await Promise.all([client.adminTrackingAddedBefore(BACKFILL_BEFORE), loadGroupIndex().catch(() => new Map())]);
    const groups = new Map();
    for (const row of rows) for (const g of [...(index.get(normalize(row.school_name + row.department_name)) || [])].slice(0, 3)) groups.set(g, (groups.get(g) || 0) + 1);
    return groups;
  }

  // ── 標籤 ──
  const KIND_LABELS = { view: '頁面瀏覽', 'detail-open': '打開校系詳情', 'track-add': '加入追蹤', 'track-remove': '移除追蹤', filter: '校系查詢篩選', 'placement-filter': '落點分析條件', feature: '功能點擊' };
  const CHANNELS = { personal_application: '個人申請', star_recommendation: '繁星推薦', tech_application: '四技申請', exam_distribution: '分發入學', special_selection: '特殊選才', all: '全部管道' };
  const FILTER_NAMES = { channel: '入學管道', year: '年度', school: '學校', scope: '學校範圍', region: '地區', category: '學類捷徑', dual: '雙聯學位', keyword: '關鍵字搜尋', group: '學群', 'group-category': '學類', 'adv-group': '精準篩選・學群', 'adv-school': '精準篩選・學校', 'adv-exclude': '精準篩選・排除科目', 'adv-special': '精準篩選・特殊招生', 'apply-scope': '申請範圍', ownership: '公私立', top: '只看頂大', special: '特殊招生', subject: '有輸入的科目' };
  const VALUE_LABELS = { ...CHANNELS, on: '開啟', university: '一般大學', tech: '科大', public: '公立', private: '私立', top: '頂大', include: '包含', only: '只看', taipei: '雙北', taoyuan: '桃竹苗', taichung: '中彰投', chiayi: '雲嘉南', east: '宜花東', kaoping: '高屏', islands: '離島', 'area-north': '北部', 'area-central': '中部', 'area-south': '南部', 'area-east': '東部' };
  const VIEW_LABELS = { 'site-visit': '網站造訪（每次開啟）', 'view/overview': '首頁', 'view/workbench': '校系查詢', 'view/placement': '落點分析', 'view/explorer': '十八學群', 'view/compare': '追蹤清單', 'view/quality': '資料品質', curiosity: '學群探索', 'for-teachers': '給老師', 'dept/index': '校系一覽', 'dept/channel': '校系頁・管道', 'dept/school': '校系頁・學校', 'dept/schools': '找學校', 'dept/program': '校系頁・校系' };
  const FEATURE_LABELS = { 'placement-run': '查看落點分析結果', 'official-link': '點官方簡章', 'contact-click': '回報錯誤', 'from-curiosity': '從學群探索結果進入', 'explorer-to-workbench': '十八學群帶條件到校系查詢' };
  // 同一類的功能點擊合併成一列（例如每個校系的官方簡章），小字列出最多的幾項。
  const FEATURE_GROUPS = [['official-link|', '點官方簡章'], ['home-entry/', '首頁入口'], ['source/', '宣傳來源'], ['teacher-page/', '老師頁'], ['explorer-group/', '十八學群・打開學群'], ['explorer-category/', '十八學群・打開學類'], ['placement-category-', '落點分析・學類捷徑']];

  function usageLabel(kind, key) {
    if (kind === 'detail-open') { const [school, dept, channel] = key.split('|'); return `${school} ${dept || ''}${channel ? `（${CHANNELS[channel] || channel}）` : ''}`; }
    if (kind === 'track-add' || kind === 'track-remove' || kind === 'track-net' || kind === 'program') return key.replace('|', ' ');
    if (kind === 'filter' || kind === 'placement-filter') { const [name, ...rest] = key.split('='); const value = rest.join('='); return value ? `${FILTER_NAMES[name] || name}：${VALUE_LABELS[value] || value}` : (FILTER_NAMES[name] || name); }
    if (kind === 'view') return VIEW_LABELS[key] || key;
    if (kind === 'feature') { if (FEATURE_LABELS[key]) return FEATURE_LABELS[key]; for (const [prefix, label] of FEATURE_GROUPS) if (key.startsWith(prefix)) return label + '・' + key.slice(prefix.length).replace('|', ' '); return key; }
    return key;
  }

  // ── 期間：每段都和「前一段同樣長度」比較 ──
  const taipeiDay = (offset = 0) => new Date(Date.now() + 8 * 3600e3 - offset * 86400e3).toISOString().slice(0, 10);
  const RANGES = [
    { id: 'today', label: '今天', cur: () => [taipeiDay(), taipeiDay()], prev: () => [taipeiDay(1), taipeiDay(1)], prevLabel: '昨天' },
    { id: '7d', label: '近 7 天', cur: () => [taipeiDay(6), taipeiDay()], prev: () => [taipeiDay(13), taipeiDay(7)], prevLabel: '前 7 天' },
    { id: '30d', label: '近 30 天', cur: () => [taipeiDay(29), taipeiDay()], prev: () => [taipeiDay(59), taipeiDay(30)], prevLabel: '前 30 天' },
    { id: 'all', label: '全部', cur: () => [null, null], prev: null, prevLabel: '' },
  ];

  const findN = (items, key) => (items || []).find(item => item.key === key)?.n || 0;
  function headline(report) {
    const totals = report?.totals || {}, top = report?.top || {};
    return {
      visits: findN(top.view, 'site-visit'),
      detail: totals['detail-open'] || 0,
      track: totals['track-add'] || 0,
      untrack: totals['track-remove'] || 0,
      placement: findN(top.feature, 'placement-run'),
    };
  }

  function delta(cur, prev, range) {
    if (prev === null || prev === undefined || !range.prev) return '';
    if (range.id === 'today') return `<small class="os-delta">昨天 ${num(prev)}</small>`;
    if (!prev) return cur ? `<small class="os-delta">${esc(range.prevLabel)}沒有紀錄</small>` : '';
    const change = Math.round((cur - prev) / prev * 100);
    const cls = change > 0 ? 'os-up' : change < 0 ? 'os-down' : '';
    const arrow = change > 0 ? '↑' : change < 0 ? '↓' : '持平';
    return `<small class="os-delta ${cls}">${arrow}${change ? ` ${Math.abs(change)}%` : ''}<span>${esc(range.prevLabel)} ${num(prev)}</span></small>`;
  }
  const kpi = (label, value, extra) => `<div class="os-card os-kpi"><span>${esc(label)}</span><b>${num(value)}</b>${extra || ''}</div>`;

  // 使用深度：以「每次造訪」為基準，次數不是人數，所以不算轉換率。
  function flow(h) {
    const per = (n, unit) => h.visits ? `每次造訪 ${(n / h.visits).toFixed(n / h.visits >= 10 ? 0 : 1)} ${unit}` : '';
    const step = (label, value, sub) => `<div class="os-flow-step"><span>${esc(label)}</span><b>${num(value)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
    return `<div class="os-flow" aria-label="使用深度">${step('網站造訪', h.visits)}<i aria-hidden="true">→</i>${step('打開校系詳情', h.detail, per(h.detail, '個'))}<i aria-hidden="true">→</i>${step('加入追蹤', h.track, h.untrack ? `${per(h.track, '個')}・移除 ${num(h.untrack)}` : per(h.track, '個'))}</div>`;
  }

  // 每日趨勢折線圖：有 daily_visits（每日網站造訪）就用它，否則退回每日頁面瀏覽量。
  function trend(report, from, to, range) {
    if (range.id === 'today') return '';
    const exact = Array.isArray(report.daily_visits);
    const source = exact ? report.daily_visits : (report.daily || []).filter(row => row.kind === 'view');
    const byDay = new Map(source.map(row => [row.day, row.n]));
    const days = [];
    const first = from || report.first_day || [...byDay.keys()].sort()[0];
    const last = to || taipeiDay();
    if (!first) return '';
    for (let d = new Date(first + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= last && days.length < 800; d = new Date(d.getTime() + 86400e3)) days.push(d.toISOString().slice(0, 10));
    if (days.length < 2) return '';
    const values = days.map(day => byDay.get(day) || 0);
    const max = Math.max(1, ...values);
    const W = 600, H = 110, P = 6, x = i => P + i / (days.length - 1) * (W - P * 2), y = v => H - P - v / max * (H - P * 2 - 14);
    const line = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const peak = values.indexOf(max);
    const dots = days.length <= 62 ? values.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i === peak ? 4 : 2.5}"><title>${days[i]}：${num(v)}</title></circle>`).join('') : `<circle cx="${x(peak).toFixed(1)}" cy="${y(max).toFixed(1)}" r="4"><title>${days[peak]}：${num(max)}</title></circle>`;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const title = exact ? '每日網站造訪' : '每日頁面瀏覽';
    return `<h4>${title} <small>平均每天 ${num(Math.round(avg))}・最高 ${days[peak].slice(5).replace('-', '/')} ${num(max)}</small></h4>
      <figure class="os-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}趨勢">
        <polygon points="${x(0).toFixed(1)},${H - P} ${line} ${x(days.length - 1).toFixed(1)},${H - P}" class="os-chart-area"/>
        <polyline points="${line}" class="os-chart-line" vector-effect="non-scaling-stroke"/>${dots}</svg>
        <figcaption><span>${days[0].replace(/-/g, '/')}</span>${exact ? '' : '<span>網站造訪＋各頁開啟次數</span>'}<span>${days[days.length - 1].replace(/-/g, '/')}</span></figcaption></figure>`;
  }

  // ── 排行：預設前 5 名，其餘收合 ──
  function rankList(title, kind, items, note = '', limit = TOP) {
    if (!items?.length) return `<h4>${esc(title)}</h4><p class="os-note">這段期間還沒有紀錄。</p>`;
    const max = Math.max(1, ...items.map(item => item.n));
    const row = (item, i) => `<li><span class="os-rank">${i + 1}</span><span class="os-usage-name">${esc(item.label || usageLabel(kind, item.key))}</span><span class="os-bar-track"><span class="os-bar" style="width:${Math.round(item.n / max * 100)}%"></span></span><b>${num(item.n)}</b>${item.sub ? `<small>${esc(item.sub)}</small>` : ''}</li>`;
    return `<h4>${esc(title)}${note ? ` <small>${esc(note)}</small>` : ''}</h4>
      <ol class="os-usage">${items.slice(0, limit).map(row).join('')}</ol>
      ${items.length > limit ? `<details class="os-more"><summary>看其餘 ${num(items.length - limit)} 項</summary><ol class="os-usage">${items.slice(limit).map((item, i) => row(item, i + limit)).join('')}</ol></details>` : ''}`;
  }

  function netTracked(top) {
    const map = new Map();
    (top['track-add'] || []).forEach(item => map.set(item.key, { key: item.key, add: item.n, remove: 0 }));
    (top['track-remove'] || []).forEach(item => { const row = map.get(item.key) || { key: item.key, add: 0, remove: 0 }; row.remove = item.n; map.set(item.key, row); });
    return [...map.values()].map(row => ({ key: row.key, n: Math.max(0, row.add - row.remove), sub: row.remove ? `加入 ${row.add}・移除 ${row.remove}` : '' }))
      .filter(row => row.n > 0).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key, 'zh-Hant'));
  }

  // 同一校系不同管道合併成一列，小字列出各管道。
  function openedPrograms(items) {
    const map = new Map();
    for (const item of items || []) {
      const [school, dept, channel] = item.key.split('|');
      const key = `${school}|${dept || ''}`;
      const row = map.get(key) || { key, n: 0, channels: new Map() };
      row.n += item.n;
      const name = channel ? CHANNELS[channel] || channel : '未分管道';
      row.channels.set(name, (row.channels.get(name) || 0) + item.n);
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => b.n - a.n || a.key.localeCompare(b.key, 'zh-Hant'))
      .map(row => ({ key: row.key, n: row.n, sub: row.channels.size > 1 ? [...row.channels].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join('・') : '' }));
  }

  // 篩選條件依「條件」分組，顯示各選項占比；不同條件之間不互相排名。
  function filterGroups(title, items, note) {
    if (!items?.length) return `<h4>${esc(title)}</h4><p class="os-note">這段期間還沒有紀錄。</p>`;
    const groups = new Map();
    for (const item of items) {
      const [name, ...rest] = item.key.split('=');
      const value = rest.join('=');
      const group = groups.get(name) || { name, total: 0, values: [] };
      group.total += item.n;
      if (value) group.values.push({ label: VALUE_LABELS[value] || value, n: item.n });
      groups.set(name, group);
    }
    const sorted = [...groups.values()].sort((a, b) => b.total - a.total);
    const block = g => {
      const values = g.values.sort((a, b) => b.n - a.n);
      const shown = values.slice(0, 5).map(v => `<span class="os-chip">${esc(v.label)} <b>${pct(v.n, g.total)}</b></span>`).join('');
      const more = values.length > 5 ? `<span class="os-chip os-chip-more">其他 ${values.length - 5} 項</span>` : '';
      return `<li><div class="os-fg-head"><span>${esc(FILTER_NAMES[g.name] || g.name)}</span><small>${num(g.total)} 次</small></div>${shown || more ? `<div class="os-chips">${shown}${more}</div>` : ''}</li>`;
    };
    return `<h4>${esc(title)}${note ? ` <small>${esc(note)}</small>` : ''}</h4><ul class="os-fg">${sorted.map(block).join('')}</ul>`;
  }

  function featureRows(items) {
    const rows = new Map();
    for (const item of items || []) {
      if (item.key === 'placement-run') continue; // 已在總覽
      const group = FEATURE_GROUPS.find(([prefix]) => item.key.startsWith(prefix));
      const id = group ? group[0] : item.key;
      const row = rows.get(id) || { key: id, label: group ? group[1] : usageLabel('feature', item.key), n: 0, parts: [] };
      row.n += item.n;
      if (group) row.parts.push({ label: item.key.slice(group[0].length).replace('|', ' '), n: item.n });
      rows.set(id, row);
    }
    return [...rows.values()].sort((a, b) => b.n - a.n).map(row => ({ key: row.key, label: row.label, n: row.n,
      sub: row.parts.length > 1 ? '最多：' + row.parts.sort((a, b) => b.n - a.n).slice(0, 3).map(p => `${p.label} ${p.n}`).join('・') + (row.parts.length > 3 ? `…共 ${row.parts.length} 項` : '') : '' }));
  }

  function pageShares(items) {
    const pages = (items || []).filter(item => item.key !== 'site-visit');
    const total = pages.reduce((sum, item) => sum + item.n, 0);
    return pages.map(item => ({ key: item.key, n: item.n, sub: `占 ${pct(item.n, total)}` }));
  }

  function csvDownload(report, rangeLabel) {
    const cell = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const lines = [['類別', '項目', '原始代碼', '次數'].map(cell).join(',')];
    Object.entries(report.top || {}).forEach(([kind, items]) => items.forEach(item => lines.push([KIND_LABELS[kind] || kind, usageLabel(kind, item.key), item.key, item.n].map(cell).join(','))));
    lines.push('', ['日期', '類別', '次數'].map(cell).join(','));
    (report.daily || []).forEach(row => lines.push([row.day, KIND_LABELS[row.kind] || row.kind, row.n].map(cell).join(',')));
    if (Array.isArray(report.daily_visits)) report.daily_visits.forEach(row => lines.push([row.day, '網站造訪', row.n].map(cell).join(',')));
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `祐馨升學網使用紀錄_${rangeLabel}_${taipeiDay()}.csv`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  // 熱門學群（GoatCounter，依加入追蹤次數）：非同步填入，不擋住其他內容。
  async function renderGroups(box, client, range, from, to, isCurrent) {
    const base = counterBase();
    if (!base) { box.innerHTML = '<h4>熱門學群</h4><p class="os-note">全站計數尚未啟用。</p>'; return; }
    box.innerHTML = '<h4>熱門學群</h4><p class="os-note">正在讀取…</p>';
    const paths = GROUPS.flatMap(g => [`detail-group/${g}`, `compare-group/${g}`]);
    const [{ result, failed }, extra] = await Promise.all([countAll(base, paths, from, to), range.id === 'all' ? backfill(client).catch(() => null) : null]);
    if (!isCurrent()) return;
    if (failed === paths.length) { box.innerHTML = '<h4>熱門學群</h4><p class="os-note">全站計數暫時讀不到，請稍後再試。</p>'; return; }
    if (extra) for (const [g, n] of extra) { const key = `compare-group/${g}`; if (result.get(key) !== null) result.set(key, (result.get(key) || 0) + n); }
    const rows = GROUPS.map(g => ({ key: g, label: g, n: result.get(`compare-group/${g}`) || 0, detail: result.get(`detail-group/${g}`) || 0 }))
      .filter(r => r.n || r.detail)
      .sort((a, b) => b.n - a.n || b.detail - a.detail)
      .map(r => ({ ...r, sub: `打開詳情 ${num(r.detail)}` }));
    box.innerHTML = rankList('熱門學群', 'group', rows, '依加入追蹤次數');
  }

  let renderToken = 0;
  async function renderUsage(box, client, rangeId = '30d') {
    if (typeof client?.ownerUsageReport !== 'function') { box.innerHTML = '<p class="os-note">此版本尚未支援使用紀錄。</p>'; return; }
    const token = ++renderToken;
    const isCurrent = () => token === renderToken;
    const range = RANGES.find(r => r.id === rangeId) || RANGES[2];
    const [from, to] = range.cur();
    const [pFrom, pTo] = range.prev ? range.prev() : [null, null];
    const tabs = `<div class="os-range" role="group" aria-label="統計期間">${RANGES.map(r => `<button type="button" data-usage-range="${r.id}" aria-pressed="${r.id === range.id}">${r.label}</button>`).join('')}<button type="button" class="os-csv" data-usage-csv disabled>下載 CSV</button></div>`;
    box.innerHTML = tabs + '<p class="os-note">正在讀取…</p>';
    const bind = report => {
      box.querySelectorAll('[data-usage-range]').forEach(button => button.addEventListener('click', () => renderUsage(box, client, button.dataset.usageRange)));
      const csv = box.querySelector('[data-usage-csv]');
      if (csv && report) { csv.disabled = false; csv.addEventListener('click', () => csvDownload(report, range.label.replace(/\s/g, ''))); }
    };
    const base = counterBase();
    const curiosity = (a, b) => base ? count(base, 'curiosity-result', a, b).catch(() => null) : Promise.resolve(null);
    const [reportR, prevR, curiosityNow, curiosityPrev] = await Promise.all([
      client.ownerUsageReport(from, to).then(v => ({ ok: true, v }), () => ({ ok: false })),
      range.prev ? client.ownerUsageReport(pFrom, pTo).catch(() => null) : null,
      curiosity(from, to),
      range.prev ? curiosity(pFrom, pTo) : null,
    ]);
    if (!isCurrent()) return;
    if (!reportR.ok) { box.innerHTML = tabs + '<p class="os-note">使用紀錄暫時讀不到，請稍後再試。</p>'; bind(null); return; }
    const report = reportR.v;
    if (!report) { box.innerHTML = tabs + '<p class="os-note">沒有權限讀取使用紀錄。</p>'; bind(null); return; }
    const top = report.top || {};
    const h = headline(report), p = prevR ? headline(prevR) : null;
    const cards = [
      kpi('網站造訪', h.visits, delta(h.visits, p?.visits, range)),
      kpi('完成學群探索', curiosityNow, curiosityNow === null ? '' : delta(curiosityNow, curiosityPrev, range)),
      kpi('落點分析', h.placement, delta(h.placement, p?.placement, range)),
      kpi('加入追蹤', h.track, delta(h.track, p?.track, range)),
    ].join('');
    const firstDay = report.first_day ? `紀錄自 ${report.first_day} 起。` : '';
    box.innerHTML = tabs + `<div class="os-cards os-cards-4">${cards}</div>
      ${flow(h)}
      ${trend(report, from, to, range)}
      <h3 class="os-layer-title">熱門內容</h3>
      ${rankList('熱門追蹤校系', 'track-net', netTracked(top), '加入減移除')}
      ${rankList('最常打開的校系', 'program', openedPrograms(top['detail-open']), '各管道合併')}
      <div data-owner-groups></div>
      <details class="os-layer"><summary>大家怎麼用 <small>頁面、篩選條件、功能點擊</small></summary>
        ${rankList('各頁使用', 'view', pageShares(top.view), '每次開啟同一頁只算一次')}
        ${filterGroups('校系查詢篩選', top.filter, '各條件的選項占比')}
        ${filterGroups('落點分析條件', top['placement-filter'], '各條件的選項占比')}
        ${rankList('功能點擊', 'feature', featureRows(top.feature))}
      </details>
      <p class="os-note">只記錄次數，不記錄 IP、帳號、分數或搜尋文字；次數不等於人數。「完成學群探索」「熱門學群」來自 GoatCounter（以 UTC 日期計）。每日明細可下載 CSV。${esc(firstDay)}</p>`;
    bind(report);
    renderGroups(box.querySelector('[data-owner-groups]'), client, range, from, to, isCurrent)
      .catch(() => { const el = box.querySelector('[data-owner-groups]'); if (el && isCurrent()) el.innerHTML = '<h4>熱門學群</h4><p class="os-note">全站計數暫時讀不到，請稍後再試。</p>'; });
  }

  function renderMembers(box, stats) {
    const t = stats.totals || {};
    const avg = t.tracking_users ? (t.tracking_items / t.tracking_users).toFixed(1) : '';
    const cards = [
      ['登入過', `${num(t.signed_in)}<em> / ${num(t.students)}</em>`, `${pct(t.signed_in, t.students)}・近 7 天 ${num(t.active_7d)} 人`],
      ['完成探索', num(t.explored), pct(t.explored, t.students)],
      ['有追蹤', num(t.tracking_users), t.tracking_items ? `共 ${num(t.tracking_items)} 個・平均 ${avg} 個` : ''],
    ].map(([label, value, sub]) => `<div class="os-card"><span>${esc(label)}</span><b>${value}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`).join('');
    const groupRows = stats.groups || [];
    const groups = groupRows.map(g => `<tr><th scope="row">${esc(g.group)}</th><td class="num">${num(g.students)}</td><td class="num">${num(g.signed_in)}<small>${pct(g.signed_in, g.students)}</small></td><td class="num">${num(g.explored)}<small>${pct(g.explored, g.students)}</small></td><td class="num">${num(g.tracking_users)}<small>${pct(g.tracking_users, g.students)}</small></td></tr>`).join('');
    const item = (d, i) => `<li><span class="os-rank">${i + 1}</span><span>${esc(d.school)} ${esc(d.department)}</span><b>${num(d.students)} 人</b></li>`;
    const deps = stats.top_departments || [];
    const summary = `會員紀錄 <small>登入過 ${num(t.signed_in)} / ${num(t.students)}・完成探索 ${num(t.explored)}・有追蹤 ${num(t.tracking_users)}</small>`;
    box.innerHTML = `<details class="os-layer os-members"><summary>${summary}</summary>
      <div class="os-cards os-cards-3">${cards}</div>
      <h4>會員最常追蹤的校系 <small>人數</small></h4>
      ${deps.length ? `<ol class="os-top">${deps.slice(0, TOP).map(item).join('')}</ol>${deps.length > TOP ? `<details class="os-more"><summary>看其餘 ${deps.length - TOP} 項</summary><ol class="os-top" start="${TOP + 1}">${deps.slice(TOP).map((d, i) => item(d, i + TOP)).join('')}</ol></details>` : ''}` : '<p class="os-note">還沒有學生追蹤校系。</p>'}
      ${groupRows.length ? `<details class="os-more os-groups"><summary>各班群（${groupRows.length} 個）</summary><table class="os-table"><thead><tr><th scope="col">班群</th><th scope="col" class="num">人數</th><th scope="col" class="num">登入過</th><th scope="col" class="num">完成探索</th><th scope="col" class="num">有追蹤</th></tr></thead><tbody>${groups}</tbody></table></details>` : ''}
    </details>`;
  }

  window.YuhsinOwnerStats = {
    open(dialog, stats, client) {
      const usage = dialog.querySelector('#ownerUsage');
      renderUsage(usage, client).catch(() => { usage.innerHTML = '<p class="os-note">使用紀錄暫時讀不到，請稍後再試。</p>'; });
      renderMembers(dialog.querySelector('#ownerMembers'), stats);
      const updated = dialog.querySelector('#ownerUpdated');
      if (updated) updated.textContent = stats.generated_at ? '更新時間 ' + new Intl.DateTimeFormat('zh-TW', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Taipei' }).format(new Date(stats.generated_at)) : '';
      dialog.showModal();
    },
  };
})();
