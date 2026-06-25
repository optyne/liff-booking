import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsOptional, IsString } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { CurrentTenant, RequirePermissions } from '../common/decorators';
import { PERMISSIONS } from '../common/permissions';
import { pageParams, paginated } from '../common/pagination';

class CreateStaffDto {
  @IsString() name: string;
  @IsString() account: string;
  @IsString() password: string;
  @IsString() roleId: string;
}
class UpdateStaffDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() roleId?: string;
  @IsOptional() @IsString() password?: string;
  @IsOptional() @IsIn(['ACTIVE', 'INACTIVE']) status?: 'ACTIVE' | 'INACTIVE';
}

@Controller('admin/staff')
@UseGuards(AdminAuthGuard)
class StaffController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.STAFF_VIEW)
  async list(
    @CurrentTenant() tenantId: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const where: any = {
      tenantId,
      ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { account: { contains: q } }] } : {}),
    };
    const pg = pageParams(page, pageSize);
    const [rows, total] = await Promise.all([
      this.prisma.adminUser.findMany({ where, include: { role: true }, orderBy: { createdAt: 'asc' }, skip: pg.skip, take: pg.take }),
      this.prisma.adminUser.count({ where }),
    ]);
    return paginated(rows.map(({ passwordHash, ...r }) => r), total, pg.page, pg.pageSize);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.STAFF_EDIT)
  async create(@CurrentTenant() tenantId: string, @Body() dto: CreateStaffDto) {
    const { password, ...rest } = dto;
    const row = await this.prisma.adminUser.create({
      data: { tenantId, ...rest, passwordHash: await bcrypt.hash(password, 10) },
    });
    const { passwordHash, ...safe } = row;
    return safe;
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.STAFF_EDIT)
  async update(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: UpdateStaffDto) {
    const { password, ...rest } = dto;
    const data: any = { ...rest };
    if (password) data.passwordHash = await bcrypt.hash(password, 10);
    await this.prisma.adminUser.updateMany({ where: { id, tenantId }, data });
    return { ok: true };
  }

  // 解鎖(登入失敗鎖定後)
  @Patch(':id/unlock')
  @RequirePermissions(PERMISSIONS.STAFF_EDIT)
  unlock(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.prisma.adminUser.updateMany({
      where: { id, tenantId },
      data: { loginFailCount: 0, lockedUntil: null },
    });
  }
}

@Module({ controllers: [StaffController] })
export class StaffModule {}
