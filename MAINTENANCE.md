# 一起點名維護手冊

重建小區和大組統計時，先以拆分兒童主日的正式週報核對每週、每項的逐人名冊。全召會採原週報人數。小區及大組以名冊最後所屬地點重分兩年資料，再核回全召會。當年青少年轉到另一大組時，先確認舊年度主日、禱告、小排等項目都歸到最後大組。scripts/import-period-districts.py 適用於核對歷史週報原始小區。

核對「人數組成與增減」時，在手機寬度切換大組、小區與身分，核對各欄合計、名單收合及兩年次數。選全部身分或指定大組的全部小區時，只呈現分類合計與可收合名單。展開新增或恢復、出席增加、出席次數相近、出席減少各自的五層，核對名單筆數與各層人數，兩年週平均各自加回該類小計。主日同時核對 17 週分類次數與 13 週採計次數。核對主日取整尾差及週報另計後的合計與總覽一致。

9–12 月專頁的 2025 生命讀經彙總存於 `weekly.json` 的 `aggregateOnly.lifeStudy`。以《2025新竹市召會統計週報表》週分頁的週日對齊報表日期，U4:U11 為八組人數，U12 為當週小計。第 42 週頁首的 TODAY 公式會變動，日期以分頁名稱及次週「上週」數核實。原站點名列保留供名冊核對。此年度缺少分齡及逐人生命讀經點名。

以 `reviewed_aliases` 讀取私有核對結果，依完整原名、大組、小區套用已確認的對照，然後對每人的年度、週、聚會項目取聯集。保留已確認不同人與待核的決定，避免下次從圈名、編號或稱謂推測歸戶。用原始週名冊獨立檢查八項人數、中幹達標與分組合計。手機操作應測試中幹達標表三個分類的展開和收合，並核對大組、小區與身分篩選後各年度合計。

週名冊先用原始姓名排除訪客等註記，再以 `roster_full_name` 比對完整姓名。姓名末尾的「（中學）」是身分註記，去除後跨區合併。同週同一項只算一次，最後才遮名。分別核對兩年的出席次數，再套用該聚會的分類門檻。

核對 9–12 月專頁發布時，從建置後的 HTML 取得樣式與入口程式網址，再依入口程式的實際匯入網址核對模組。使用手機寬度開啟曾造訪的大組，點小區後逐項點「展開」及「收合」，確認分類人數一直可見。

核對分齡時，先按各年度全召會主日人數決定剔除日期，八個大組和各身分層共用保留的週次，從這些週次的分齡週報取值。主日採一般主日欄，家聚會採出訪加受訪，受浸採合計，中幹採各期達標人數。各層週平均取至一位時，以最大餘數分配尾差，使各層顯示值加回總覽；占比分母使用未取整的總覽值。歸戶與增減分類採兩年各 17 週。2025 或 2026 為零時分別列新增或恢復、今年無出席。皆有出席者增減 3 次以上列增加或減少，其餘列出席次數相近。更新 change-rosters.json 時，主日 counts 含兒童，visits 只計總覽保留的 13 週一般主日。依 scripts/roster_name_labels.py 排除姓名欄註記並核對異名，遮名後發布。未具名及同人同週同項重複紀錄以 extra 分別標為 label、repeat，按最後歸屬大組、小區、身分與兩期 visits 彙總。核對各項具名採計人次與另計人次之和等於原週報，兩年同人只歸一地。中幹名單及門檻取自 core.json。

手機頁首的報表標題為「9–12 月人數統計」，單一選單切換統計範圍。測試舊網址的 `age` 參數時，核對總覽顯示該範圍所有年齡的人數，分齡章節列出各層明細。

切換全召會及八個大組，核對主日「兒童」欄的未受浸兒童週平均與該範圍保留週的「童」欄一致。任一保留週缺值須顯示「缺資料」，不影響一般主日人數或占比。

更新主日分齡時同步重算 `derong-sunday.json`。在本機用提供的名單核對青少年主日完整姓名，分離括號附註及「-中學得少」後綴，沿用經確認的別名及週報歸組，不能只按得少標記認定。按各年全召會保留週計出席人次，不套用人位去重；核對八組加總及各組青少年分母。只保存採計日期和期間人次。日期不符須顯示「缺資料」，零人次不可當缺值。

