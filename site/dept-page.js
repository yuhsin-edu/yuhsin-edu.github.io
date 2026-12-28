// 校系靜態頁（site/dept/）：手機選單、學校／科系搜尋。改了要換 build_dept_pages.js 的 ASSET_VERSION。
(function () {
  try { window.YuhsinUsage.page(document.body.dataset.usagePage); } catch (error) { /* 統計失敗不影響使用 */ }
  var menu = document.getElementById('siteMenu');
  if (menu) menu.addEventListener('click', function () {
    var open = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open));
  });

  var input = document.querySelector('[data-dept-filter]');
  if (!input) return;
  var items = Array.prototype.slice.call(document.querySelectorAll('[data-dept-item]'));
  var groups = Array.prototype.slice.call(document.querySelectorAll('[data-dept-group]'));
  var empty = document.querySelector('[data-dept-empty]');
  function apply() {
    var query = input.value.trim().toLowerCase().replace(/台/g, '臺');
    var shown = 0;
    items.forEach(function (item) {
      var hit = !query || item.getAttribute('data-dept-item').indexOf(query) > -1;
      item.hidden = !hit;
      if (hit) shown += 1;
    });
    groups.forEach(function (group) { group.hidden = !group.querySelector('[data-dept-item]:not([hidden])'); });
    if (empty) empty.hidden = shown > 0;
  }
  input.addEventListener('input', apply);
  if (input.value) apply();
})();
