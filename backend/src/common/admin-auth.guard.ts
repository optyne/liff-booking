import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { IS_PUBLIC, PERMISSIONS_KEY } from './decorators';
import { hasPermission } from './permissions';

/**
 * 後台守衛:驗證 admin / platform JWT,載入主體與權限,並設定 req.tenantId。
 * 同時負責 @RequirePermissions 的權限檢查。
 */
@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwt: JwtService,
    private prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const token = extractBearer(req);
    if (!token) throw new UnauthorizedException('缺少授權 token');

    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('token 無效或過期');
    }

    const required =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        ctx.getHandler(),
        ctx.getClass(),
      ]) || [];

    if (payload.kind === 'platform') {
      // 平台管理員擁有全部權限
      req.principal = { kind: 'platform', id: payload.sub };
      req.tenantId = req.headers['x-tenant-id'] || payload.tenantId || null;
      return true;
    }

    if (payload.kind !== 'admin') {
      throw new UnauthorizedException('非後台帳號');
    }

    const admin = await this.prisma.adminUser.findUnique({
      where: { id: payload.sub },
      include: { role: true },
    });
    if (!admin || admin.status !== 'ACTIVE') {
      throw new UnauthorizedException('帳號不存在或已停用');
    }

    const perms = (admin.role?.permissions as string[]) || [];
    req.principal = {
      kind: 'admin',
      id: admin.id,
      tenantId: admin.tenantId,
      roleId: admin.roleId,
      permissions: perms,
    };
    req.tenantId = admin.tenantId;

    for (const need of required) {
      if (!hasPermission(perms, need)) {
        throw new ForbiddenException(`缺少權限:${need}`);
      }
    }
    return true;
  }
}

export function extractBearer(req: any): string | null {
  const auth = req.headers?.authorization;
  if (!auth) return null;
  const [type, value] = auth.split(' ');
  return type === 'Bearer' && value ? value : null;
}
