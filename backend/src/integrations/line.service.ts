import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface LineIdentity {
  lineUserId: string;
  displayName: string;
  pictureUrl?: string;
}

/**
 * LINE 串接 Adapter。
 * - mock 模式(LIFF_VERIFY_MODE=mock 或租戶未啟用 LINE):直接信任前端帶來的 lineUserId。
 * - line 模式:用租戶設定的 channelId 驗證 id_token、用 channelAccessToken 推播。
 * 租戶設定(後台「第三方串接設定」JSON):
 *   { "channelId": "...", "channelSecret": "...", "liffId": "...", "channelAccessToken": "..." }
 */
@Injectable()
export class LineService {
  private readonly logger = new Logger(LineService.name);

  constructor(private prisma: PrismaService) {}

  private async config(tenantId: string) {
    const row = await this.prisma.tenantIntegration.findUnique({
      where: { tenantId_kind: { tenantId, kind: 'LINE' } },
    });
    const globalMock = (process.env.LIFF_VERIFY_MODE || 'mock') === 'mock';
    const useMock = globalMock || !row?.enabled || row?.provider === 'MOCK';
    return { useMock, config: (row?.config as any) || {} };
  }

  /** 解析並信任 LINE 身分 */
  async resolveIdentity(
    tenantId: string,
    input: { lineUserId?: string; idToken?: string; displayName?: string; pictureUrl?: string },
  ): Promise<LineIdentity> {
    const { useMock, config } = await this.config(tenantId);

    if (useMock) {
      if (!input.lineUserId) {
        throw new BadRequestException('mock 模式需帶 lineUserId');
      }
      return {
        lineUserId: input.lineUserId,
        displayName: input.displayName || `LINE使用者-${input.lineUserId.slice(-4)}`,
        pictureUrl: input.pictureUrl,
      };
    }

    // ── 正式模式:用 LINE Verify API 驗證 id_token ──
    if (!input.idToken) throw new BadRequestException('正式模式需帶 idToken');
    if (!config.channelId) {
      throw new BadRequestException('尚未設定 LINE channelId(後台第三方串接設定)');
    }

    const res = await fetch('https://api.line.me/oauth2/v2.1/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ id_token: input.idToken, client_id: config.channelId }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      this.logger.warn(`LINE verify 失敗 ${res.status}: ${detail}`);
      throw new BadRequestException('LINE 身分驗證失敗');
    }
    const data: any = await res.json();
    if (data.aud !== config.channelId) {
      throw new BadRequestException('LINE id_token channel 不符');
    }
    return {
      lineUserId: data.sub,
      displayName: data.name || input.displayName || 'LINE 使用者',
      pictureUrl: data.picture || input.pictureUrl,
    };
  }

  /** 預約結果等推播通知(失敗不阻斷主流程)*/
  async pushMessage(tenantId: string, lineUserId: string, text: string): Promise<void> {
    const { useMock, config } = await this.config(tenantId);
    if (useMock) {
      this.logger.log(`[MOCK LINE push] tenant=${tenantId} to=${lineUserId} :: ${text}`);
      return;
    }
    if (!config.channelAccessToken) {
      this.logger.warn('未設定 channelAccessToken,略過 LINE 推播');
      return;
    }
    try {
      const res = await fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.channelAccessToken}`,
        },
        body: JSON.stringify({ to: lineUserId, messages: [{ type: 'text', text }] }),
      });
      if (!res.ok) {
        this.logger.warn(`LINE push 失敗 ${res.status}: ${await res.text().catch(() => '')}`);
      }
    } catch (e) {
      this.logger.warn(`LINE push 例外: ${(e as Error).message}`);
    }
  }
}
