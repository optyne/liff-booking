import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsArray, IsIn, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { CurrentTenant, RequirePermissions } from '../common/decorators';
import { PERMISSIONS } from '../common/permissions';
import { pageParams, paginated } from '../common/pagination';
import { InvoiceService } from '../integrations/invoice.service';
import { EmailService } from '../integrations/email.service';

class IssueInvoiceDto {
  @IsIn(['B2B', 'B2C']) type: 'B2B' | 'B2C';
  @IsOptional() @IsString() buyerName?: string;
  @IsOptional() @IsString() buyerTaxId?: string;
  @IsArray() items: { name: string; qty: number; price: number }[];
}
class UploadInvoiceDto {
  @IsString() fileUrl: string;
  @IsOptional() @IsString() invoiceNo?: string;
}

// 發票作業:開立(透過第三方)/ 手動上傳檔案 / 寄送 Email。
// 註:不含作廢/折讓,需自行至第三方平台處理(規格載明)。
@Controller('admin/invoices')
@UseGuards(AdminAuthGuard)
class AdminInvoicesController {
  constructor(
    private prisma: PrismaService,
    private invoiceSvc: InvoiceService,
    private email: EmailService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.INVOICE_VIEW)
  async list(
    @CurrentTenant() tenantId: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const where: any = { tenantId, ...(status ? { status: status as any } : {}) };
    const pg = pageParams(page, pageSize);
    const [items, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: { booking: { include: { member: true, service: true } } },
        orderBy: { createdAt: 'desc' },
        skip: pg.skip,
        take: pg.take,
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return paginated(items, total, pg.page, pg.pageSize);
  }

  // 透過第三方平台開立電子發票 → 更新狀態 → Email 寄送
  @Post(':bookingId/issue')
  @RequirePermissions(PERMISSIONS.INVOICE_EDIT)
  async issue(
    @CurrentTenant() tenantId: string,
    @Param('bookingId') bookingId: string,
    @Body() dto: IssueInvoiceDto,
  ) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, tenantId },
      include: { member: true, invoice: true },
    });
    if (!booking) throw new NotFoundException('找不到訂單');
    if (booking.invoice?.status === 'ISSUED') throw new BadRequestException('發票已開立');

    const result = await this.invoiceSvc.issue(tenantId, {
      type: dto.type,
      buyerName: dto.buyerName,
      buyerTaxId: dto.buyerTaxId,
      buyerEmail: booking.member.email || undefined,
      items: dto.items,
      orderNo: booking.orderNo,
    });

    const invoice = await this.prisma.invoice.upsert({
      where: { bookingId },
      create: {
        tenantId,
        bookingId,
        type: dto.type,
        status: 'ISSUED',
        invoiceNo: result.invoiceNo,
        buyerName: dto.buyerName,
        buyerTaxId: dto.buyerTaxId,
        items: dto.items,
        fileUrl: result.fileUrl,
        issuedAt: result.issuedAt,
      },
      update: {
        type: dto.type,
        status: 'ISSUED',
        invoiceNo: result.invoiceNo,
        buyerName: dto.buyerName,
        buyerTaxId: dto.buyerTaxId,
        items: dto.items,
        fileUrl: result.fileUrl,
        issuedAt: result.issuedAt,
      },
    });

    if (booking.member.email) {
      await this.email.send(tenantId, {
        to: booking.member.email,
        subject: `電子發票 - ${result.invoiceNo}`,
        html: `<p>您的電子發票已開立,發票號碼:${result.invoiceNo}</p>`,
      });
    }
    return invoice;
  }

  // 手動上傳發票檔(供查詢下載)
  @Post(':bookingId/upload')
  @RequirePermissions(PERMISSIONS.INVOICE_EDIT)
  async upload(
    @CurrentTenant() tenantId: string,
    @Param('bookingId') bookingId: string,
    @Body() dto: UploadInvoiceDto,
  ) {
    const booking = await this.prisma.booking.findFirst({ where: { id: bookingId, tenantId } });
    if (!booking) throw new NotFoundException('找不到訂單');
    return this.prisma.invoice.upsert({
      where: { bookingId },
      create: { tenantId, bookingId, status: 'ISSUED', fileUrl: dto.fileUrl, invoiceNo: dto.invoiceNo, issuedAt: new Date() },
      update: { status: 'ISSUED', fileUrl: dto.fileUrl, invoiceNo: dto.invoiceNo, issuedAt: new Date() },
    });
  }
}

@Module({ controllers: [AdminInvoicesController] })
export class InvoicesModule {}
