import { test, expect } from '@playwright/test';

const ADMIN = process.env.ADMIN_URL || 'http://localhost:18080';

// 後台:登入 → 進入預約/訂單管理 → 將最新「待確認」訂單確認
test('管理後台:登入並確認一筆待確認訂單', async ({ page }) => {
  await page.goto(ADMIN + '/');

  // 登入(明確填入,不依賴預設值)
  await expect(page.getByText('管理後台登入', { exact: false })).toBeVisible({ timeout: 20000 }).catch(() => {});
  const inputs = page.locator('.el-input__inner');
  await inputs.nth(0).fill('oadpiz');   // 店家代碼
  await inputs.nth(1).fill('admin');    // 帳號
  await inputs.nth(2).fill('admin1234'); // 密碼
  await page.getByRole('button', { name: '登入' }).click();

  // 進入後台:側邊選單與預約管理表格
  await expect(page.getByText('預約管理後台')).toBeVisible();
  await expect(page.getByText('預約/訂單管理').first()).toBeVisible();

  // 表格載入後,點第一個「確認」按鈕(若有待確認訂單)
  const confirmBtn = page.getByRole('button', { name: '確認' }).first();
  if (await confirmBtn.count() > 0 && await confirmBtn.isVisible().catch(() => false)) {
    await confirmBtn.click();
    await expect(page.getByText('已更新')).toBeVisible();
  }
});

// 平台管理:切換到平台登入並看到租戶列表
test('平台管理:登入並看到租戶清單', async ({ page }) => {
  await page.goto(ADMIN + '/');
  await page.getByText('平台管理').click();
  const inputs = page.locator('.el-input__inner');
  await inputs.nth(0).fill('superadmin');
  await inputs.nth(1).fill('admin1234');
  await page.getByRole('button', { name: '登入' }).click();

  await expect(page.getByText('租戶管理')).toBeVisible();
  await expect(page.getByText('oadpiz', { exact: true })).toBeVisible();
});
