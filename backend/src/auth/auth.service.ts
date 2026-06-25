import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { LineService } from '../integrations/line.service';

const MAX_FAIL = 5; // 連續失敗 N 次鎖定

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private line: LineService,
  ) {}

  // ── 平台管理員登入 ──────────────────────────
  async platformLogin(account: string, password: string) {
    const admin = await this.prisma.platformAdmin.findUnique({ where: { account } });
    if (!admin || admin.status !== 'ACTIVE') {
      throw new UnauthorizedException('帳號或密碼錯誤');
    }
    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) throw new UnauthorizedException('帳號或密碼錯誤');
    const token = await this.jwt.signAsync({ kind: 'platform', sub: admin.id });
    return { token, profile: { id: admin.id, name: admin.name, kind: 'platform' } };
  }

  // ── 後台人員登入(含失敗鎖定)────────────────
  async adminLogin(tenantSlug: string, account: string, password: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { slug: tenantSlug } });
    if (!tenant || tenant.status !== 'ACTIVE') {
      throw new UnauthorizedException('店家不存在或已停用');
    }
    const admin = await this.prisma.adminUser.findUnique({
      where: { tenantId_account: { tenantId: tenant.id, account } },
      include: { role: true },
    });
    if (!admin) throw new UnauthorizedException('帳號或密碼錯誤');
    if (admin.status !== 'ACTIVE') throw new UnauthorizedException('帳號已停用');
    if (admin.lockedUntil && admin.lockedUntil > new Date()) {
      throw new UnauthorizedException('帳號已鎖定,請聯繫管理員解鎖');
    }

    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) {
      const fail = admin.loginFailCount + 1;
      await this.prisma.adminUser.update({
        where: { id: admin.id },
        data: {
          loginFailCount: fail,
          lockedUntil: fail >= MAX_FAIL ? new Date(Date.now() + 30 * 60 * 1000) : null,
        },
      });
      throw new UnauthorizedException(
        fail >= MAX_FAIL ? '連續失敗已鎖定帳號' : '帳號或密碼錯誤',
      );
    }

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: { loginFailCount: 0, lockedUntil: null },
    });
    const token = await this.jwt.signAsync({
      kind: 'admin',
      sub: admin.id,
      tenantId: admin.tenantId,
    });
    return {
      token,
      profile: {
        id: admin.id,
        name: admin.name,
        tenantId: admin.tenantId,
        tenantSlug: tenant.slug,
        role: admin.role?.name,
        permissions: (admin.role?.permissions as string[]) || [],
      },
    };
  }

  // ── LIFF 登入:驗證 LINE 身分,判斷是否首次 ────
  async liffLogin(params: {
    tenantSlug: string;
    lineUserId?: string;
    idToken?: string;
    displayName?: string;
    pictureUrl?: string;
  }) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { slug: params.tenantSlug },
    });
    if (!tenant || tenant.status !== 'ACTIVE') {
      throw new BadRequestException('店家不存在或已停用');
    }

    // 由 LineService 依租戶設定 / 全域模式取得可信任的 LINE 身分
    const profile = await this.line.resolveIdentity(tenant.id, {
      lineUserId: params.lineUserId,
      idToken: params.idToken,
      displayName: params.displayName,
      pictureUrl: params.pictureUrl,
    });

    const member = await this.prisma.member.findUnique({
      where: { tenantId_lineUserId: { tenantId: tenant.id, lineUserId: profile.lineUserId } },
    });

    if (member && member.status === 'ACTIVE') {
      const token = await this.signMember(member.id);
      return { needProfile: false, token, member, lineProfile: profile };
    }
    if (member && member.status !== 'ACTIVE') {
      throw new UnauthorizedException('會員已停用,請聯繫店家');
    }

    // 首次登入:發 register token,導向會員資料補填頁
    const registerToken = await this.jwt.signAsync(
      { kind: 'register', tenantId: tenant.id, lineUserId: profile.lineUserId },
      { expiresIn: '30m' },
    );
    return { needProfile: true, registerToken, lineProfile: profile, tenantId: tenant.id };
  }

  // ── 會員資料補填 → 建立會員 → 發 member token ──
  async registerMember(
    registerToken: string,
    data: {
      nickname?: string;
      phone: string;
      email: string;
      displayName: string;
      agree: boolean;
      memberType?: 'PERSON' | 'COMPANY';
      companyName?: string;
      taxId?: string;
    },
  ) {
    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(registerToken);
    } catch {
      throw new UnauthorizedException('註冊 token 無效或過期,請重新進入');
    }
    if (payload.kind !== 'register') throw new UnauthorizedException('token 類型錯誤');
    if (!data.agree) throw new BadRequestException('需同意服務條款與隱私權政策');

    // Email 唯一性檢查(同租戶)
    const dup = await this.prisma.member.findFirst({
      where: { tenantId: payload.tenantId, email: data.email },
    });
    if (dup) throw new BadRequestException('此 Email 已被使用');

    const member = await this.prisma.member.create({
      data: {
        tenantId: payload.tenantId,
        lineUserId: payload.lineUserId,
        displayName: data.displayName,
        nickname: data.nickname,
        memberType: data.memberType || 'PERSON',
        companyName: data.memberType === 'COMPANY' ? data.companyName : null,
        taxId: data.memberType === 'COMPANY' ? data.taxId : null,
        phone: data.phone,
        email: data.email,
      },
    });
    const token = await this.signMember(member.id);
    return { token, member };
  }

  private signMember(memberId: string) {
    return this.jwt.signAsync({ kind: 'member', sub: memberId });
  }
}
