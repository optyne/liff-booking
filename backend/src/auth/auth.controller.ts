import { Body, Controller, Post } from '@nestjs/common';
import { Public } from '../common/decorators';
import { AuthService } from './auth.service';
import {
  AdminLoginDto,
  LiffLoginDto,
  PlatformLoginDto,
  RegisterMemberDto,
} from './dto';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Post('platform/login')
  platformLogin(@Body() dto: PlatformLoginDto) {
    return this.auth.platformLogin(dto.account, dto.password);
  }

  @Public()
  @Post('admin/login')
  adminLogin(@Body() dto: AdminLoginDto) {
    return this.auth.adminLogin(dto.tenantSlug, dto.account, dto.password);
  }

  @Public()
  @Post('liff/login')
  liffLogin(@Body() dto: LiffLoginDto) {
    return this.auth.liffLogin(dto);
  }

  @Public()
  @Post('liff/register')
  register(@Body() dto: RegisterMemberDto) {
    return this.auth.registerMember(dto.registerToken, dto);
  }
}
