# Oadpiz — LINE LIFF 多租戶清運預約系統

一套可讓**多間店家**各自獨立營運的線上預約系統(以 Oadpiz 清運與怪手預約為範例)。每間店家(租戶)有自己的服務項目、班表、會員、第三方金鑰設定,彼此資料隔離。

完整營運閉環:**LIFF 預約 → 調度確認 → 現場調價 → 線上簽收 → 開立電子發票 → 紀錄查詢**。前台 LIFF 採用 Oadpiz 設計系統(深森林綠 + 安全琥珀),畫面對齊 Claude Design 原型。

```
liff-booking/
├── backend/      NestJS + Prisma + PostgreSQL — API(後台 Web + 前台 LIFF + 平台管理)
├── admin-web/    Vue 3 + Element Plus — 店家管理後台(桌機)
├── liff-app/     Vue 3 + Vant — LINE LIFF 前台(手機)
└── docker-compose.yml   PostgreSQL
```

## 架構重點

- **多租戶**:共用資料庫 + `tenantId` 行級隔離。平台管理員建立租戶,系統自動為其建立管理員角色/帳號、前台內容、三組第三方設定。
- **認證**:JWT。三種身分 — 平台管理員 / 店家後台人員(含角色權限、登入失敗鎖定)/ LINE 會員。
- **第三方串接(LINE / Email / 電子發票)**:Adapter 模式,每租戶一份設定。未填金鑰時走 **Mock**(寫 log),於後台「系統設定 → 第三方串接」填入金鑰並啟用後即切換正式串接。串接點都標了 `TODO(串接)`。

## 一鍵啟動整站(Docker,推薦)

```bash
cd liff-booking
docker compose -f docker-compose.full.yml up -d --build
# 若環境 buildkit 異常,前面加 DOCKER_BUILDKIT=0
```
- 店家後台 → http://localhost:18080 (平台管理也在這:登入頁切「平台管理」)
- LIFF 前台 → http://localhost:18081 (登入用測試 UserId `U_demo_oadpiz` 個人 / `U_company_oadpiz` 公司)
- 健康檢查 → http://localhost:18080/api/health
- 預設店家後台:slug `oadpiz`,帳號 `admin` / `admin1234`;平台 `superadmin` / `admin1234`

後端容器啟動時會自動 `prisma db push` 並寫入種子資料(idempotent)。nginx 反代 `/api`、`/uploads` 到後端。

---

## 本機開發啟動(分服務)

### 1. 資料庫
```bash
cd liff-booking
docker compose up -d        # 起一個 PostgreSQL(localhost:5432)
```

### 2. 後端
```bash
cd backend
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:push         # 建表(或 npm run prisma:migrate)
npm run seed                # 建立示範資料
npm run dev                 # http://localhost:3000/api
```

### 3. 後台(桌機)
```bash
cd admin-web
npm install
npm run dev                 # http://localhost:5173
```
登入:店家代碼 `hotel-a`,帳號 `admin`,密碼 `admin1234`

### 4. LIFF 前台(手機)
```bash
cd liff-app
cp .env.example .env        # VITE_TENANT_SLUG=hotel-a, VITE_LIFF_MODE=mock
npm install
npm run dev                 # http://localhost:5174
```
開發測試:LIFF 模式為 `mock`,登入頁輸入任意 UserId(例如 `U_demo_hotel-a`)即可模擬 LINE 登入。

## 預設帳號(seed)

| 身分 | 入口 | 帳號 / 密碼 |
|---|---|---|
| 平台管理員 | `POST /api/auth/platform/login` | `superadmin` / `admin1234` |
| 店家後台 | admin-web | slug `hotel-a` 或 `hotel-b`,`admin` / `admin1234` |
| LIFF 會員 | liff-app(mock) | UserId `U_demo_hotel-a` |

## 規格對應

| 規格模組 | 實作位置 |
|---|---|
| LIFF 登入 / 會員補填 | `auth/*`、liff-app `Login/Register` |
| 首頁 / 公告 / Banner | `announcements`、`settings(content)`、liff-app `Home` |
| 線上預約 / 時段名額連動 | `bookings`、`schedule.service`、liff-app `Booking` |
| 訂單 / 預約查詢 / 取消 | `bookings`、liff-app `Orders/OrderDetail` |
| 會員中心 | `members(liff/me)`、liff-app `Member` |
| 後台登入 / 失敗鎖定 | `auth.adminLogin` |
| 角色權限 / 人員管理 | `roles`、`staff` |
| 會員管理 / 預約紀錄 | `members(admin)` |
| 服務項目管理 | `services` |
| 班表 / 時段設定 | `schedule` |
| 預約 / 訂單管理 / 收款 / 匯出 | `bookings(admin)` |
| 發票上傳與寄送 | `invoices`、`integrations/invoice.service` |
| 前台內容設定 | `settings(content)` |
| 第三方串接 | `integrations/*`、`settings(integrations)` |

