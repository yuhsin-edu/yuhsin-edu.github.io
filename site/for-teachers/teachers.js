// 給老師的頁面：全螢幕投影 QR Code、記錄按鈕點擊次數。
(function () {
  function count(name) { try { window.YuhsinUsage.count('feature', 'teacher-page/' + name); } catch (error) { /* 統計失敗不影響使用 */ } }
  var dialog = document.getElementById('qrDialog');
  document.querySelectorAll('[data-show-qr]').forEach(function (button) {
    button.addEventListener('click', function () { count('qr-show'); dialog.showModal(); });
  });
  document.querySelector('[data-close-qr]').addEventListener('click', function () { dialog.close(); });
  document.querySelectorAll('[data-teach-event]').forEach(function (link) {
    link.addEventListener('click', function () { count(link.dataset.teachEvent); });
  });
})();
