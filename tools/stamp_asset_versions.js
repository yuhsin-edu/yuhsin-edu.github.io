'use strict';
// 部署時把 site/*.html 裡本站 CSS／JS 網址的 ?v= 換成依檔案內容算出的版本號：
// 檔案改了，瀏覽器就會下載新版；沒改的檔案沿用快取。改程式後不必再手動改 index.html 的版本號。
// 用法：node tools/stamp_asset_versions.js         改寫 site/*.html
//       node tools/stamp_asset_versions.js --check 只列出會改哪些，不寫檔
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const siteDir = path.resolve(__dirname, '../site');

function hashOf(file) {
  return crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 10);
}

function stamp(html, htmlDir, hashes = new Map()) {
  let count = 0;
  const text = html.replace(/((?:href|src)=")((?:\.\.?\/)+[^"?#]+\.(?:css|js))\?v=[^"]*(")/g, (match, before, url, after) => {
    const file = path.join(htmlDir, url);
    if (!fs.existsSync(file)) return match;
    count += 1;
    if (!hashes.has(file)) hashes.set(file, hashOf(file));
    return `${before}${url}?v=${hashes.get(file)}${after}`;
  });
  return { text, count };
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  // site/*.html 與部署時產生的校系頁 site/dept/**/*.html。
  const files = fs.readdirSync(siteDir).filter(item => item.endsWith('.html')).map(name => path.join(siteDir, name));
  const walk = (dir) => fs.existsSync(dir) && fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.html')) files.push(full);
  });
  walk(path.join(siteDir, 'dept'));
  walk(path.join(siteDir, 'for-teachers'));
  let total = 0;
  const hashes = new Map();
  for (const file of files) {
    const name = path.relative(siteDir, file);
    const { text, count } = stamp(fs.readFileSync(file, 'utf8'), path.dirname(file), hashes);
    total += count;
    if (!check) fs.writeFileSync(file, text);
    if (count && !name.startsWith('dept')) console.log(`${name}: ${count} asset versions ${check ? 'checked' : 'stamped'}`);
  }
  console.log(`${files.length} pages, ${total} asset versions ${check ? 'checked' : 'stamped'}.`);
}

module.exports = { stamp, hashOf };
