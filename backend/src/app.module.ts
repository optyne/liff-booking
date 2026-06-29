import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from './prisma/prisma.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { AuthModule } from './auth/auth.module';
import { TenantsModule } from './modules/tenants.module';
import { SettingsModule } from './modules/settings.module';
import { RolesModule } from './modules/roles.module';
import { StaffModule } from './modules/staff.module';
import { MembersModule } from './modules/members.module';
import { ServicesModule } from './modules/services.module';
import { ScheduleModule } from './modules/schedule.module';
import { BookingsModule } from './modules/bookings.module';
import { InvoicesModule } from './modules/invoices.module';
import { AnnouncementsModule } from './modules/announcements.module';
import { UploadModule } from './modules/upload.module';
import { WorkersModule } from './modules/workers.module';
import { MockLineModule } from './modules/mock-line.module';
import { HealthController } from './common/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'change-me-in-production',
      signOptions: { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
    }),
    PrismaModule,
    IntegrationsModule,
    AuthModule,
    TenantsModule,
    SettingsModule,
    RolesModule,
    StaffModule,
    MembersModule,
    ServicesModule,
    ScheduleModule,
    BookingsModule,
    InvoicesModule,
    AnnouncementsModule,
    UploadModule,
    WorkersModule,
    MockLineModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
