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
import { IsArray, IsBoolean, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthGuard } from '../common/admin-auth.guard';
import { MemberAuthGuard } from '../common/member-auth.guard';
import { CurrentTenant, RequirePermissions } from '../common/decorators';
import { PERMISSIONS } from '../common/permissions';
import { ScheduleService } from './schedule.service';

class TemplateDto {
  @IsInt() @Min(0) @Max(6) weekday: number;
  @IsString() startTime: string;
  @IsString() endTime: string;
  @IsInt() @Min(1) capacity: number;
  @IsOptional() @IsBoolean() enabled?: boolean;
}
class ExceptionDto {
  @IsString() date: string; // YYYY-MM-DD
  @IsBoolean() isClosed: boolean;
  @IsOptional() @IsArray() slots?: { startTime: string; endTime: string; capacity: number }[];
}

// ── 後台:班表設定 ──
@Controller('admin/schedule')
@UseGuards(AdminAuthGuard)
class AdminScheduleController {
  constructor(private prisma: PrismaService) {}

  @Get('templates')
  @RequirePermissions(PERMISSIONS.SCHEDULE_VIEW)
  templates(@CurrentTenant() tenantId: string) {
    return this.prisma.scheduleTemplate.findMany({
      where: { tenantId },
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }],
    });
  }

  @Post('templates')
  @RequirePermissions(PERMISSIONS.SCHEDULE_EDIT)
  createTemplate(@CurrentTenant() tenantId: string, @Body() dto: TemplateDto) {
    return this.prisma.scheduleTemplate.create({ data: { tenantId, ...dto } });
  }

  @Put('templates/:id')
  @RequirePermissions(PERMISSIONS.SCHEDULE_EDIT)
  updateTemplate(@CurrentTenant() tenantId: string, @Param('id') id: string, @Body() dto: TemplateDto) {
    return this.prisma.scheduleTemplate.updateMany({ where: { id, tenantId }, data: dto });
  }

  @Delete('templates/:id')
  @RequirePermissions(PERMISSIONS.SCHEDULE_EDIT)
  removeTemplate(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.prisma.scheduleTemplate.deleteMany({ where: { id, tenantId } });
  }

  @Get('exceptions')
  @RequirePermissions(PERMISSIONS.SCHEDULE_VIEW)
  exceptions(@CurrentTenant() tenantId: string) {
    return this.prisma.scheduleException.findMany({
      where: { tenantId },
      orderBy: { date: 'asc' },
    });
  }

  // 公休/特休/額外開放
  @Put('exceptions')
  @RequirePermissions(PERMISSIONS.SCHEDULE_EDIT)
  upsertException(@CurrentTenant() tenantId: string, @Body() dto: ExceptionDto) {
    const date = new Date(`${dto.date}T00:00:00.000Z`);
    return this.prisma.scheduleException.upsert({
      where: { tenantId_date: { tenantId, date } },
      create: { tenantId, date, isClosed: dto.isClosed, slots: dto.slots || [] },
      update: { isClosed: dto.isClosed, slots: dto.slots || [] },
    });
  }

  @Delete('exceptions/:id')
  @RequirePermissions(PERMISSIONS.SCHEDULE_EDIT)
  removeException(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.prisma.scheduleException.deleteMany({ where: { id, tenantId } });
  }
}

// ── 前台:可預約時段查詢(依班表與剩餘名額動態顯示)──
@Controller('liff/schedule')
@UseGuards(MemberAuthGuard)
class LiffScheduleController {
  constructor(private schedule: ScheduleService) {}

  @Get('availability')
  availability(@CurrentTenant() tenantId: string, @Query('date') date: string) {
    return this.schedule.availability(tenantId, date);
  }
}

@Module({
  controllers: [AdminScheduleController, LiffScheduleController],
  providers: [ScheduleService],
  exports: [ScheduleService],
})
export class ScheduleModule {}