九項總覽與八組比較的中幹數取同期達標人數。中幹折線使用 `core-weekly.json`，以日期、大組、年齡層索引。在各期達標者中，逐週對主日、禱告、小排出席取姓名聯集，每人每週最多計一次。歸組與當期分齡依 `profiles.json` 的年度人數口徑。核對各組相加為全召會，且每週數值不超過該期該層達標人數。快照只保存數字。

出席比較使用 W36–W52 全召會逐週出席名冊。每份名冊核對該項當週全召會總數，零值須由週報確認。依原始姓名合併同週同項，每項只計任一期有紀錄者，中幹只計任一期達 70% 者。`profiles.json` 以項目／大組／身分索引，數值依序為兩期人數、兩期次數、增加逾 10 次、增加 6–10 次、穩定 ±5 次、減少 6–10 次、減少逾 10 次的人數。此名冊彙總的年度人數依各期身分，個人增減採最近有出席年度的身分，兩期固定歸入同一大組。核對五類加總及八組與全召會的對應關係，再發布數值彙總。

更新分齡時使用全召會週報的二維展開 Excel，以原站十種身分併成六類，各組逐週按聚會用原總數減身分小計核對未註明。原站另列的兒童主日單列保存，以供兒童檢視。中幹用兩年配對週的主日（含兒童）、禱告及小排出席名冊，先按未遮蔽的原始姓名合併同名及已確認換區者，再取逐週、逐項聯集。兩年按同一個人分類，採各項最後有紀錄的大組與小區，身分取各年最後出席週。最新週有多處時，按該週登錄最多的大組、最多的小區歸類，同票依組號及小區名稱順序。核對 2025 達標＝穩定＋消失、2026 達標＝穩定＋新增，分組及分齡可加回總數。僅發布已遮名的必要紀錄，逐人來源留在私有工作目錄。

核對 9–12 月折線時，切換大組與項目，對照週次選單、圖點及原始週表。零值應在圖上有點，缺值應斷線，單邊已結週的數字可查閱。主日依同一份同期平均結果標出各年度的四個剔除週。

更新 9–12 月專頁時，從正式週報選大區、全部人群、拆分兒童主日及「當週受浸」。核對表頭、週次、八列與官方合計，確認畫面沒有提示正在顯示上次的結果。依 `weekly.json` 的 fields 順序保存歸戶後數字，rows 順序為全召會後接八組，缺值用 null。只加入已結束週，同步更新 asOf。兩年的 W36–W52 按週配對，主日由全召會各年選出最高及最低各兩週，八個大組共用同年度四個日期；受浸須獨立核對兩個年度名冊與各週受浸匯出，跨年週以當週名冊及自 1/1 起的名冊分年。同人同年取第一次受浸週。將 52 週、兩年各身分及小區人數寫入 annual-baptism.json，未結週標明截止日。以專頁逐週表與原站核對後再發布。

年度具名統計及主日、一般小排、禱告三期統一採年度逐人紀錄（兩年各 W1–48 跨年名冊，W49–52 按年度結週名單補入；主日含兒童）。先跨組按完整姓名合併，同週同項用聯集，再按 2025 全年、2026 上半年、下半年切為 52、26、26 週。分期名冊只補當期該聚會身分，不提供出席次數。中壯含青壯；無法確認或有多個相衝身分列未註明。生命讀經只保留年度比較。

全年出席週數用 `scripts/annual_attendance.py` 的 `FREQUENCY` 由高至低分區間。核對全召會與八組兩年各自的五區間加總等於當年不重複人數，0 週不列入。點選人數核對名單篩選、年度 Excel「閱讀總覽」及「人員組成」，不要把 26–39 週改成累計門檻。

更新年度比較頁時，同步核對 `public/group6-2025-2026/` 的圖表資料、遮名註記及手機版 Excel。這一頁使用固定期間的點名彙總，直接開啟子目錄網址即可。

年度九項首頁使用 `public/church-2025-2026/index.html`，共用 `nine-items/` 下的程式、樣式與統計檔。既有九項專頁網址會保留查詢參數與定位，導向年度首頁。原年度出席週數及人員分析位於 `details.html`。

