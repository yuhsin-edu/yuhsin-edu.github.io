# YUHSIN

台灣大學升學探索工具，整合校系查詢、個人申請、繁星推薦、分發入學、十八學群與落點分析。

## 網站入口

[直接開啟 YUHSIN](https://yuhsin-edu.github.io/)

## 本機預覽

```powershell
node tools/build_site_data.js   # 由 site/data/records/ 產生網站資料
node tools/serve-site.js site 5173
```

開啟 `http://127.0.0.1:5173/`。

## 校系資料檔

校系原始資料放在 `site/data/records/`，依年度與管道分檔、一筆一行，檔案順序記在 `index.json`。

`site/data/admissions_records.json` 是合併產生的檔案，不進 Git，網站覆核頁、測試與工具照常讀取。`build_site_data.js` 與 `run_tests.js` 會自動合併。

匯入或修正資料的工具會改寫這個完整檔，改完請把結果寫回分檔，否則修改不會進 Git：

```powershell
node tools/records_store.js split
```

如果忘了寫回，下次合併會停下並提示，不會蓋掉修改。

## 載入速度

`tools/build_site_data.js` 會先合併校系資料，再拆成兩部分，部署時由 GitHub Actions 自動執行：

- `records_core.json`：查詢、篩選與落點分析需要的欄位，首頁一次載入（約為原始檔的一半）。
- `records_detail/*.json`：只在「校系詳情」顯示的長文字與來源網址，點開校系時才載入。

這兩者都是產生檔，不需要提交到 git。

若新增會在列表、篩選或落點判定中讀取的欄位，請確認它不在 `build_site_data.js` 的 `DETAIL_FIELDS` 中，並執行 `node tools/test_site_data_split.js` 檢查拆分前後結果一致。

資料檔網址帶有 `site/app.js` 的 `DATA_VERSION`，瀏覽器會快取資料；**更新資料後請一併修改 `DATA_VERSION`**，學生才會拿到新版本。

## 測試

```powershell
node tools/run_tests.js
```

部署時會先建置再跑全部測試，沒通過就不會上線。

## 網址與分享

目前頁面、查詢條件與開啟中的校系會記錄在網址 `#` 後面，可直接分享，例如：

- `#workbench?channel=star_recommendation&year=115&q=資工`
- `#placement`
- `#workbench?record=<校系 id>`

## 支持作者

網站另提供「支持作者」入口，預設尚未開放收款。申請金流及填入正式收款連結的方式，請參閱 [支持作者設定指引](docs/author-support-setup.md)。

## 追蹤清單儲存

追蹤清單會在加入、移除及清空校系時自動儲存於此瀏覽器（localStorage），下次開啟同一網站時恢復選取順序，並使用目前的招生資料。無法對應的校系會顯示提示。

儲存範圍限同一裝置、同一瀏覽器及同一網站來源；不會跨裝置同步。清除網站資料或結束無痕瀏覽可能使清單消失。瀏覽器阻擋讀寫時會顯示提示，仍可在當次使用追蹤功能。

驗證追蹤清單：`node tools/test_compare_list.js`、`node tools/test_compare_storage.js`。

## 資料範圍

- 116 學年度：特殊選才 746 筆（2,288 名）、資安外加 34 筆（89 名），依教育部兩份招生資訊附件匯入；特殊選才入口預設顯示 116 年度，115 年度仍可查詢。
- 115 學年度：個人申請、繁星推薦
- 114 學年度：個人申請、繁星推薦、分發入學
- 113 學年度（供趨勢分析，尚未接到網站查詢畫面）：
  - 分發入學最低錄取分數：`site/data/distribution_results_113.json`（1,839 系組）
  - 繁星推薦錄取標準：`site/data/star_admission_results_113.json`（1,761 系組，另含外加名額列）
  - 個人申請第一階段篩選最低級分：`site/data/apply_sieve_results_113.json`（2,204 系組，官方圖檔 OCR）

### 113–115 趨勢資料

三個管道的系組代碼每年都可能重編或沿用代碼換系名，因此一律以校名＋系組名串接（共用邏輯 `tools/trend_linking.js`）。各趨勢檔的 `comparableAcrossYears` 為 false 表示三年條件不同（分發：採計或加權；繁星：學測檢定標準；個人申請：篩選科目），分數不宜直接比較。缺少系組的推測原因寫在 `docs/audits/113-115-<管道>-coverage.md` 與 `.csv`。校名更改在 `trend_linking.js` 的 `SCHOOL_ALIASES` 維護。

#### 分發入學

```powershell
npm install --no-save pdfjs-dist@4.10.38
node tools/parse_uac_distribution_pdf.mjs <113_result_school_data.pdf> 113 site/data/distribution_results_113.json
node tools/build_distribution_trends.js
```

輸出 `site/data/distribution_trends_113_115.json`。系組更名需人工確認：`python tools/distribution_rename_review.py export` 產生 `docs/audits/113-distribution-rename-review.xlsx`（疑似更名與查無相近的系組），填好黃色欄位後執行 `python tools/distribution_rename_review.py import`，會寫出 `tools/distribution_program_links.json`，再跑一次 `build_distribution_trends.js` 即可把更名前後的分數串成同一系組。需要 `pip install openpyxl`。

#### 繁星推薦、個人申請

113 學年度的甄選會連結已關閉，改用官方「歷年資料」（`cacportal/star_his_report`、`apply_his_report`）。

```powershell
pip install pdfplumber lxml rapidocr onnxruntime opencc-python-reimplemented
node tools/fetch_cac_history_113.js                        # 下載到 work/cac113
python tools/parse_star_admission_standard_pdfs.py --year 113   # 自行下載 PDF 到 work/star113_standard
python tools/ocr_apply_sieve_rapid.py --year 113
node tools/export_cac_113_results.js
node tools/build_cac_trends.js
```

- 繁星 PDF 解析以 114 驗證：與網站現有 1,712 系組完全一致。
- 個人申請篩選結果是圖檔，以 RapidOCR 辨識（Windows 內建 OCR 對繁體字辨識不佳）。以 114 官方核對過的資料驗證：讀到的分數 99.8% 正確（1,784／1,787），約 3.7% 的格子讀不出來，列在 `unparsedCells` 需人工確認，不會填入錯誤分數。
- 113 個人申請系名來自 OCR：先以名稱、代碼與 114/115 比對，再以 113 分發、繁星的系名（PDF 文字）校正；`nameSource` 為 `ocrOnly` 的系名未經校正，可能有錯字。音樂、美術系各主修門檻列在 `artThresholds`。
- 可用 `python tools/ocr_apply_sieve_rapid.py --year 114` 重跑 114 驗證。

資料以大學甄選入學委員會、考試分發委員會等公開資料為基礎整理；正式使用前仍應以各招生簡章與官方公告為準。

116 特選來源 PDF 保存在 `site/data/sources/`。每筆資料保留來源附件、頁碼、序號與原始儲存格，並將一般特選與資安外加分開建檔；來源中的暫定日期也會顯示於詳情。

重新匯入：`python tools/import_special_admissions_pdf.py <一般特選PDF> <資安外加PDF>`。

## 個人申請資料稽核

- `tools/refresh_apply_details.py` 依學年度重新抓取甄選委員會校系分則，透過表頭與合併儲存格解析檢定、倍率、二階占比、APCS 與術科欄位。
- `tools/audit_apply_data.py` 產生 `site/data/application_audit.json`。只有附有官方結果圖且已人工核對的資料才會判定為「已核對」；其餘資料會標示「待核對」，不作為落點判定。
- 數學 A、數學 B 同時列在「檢定標準」時，網站以「擇一」處理；兩者若出現在倍率篩選，則依官方倍率表分開計算。APCS 識讀與實作也依簡章欄位保留。

重新整理 115 學年度資料：

```powershell
python tools/refresh_apply_details.py --year 115
python tools/audit_apply_data.py
```
