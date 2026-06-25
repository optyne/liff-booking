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
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { MemberAuthGuard } from '../common/member-auth.guard';
import { CurrentTenant, RequirePermissions } from '../common/decorators';
import { PERMISSIONS } from '../common/permissions';
import { pageParams, paginated } from '../common/pagination';

class ServiceDto {
  @IsString() name: string;
  @IsOptional() @IsString() description?: string;
  @IsInt() @Min(1) durationMin: number;
  @IsInt() @Min(0) price: number;
  @IsInt() @Min(1) capacity: number;
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsIn(['LISTED', 'UNLISTED']) status?: 'LISTED' | 'UNLISTED';
  @IsOptional() @IsString() imageUrl?: string;
}

// ── 後台:服務項目管理 ──
@Controller('admin/services')
@UseGuards(AdminAuthGuard)
class AdminServicesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.SERVICE_VIEW)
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
      ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
    };
    const pg = pageParams(page, pageSize);
    const [items, total] = await Promise.all([
      this.prisma.service.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }], skip: pg.skip, take: pg.take }),
      this.prisma.service.count({ where }),
    ]);
    return paginated(items, total, pg.page, pg.pageSize);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.SERVICE_EDIT)
  create(@CurrentTenant() tenantId: string, @Body() dto: ServiceDto) {
    return this.prisma.service.create({ data: { tenantId, ...dto } });
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.SERVICE_EDIT)
  update(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: ServiceDto) {
    return this.prisma.service.updateMany({ where: { id, tenantId }, data: dto });
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.SERVICE_EDIT)
  remove(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.prisma.service.deleteMany({ where: { id, tenantId } });
  }
}

// ── 前台:可預約服務項目(僅上架)──
@Controller('liff/services')
@UseGuards(MemberAuthGuard)
class LiffServicesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list(@CurrentTenant() tenantId: string) {
    return this.prisma.service.findMany({
      where: { tenantId, status: 'LISTED' },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }
}

@Module({ controllers: [AdminServicesController, LiffServicesController] })
export class ServicesModule {}
