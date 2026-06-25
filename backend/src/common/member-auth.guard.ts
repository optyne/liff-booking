import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { extractBearer } from './admin-auth.guard';

/**
 * 前台 LIFF 會員守衛:驗證 member JWT,載入會員並設定 req.tenantId。
 * 停用會員 (status != ACTIVE) 直接擋下,符合「停用後無法再透過 LIFF 預約/查詢」。
 */
@Injectable()
export class MemberAuthGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    private prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const token = extractBearer(req);
    if (!token) throw new UnauthorizedException('缺少授權 token');

    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('token 無效或過期');
    }
    if (payload.kind !== 'member') throw new UnauthorizedException('非會員帳號');

    const member = await this.prisma.member.findUnique({
      where: { id: payload.sub },
    });
    if (!member) throw new UnauthorizedException('會員不存在');
    if (member.status !== 'ACTIVE') {
      throw new ForbiddenException('會員已停用,請聯繫店家');
    }

    req.principal = { kind: 'member', id: member.id, tenantId: member.tenantId };
    req.tenantId = member.tenantId;
    return true;
  }
}
