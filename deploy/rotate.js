// 輪換所有後台人員與平台管理員密碼為強密碼(在 backend 容器內執行)。
// 從環境變數讀新密碼:NEW_ADMIN_PW(店家後台 admin)、NEW_PLATFORM_PW(平台 superadmin)
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

(async () => {
  const adminPw = process.env.NEW_ADMIN_PW;
  const platformPw = process.env.NEW_PLATFORM_PW;
  if (!adminPw || !platformPw) {
    console.error('缺少 NEW_ADMIN_PW / NEW_PLATFORM_PW');
    process.exit(1);
  }
  const adminHash = await bcrypt.hash(adminPw, 10);
  const platHash = await bcrypt.hash(platformPw, 10);

  const a = await prisma.adminUser.updateMany({ data: { passwordHash: adminHash, loginFailCount: 0, lockedUntil: null } });
  const p = await prisma.platformAdmin.updateMany({ data: { passwordHash: platHash } });
  console.log(`已輪換:後台人員 ${a.count} 筆、平台管理員 ${p.count} 筆`);
  await prisma.$disconnect();
})();
