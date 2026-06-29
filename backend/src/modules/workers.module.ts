import {
  Body,
  Controller,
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
import { CurrentTenant, RequirePermissions } from '../common/decorators';
import { PERMISSIONS } from '../common/permissions';
import { pageParams, paginated } from '../common/pagination';

class WorkerDto {
  @IsString() name: string;
  @IsString() lineUserId: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsIn(['ACTIVE', 'INACTIVE']) status?: 'ACTIVE' | 'INACTIVE';
}

// 後台:外包師傅管理(綁定其 LINE userId,作為 Mock LINE 回報的身分依據)
@Controller('admin/workers')
@UseGuards(AdminAuthGuard)
class AdminWorkersController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.WORKER_VIEW)
  async list(
    @CurrentTenant() tenantId: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const where: any = {
      tenantId,
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { lineUserId: { contains: q } }] } : {}),
    };
    const pg = pageParams(page, pageSize);
    const [items, total] = await Promise.all([
      this.prisma.worker.findMany({ where, orderBy: { createdAt: 'asc' }, skip: pg.skip, take: pg.take }),
      this.prisma.worker.count({ where }),
    ]);
    return paginated(items, total, pg.page, pg.pageSize);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.WORKER_EDIT)
  create(@CurrentTenant() tenantId: string, @Body() dto: WorkerDto) {
    return this.prisma.worker.create({ data: { tenantId, ...dto } });
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.WORKER_EDIT)
  update(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: WorkerDto) {
    return this.prisma.worker.updateMany({ where: { id, tenantId }, data: dto });
  }
}

@Module({ controllers: [AdminWorkersController] })
export class WorkersModule {}
