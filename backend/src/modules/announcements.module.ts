import {
  Body,
  Controller,
  Delete,
  Get,
  Module,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { CurrentTenant, Public, RequirePermissions } from '../common/decorators';
import { PERMISSIONS } from '../common/permissions';
import { pageParams, paginated } from '../common/pagination';

class AnnouncementDto {
  @IsString() title: string;
  @IsString() content: string;
  @IsString() publishDate: string;
  @IsOptional() @IsIn(['ACTIVE', 'INACTIVE']) status?: 'ACTIVE' | 'INACTIVE';
}

// ── 後台:公告管理 ──
@Controller('admin/announcements')
@UseGuards(AdminAuthGuard)
class AdminAnnouncementsController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENT_VIEW)
  async list(
    @CurrentTenant() tenantId: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const where: any = { tenantId, ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}) };
    const pg = pageParams(page, pageSize);
    const [items, total] = await Promise.all([
      this.prisma.announcement.findMany({ where, orderBy: { publishDate: 'desc' }, skip: pg.skip, take: pg.take }),
      this.prisma.announcement.count({ where }),
    ]);
    return paginated(items, total, pg.page, pg.pageSize);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENT_EDIT)
  create(@CurrentTenant() tenantId: string, @Body() dto: AnnouncementDto) {
    return this.prisma.announcement.create({
      data: { tenantId, ...dto, publishDate: new Date(dto.publishDate) },
    });
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENT_EDIT)
  update(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: AnnouncementDto) {
    return this.prisma.announcement.updateMany({
      where: { id, tenantId },
      data: { ...dto, publishDate: new Date(dto.publishDate) },
    });
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.ANNOUNCEMENT_EDIT)
  remove(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.prisma.announcement.deleteMany({ where: { id, tenantId } });
  }
}

// ── 前台:首頁公告查詢 ──
@Controller('liff/announcements')
class LiffAnnouncementsController {
  constructor(private prisma: PrismaService) {}

  @Public()
  @Get(':slug')
  async bySlug(@Param('slug') slug: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) return [];
    return this.prisma.announcement.findMany({
      where: { tenantId: tenant.id, status: 'ACTIVE' },
      orderBy: { publishDate: 'desc' },
      take: 20,
    });
  }
}

@Module({ controllers: [AdminAnnouncementsController, LiffAnnouncementsController] })
export class AnnouncementsModule {}
