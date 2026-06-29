# 🏗️ LINE LIFF 多租戶線上預約系統

一套可讓**多間店家各自獨立營運**的線上預約系統。每間店家（租戶）擁有獨立的服務項目、班表、會員與第三方金鑰設定，資料完全隔離。

**完整營運閉環**：LIFF 預約 → 調度確認 → 現場調價 → 線上簽收 → 開立電子發票 → 紀錄查詢

以清運與怪手預約為實作範例，架構通用，可快速適配餐飲、美容、宅配等預約場景。

---

## 📸 系統畫面

<details>
<summary>點擊展開</summary>

### LIFF 前台（手機端）
- 首頁 Banner + 公告 + 服務項目瀏覽
- 線上預約：選服務 → 選日期時段 → 填寫地點備註 → 送出
- 訂單查詢與取消
- 現場簽收（手寫簽名）
- 會員中心

### 店家管理後台（桌機端）
- 預約管理：確認 / 調價 / 指派師傅 / 完成結案
- 服務項目與班表時段設定
- 會員管理與預約紀錄
- 發票開立（B2B / B2C）與寄送
- 外包師傅管理與 LINE 回報結案
- 角色權限管理

### 平台管理
- 建立 / 啟停租戶
- 租戶列表總覽

</details>

---

## 🏛️ 架構

```
┌─────────────────────────────────────────────────┐
│                   平台管理員                       │
│              (PlatformAdmin)                      │
└──────────────────────┬──────────────────────────┘
                       │ 建立 / 管理租戶
        ┌──────────────┼──────────────┐
        ▼              ▼              ▼
   ┌─────────┐   ┌─────────┐   ┌─────────┐
   │ 租戶 A  │   │ 租戶 B  │   │ 租戶 C  │
   │ (oadpiz)│   │(hotel-b)│   │  ...    │
   └────┬────┘   └────┬────┘   └────┬────┘
        │             │             │
  ┌─────┼─────┐  ┌────┼────┐       │
  ▼     ▼     ▼  ▼    ▼    ▼      ▼
 LIFF  後台  師傅 LIFF 後台  師傅  ...
```

### 技術棧

| 層級 | 技術 |
|------|------|
| **後端 API** | NestJS 10 · TypeScript · Prisma 5 · PostgreSQL 16 |
| **店家後台** | Vue 3 · Element Plus · Pinia · Vite |
| **LIFF 前台** | Vue 3 · Vant 4 · LINE LIFF SDK · Pinia · Vite |
| **部署** | Docker Compose · Nginx 反向代理 |
| **認證** | JWT · LINE id_token 驗證 |
| **第三方** | LINE Messaging API · Nodemailer (SMTP) · ezPay 電子發票 |
| **測試** | Jest + Supertest (E2E) · Playwright (Browser E2E) |

### 多租戶策略

共用資料庫 + `tenantId` 行級隔離。所有查詢自動帶租戶條件，確保資料不會跨租戶洩漏。

### 第三方串接

採用 **Adapter 模式**，每個租戶獨立一份設定：
- 未填金鑰 → 自動走 Mock（寫 log，不影響開發測試）
- 填入金鑰並啟用 → 即切換正式串接，無需改程式碼

---

## 🚀 一鍵啟動（Docker Compose）

```bash
git clone https://github.com/optyne/liff-booking.git
cd liff-booking
docker compose -f docker-compose.full.yml up -d --build
```

| 服務 | 網址 |
|------|------|
| 店家後台 + 平台管理 | http://localhost:18080 |
| LIFF 前台 | http://localhost:18081 |
| API 健康檢查 | http://localhost:18080/api/health |

> 後端容器啟動時會自動 `prisma db push` 並寫入示範種子資料（idempotent，重複執行不會出錯）。

### 預設帳號

| 身分 | 入口 | 帳號 / 密碼 |
|------|------|------------|
| 平台管理員 | 後台登入頁切「平台管理」 | `superadmin` / `admin1234` |
| 店家後台 | http://localhost:18080 | slug `oadpiz`，帳號 `admin` / `admin1234` |
| LIFF 會員 | http://localhost:18081 | 輸入 UserId `U_demo_oadpiz`（個人）或 `U_company_oadpiz`（公司） |

---

## 🔧 本機開發

### 資料庫

```bash
docker compose up -d   # 啟動 PostgreSQL（localhost:5432）
```

### 後端

```bash
cd backend
cp .env.example .env
npm install
npm run prisma:generate
npm run prisma:push    # 建表
npm run seed           # 填入示範資料
npm run dev            # http://localhost:3000/api
```

### 店家後台

```bash
cd admin-web
npm install
npm run dev            # http://localhost:5173
```

### LIFF 前台

```bash
cd liff-app
cp .env.example .env   # VITE_LIFF_MODE=mock
npm install
npm run dev            # http://localhost:5174
```

> LIFF MODE 設為 `mock` 時，登入頁輸入任意 UserId 即可模擬 LINE 登入，無需真實 LINE 環境。

---

## 📐 專案結構

