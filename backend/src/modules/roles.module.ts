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
import { IsArray, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { CurrentTenant, Public, RequirePermissions } from '../common/decorators';
import { PERMISSIONS, PERMISSION_MODULES } from '../common/permissions';

class RoleDto {
  @IsString() name: string;
  @IsArray() permissions: string[];
}

@Controller('admin/roles')
@UseGuards(AdminAuthGuard)
class RolesController {
  constructor(private prisma: PrismaService) {}

  // 供角色設定畫面列舉可選權限模組
  @Public()
  @Get('permission-modules')
  modules() {
    return PERMISSION_MODULES;
  }

  @Get()
  @RequirePermissions(PERMISSIONS.ROLE_VIEW)
  list(@CurrentTenant() tenantId: string, @Query('q') q?: string) {
    return this.prisma.role.findMany({
      where: { tenantId, ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}) },
      orderBy: { createdAt: 'asc' },
    });
  }

  @Post()
  @RequirePermissions(PERMISSIONS.ROLE_EDIT)
  create(@CurrentTenant() tenantId: string, @Body() dto: RoleDto) {
    return this.prisma.role.create({ data: { tenantId, ...dto } });
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.ROLE_EDIT)
  update(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: RoleDto) {
    return this.prisma.role.updateMany({ where: { id, tenantId }, data: dto });
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.ROLE_EDIT)
  remove(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.prisma.role.deleteMany({ where: { id, tenantId } });
  }
}

@Module({ controllers: [RolesController] })
export class RolesModule {}