## 自動化測試

後端 e2e(Jest + supertest)涵蓋完整營運閉環,需一個可連線的 PostgreSQL:

```bash
cd backend
DATABASE_URL="postgresql://booking:booking@localhost:5432/liff_booking?schema=public" \
JWT_SECRET=test LIFF_VERIFY_MODE=mock npm run test:e2e
```
測項(15):健康檢查 → 平台建租戶 → 後台登入 → 建服務/班表 → LIFF 公司會員註冊 → 取服務/時段 → 預約 + 重複阻擋 → 清單分頁 + 確認 → 現場調價(保留原價)→ 線上簽收完成 → 開立 B2B 發票 → 訂單詳情總結 → 租戶隔離 → 權限阻擋。

### 前端瀏覽器 E2E(Playwright)

對「跑起來的整站」做真正的瀏覽器自動化(`e2e/`)。先用 docker 起整站,再執行:

```bash
cd liff-booking && DOCKER_BUILDKIT=0 docker compose -f docker-compose.full.yml up -d
cd e2e && npm install && npx playwright install chromium && npx playwright test
```
測項(3,可重複執行):
- LIFF 客戶端:全新 LINE 使用者(mock)→ 註冊個人會員 → 首頁 → 選服務/日期/時段 → 送出預約 → 訂單列表出現新卡片
- 管理後台:登入 → 進入預約管理 → 確認待確認訂單
- 平台管理:切換平台登入 → 看到租戶清單

## C1 外包師傅 LINE 回報結案(Mock LINE)

模擬 LINE 派工:師傅在 LINE 聊天傳「訊息 + 完工照片」即完成預約。內建**多重確認**避免偽造結案:

1. **身分綁定** — 師傅須由後台「外包師傅」預先建立並綁定其 LINE userId,不可自報。
2. **任務綁定** — 回報只能對應到「指派給該師傅、且狀態為已確認」的訂單(可在訊息註明訂單編號)。
3. **完工佐證** — 必須附至少一張完工照片才可結案;結案後標記 `completedVia=WORKER_LINE`。

操作:後台 → 預約管理 → 「指派師傅」;師傅端開 **`/#/mock-line`**(LINE 風格聊天介面)→ 選身分 → 看派工任務 → 傳訊息+照片 → 自動結案。
測試會員/師傅(seed):師傅 `U_worker_ming_oadpiz`(阿明)/ `U_worker_hua_oadpiz`(阿華)。

## 清運營運流程

| 階段 | 端 | 動作 |
|---|---|---|
| 預約 | LIFF | 選清運規格/載運量 → 日期時段 → 清運地點備註 → 送出(狀態:待確認) |
| 確認 | 後台 | 調度確認(待確認 → 已確認),推播通知客戶 |
| 現場調價 | 後台 | 依實際載運量調整金額(保留原預估價供前台顯示劃線價) |
| 線上簽收 | LIFF | 客戶於現場簽收頁手寫簽名 → 訂單完成 |
| 發票 | 後台 | 開立電子發票(B2B/B2C),Email 寄送 |

## 已完整實作(第二階段)

- **真實 LINE 串接**:`line.service.ts` 已實作 id_token 驗證(`oauth2/v2.1/verify`)與 Messaging push;租戶設定填 `channelId`/`channelAccessToken` 並啟用後即生效,前台設 `VITE_LIFF_MODE=line`+`VITE_LIFF_ID`、後端 `LIFF_VERIFY_MODE=line`。
- **真實電子發票**:`invoice.service.ts` 已實作 ezPay(藍新)即時開立(AES 加密),設定填 `merchantId`/`hashKey`/`hashIv`/`env` 並 `provider=ezPay` 即生效;預設 `MOCK`。
- **Email**:`email.service.ts` 用租戶 SMTP(nodemailer)實寄;預設 mock 寫 log。
- **檔案上傳**:`POST /api/admin/upload`(multer,依租戶分目錄),靜態服務於 `/uploads/*`。後台服務圖片 / Banner / 主視覺已接上傳。
- **清單分頁**:後台 bookings/members/services/announcements/staff/invoices 回 `{ items, total, page, pageSize }`,前端表格已接 `el-pagination`。
- **平台管理後台**:admin-web 登入頁可切「平台管理」,登入後於 `/platform` 建立 / 啟停租戶。

## 待辦(正式上線前)

- 把上傳改接物件儲存(S3 / GCS)以利水平擴展。
- 正式環境更換 `JWT_SECRET`,並把第三方金鑰加密儲存(目前明文存 `TenantIntegration.config`)。
- ezPay 串接的 AES 參數與欄位請對照你申請的商店實測(金鑰未到位前無法端到端驗證)。
