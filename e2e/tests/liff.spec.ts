import { test, expect } from '@playwright/test';

const LIFF = process.env.LIFF_URL || 'http://localhost:18081';

// LIFF 前台:每次用全新 LINE 使用者(mock)→ 註冊個人會員 → 首頁 → 完整預約 → 訂單出現。
// 用隨機 UserId 確保測試可重複執行(不會撞到既有預約)。
test('LIFF 客戶端:註冊並完成一筆清運預約', async ({ page }) => {
  const uid = `U_pw_${Date.now()}`;
  await page.goto(LIFF + '/');

  // 登入頁(mock):填入全新 UserId 後登入 → 因首次登入導向註冊
  await expect(page.getByText('清運與怪手')).toBeVisible();
  await page.locator('.login__mock input').fill(uid);
  await page.getByRole('button', { name: '使用 LINE 登入' }).click();

  // 註冊頁(預設「個人」):姓名 / 手機 / Email + 同意條款
  await expect(page.getByText('建立會員資料')).toBeVisible();
  const inputs = page.locator('.oad-input');
  await inputs.nth(0).fill('自動化測試客戶');
  await inputs.nth(1).fill('0912000111');
  await inputs.nth(2).fill(`${uid}@example.com`);
  await page.locator('.oad-check').click(); // 勾選同意
  await page.getByRole('button', { name: '建立會員並進入' }).click();

  // 首頁
  await expect(page.getByText('立即預約')).toBeVisible();
  await page.locator('.home__cta').click();

  // 預約頁:選服務
  await expect(page.getByText('選擇服務項目')).toBeVisible();
  await page.locator('.bk__svc').first().click();

  // 選日期,直到該日有可預約時段
  const dates = page.locator('.bk__date');
  const count = await dates.count();
  let gotSlot = false;
  for (let i = 0; i < count; i++) {
    await dates.nth(i).click();
    await page.waitForTimeout(900);
    if (await page.locator('.bk__slot:not([disabled])').count() > 0) { gotSlot = true; break; }
  }
  expect(gotSlot).toBeTruthy();

  // 選時段、填地點、送出
  await page.locator('.bk__slot:not([disabled])').first().click();
  await page.locator('textarea').fill('台中市西屯區工業二路 88 號(自動化測試)');
  await page.getByRole('button', { name: '送出預約' }).click();

  // 導向訂單列表,且出現新訂單卡片
  await expect(page).toHaveURL(/orders/);
  await expect(page.locator('.ord__card').first()).toBeVisible();
});
