// LIFF 初始化 Adapter。
// mock 模式:回傳本機假身分(可在登入頁手動輸入 lineUserId),方便開發測試。
// line 模式:用真正的 @line/liff SDK 取得身分。
const MODE = import.meta.env.VITE_LIFF_MODE || 'mock';
const LIFF_ID = import.meta.env.VITE_LIFF_ID || '';

export async function initLiff() {
  if (MODE === 'mock') {
    return { mode: 'mock' };
  }
  const liff = (await import('@line/liff')).default;
  await liff.init({ liffId: LIFF_ID });
  if (!liff.isLoggedIn()) {
    liff.login();
    return { mode: 'line', pending: true };
  }
  const profile = await liff.getProfile();
  return {
    mode: 'line',
    lineUserId: profile.userId,
    displayName: profile.displayName,
    pictureUrl: profile.pictureUrl,
    idToken: liff.getIDToken(),
  };
}

export const liffMode = MODE;
