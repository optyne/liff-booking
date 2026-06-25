import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * 端到端測試:涵蓋 平台→租戶→服務/班表→LIFF 會員(公司型態)→預約→重複阻擋
 * →確認→現場調價→線上簽收(完成)→開發票→租戶隔離→權限阻擋→健康檢查。
 * 需要可連線的 PostgreSQL(DATABASE_URL),測試前會 prisma db push。
 */
describe('Oadpiz 清運系統 e2e', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let http: any;

  const SUFFIX = `${Date.now()}`;
  const slugA = `e2e-a-${SUFFIX}`;
  const slugB = `e2e-b-${SUFFIX}`;
  let pToken = '';
  let aToken = '';
  let mToken = '';
  let serviceId = '';
  let bookingId = '';
  let bookDate = '';
  let startTime = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    http = app.getHttpServer();
    prisma = app.get(PrismaService);

    // 建立測試平台管理員
    await prisma.platformAdmin.upsert({
      where: { account: `e2e-super-${SUFFIX}` },
      update: {},
      create: { account: `e2e-super-${SUFFIX}`, name: 'E2E Super', passwordHash: await bcrypt.hash('pw12345678', 10) },
    });
  });

  afterAll(async () => {
    await prisma.tenant.deleteMany({ where: { slug: { in: [slugA, slugB] } } });
    await prisma.platformAdmin.deleteMany({ where: { account: `e2e-super-${SUFFIX}` } });
    await app.close();
  });

  it('健康檢查回 ok', async () => {
    const res = await request(http).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('up');
  });

  it('平台管理員登入', async () => {
    const res = await request(http)
      .post('/api/auth/platform/login')
      .send({ account: `e2e-super-${SUFFIX}`, password: 'pw12345678' })
      .expect(201);
    pToken = res.body.token;
    expect(pToken).toBeTruthy();
  });

  it('平台建立兩個租戶', async () => {
    for (const slug of [slugA, slugB]) {
      await request(http)
        .post('/api/platform/tenants')
        .set('Authorization', `Bearer ${pToken}`)
        .send({ slug, name: `測試清運 ${slug}`, adminAccount: 'admin', adminPassword: 'admin1234', adminName: '調度員' })
        .expect(201);
    }
  });

  it('租戶 A 後台登入', async () => {
    const res = await request(http)
      .post('/api/auth/admin/login')
      .send({ tenantSlug: slugA, account: 'admin', password: 'admin1234' })
      .expect(201);
    aToken = res.body.token;
    expect(res.body.profile.permissions).toContain('booking:edit');
  });

  it('後台建立服務項目與當日班表', async () => {
    const svc = await request(http)
      .post('/api/admin/services')
      .set('Authorization', `Bearer ${aToken}`)
      .send({ name: '中型清運(一車半)', description: '測試', durationMin: 180, price: 5000, capacity: 2 })
      .expect(201);
    serviceId = svc.body.id;

    // 取 3 天後的日期,並為該星期幾建立時段
    const d = new Date(Date.now() + 3 * 86400000);
    bookDate = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    startTime = '09:00';
    await request(http)
      .post('/api/admin/schedule/templates')
      .set('Authorization', `Bearer ${aToken}`)
      .send({ weekday: d.getUTCDay(), startTime, endTime: '10:00', capacity: 2 })
      .expect(201);
  });

  it('LIFF 首次登入需補資料,完成公司會員註冊', async () => {
    const login = await request(http)
      .post('/api/auth/liff/login')
      .send({ tenantSlug: slugA, lineUserId: `U_e2e_${SUFFIX}`, displayName: '陳採購' })
      .expect(201);
    expect(login.body.needProfile).toBe(true);

    const reg = await request(http)
      .post('/api/auth/liff/register')
      .send({
        registerToken: login.body.registerToken,
        displayName: '宏發工程行',
        memberType: 'COMPANY',
        companyName: '宏發工程行',
        taxId: '12345678',
        phone: '0922333444',
        email: `e2e-${SUFFIX}@example.com`,
        agree: true,
      })
      .expect(201);
    mToken = reg.body.token;
    expect(reg.body.member.memberType).toBe('COMPANY');
    expect(reg.body.member.companyName).toBe('宏發工程行');
  });

  it('LIFF 取得服務與可預約時段', async () => {
    const svcs = await request(http).get('/api/liff/services').set('Authorization', `Bearer ${mToken}`).expect(200);
    expect(svcs.body.find((s: any) => s.id === serviceId)).toBeTruthy();

    const avail = await request(http)
      .get(`/api/liff/schedule/availability?date=${bookDate}`)
      .set('Authorization', `Bearer ${mToken}`)
      .expect(200);
    const slot = avail.body.find((s: any) => s.startTime === startTime);
    expect(slot).toBeTruthy();
    expect(slot.remaining).toBe(2);
  });

  it('LIFF 送出預約;重複同時段被阻擋', async () => {
    const bk = await request(http)
      .post('/api/liff/bookings')
      .set('Authorization', `Bearer ${mToken}`)
      .send({ serviceId, date: bookDate, startTime, site: '台中市西屯區工業二路 88 號' })
      .expect(201);
    bookingId = bk.body.id;
    expect(bk.body.status).toBe('PENDING');
    expect(bk.body.amount).toBe(5000);

    await request(http)
      .post('/api/liff/bookings')
      .set('Authorization', `Bearer ${mToken}`)
      .send({ serviceId, date: bookDate, startTime })
      .expect(400);
  });

  it('後台清單分頁;確認預約', async () => {
    const list = await request(http).get('/api/admin/bookings').set('Authorization', `Bearer ${aToken}`).expect(200);
    expect(list.body).toHaveProperty('items');
    expect(list.body.total).toBe(1);

    await request(http).post(`/api/admin/bookings/${bookingId}/confirm`).set('Authorization', `Bearer ${aToken}`).expect(201);
  });

  it('後台現場調價,保留原預估金額', async () => {
    const res = await request(http)
      .post(`/api/admin/bookings/${bookingId}/onsite`)
      .set('Authorization', `Bearer ${aToken}`)
      .send({ adjustedAmount: 7500, volume: '一車半' })
      .expect(201);
    expect(res.body.amount).toBe(7500);
    expect(res.body.originalAmount).toBe(5000);
  });

  it('LIFF 線上簽收 → 訂單完成', async () => {
    const res = await request(http)
      .post(`/api/liff/bookings/${bookingId}/sign`)
      .set('Authorization', `Bearer ${mToken}`)
      .send({ signatureUrl: 'data:image/png;base64,iVBORw0KGgo=' })
      .expect(201);
    expect(res.body.status).toBe('COMPLETED');
    expect(res.body.signatureUrl).toContain('data:image/png');
  });

  it('後台開立 B2B 電子發票(mock)', async () => {
    const res = await request(http)
      .post(`/api/admin/invoices/${bookingId}/issue`)
      .set('Authorization', `Bearer ${aToken}`)
      .send({ type: 'B2B', buyerName: '宏發工程行', buyerTaxId: '12345678', items: [{ name: '中型清運', qty: 1, price: 7500 }] })
      .expect(201);
    expect(res.body.status).toBe('ISSUED');
    expect(res.body.invoiceNo).toBeTruthy();
  });

  it('LIFF 查訂單詳情:完成 + 調價 + 簽收 + 發票齊全', async () => {
    const res = await request(http).get(`/api/liff/bookings/${bookingId}`).set('Authorization', `Bearer ${mToken}`).expect(200);
    expect(res.body.status).toBe('COMPLETED');
    expect(res.body.originalAmount).toBe(5000);
    expect(res.body.amount).toBe(7500);
    expect(res.body.signatureUrl).toBeTruthy();
    expect(res.body.invoice.status).toBe('ISSUED');
  });

  it('租戶隔離:租戶 B 看不到租戶 A 的訂單', async () => {
    const bLogin = await request(http)
      .post('/api/auth/admin/login')
      .send({ tenantSlug: slugB, account: 'admin', password: 'admin1234' })
      .expect(201);
    const list = await request(http).get('/api/admin/bookings').set('Authorization', `Bearer ${bLogin.body.token}`).expect(200);
    expect(list.body.total).toBe(0);
  });

  it('權限:會員 token 不可存取後台 API', async () => {
    await request(http).get('/api/admin/bookings').set('Authorization', `Bearer ${mToken}`).expect(401);
  });
});
