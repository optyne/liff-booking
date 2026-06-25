import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { BadRequestException } from '@nestjs/common';
import { IsEmail, IsIn, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { MemberAuthGuard } from '../common/member-auth.guard';
import { CurrentTenant, CurrentUser, RequirePermissions } from '../common/decorators';
import { PERMISSIONS } from '../common/permissions';
import { pageParams, paginated } from '../common/pagination';

class AdminUpdateMemberDto {
  @IsOptional() @IsString() nickname?: string;
  @IsOptional() @IsIn(['PERSON', 'COMPANY']) memberType?: 'PERSON' | 'COMPANY';
  @IsOptional() @IsString() companyName?: string;
  @IsOptional() @IsString() taxId?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsIn(['ACTIVE', 'INACTIVE']) status?: 'ACTIVE' | 'INACTIVE';
}
class MemberSelfUpdateDto {
  @IsOptional() @IsString() nickname?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsEmail() email?: string;
}

// ── 後台:會員管理 ──
@Controller('admin/members')
@UseGuards(AdminAuthGuard)
class AdminMembersController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.MEMBER_VIEW)
  async list(
    @CurrentTenant() tenantId: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const where: any = {
      tenantId,
      ...(status ? { status: status as any } : {}),
      ...(q
        ? {
            OR: [
              { displayName: { contains: q, mode: 'insensitive' } },
              { nickname: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const pg = pageParams(page, pageSize);
    const [items, total] = await Promise.all([
      this.prisma.member.findMany({ where, orderBy: { createdAt: 'desc' }, skip: pg.skip, take: pg.take }),
      this.prisma.member.count({ where }),
    ]);
    return paginated(items, total, pg.page, pg.pageSize);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.MEMBER_VIEW)
  detail(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.prisma.member.findFirst({ where: { id, tenantId } });
  }

  // 會員預約紀錄(僅檢視)
  @Get(':id/bookings')
  @RequirePermissions(PERMISSIONS.MEMBER_VIEW)
  bookings(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.prisma.booking.findMany({
      where: { tenantId, memberId: id },
      include: { service: true, invoice: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.MEMBER_EDIT)
  update(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: AdminUpdateMemberDto) {
    return this.prisma.member.updateMany({ where: { id, tenantId }, data: dto });
  }
}

// ── 前台:會員中心 ──
@Controller('liff/me')
@UseGuards(MemberAuthGuard)
class MemberSelfController {
  constructor(private prisma: PrismaService) {}

  @Get()
  me(@CurrentUser() user: any) {
    return this.prisma.member.findUnique({ where: { id: user.id } });
  }

  @Put()
  async update(@CurrentUser() user: any, @Body() dto: MemberSelfUpdateDto) {
    if (dto.email) {
      const dup = await this.prisma.member.findFirst({
        where: { tenantId: user.tenantId, email: dto.email, id: { not: user.id } },
      });
      if (dup) throw new BadRequestException('此 Email 已被使用');
    }
    return this.prisma.member.update({ where: { id: user.id }, data: dto });
  }
}

@Module({ controllers: [AdminMembersController, MemberSelfController] })
export class MembersModule {}