全年度四項聚會的總覽、各月及各週涵蓋完整曆週。2025 生命讀經採原始 Excel 週表，缺值保留 null；1/26 缺週報，週平均採 51 週。2025/8/31 的合計 518 與分項加總 521 應各按來源保留。2026 生命讀經依主日取《2026新竹市召會統計週報表》日期分頁 U4:U11，逐週核對八組合計等於 U12。12/27 改取同週「最新數據」440 人，不重複計入；保留 5/10、5/17 低點。上下半年各 26 週，不以逐人點名取代週報。同步更新 `public/church-2025-2026/` 的 summary.json、手機版 Excel 原始週報、公式快取與趨勢圖。人員分析核對原站逐人名冊、遷出篩選及遮名；年齡長條依人數繪製，占比以各年已知出生年者為分母。

私有匯入程序呼叫 [annual_attendance.generate](scripts/annual_attendance.py)：`records` 為年度列（`n` 原名、`g` 大組 1–8、`a` 小區、`move` 遷出、`b` 為主日／小排／禱告各兩年的出席位元，最低位為 W1），`review` 為已核實異名對照，`role_rows(j)` 依聚會索引 0–2 提供 `(期序 0–2, 原名, 大組, 小區, 身分)`，`child` 以相同 `resolve(review)` 的結果為鍵，值含兒童排的兩年 `bits` 及最後 `group`，`site` 為年度專頁目錄。只發布遮名及彙總。重新匯入前核對週次、代稱及身分歧義，勿以遮名重建或將私有來源放入 Git。

先排除含編號、親屬代稱及無法辨識的紀錄，另列來源出席筆數（非人數）；移除明確身分標籤後有完整姓名者納入，包含具名福音朋友。兩年三項最後出席週按不同聚會項數最多的大組、再小區歸戶；平手取較小組號、區名排序在前者。只看最後歸屬地截至 2026/12/3 的遷出標記，有當年出席者仍保留原分類。小排附表另計可辨識兒童的一般小排與兒童排同週聯集，若只出席兒童排則用兒童排最後歸組。不可讀取出訪或受訪。

以含 openpyxl、Pillow 的 Python 執行 `python scripts/annual_workbooks.py`，以現有年度 Excel 為底稿保留週報及年齡表與圖，從新資料重建具名表及各三期 Excel。同步更換三期共用腳本與下載版本。執行 `python -m unittest test.test_annual_attendance test.test_roster_name_labels`、`npm test`，檢查八組及身分加總、三期逐週人次、年度人數＝兩半年人數相加減重疊。驗證小排各組下載、`#students`、`#all-groups` 與手機操作。

各期原站身分為「國中」「高中」「中學」者歸入青少年，「大學」者另列。核對這兩類的逐週出席與各期具名人數，加總應等於舊版同組的學生小計。

年度比較的穩定名單可直接連至 `group6-2025-2026/#stable`。核對名單時須先合併已確認換區者的逐週、逐聚會紀錄，再套用頁面所列的週數、月份及年差門檻。

遮名明細先列所選報表期間的 2026 年出席次數，括號內為較 2025 年同期的次數差與增減率。主日、小排、禱告各自使用該項的 2025 年次數作分母，合計使用三項總次數作分母。分母為零顯示「2025 無紀錄」。

「2026 無出席紀錄」取 2025 年同期有點名、2026 年同期三項都為零的人。「遷出」是這份名單的子集。兩年皆有出席而未達分類門檻的人保留在手機 Excel 明細和占比分母。

實歲分組的人數取自年度年齡結構表，五組合計應等於該年有出生年的人數。兩年的長條共用同一個人數刻度，括號註記各年占比。主日群組取自 1–11 月的每週出席統計，以人次計。

連線、初始化、逾時與分階段錯誤請依 [DIAGNOSTICS.md](DIAGNOSTICS.md) 查詢。手機有短查詢碼時用它搜尋 Render 應用日誌；沒查詢碼且提示連不上，需看手機回報是否在恢復後補送。只有零計數不能證明服務正常。公開統計是數值彙總，詳細階段日誌僅主機管理者可看。

