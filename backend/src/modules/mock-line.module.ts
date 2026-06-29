import { Body, Controller, Get, Module, Post, Query } from '@nestjs/common';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { Public } from '../common/decorators';
import { LineService } from '../integrations/line.service';

/**
 * Mock LINE 派工/回報介面(模擬 LINE 官方帳號 webhook)。
 *
 * 真實環境會是 LINE Messaging API 的 webhook(需驗 x-line-signature),
 * 此處以公開端點模擬「外包師傅在 LINE 傳訊息+照片 → 系統自動辨識結案」。
 *
 * 多重確認(對應稽核結論,避免可偽造結案):
 *  1. 身分綁定:lineUserId 必須反查到後台預先建立且 ACTIVE 的 Worker(不可自報)。
 *  2. 任務綁定:回報必須對應到「指派給該師傅、且狀態為已確認」的訂單。
 *  3. 完工佐證:必須附至少一張完工照片才可結案。
 */
class WebhookDto {
  @IsString() tenantSlug: string;
  @IsString() lineUserId: string;
  @IsOptional() @IsString() text?: string;
  @IsOptional() @IsArray() images?: string[]; // 完工照片(dataURL 或 url)
}

@Controller('mock-line')
class MockLineController {
  constructor(
    private prisma: PrismaService,
    private line: LineService,
  ) {}

  // demo 用:列出該店家可選的師傅(真實 LINE 由聊天身分決定,此處方便切換測試)
  @Public()
  @Get('workers')
  async workers(@Query('tenantSlug') tenantSlug: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) return [];
    const ws = await this.prisma.worker.findMany({
      where: { tenantId: tenant.id, status: 'ACTIVE' },
      select: { id: true, name: true, lineUserId: true },
      orderBy: { createdAt: 'asc' },
    });
    return ws;
  }

  // 師傅的派工任務(指派給他、待回報的已確認訂單 + 近期已完成)
  @Public()
  @Get('tasks')
  async tasks(@Query('tenantSlug') tenantSlug: string, @Query('lineUserId') lineUserId: string) {
    const ctx = await this.resolve(tenantSlug, lineUserId);
    if (!ctx.ok) return { worker: null, pending: [], done: [], message: ctx.message };
    const where = { tenantId: ctx.tenant.id, assigneeId: ctx.worker.id };
    const [pending, done] = await Promise.all([
      this.prisma.booking.findMany({
        where: { ...where, status: 'CONFIRMED' },
        include: { service: true, member: true },
        orderBy: { bookingDate: 'asc' },
      }),
      this.prisma.booking.findMany({
        where: { ...where, status: 'COMPLETED' },
        include: { service: true },
        orderBy: { updatedAt: 'desc' },
        take: 5,
      }),
    ]);
    return { worker: { id: ctx.worker.id, name: ctx.worker.name }, pending, done };
  }

  // webhook:師傅傳訊息(+照片)→ 多重確認 → 結案
  @Public()
  @Post('webhook')
  async webhook(@Body() dto: WebhookDto) {
    const ctx = await this.resolve(dto.tenantSlug, dto.lineUserId);
    if (!ctx.ok) return { ok: false, reply: ctx.message };

    // 2. 任務綁定:解析訂單編號,或取唯一一筆待回報任務
    const orderNo = (dto.text || '').match(/B\d{6,}/i)?.[0]?.toUpperCase();
    let booking;
    if (orderNo) {
      booking = await this.prisma.booking.findFirst({
        where: { tenantId: ctx.tenant.id, orderNo, assigneeId: ctx.worker.id },
        include: { member: true, service: true },
      });
      if (!booking) {
        return { ok: false, reply: `查無指派給您的訂單 ${orderNo},請確認編號或聯繫調度。` };
      }
    } else {
      const pending = await this.prisma.booking.findMany({
        where: { tenantId: ctx.tenant.id, assigneeId: ctx.worker.id, status: 'CONFIRMED' },
        include: { member: true, service: true },
      });
      if (pending.length === 0) return { ok: false, reply: '目前沒有待您回報的任務。' };
      if (pending.length > 1) {
        const list = pending.map((b) => b.orderNo).join('、');
        return { ok: false, reply: `您有多筆任務(${list}),請在訊息中註明訂單編號,例如「${pending[0].orderNo} 已完成」。` };
      }
      booking = pending[0];
    }

    if (booking.status !== 'CONFIRMED') {
      return { ok: false, reply: `訂單 ${booking.orderNo} 目前狀態為「${statusLabel(booking.status)}」,無法回報結案。` };
    }

    // 3. 完工佐證:必須附至少一張照片
    const images = (dto.images || []).filter(Boolean);
    if (images.length === 0) {
      return { ok: false, reply: `已收到 ${booking.orderNo} 的訊息,請再附上至少一張完工照片才能結案。` };
    }

    const updated = await this.prisma.booking.update({
      where: { id: booking.id },
      data: { photos: images, status: 'COMPLETED', completedVia: 'WORKER_LINE' },
      include: { service: true },
    });

    // 通知客戶(mock LINE push)
    await this.line.pushMessage(
      ctx.tenant.id,
      booking.member.lineUserId,
      `您的清運訂單 ${booking.orderNo} 已完成,感謝您的使用!`,
    );

    return {
      ok: true,
      reply: `✅ 已收到 ${booking.orderNo}(${updated.service.name})的完工回報,共 ${images.length} 張照片,任務已結案。辛苦了!`,
      booking: { id: updated.id, orderNo: updated.orderNo, status: updated.status },
    };
  }

  // 身分綁定:lineUserId → 已綁定且 ACTIVE 的 Worker
  private async resolve(tenantSlug: string, lineUserId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant) return { ok: false as const, message: '店家不存在。' };
    if (!lineUserId) return { ok: false as const, message: '缺少 LINE 身分。' };
    const worker = await this.prisma.worker.findUnique({
      where: { tenantId_lineUserId: { tenantId: tenant.id, lineUserId } },
    });
    if (!worker || worker.status !== 'ACTIVE') {
      return { ok: false as const, message: '您的 LINE 尚未綁定為本店師傅,或已停用,無法回報。請聯繫調度人員。' };
    }
    return { ok: true as const, tenant, worker };
  }
}

function statusLabel(s: string) {
  return { PENDING: '待確認', CONFIRMED: '已確認', COMPLETED: '已完成', CANCELLED: '已取消' }[s] || s;
}

@Module({ controllers: [MockLineController] })
export class MockLineModule {}
