import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { PlatformGuard } from '../common/platform.guard';
import { ALL_PERMISSIONS } from '../common/permissions';

class CreateTenantDto {
  @IsString() slug: string;
  @IsString() name: string;
  @IsString() adminAccount: string;
  @IsString() adminPassword: string;
  @IsOptional() @IsString() adminName?: string;
}
class UpdateTenantDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() status?: 'ACTIVE' | 'INACTIVE';
}

export async function bootstrapTenant(
  prisma: PrismaService,
  dto: { slug: string; name: string; adminAccount: string; adminPassword: string; adminName?: string },
) {
  const tenant = await prisma.tenant.create({ data: { slug: dto.slug, name: dto.name } });
  // 前台內容、三個第三方設定(預設 mock)、管理員角色、管理員帳號
  await prisma.tenantContent.create({ data: { tenantId: tenant.id } });
  await prisma.tenantIntegration.createMany({
    data: (['LINE', 'EMAIL', 'INVOICE'] as const).map((kind) => ({
      tenantId: tenant.id,
      kind,
    })),
  });
  const role = await prisma.role.create({
    data: { tenantId: tenant.id, name: '管理員', permissions: ALL_PERMISSIONS },
  });
  await prisma.adminUser.create({
    data: {
      tenantId: tenant.id,
      roleId: role.id,
      name: dto.adminName || dto.adminAccount,
      account: dto.adminAccount,
      passwordHash: await bcrypt.hash(dto.adminPassword, 10),
    },
  });
  return tenant;
}

@Controller('platform/tenants')
@UseGuards(AdminAuthGuard, PlatformGuard)
class PlatformTenantController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list() {
    return this.prisma.tenant.findMany({ orderBy: { createdAt: 'desc' } });
  }

  @Post()
  create(@Body() dto: CreateTenantDto) {
    return bootstrapTenant(this.prisma, dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateTenantDto) {
    return this.prisma.tenant.update({ where: { id }, data: dto });
  }
}

@Module({ controllers: [PlatformTenantController] })
export class TenantsModule {}
