import {
  Body,
  Controller,
  Get,
  Module,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsObject, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { CurrentTenant, Public, RequirePermissions } from '../common/decorators';
import { PERMISSIONS } from '../common/permissions';

class IntegrationDto {
  @IsString() provider: string;
  @IsBoolean() enabled: boolean;
  @IsObject() config: Record<string, any>;
}
class ContentDto {
  @IsOptional() banners?: any[];
  @IsOptional() @IsString() mainVisualUrl?: string;
  @IsOptional() @IsString() termsContent?: string;
  @IsOptional() @IsString() privacyContent?: string;
}

// ── 後台:第三方串接設定 + 前台內容設定 ──
@Controller('admin/settings')
@UseGuards(AdminAuthGuard)
class AdminSettingsController {
  constructor(private prisma: PrismaService) {}

  @Get('tenant')
  tenant(@CurrentTenant() tenantId: string) {
    return this.prisma.tenant.findUnique({ where: { id: tenantId } });
  }

  @Get('integrations')
  @RequirePermissions(PERMISSIONS.INTEGRATION_VIEW)
  integrations(@CurrentTenant() tenantId: string) {
    return this.prisma.tenantIntegration.findMany({ where: { tenantId } });
  }

  @Put('integrations/:kind')
  @RequirePermissions(PERMISSIONS.INTEGRATION_EDIT)
  upsertIntegration(
    @CurrentTenant() tenantId: string,
    @Param('kind') kind: 'LINE' | 'EMAIL' | 'INVOICE',
    @Body() dto: IntegrationDto,
  ) {
    return this.prisma.tenantIntegration.upsert({
      where: { tenantId_kind: { tenantId, kind } },
      create: { tenantId, kind, ...dto },
      update: dto,
    });
  }

  @Get('content')
  @RequirePermissions(PERMISSIONS.CONTENT_VIEW)
  content(@CurrentTenant() tenantId: string) {
    return this.prisma.tenantContent.findUnique({ where: { tenantId } });
  }

  @Put('content')
  @RequirePermissions(PERMISSIONS.CONTENT_EDIT)
  updateContent(@CurrentTenant() tenantId: string, @Body() dto: ContentDto) {
    return this.prisma.tenantContent.upsert({
      where: { tenantId },
      create: { tenantId, ...dto },
      update: dto,
    });
  }
}

// ── 前台:取得公開內容(Banner / 主視覺 / 條款)──
@Controller('liff/content')
class LiffContentController {
  constructor(private prisma: PrismaService) {}

  @Public()
  @Get(':slug')
  async bySlug(@Param('slug') slug: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) return null;
    const content = await this.prisma.tenantContent.findUnique({
      where: { tenantId: tenant.id },
    });
    return { tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug }, content };
  }
}

@Module({ controllers: [AdminSettingsController, LiffContentController] })
export class SettingsModule {}
