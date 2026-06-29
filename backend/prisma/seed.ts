import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const ALL_PERMISSIONS = [
  'role:view', 'role:edit', 'staff:view', 'staff:edit',
  'member:view', 'member:edit', 'service:view', 'service:edit',
  'schedule:view', 'schedule:edit', 'booking:view', 'booking:edit',
  'worker:view', 'worker:edit',
  'invoice:view', 'invoice:edit', 'announcement:view', 'announcement:edit',
  'content:view', 'content:edit', 'integration:view', 'integration:edit',
];

// 清運服務項目(載運量 → 預估價;現場可依實際調整)
const SERVICES = [
  { name: '小型清運(一車)', description: '一般家庭/小型裝潢廢料,約 3.5 噸', durationMin: 120, price: 3500, capacity: 4 },
  { name: '中型清運(一車半)', description: '裝潢拆除/搬家整理,約 5 噸', durationMin: 180, price: 5000, capacity: 3 },
  { name: '大型清運(兩車)', description: '整層清空/大量廢棄物', durationMin: 240, price: 6500, capacity: 2 },
  { name: '怪手出機(8 小時)', description: '小型破碎/開挖,含司機', durationMin: 480, price: 12000, capacity: 1 },
];

async function main() {
  await prisma.platformAdmin.upsert({
    where: { account: 'superadmin' },
    update: {},
    create: { account: 'superadmin', name: '平台管理員', passwordHash: await bcrypt.hash('admin1234', 10) },
  });

  for (const t of [
    { slug: 'oadpiz', name: 'Oadpiz 清運' },
    { slug: 'demo-removal', name: '示範清運行' },
  ]) {
    if (await prisma.tenant.findUnique({ where: { slug: t.slug } })) continue;

    const tenant = await prisma.tenant.create({ data: t });
    await prisma.tenantContent.create({
      data: {
        tenantId: tenant.id,
        termsContent: '本服務之預估金額以選擇之載運量為準,實際金額依現場作業量調整,並經您線上簽收確認。',
        privacyContent: '我們僅蒐集為提供清運服務所必要之個人資料,不另作他用。',
        banners: [{ imageUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&q=70', link: '' }],
      },
    });
    await prisma.tenantIntegration.createMany({
      data: (['LINE', 'EMAIL', 'INVOICE'] as const).map((kind) => ({ tenantId: tenant.id, kind })),
    });
    const role = await prisma.role.create({
      data: { tenantId: tenant.id, name: '管理員', permissions: ALL_PERMISSIONS },
    });
    await prisma.adminUser.create({
      data: {
        tenantId: tenant.id, roleId: role.id, name: '調度員', account: 'admin',
        passwordHash: await bcrypt.hash('admin1234', 10),
      },
    });

    let sort = 1;
    for (const s of SERVICES) {
      await prisma.service.create({ data: { tenantId: tenant.id, sortOrder: sort++, ...s } });
    }

    // 班表:週一~週六 08:00–17:00,每 1 小時一個時段
    for (let weekday = 1; weekday <= 6; weekday++) {
      for (const [s, e] of [
        ['08:00', '09:00'], ['09:00', '10:00'], ['10:00', '11:00'],
        ['13:00', '14:00'], ['14:00', '15:00'], ['15:00', '16:00'],
      ]) {
        await prisma.scheduleTemplate.create({
          data: { tenantId: tenant.id, weekday, startTime: s, endTime: e, capacity: 4 },
        });
      }
    }

    // 範例會員(個人 + 公司各一)
    await prisma.member.create({
      data: {
        tenantId: tenant.id, lineUserId: `U_demo_${t.slug}`, displayName: '王小明', nickname: '小明',
        memberType: 'PERSON', phone: '0912345678', email: `demo-${t.slug}@example.com`,
      },
    });
    await prisma.member.create({
      data: {
        tenantId: tenant.id, lineUserId: `U_company_${t.slug}`, displayName: '陳採購', memberType: 'COMPANY',
        companyName: '宏發裝潢工程行', taxId: '12345678', phone: '0922333444', email: `company-${t.slug}@example.com`,
      },
    });

    await prisma.announcement.create({
      data: { tenantId: tenant.id, title: '端午連假調度公告', content: '6/28–6/30 暫停收件,期間預約將於 7/1 起依序確認。', publishDate: new Date() },
    });

    console.log(`✔ 已建立租戶 ${t.name} (slug=${t.slug}),服務 ${SERVICES.length} 項`);
  }

  // 外包師傅(C1):idempotent 確保 demo 師傅存在(即使租戶已建立過也補上)
  for (const slug of ['oadpiz', 'demo-removal']) {
    const tenant = await prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) continue;
    for (const w of [
      { name: '阿明師傅', line: `U_worker_ming_${slug}`, phone: '0933111222' },
      { name: '阿華師傅', line: `U_worker_hua_${slug}`, phone: '0933333444' },
    ]) {
      await prisma.worker.upsert({
        where: { tenantId_lineUserId: { tenantId: tenant.id, lineUserId: w.line } },
        update: {},
        create: { tenantId: tenant.id, name: w.name, lineUserId: w.line, phone: w.phone },
      });
    }
  }

  console.log('\nSeed 完成:');
  console.log('  平台管理員:superadmin / admin1234');
  console.log('  店家後台:slug=oadpiz 或 demo-removal,帳號 admin / admin1234');
  console.log('  LIFF 測試會員(mock):U_demo_oadpiz(個人)/ U_company_oadpiz(公司)');
  console.log('  Mock LINE 師傅:U_worker_ming_oadpiz(阿明)/ U_worker_hua_oadpiz(阿華)');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
