import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import * as querystring from 'querystring';
import { PrismaService } from '../prisma/prisma.service';

export interface IssueInvoiceResult {
  invoiceNo: string;
  fileUrl: string;
  issuedAt: Date;
}

export interface IssueInvoiceInput {
  type: 'B2B' | 'B2C';
  buyerName?: string;
  buyerTaxId?: string;
  buyerEmail?: string;
  items: { name: string; qty: number; price: number }[];
  orderNo: string;
}

/**
 * 電子發票串接 Adapter。
 * - mock(預設):產生假發票號與檔案連結。
 * - ezPay:呼叫 ezPay(藍新)電子發票即時開立 API。
 * 租戶設定 JSON: { "provider":"ezPay", "merchantId":"", "hashKey":"", "hashIv":"", "env":"test|prod" }
 * 註:規格載明不含作廢/折讓,需自行至第三方平台處理。
 */
@Injectable()
export class InvoiceService {
  private readonly logger = new Logger(InvoiceService.name);

  constructor(private prisma: PrismaService) {}

  private async config(tenantId: string) {
    const row = await this.prisma.tenantIntegration.findUnique({
      where: { tenantId_kind: { tenantId, kind: 'INVOICE' } },
    });
    const useMock = !row?.enabled || !row?.provider || row?.provider === 'MOCK';
    return { useMock, provider: row?.provider || 'MOCK', config: (row?.config as any) || {} };
  }

  async issue(tenantId: string, data: IssueInvoiceInput): Promise<IssueInvoiceResult> {
    const { useMock, provider, config } = await this.config(tenantId);
    if (useMock) {
      const invoiceNo = `MOCK-${data.orderNo}`;
      this.logger.log(`[MOCK INVOICE] tenant=${tenantId} issue ${invoiceNo} (${data.type})`);
      return { invoiceNo, fileUrl: `/mock-invoices/${invoiceNo}.pdf`, issuedAt: new Date() };
    }
    if (provider === 'ezPay') return this.issueEzpay(config, data);
    throw new BadRequestException(`不支援的發票 provider: ${provider}`);
  }

  // ── ezPay(藍新)電子發票即時開立 ──
  private async issueEzpay(config: any, data: IssueInvoiceInput): Promise<IssueInvoiceResult> {
    const { merchantId, hashKey, hashIv } = config;
    if (!merchantId || !hashKey || !hashIv) {
      throw new BadRequestException('ezPay 設定不完整(需 merchantId / hashKey / hashIv)');
    }
    const apiUrl =
      config.env === 'prod'
        ? 'https://inv.ezpay.com.tw/Api/invoice_issue'
        : 'https://cinv.ezpay.com.tw/Api/invoice_issue';

    const totalAmt = data.items.reduce((s, it) => s + it.price * it.qty, 0);
    const amt = Math.round(totalAmt / 1.05); // 未稅
    const taxAmt = totalAmt - amt;

    const postData: Record<string, any> = {
      RespondType: 'JSON',
      Version: '1.5',
      TimeStamp: Math.round(Date.now() / 1000),
      MerchantOrderNo: data.orderNo,
      Status: '1', // 即時開立
      Category: data.type,
      BuyerName: data.buyerName || '消費者',
      BuyerEmail: data.buyerEmail || '',
      PrintFlag: 'Y',
      TaxType: '1',
      TaxRate: 5,
      Amt: amt,
      TaxAmt: taxAmt,
      TotalAmt: totalAmt,
      ItemName: data.items.map((i) => i.name).join('|'),
      ItemCount: data.items.map((i) => i.qty).join('|'),
      ItemUnit: data.items.map(() => '式').join('|'),
      ItemPrice: data.items.map((i) => i.price).join('|'),
      ItemAmt: data.items.map((i) => i.price * i.qty).join('|'),
    };
    if (data.type === 'B2B') {
      postData.BuyerUBN = data.buyerTaxId;
      postData.CarrierType = '';
    }

    const encrypted = this.aesEncrypt(querystring.stringify(postData), hashKey, hashIv);
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ MerchantID_: merchantId, PostData_: encrypted }),
    });
    const json: any = await res.json().catch(() => ({}));
    if (json.Status !== 'SUCCESS') {
      this.logger.warn(`ezPay 開立失敗: ${JSON.stringify(json)}`);
      throw new BadRequestException(`電子發票開立失敗: ${json.Message || '未知錯誤'}`);
    }
    const result = typeof json.Result === 'string' ? JSON.parse(json.Result) : json.Result;
    return {
      invoiceNo: result.InvoiceNumber,
      fileUrl: result.InvoiceTransNo ? `ezpay:${result.InvoiceTransNo}` : '',
      issuedAt: new Date(),
    };
  }

  private aesEncrypt(data: string, key: string, iv: string): string {
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
    return cipher.update(data, 'utf8', 'hex') + cipher.final('hex');
  }
}