```
liff-booking/
├── backend/           # NestJS API 後端
│   ├── src/
│   │   ├── auth/          # 認證（後台登入 / LIFF 登入 / 平台登入）
│   │   ├── modules/       # 業務模組（bookings, services, schedule, members, ...）
│   │   ├── integrations/  # 第三方串接（LINE, Email, 電子發票）
│   │   └── common/        # 共用工具（權限定義, guard, decorator）
│   ├── prisma/
│   │   ├── schema.prisma  # 資料模型（342 行，含完整註解）
│   │   └── seed.ts        # 種子資料
│   └── test/              # E2E 測試
├── admin-web/         # Vue 3 + Element Plus 店家管理後台
│   └── src/
│       ├── views/         # 頁面（登入, 儀表板, 預約管理, 服務設定, ...）
│       └── components/    # 共用元件
├── liff-app/          # Vue 3 + Vant LIFF 手機前台
│   └── src/
│       ├── views/         # 頁面（首頁, 預約, 訂單, 簽收, 會員中心）
│       └── oadpiz/        # Oadpiz 設計系統主題
├── e2e/               # Playwright 瀏覽器自動化測試
├── docs/              # 需求文件與流程說明
├── deploy/            # 部署配置
└── docker-compose.full.yml   # 一鍵啟動整站
```

---

## 🔄 營運流程

```
客戶 LINE          店家後台           外包師傅
   │                  │                  │
   │  選服務/時段      │                  │
   │────────送出預約──→│                  │
   │                  │  調度確認          │
   │←───LINE 推播────│                  │
   │                  │                  │
   │                  │  指派師傅         │
   │                  │─────────────────→│
   │                  │                  │
   │                  │            到場完工 │
   │                  │←──傳訊息+照片────│
   │                  │  自動結案         │
   │                  │                  │
   │  現場簽收         │                  │
   │──手寫簽名──────→│                  │
   │                  │  現場調價（可選）  │
   │                  │  開立電子發票     │
   │←──發票寄送──────│                  │
```

| 階段 | 端 | 動作 | 狀態變化 |
|------|------|------|---------|
| 預約 | LIFF | 選服務 → 日期時段 → 地點備註 → 送出 | → 待確認 |
| 確認 | 後台 | 調度確認 → LINE 推播通知客戶 | 待確認 → 已確認 |
| 調價 | 後台 | 依實際載運量調整金額（保留原價供前台顯示劃線價） | 金額更新 |
| 簽收 | LIFF | 客戶於現場手寫簽名 | 已確認 → 已完成 |
| 發票 | 後台 | 開立電子發票（B2B / B2C）→ Email 寄送 | 發票已開立 |

---

## ✅ 已完整實作

- [x] **多租戶架構**：共用 DB + tenantId 行級隔離，平台管理員建租戶
- [x] **JWT 認證**：三種身分（平台管理員 / 店家後台 / LINE 會員）
- [x] **LIFF 前台預約**：服務瀏覽 → 時段名額連動 → 預約送出
- [x] **店家後台管理**：服務項目 / 班表時段 / 預約調度 / 會員管理
- [x] **現場調價**：保留原預估價 + 調整價並存
- [x] **線上簽收**：客戶手寫簽名完成訂單
- [x] **電子發票**：ezPay（藍新）即時開立，B2B / B2C
- [x] **LINE 串接**：id_token 驗證 + Messaging API 推播
- [x] **Email 寄送**：Nodemailer SMTP（依租戶設定）
- [x] **檔案上傳**：multer，依租戶分目錄
- [x] **外包師傅 LINE 回報結案**：師傅綁定 → 任務綁定 → 完工佐證
- [x] **角色權限 RBAC**：自訂角色 + 權限字串陣列
- [x] **平台管理**：建立 / 啟停租戶
- [x] **分頁查詢**：後台所有清單支援 pagination
- [x] **Mock 模式**：LINE / Email / 發票皆可 Mock 測試，無需真實金鑰
- [x] **E2E 測試**：15 項 API 測試 + 3 項瀏覽器自動化測試

---

## 🧪 自動化測試

### API E2E（Jest + Supertest）

```bash
cd backend
DATABASE_URL="postgresql://booking:booking@localhost:5432/liff_booking?schema=public" \
JWT_SECRET=test LIFF_VERIFY_MODE=mock npm run test:e2e
```

15 項測試涵蓋完整營運閉環：健康檢查 → 平台建租戶 → 後台登入 → 建服務/班表 → LIFF 會員註冊 → 預約 → 重複阻擋 → 確認 → 現場調價 → 簽收 → 開立發票 → 租戶隔離 → 權限阻擋。

### Browser E2E（Playwright）

```bash
docker compose -f docker-compose.full.yml up -d
cd e2e && npm install && npx playwright install chromium && npx playwright test
```

3 項瀏覽器測試：LIFF 客戶預約流程 → 後台確認訂單 → 平台租戶管理。

---

## 📋 環境變數

| 變數 | 說明 | 預設 |
|------|------|------|
| `DATABASE_URL` | PostgreSQL 連線字串 | — |
| `JWT_SECRET` | JWT 簽名金鑰 | `change-me-in-production` |
| `JWT_EXPIRES_IN` | Token 有效期 | `7d` |
| `LIFF_VERIFY_MODE` | `mock`（開發）/ `line`（正式） | `mock` |
| `SEED` | 啟動時是否執行 seed | `1` |

第三方金鑰（LINE / Email / 電子發票）透過後台 GUI 設定，存於 `TenantIntegration` 表。

---

## 📄 License

MIT

---

> 🏢 由 **一點子創意工作室** 開發維護
