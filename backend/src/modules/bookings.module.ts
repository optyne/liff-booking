import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { IsArray, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { MemberAuthGuard } from '../common/member-auth.guard';
import { CurrentTenant, CurrentUser, RequirePermissions } from '../common/decorators';
import { PERMISSIONS } from '../common/permissions';
import { pageParams, paginated } from '../common/pagination';
import { ScheduleModule } from './schedule.module';
import { ScheduleService } from './schedule.service';
import { LineService } from '../integrations/line.service';
import { EmailService } from '../integrations/email.service';

class CreateBookingDto {
  @IsString() serviceId: string;
  @IsString() date: string; // YYYY-MM-DD
  @IsString() startTime: string; // "09:00"
  @IsOptional() @IsString() site?: string;
  @IsOptional() @IsString() note?: string;
}
class CancelDto {
  @IsOptional() @IsString() reason?: string;
}
class SignDto {
  @IsString() signatureUrl: string;
}
class OnsiteDto {
  @IsInt() @Min(0) adjustedAmount: number;
  @IsOptional() @IsString() volume?: string;
  @IsOptional() @IsArray() photos?: string[];
}
class AssignDto {
  @IsString() workerId: string;
}

function genOrderNo(dateStr: string): string {
  const ymd = dateStr.replace(/-/g, '');
  const rand = Math.floor(Math.random() * 1e6).toString().padStart(6, '0');
  return `B${ymd}${rand}`;
}

// ── 前台:線上預約 / 訂單查詢 ──
@Controller('liff/bookings')
@UseGuards(MemberAuthGuard)
class LiffBookingsController {
  constructor(
    private prisma: PrismaService,
    private schedule: ScheduleService,
    private line: LineService,
    private email: EmailService,
  ) {}

  @Post()
  async create(@CurrentUser() user: any, @CurrentTenant() tenantId: string, @Body() dto: CreateBookingDto) {
    const service = await this.prisma.service.findFirst({
      where: { id: dto.serviceId, tenantId, status: 'LISTED' },
    });
    if (!service) throw new BadRequestException('服務項目不存在或已下架');

    // 衝突檢查:同會員同時段重複預約阻擋
    const date = new Date(`${dto.date}T00:00:00.000Z`);
    const dup = await this.prisma.booking.findFirst({
      where: {
        tenantId,
        memberId: user.id,
        bookingDate: date,
        startTime: dto.startTime,
        status: { in: ['PENDING', 'CONFIRMED', 'COMPLETED'] },
      },
    });
    if (dup) throw new BadRequestException('您已預約此時段');

    // 名額檢查
    const check = await this.schedule.checkSlotBookable(tenantId, dto.date, dto.startTime);
    if (!check.ok) throw new BadRequestException(check.reason);

    const booking = await this.prisma.booking.create({
      data: {
        tenantId,
        orderNo: genOrderNo(dto.date),
        memberId: user.id,
        serviceId: service.id,
        bookingDate: date,
        startTime: dto.startTime,
        endTime: check.slot!.endTime,
        amount: service.price,
        site: dto.site,
        note: dto.note,
        volume: service.name,
        invoice: { create: { tenantId } }, // 預建發票紀錄(未開立)
      },
      include: { service: true },
    });

    // 通知(mock 寫 log;正式打 LINE / Email)
    const member = await this.prisma.member.findUnique({ where: { id: user.id } });
    const text = `【預約成功(待確認)】\n服務:${service.name}\n日期:${dto.date} ${dto.startTime}\n訂單:${booking.orderNo}`;
    await this.line.pushMessage(tenantId, member!.lineUserId, text);
    if (member?.email) {
      await this.email.send(tenantId, {
        to: member.email,
        subject: `預約成功通知 - ${booking.orderNo}`,
        html: `<p>${text.replace(/\n/g, '<br>')}</p>`,
      });
    }
    return booking;
  }

  @Get()
  list(@CurrentUser() user: any, @CurrentTenant() tenantId: string, @Query('status') status?: string) {
    return this.prisma.booking.findMany({
      where: { tenantId, memberId: user.id, ...(status ? { status: status as any } : {}) },
      include: { service: true, invoice: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Get(':id')
  async detail(@CurrentUser() user: any, @Param('id') id: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, memberId: user.id },
      include: { service: true, invoice: true },
    });
    if (!booking) throw new NotFoundException('找不到訂單');
    return booking;
  }

  // 取消預約(限待確認狀態)
  @Post(':id/cancel')
  async cancel(@CurrentUser() user: any, @Param('id') id: string) {
    const booking = await this.prisma.booking.findFirst({ where: { id, memberId: user.id } });
    if (!booking) throw new NotFoundException('找不到訂單');
    if (booking.status !== 'PENDING') throw new BadRequestException('僅「待確認」訂單可取消');
    return this.prisma.booking.update({ where: { id }, data: { status: 'CANCELLED' } });
  }

  // 現場線上簽收:客戶簽名 → 訂單完成
  @Post(':id/sign')
  async sign(@CurrentUser() user: any, @CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: SignDto) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, memberId: user.id },
      include: { member: true },
    });
    if (!booking) throw new NotFoundException('找不到訂單');
    if (booking.status !== 'CONFIRMED') throw new BadRequestException('僅「已確認」訂單可簽收');
    const updated = await this.prisma.booking.update({
      where: { id },
      data: { signatureUrl: dto.signatureUrl, status: 'COMPLETED' },
    });
    await this.line.pushMessage(tenantId, booking.member.lineUserId, `已完成簽收,感謝您的使用(訂單 ${booking.orderNo})`);
    return updated;
  }
}

