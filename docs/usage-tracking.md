# 網站造訪與功能統計

目前使用 GoatCounter 站台 `yuhsin`，設定在 `site/usage-config.js`。
站台代碼是公開設定，不是登入信箱，也不是 API 金鑰。登入資訊不放入網站。

網站頁尾的「瀏覽人數」讀取 `/site-visit` 自啟用日 2026-10-27 起的累計造訪數；各功能頁的瀏覽與事件另外記錄，避免把同一個人切換功能的次數加總成人數。
這是累計造訪人次，不是永久不重複的人數。本機預覽不發送統計。

在 GoatCounter 的 Settings 勾選「Allow adding visitor counts on your website」即可開放公開數字；Dashboard 可維持 Only logged in users。
公開計數 API 會快取，數字不一定即時更新；新站尚未收到資料或讀取失敗時顯示「統計更新中」，不以假造的 0 取代。
官方說明：https://www.goatcounter.com/help/visitor-counter

## 逐校系、逐按鈕的使用紀錄（2026-12-11 起，Supabase）

GoatCounter 只適合看總數；逐校系、逐按鈕的次數改存在自家 Supabase 的 `usage_counters`（migration `20261211120000_usage_counters.sql`）。
每列只有「日期（台北時間）、類別、項目、次數」，不存 IP、帳號、分數或搜尋文字。

| 類別 | 項目格式 | 何時記一次 |
| --- | --- | --- |
| `view` | `site-visit`、`view/workbench` 等 | 每次開網站；同一次開啟每頁只算一次 |
| `detail-open` | `學校\|學系\|管道代碼` | 打開校系詳情 |
| `track-add`／`track-remove` | `學校\|學系` | 加入／移除追蹤（含登入學生） |
| `filter` | `channel=personal_application`、`scope=public`、`category=電機工程學類`、`keyword`… | 校系查詢的某個條件新設定或改變時 |
| `placement-filter` | 同上，另有 `subject=數A`（只記有輸入哪科，不記分數） | 每次按「查看落點分析結果」 |
| `feature` | `placement-run`、`official-link`、`home-entry/…` 等 | 功能按鈕點擊 |

- 2026-12-28 起：
  - 校系頁（`dept/`）與學群探索、老師頁也記 `view`，只分頁面種類（`dept/index`、`dept/schools`、`dept/school`、`dept/channel`、`dept/program`、`curiosity`、`for-teachers`），不逐校記錄。
  - 從本站其他頁點過來的不再重複算 `site-visit`；搜尋引擎等自動程式不計。
  - 首頁新入口記在 `home-entry/`：`role-student`、`role-parent`、`role-teacher`、`score`（直接算落點，不記分數）、`share`、`dept`。
  - 宣傳連結加上 `?from=qr`、`share`、`teacher`、`parent`、`student`，會記成 `source/…`，例如給老師的貼文用 `https://yuhsin-edu.github.io/for-teachers/?from=teacher`。
  - 老師頁按鈕記在 `teacher-page/`：`qr-show`、`qr-download`、`apply`。
- 網站用 `record_usage()` 每 4 秒送一批；同一網路每天最多 800 筆、追蹤加減最多 60 筆，防止灌票。限流用「IP＋日期＋私密鹽」的雜湊，只保留兩天。本機預覽不送。
- 校系查詢沒有任何篩選時，`top_tracked()`（加入減移除）前 10 名校系，各取最新一筆個人申請簡章排在最前面，卡片標「熱門追蹤 #n」。
- 教師後台「網站數據」→「使用概況」可選今天／7 天／30 天／全部，並下載 CSV。資料來自 `owner_usage_report()`，只有網站管理者能讀。
  - 分三層：①總覽（網站造訪、完成學群探索、落點分析、加入追蹤＋與前一期比較、使用深度、每日趨勢）②熱門內容（追蹤校系、打開校系、熱門學群，各前 5 名）③「大家怎麼用」（收合：各頁占比、篩選條件分組占比、功能點擊合併）。會員紀錄預設收合。
  - 「完成學群探索」與「熱門學群」只有 GoatCounter 有紀錄，依所選期間讀 GoatCounter 公開計數。
  - 每日趨勢圖用報表的 `daily_visits`（migration `20261221100000_usage_report_daily_visits.sql`）；資料庫還沒套用時退回每日頁面瀏覽量。
