import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Email 寄送 Adapter(發票檔寄送、系統通知)。
 * mock:寫 log;正式:用租戶 SMTP 設定送信。
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private prisma: PrismaService) {}

  private async config(tenantId: string) {
    const row = await this.prisma.tenantIntegration.findUnique({
      where: { tenantId_kind: { tenantId, kind: 'EMAIL' } },
    });
    const useMock = !row?.enabled || row?.provider === 'MOCK';
    return { useMock, config: (row?.config as any) || {} };
  }

  async send(
    tenantId: string,
    msg: { to: string; subject: string; html: string; attachments?: { filename: string; path: string }[] },
  ): Promise<void> {
    const { useMock, config } = await this.config(tenantId);
    if (useMock) {
      this.logger.log(
        `[MOCK EMAIL] tenant=${tenantId} to=${msg.to} subject="${msg.subject}"` +
          (msg.attachments?.length ? ` attachments=${msg.attachments.length}` : ''),
      );
      return;
    }
    const transporter = nodemailer.createTransport({
      host: config.host,
      port: Number(config.port) || 587,
      secure: !!config.secure,
      auth: config.user ? { user: config.user, pass: config.pass } : undefined,
    });
    await transporter.sendMail({
      from: config.from || config.user,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      attachments: msg.attachments,
    });
  }
}