// ── 後台:預約/訂單管理 ──
@Controller('admin/bookings')
@UseGuards(AdminAuthGuard)
class AdminBookingsController {
  constructor(
    private prisma: PrismaService,
    private line: LineService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.BOOKING_VIEW)
  async list(
    @CurrentTenant() tenantId: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const where: any = {
      tenantId,
      ...(status ? { status: status as any } : {}),
      ...(from || to
        ? {
            bookingDate: {
              ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
              ...(to ? { lte: new Date(`${to}T00:00:00.000Z`) } : {}),
            },
          }
        : {}),
      ...(q
        ? {
            OR: [
              { orderNo: { contains: q } },
              { member: { displayName: { contains: q, mode: 'insensitive' } } },
              { member: { phone: { contains: q } } },
            ],
          }
        : {}),
    };
    const pg = pageParams(page, pageSize);
    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        include: { service: true, member: true, invoice: true, assignee: true },
        orderBy: { createdAt: 'desc' },
        skip: pg.skip,
        take: pg.take,
      }),
      this.prisma.booking.count({ where }),
    ]);
    return paginated(items, total, pg.page, pg.pageSize);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.BOOKING_VIEW)
  detail(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.prisma.booking.findFirst({
      where: { id, tenantId },
      include: { service: true, member: true, invoice: true, assignee: true },
    });
  }

  @Post(':id/confirm')
  @RequirePermissions(PERMISSIONS.BOOKING_EDIT)
  confirm(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.transition(tenantId, id, 'CONFIRMED', '您的預約已確認');
  }

  @Post(':id/complete')
  @RequirePermissions(PERMISSIONS.BOOKING_EDIT)
  complete(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.transition(tenantId, id, 'COMPLETED', '您的預約已完成,感謝光臨');
  }

  // 取消預約(回補名額由動態計算自動處理)+ 推播通知會員
  @Post(':id/cancel')
  @RequirePermissions(PERMISSIONS.BOOKING_EDIT)
  cancel(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: CancelDto) {
    return this.transition(tenantId, id, 'CANCELLED', `您的預約已被取消${dto?.reason ? ':' + dto.reason : ''}`);
  }

  // 現場調價:依實際載運量調整金額,保留原預估金額供前台顯示劃線價
  @Post(':id/onsite')
  @RequirePermissions(PERMISSIONS.BOOKING_EDIT)
  async onsite(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: OnsiteDto) {
    const b = await this.prisma.booking.findFirst({ where: { id, tenantId }, include: { member: true } });
    if (!b) throw new NotFoundException('找不到訂單');
    const updated = await this.prisma.booking.update({
      where: { id },
      data: {
        originalAmount: b.originalAmount ?? b.amount, // 首次調整才記錄原價
        amount: dto.adjustedAmount,
        volume: dto.volume ?? b.volume,
        photos: dto.photos ?? (b.photos as any),
      },
    });
    if (dto.adjustedAmount !== b.amount) {
      await this.line.pushMessage(
        tenantId,
        b.member.lineUserId,
        `現場確認金額為 NT$${dto.adjustedAmount}(訂單 ${b.orderNo}),請於 LIFF 線上簽收`,
      );
    }
    return updated;
  }

  // 指派外包師傅(C1):指派後該師傅才能於 Mock LINE 回報此單
  @Post(':id/assign')
  @RequirePermissions(PERMISSIONS.BOOKING_EDIT)
  async assign(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: AssignDto) {
    const booking = await this.prisma.booking.findFirst({ where: { id, tenantId } });
    if (!booking) throw new NotFoundException('找不到訂單');
    if (['COMPLETED', 'CANCELLED'].includes(booking.status)) {
      throw new BadRequestException('已完成或已取消的訂單不可指派');
    }
    const worker = await this.prisma.worker.findFirst({
      where: { id: dto.workerId, tenantId, status: 'ACTIVE' },
    });
    if (!worker) throw new BadRequestException('師傅不存在或已停用');
    const updated = await this.prisma.booking.update({ where: { id }, data: { assigneeId: worker.id } });
    await this.line.pushMessage(tenantId, worker.lineUserId, `您有新的派工:訂單 ${booking.orderNo},請於現場完成後在 LINE 回報。`);
    return updated;
  }

  // 標記收款
  @Post(':id/pay')
  @RequirePermissions(PERMISSIONS.BOOKING_EDIT)
  async pay(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() body: { method: string }) {
    const b = await this.prisma.booking.findFirst({ where: { id, tenantId } });
    if (!b) throw new NotFoundException('找不到訂單');
    return this.prisma.booking.update({
      where: { id },
      data: { paymentStatus: 'PAID', paymentMethod: body?.method || '現場', paidAt: new Date() },
    });
  }

  // 匯出訂單(Excel 友善的 CSV,含 BOM)
  @Get('export/csv')
  @RequirePermissions(PERMISSIONS.BOOKING_VIEW)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="bookings.csv"')
  async export(@CurrentTenant() tenantId: string, @Res() res: any) {
    const rows = await this.prisma.booking.findMany({
      where: { tenantId },
      include: { service: true, member: true },
      orderBy: { createdAt: 'desc' },
    });
    const header = ['訂單編號', '會員', '服務項目', '預約日期', '時段', '金額', '訂單狀態', '收款狀態'];
    const lines = rows.map((b) =>
      [
        b.orderNo,
        b.member.displayName,
        b.service.name,
        b.bookingDate.toISOString().slice(0, 10),
        `${b.startTime}-${b.endTime}`,
        b.amount,
        b.status,
        b.paymentStatus,
      ].join(','),
    );
    res.send('﻿' + [header.join(','), ...lines].join('\n'));
  }

  private async transition(tenantId: string, id: string, status: any, notify: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { id, tenantId },
      include: { member: true },
    });
    if (!booking) throw new NotFoundException('找不到訂單');
    const updated = await this.prisma.booking.update({ where: { id }, data: { status } });
    await this.line.pushMessage(tenantId, booking.member.lineUserId, `${notify}(訂單 ${booking.orderNo})`);
    return updated;
  }
}

@Module({
  imports: [ScheduleModule],
  controllers: [LiffBookingsController, AdminBookingsController],
})
export class BookingsModule {}