- 啟用時已把登入學生既有的追蹤清單（加入、移除日期）回補進 `track-add`／`track-remove`。

## 學群探索施測次數（2026-10-28 起）

在 [GoatCounter 後台](https://yuhsin.goatcounter.com/) 選擇相同日期區間，查看以下事件：

| 事件 | 意義 |
| --- | --- |
| `curiosity-assessment-start` | 開始一份全新探索，重複按開始只記一次 |
| `curiosity-assessment-complete` | 首次完成基本測驗並產生結果，每份作答記一次 |
| `curiosity-retest-complete` | 完成一批「重新測驗」題目，每批記一次 |
| `curiosity-deep-complete` | 完成「深入探索」，每份作答記一次 |

上述事件用 `no_session: true`，同一瀏覽器完成多份新測驗也會逐次計入。已送出階段標記與原本進度一起保存在瀏覽器；重新整理、重看結果或調整學科不重複計次。新版啟用前已完成的舊存檔不回補，過去次數無法還原。`curiosity-result` 僅代表開啟結果頁，不用來當作完成施測次數。

報告建議分別呈現「完成基本測驗人次」「重新測驗完成批次」「深入探索完成次數」；三者相加只可稱為完成活動次數，不能稱為不重複受測人數。這些匿名統計不集中保存個人答案、學科表現、姓名或完整結果。使用者自己的作答仍只保留最新一份於本機瀏覽器。統計可能受阻擋追蹤、網路中斷、清除儲存或同時開啟多個分頁影響，屬使用量估計，不是考試稽核紀錄。

建議每月保留相同口徑的後台報表，註明起訖日期、統計起用日及指標定義。開始與完成可能跨月，直接相除只能作為期間參考，不能當作嚴格的同批受測者完成率。

## 後續結果保存與信效度研究建議

先累積匿名使用次數即可佐證推廣觸及與使用情形。高使用量不能直接證明測驗信度或效度。

若要集中保留每次結果，需要增加伺服器或受控資料庫；GitHub Pages 本身只提供靜態網頁。建議分成兩個階段：

1. 使用成果：每月完成基本測驗人次、重新測驗與深入探索次數，搭配自願填寫的「是否幫助認識學群」回饋。
2. 研究資料：在明確說明研究用途與保存期間、取得適當同意後，保留可配對的研究代碼、題庫與計分版本、實際題號、逐題答案、完成時間及結果。研究資料需放在有權限控管的資料庫，不得提交到公開儲存庫。

本工具每次只從十八學群各抽一題，深入探索與重新測驗又會增加不同題目；不能只用最後推薦學群，或把十八學群視為同一量尺，直接計算整份問卷的 Cronbach's α。應先定義欲測量構念與使用目的，再請輔導或測驗專家審題、設計固定研究題組、安排例如間隔 2–4 週的重測，並比較同一構念的既有量表或其他外部證據。具體樣本數和分析方式需依研究設計規劃；學生滿意度可作為有用性回饋，不能單獨作為效度證明。

參考：[GoatCounter 事件](https://www.goatcounter.com/help/js)、[教育與心理測驗標準](https://www.testingstandards.net/)。

## TOP 10 學類

目前十個學類由人工設定，並非統計排名。選取學類時，以 `placement-category-<英文代碼>` 記錄匿名功能事件。
可在累積資料後，以最近 30 天的學類選取次數產生排名；未來若需要去重，應以統計服務提供的造訪資料計算，而不是在瀏覽器建立個人識別碼。
如要自動更新預設清單，可由伺服器端或 GitHub Actions 讀取統計後產生公開排名檔；API 金鑰應只放在執行環境的 Secret，不可寫入前端。