新接手請先讀 [AI／工程師交接指南](HANDOFF.md)，AI 同時讀 [AGENTS.md](AGENTS.md)。本頁負責日常修改、部署與問題排查；架構、API、測試位置及已知限制集中在交接指南。給使用者的簡短教學仍是 [手機使用說明](https://pingchentw.github.io/chlife-attendance-helper/help.html)。

## 正式入口

[原首頁](https://pingchentw.github.io/chlife-attendance-helper/) 自動進入第六大組。未帶 `group` 的 `reports.html` 也進入第六大組；帶有 `group` 的連結保留原指定大組，不會被六大組覆蓋。

| 大組 | 專屬入口 |
| --- | --- |
| 一 | https://pingchentw.github.io/chlife-attendance-helper/?group=1 |
| 二 | https://pingchentw.github.io/chlife-attendance-helper/?group=2 |
| 三 | https://pingchentw.github.io/chlife-attendance-helper/?group=3 |
| 四 | https://pingchentw.github.io/chlife-attendance-helper/?group=4 |
| 五 | https://pingchentw.github.io/chlife-attendance-helper/?group=5 |
| 六 | https://pingchentw.github.io/chlife-attendance-helper/?group=6 |
| 七 | https://pingchentw.github.io/chlife-attendance-helper/?group=7 |
| 八 | https://pingchentw.github.io/chlife-attendance-helper/?group=8 |

每個入口只點名本大組。報表經原站權限確認後提供八大組＋全召會，預設自己的大組。免登入入口可由知道網址的人使用；網址分流不是身分驗證。

[獨立手機使用統計](https://pingchentw.github.io/chlife-attendance-helper/usage.html) 也可由知道網址的人查看，只提供操作次數。使用者已改選 Upstash 免費資料庫持續保存；已存入資料跨 Render 重啟保留。無資料庫設定時才是重啟歸零的記憶體試用；細節與 API 見 [USAGE.md](USAGE.md)。

## 帳密與預設入口

帳密只存於 [Render 環境設定](https://dashboard.render.com/web/srv-dbgljttg1s2s73bngdjg/env) 的 `GROUP_LINKS_JSON`。禁止把實際帳號、密碼、裝置識別碼或登入憑證放進 Git、GitHub Pages、截圖或維護紀錄。

- `accounts`：各來源的 `key`、`churchId`、`account`、`password`、`deviceToken`，最多八筆。
- `links`：入口的 `group`、來源 `source`、`groupId`、`allowWrites`、`churchReports`，最多八筆。`source` 必須對應既有 `accounts.key`。
- `DEFAULT_GROUP=6`：原首頁 API 直接共用第六入口的服務物件、寫入排程、名單簽章與報表，不建立第二個登入來源。
- `ALLOW_WRITES=true`：允許已設定 `allowWrites:true` 的入口點名；設為 `false` 可停用所有入口寫入。
- `APP_MODE=live`、`HOST=0.0.0.0`、`ALLOWED_ORIGINS` 與 `SNAPSHOT_SECRET` 沿用現行主機設定；`PORT` 由 Render 提供。

目前部署不需要 `CHLIFE_ACCOUNT`、`CHLIFE_PASSWORD`、`CHLIFE_DEVICE_TOKEN` 或 `CHLIFE_CHURCH_ID`。原首頁的獨立帳密已由八大組設定中的第六來源取代。程式保留給其他單帳號部署的相容分支，正式主機以 `DEFAULT_GROUP=6` 明確選定來源。

修改帳密時，先由帳號管理者在原網站完成帳號處理，確認可登入，再只更新 Render 中該來源的機密欄位，保留其他來源與固定的 `deviceToken`。不要另複製一套六大組帳密到其他環境變數。原網站要求驗證或改密碼時，程式會停止，不會繞過。

## 修改位置

| 要修改的內容 | 檔案／設定 |
| --- | --- |
| 使用統計 | [src/usage.mjs](src/usage.mjs)、[persistent-usage.mjs](src/persistent-usage.mjs)、[usage-store.mjs](src/usage-store.mjs)、[public/usage.html](public/usage.html)；UI／API、機密設定、持久格式與計數口徑見 [USAGE.md](USAGE.md) |
| 可分享的手機使用說明 | [public/help.html](public/help.html)、[public/help.css](public/help.css)、[public/help.js](public/help.js)；公開網址 `/help.html`，可選帶 `?group=1` ～ `8` 保留大組，沒有名單 API 呼叫 |
| 所有年度、大組、小區基數 | 唯一資料表 [baselines.csv](baselines.csv) |
| 群組帳號、點名權限與來源分流 | Render 的 `GROUP_LINKS_JSON`；程式 [src/group-links.mjs](src/group-links.mjs) |
| 後端預設入口與 API 別名 | `DEFAULT_GROUP`；[src/server.mjs](src/server.mjs) 的 `configuredRuntime` |
| 原首頁、報表網址轉向與保留大組參數 | [public/group-context.js](public/group-context.js)；由 `app.js`、`reports.js` 啟動前呼叫 |
| GitHub Pages 的預設大組 | [scripts/build.mjs](scripts/build.mjs) 的正式建置設定，目前為 `6` |
| 手機自選名單與首次帶入 | [public/selection.js](public/selection.js) 的 `SelectionStore`，一般按手機／入口／小區／聚會保存 ID，兒童維持按小區另存；[public/app.js](public/app.js) 切換聚會時切換名單，首次讀該聚會上週出席 |
| 原網站登入及點名介面 | [src/upstream.mjs](src/upstream.mjs) |
| 全召會完整總表與兒童主日分齡 | [REPORTS.md](REPORTS.md)；欄位與 CSV 在 report-model.js，原站計算轉接在 church-summary.mjs，選全召會用 summary API |
| 正式週報的八大組與全召會彙總 | [src/church-reports.mjs](src/church-reports.mjs)、[src/reports.mjs](src/reports.mjs) |
| 手機介面離線快取 | [public/sw.js](public/sw.js)，本次 `attendance-shell-v21`；包含靜態說明及統計介面，不快取 API、名單或帳密 |
| 自動測試與 Pages 發布 | [.github/workflows/pages.yml](.github/workflows/pages.yml) |

若日後更換預設大組，要同時調整 Render 的 `DEFAULT_GROUP` 與 `scripts/build.mjs` 的正式前端預設值；測試也要一併更新。不要只改首頁文字。

基數修改方式見 [README 基數管理](README.md#基數管理)。大組與小區各自設定；全召會只加總大組列，避免重複計算。未提供基數留空，不能填零代替未知。

## 修改與部署

1. 修改對應程式或唯一基數表，使用 Node.js 24 以上執行 `npm test`。
2. 以 `API_BASE_URL=https://chlife-attendance-helper.onrender.com` 執行 `npm run build`；未設定時產生假資料練習版，不會連正式服務。
3. 推送 GitHub，等待 [Actions](https://github.com/PingChenTW/chlife-attendance-helper/actions) 的測試、建置與 Pages 發布成功。
4. 依 [變更與發布對照](HANDOFF.md#變更與發布對照) 決定是否需部署 Render。純根目錄 Markdown 文件不需重啟主機；後端或基數變更必須部署，手機介面則維持 Pages 與 Render 直連介面同步。在 [服務頁](https://dashboard.render.com/web/srv-dbgljttg1s2s73bngdjg) 選 **Manual Deploy → Deploy latest commit**；若需要修改環境變數，完成編輯後使用 **Save, rebuild, and deploy**。確認部署使用的 Git 提交與預期一致。
5. 新部署顯示 Live 後，檢查原首頁會轉到 `?group=6`，報表預設第六大組，其餘七個專屬入口仍維持自己的大組。
6. 讀取本週與上週名單及報表，確認其他大組的小區不能透過本入口點名。除非有明確指定可變更的真實紀錄，驗證只讀取資料；不要用隨機人名測試出席寫入。

更動手機介面檔案時同步更新 `public/sw.js` 的快取版本。練習版不自動轉六大組，仍可在本機使用假資料。

## 問題排查與回復

- 使用統計歸零：先核對相同期間／入口及 API `storage`。正式應是 `redis`；若變成 `memory`，檢查 Render 的 `USAGE_REDIS_REST_URL`／`USAGE_REDIS_REST_TOKEN` 是否遺失或回退舊版。不能把資料庫連不上當零，不能清庫重來。若出現待同步、讀取錯誤，依 [USAGE.md](USAGE.md) 查額度、封存及連線。統計失敗仍可點名，不清手機資料、不重送出席。
- 舊共用名單升級：一般七項各自增加 `:meeting:聚會代碼` 儲存後綴。`SelectionStore.migrateMeetings` 先承接原有共用 ID，再一次複製到原有七項白名單中尚未有名單的聚會鍵；保留舊副本，不覆蓋已有目的鍵，空名單也保留。修改任何新名單都不回寫舊共用鍵，不影響另外六項。晨興（`morning`）是新增第八項，不承接舊共用副本，依上週晨興出席初始化；已有或刻意清空的晨興名單優先保留。兒童沒有新增 meeting 後綴，維持原規則。
- 首次帶入：`SelectionStore.initialize` 先承接舊資料，只在對應儲存鍵與當次工作階段均未初始化時執行。來源為 `meta.weeks[1]`、相同小區／聚會／一般或兒童，與目前名單取 ID 交集；只挑選人名，不修改原站出席。檢視上週重用目前名單，其他情況額外一次名單 API。成功空結果也保存，已有的空／非空／損壞紀錄均不覆蓋。失敗允許重試，遲到回應不能覆蓋選擇。無法保存時僅留當次工作階段並明確提醒，沒有新增雲端資料庫。
- 自選名單像是消失：先確認是否從桌面網頁 App 改為 LINE／Safari／Chrome，這些環境可能不共用本機儲存空間。同一台手機不代表同一份名單；先回原先加入名單的環境、選相同小區及一般／兒童種類核對，不要先刪除捷徑、清除資料或重裝。現在同一瀏覽環境的原首頁與 `?group=6` 會共用六大組儲存鍵。`loadSelected` 只在六大組的新鍵不存在時承接舊首頁對應鍵，保留原副本；已有新鍵，即使名單為空也不覆蓋。此機制不做跨 App 同步。
- 服務閒置或剛部署時可能需要啟動時間；先確認 Render 狀態，再重新讀取。不要因首次連線失敗就更換或公開帳密。
- 「預設大組入口尚未設定」：確認 `DEFAULT_GROUP` 為字串 `6`，且 `links` 有 `group:"6"`，其 `source` 對應有效來源。設定錯誤應停止啟動，不能臨時改用舊帳號。
- 「大組專屬入口尚未啟用」：核對 `GROUP_LINKS_JSON` 的 `links`，不要把錯誤入口轉到另一大組。
- 報表頻率限制：依提示稍候；彙總快照最多共用約一分鐘，畫面會顯示資料時間。
- 完整總表未出現／501：確認 Pages 的 reports.js 與 Render 同版，選全召會時應呼叫 summary；一般大組仍用 weekly。403 是來源沒有完整全召會權限，不改用其他帳號代查；502 先查原站角色／衍生聚會契約，不把缺失資料補零。兒童主日分齡合計與兒童召會生活不同，定義見 REPORTS.md。比較列只供唯讀，不擴大可點名週次。
- 發現部署問題時先停用寫入再調查；回退版本必須支援 `DEFAULT_GROUP`，不能回退到仍要求舊帳密、卻已移除相關設定的版本。不要為回退重新填回已停用的舊帳密。手機若回到舊共用版會讀舊副本，不能拿它覆寫新的 `:meeting:` 名單；保留所有 ID 鍵，不叫使用者清除資料。

維護紀錄僅保存提交編號、測試結果、部署狀態與彙總筆數，不保存人名、帳密、名單簽章或登入憑證。

## 兒童排點名

檢查 child-circles.html 是否帶原入口的大組參數。名單依同一個瀏覽器、大組與召會保存。缺人時先在「編輯名單」檢查所選小區及讀取狀態，再核對原站兒童身分。某區未確認時先重新讀取，再核對待送筆數。正式環境沿用原有各大組的點名端點，不需要新帳號。手機靜態檔部署步驟見上方 Pages／Render 說明。
