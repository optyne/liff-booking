import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

/** 用於平台層端點:必須是平台管理員(須與 AdminAuthGuard 一起掛,後者已驗證 token) */
@Injectable()
export class PlatformGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    if (req.principal?.kind !== 'platform') {
      throw new ForbiddenException('僅限平台管理員');
    }
    return true;
  }
}
